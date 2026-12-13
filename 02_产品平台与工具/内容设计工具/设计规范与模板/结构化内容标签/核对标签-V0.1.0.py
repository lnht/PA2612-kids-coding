"""检查单个课程包的结构化关，输出实际可见的任务页与弹窗字段。"""
import argparse
import json
import re
from pathlib import Path


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"重复键 {key}")
        result[key] = value
    return result


def document(path):
    blocks = re.findall(r"^```json\n(.*?)\n```", path.read_text(), re.M | re.S)
    if len(blocks) != 1:
        raise ValueError(f"{path.name} 应有一个 JSON 数据块")
    return json.loads(blocks[0], object_pairs_hook=unique)


def field(path, key):
    match = re.search(rf"^{key}: (.+)$", path.read_text().split("---\n", 2)[1], re.M)
    if not match:
        raise ValueError(f"{path.name} 缺少 {key}")
    return match[1].strip()


def check_profile(profile):
    """解析模板间的引用，连同未在当前实例出现的子模板一起核对。"""
    names = ["Text", *profile["types"], *profile["lists"], *profile["choices"], *profile["leaves"]]
    if len(names) != len(set(names)) or profile["root"] not in profile["types"]:
        raise ValueError("类型重名或根模板不存在")
    for fields in profile["types"].values():
        for kind in fields.values():
            if kind not in names:
                raise ValueError("模板引用未知类型 " + kind)
    for item in profile["lists"].values():
        if item not in names:
            raise ValueError("列表项类型不存在 " + item)
    for direct, *modes in profile["choices"].values():
        if direct not in names or set(modes) - {"omit", "ref", "delegate"}:
            raise ValueError("取值分支无定义")
    paths = set(profile["presentation"])
    for ordered in profile["views"].values():
        paths.update(ordered)
    for path in paths:
        kind = profile["root"]
        for field_name in path.split("."):
            if kind in profile["choices"]:
                kind = profile["choices"][kind][0]
            if field_name not in profile["types"].get(kind, {}):
                raise ValueError("使用位置无法读取字段 " + path)
            kind = profile["types"][kind][field_name]


def child_page(profile, data, view):
    """导出儿童文字。程序配置、先修来源和开发判例由各自的消费者读取。"""
    sections = []
    for path in visible_paths(profile, data, view):
        value = data
        for segment in path.split("."):
            value = value[segment]
        sections.append({"path": path, **profile["presentation"].get(path, {"initial": "visible"}),
                         "value": value})
    return sections


def visible_paths(profile, data, view):
    result = []
    for path in profile["views"][view]:
        item = data
        for segment in path.split("."):
            if isinstance(item, dict) and "omit" in item:
                break
            item = item[segment]
        if not (isinstance(item, dict) and "omit" in item):
            result.append(path)
    return result


def check(package, profile, pages=False):
    check_profile(profile)
    manifest, = package.glob("内容包清单-*.md")
    shared = document(package / field(manifest, "course_file"))
    declaration = profile["id"] + "/" + profile["version"]
    if field(manifest, "profile") != declaration or field(manifest, "tag_model") != profile["uses"]:
        raise ValueError("清单的标签体系或使用标准版本不匹配")
    files = {p.resolve() for p in package.rglob("*") if p.is_file()}
    listed = [(package / link).resolve() for link in
              re.findall(r"^\|[^|]+\| \[[^\]]+\]\(([^)]+)\) \| V[\d.]+ \|", manifest.read_text(), re.M)]
    if set(listed) != files or len(listed) != len(files):
        raise ValueError("清单内的文件应与包内文件逐一对应")
    levels = {}
    for path in (package / "关卡").glob("*.md"):
        level_id = field(path, "level_id")
        if level_id in levels:
            raise ValueError("重复关 ID " + level_id)
        levels[level_id] = path

    def resolve(kind, value, where, source, seen=()):
        def fail(reason):
            raise ValueError(f"{source.name} {where} {reason}")

        if kind in profile["choices"]:
            direct, *allowed = profile["choices"][kind]
            if isinstance(value, dict) and len(value) == 1:
                mode, detail = next(iter(value.items()))
                if mode in allowed:
                    if not isinstance(detail, str) or not detail.strip():
                        fail("取值方式缺少说明")
                    if mode == "ref":
                        if detail not in shared or detail in seen:
                            fail("失效或循环引用 " + detail)
                        return resolve(kind, shared[detail], where, source, seen + (detail,))
                    if seen:
                        fail("共用值引用必须解析为实际内容")
                    return value
            return resolve(direct, value, where, source, seen)
        if kind in profile["types"]:
            expected = profile["types"][kind]
            if not isinstance(value, dict) or set(value) != set(expected):
                fail("必填字段不齐或出现未知子项 " + str(set(expected) ^ set(value) if isinstance(value, dict) else kind))
            return {key: resolve(t, value[key], where + "." + key, source) for key, t in expected.items()}
        if kind in profile["lists"]:
            if not isinstance(value, list) or not value:
                fail("应为非空列表")
            return [resolve(profile["lists"][kind], v, f"{where}[{i}]", source) for i, v in enumerate(value)]
        if not isinstance(value, str) or not value.strip() or value.startswith("<") and value.endswith(">"):
            fail("需要定稿值")
        if kind == "LevelRef" and value not in levels:
            fail("先修关不存在 " + value)
        if kind == "Asset" and (source.parent / value).resolve() not in files:
            fail("附件未在包内登记 " + value)
        if kind not in ("Text", "LevelRef", "Asset"):
            fail("未知类型 " + kind)
        return value

    output = {}
    for level_id in field(manifest, "structured_levels").strip("[]").split(","):
        level_id = level_id.strip()
        source = levels[level_id]
        if field(source, "profile") != declaration:
            raise ValueError(source.name + " 体系版本不匹配")
        data = resolve(profile["root"], document(source), level_id, source)
        child_views = {view: child_page(profile, data, view) for view in ("task_page", "task_dialog")}
        shared_paths = set(profile["views"]["task_page"]) - {"task.pre_activity"}
        for view_name, sections in child_views.items():
            if not shared_paths <= set(profile["views"][view_name]):
                raise ValueError(view_name + " 缺少共用任务字段")
        output[level_id] = child_views if pages else {
            view: visible_paths(profile, data, view) for view in profile["views"]}
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path, nargs="+")
    parser.add_argument("--pages", action="store_true", help="导出两个入口的儿童文字与初次显隐状态")
    arguments = parser.parse_args()
    profile_file = Path(__file__).with_name("平台标签体系-V0.1.0.json")
    profile = json.loads(profile_file.read_text(), object_pairs_hook=unique)
    try:
        for package in arguments.package:
            print(json.dumps(check(package, profile, arguments.pages), ensure_ascii=False, indent=2))
    except (ValueError, KeyError, OSError) as error:
        parser.exit(1, f"校验失败：{error}\n")
