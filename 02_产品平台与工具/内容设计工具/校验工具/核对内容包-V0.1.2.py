"""按清单声明检查完整文件集合、关卡标识和结构化字段。"""
import argparse
import json
import re
import runpy
from pathlib import Path

STANDARDS = Path(__file__).resolve().parents[1] / "设计规范与模板"
TAGS = runpy.run_path(str(STANDARDS / "结构化内容标签/核对标签-V0.1.0.py"))
BINDINGS = {
    "V0.14.2": "课程内容设计规范-V0.14.2.md",
    "V0.13.0": None,  # 此版在标签扩展中指定字典，正文没有机器绑定。
    "V0.13.1": "课程设计内容包规范-V0.13.1.md",
    "V0.14.1": "课程内容设计规范-V0.14.1.md",
    "V0.14.0": "课程内容设计规范-V0.14.0.md",
}
ROW = re.compile(r"^\|[^|\n]+\| \[[^\]]+\]\(([^)]+)\) \| (V\d+\.\d+\.\d+) \|", re.M)


def header(path, required):
    match = re.match(r"\A---\n(.*?)\n---\n", path.read_text(), re.S)
    if not match:
        raise ValueError(f"{path.name} 缺少文件头")
    fields = {}
    for line in match[1].splitlines():
        key, sep, value = line.partition(":")
        if not sep or key in fields or not value.strip():
            raise ValueError(f"{path.name} 的文件头行无效或重复：{line}")
        fields[key] = value.strip()
    missing = set(required) - fields.keys()
    if missing:
        raise ValueError(f"{path.name} 缺少 {sorted(missing)}")
    return fields


def check_logo(package, course, listed):
    """Check one course-level declaration. Appearance and rights still need review."""
    import xml.etree.ElementTree as ET

    text = (package / course).read_text()
    text = re.sub(r"<!--.*?-->|^```[^\n]*\n.*?^```[ \t]*$", "", text, flags=re.M | re.S)
    chapters = re.findall(r"^##[ \t]+C09\b[^\n]*\n(.*?)(?=^##[ \t]+|\Z)", text, re.M | re.S)
    if len(chapters) != 1:
        raise ValueError("课程总文件应有唯一的 C09 课程资源章节")
    rows = [line.strip().strip("|").split("|") for line in chapters[0].splitlines()
            if re.match(r"^\s*\|\s*course-logo\s*\|", line)]
    if len(rows) != 1 or len(rows[0]) != 6:
        raise ValueError("C09 须有唯一一行六列的 course-logo")
    cells = [cell.strip() for cell in rows[0]]
    if any(not v or re.search(r"〈.+?〉|<[^>]+>|待补|待定", v) for v in cells):
        raise ValueError("C09 course-logo 缺项或含占位提示")
    if cells[2] not in cells[5]:
        raise ValueError("C09 课程 Logo 可访问名称须含课名")
    assets = {}
    for kind in ("横版", "图标"):
        links = re.findall(r"\[" + kind + r"\]\(([^)]+)\)", cells[4])
        if len(links) != 1 or Path(links[0]).is_absolute():
            raise ValueError("C09 课程 Logo 需要唯一的包内链接：" + kind)
        file = (package / course).parent / links[0]
        try:
            name = file.resolve().relative_to(package.resolve()).as_posix()
        except ValueError:
            raise ValueError("C09 课程 Logo 路径越界：" + kind)
        if name not in listed or not file.is_file():
            raise ValueError("C09 课程 Logo 缺件或未列入清单：" + name)
        if not re.search(r"-V\d+\.\d+\.\d+$", file.stem):
            raise ValueError("C09 课程 Logo 文件名缺少版本：" + name)
        data = file.read_bytes()
        ext = file.suffix.lower()
        if ext == ".svg":
            try:
                root = ET.fromstring(data)
            except ET.ParseError as error:
                raise ValueError("C09 课程 Logo SVG 无法解析：" + name) from error
            valid = root.tag.split("}")[-1] == "svg" and any(
                e.tag.split("}")[-1] in {"path", "rect", "circle", "ellipse", "polygon",
                                         "polyline", "line", "text", "image", "use"}
                for e in root.iter())
        elif ext == ".png":
            valid = data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR" and b"IEND" in data
        elif ext == ".webp":
            valid = data[:4] == b"RIFF" and data[8:12] == b"WEBP" and data[12:16] in (b"VP8 ", b"VP8L", b"VP8X")
        else:
            valid = False
        if not valid:
            raise ValueError("C09 课程 Logo 图像格式或内容无效：" + name)
        assets[kind] = name
    return assets


def check_audio(source):
    text = re.sub(r"<!--.*?-->|^\x60\x60\x60[^\n]*\n.*?^\x60\x60\x60[ \t]*$", "", source, flags=re.M | re.S)
    chapters = re.findall(r"^##[ \t]+C09\b[^\n]*\n(.*?)(?=^##[ \t]+|\Z)", text, re.M | re.S)
    if len(chapters) != 1:
        raise ValueError("需要唯一 C09")
    keys = []
    for row in chapters[0].splitlines():
        if not re.match(r"^\s*\|\s*sound-",row):
            continue
        fields = [f.strip() for f in row.strip().strip("|").split("|")]
        if len(fields) != 6 or any(not f or re.search(r"〈|〉|待补|TODO|待定|^[-—]+$",f) for f in fields):
            raise ValueError("音效表需要六项实填内容，含静音表现和来源")
        if not re.fullmatch(r"sound-[a-z0-9]+(?:-[a-z0-9]+)*",fields[0]) or fields[0] in keys:
            raise ValueError("音效 ID 不合法或重复")
        keys.append(fields[0])
    if not keys:
        raise ValueError("C09 缺少课程音效表")
    return keys


def inspect_package(package, pages=False):
    manifests = list(package.glob("内容包清单-*.md"))
    if len(manifests) != 1:
        raise ValueError("包根需要一份内容包清单")
    manifest = manifests[0]
    meta = header(manifest, ["course_id", "course_file", "package_version", "standard_version", "package_status"])
    version = meta["standard_version"]
    if version not in BINDINGS:
        raise ValueError("无法识别 standard_version " + version)
    if manifest.name != f"内容包清单-{meta['package_version']}.md":
        raise ValueError("清单名与 package_version 不符")
    files = {p.relative_to(package).as_posix() for p in package.rglob("*") if p.is_file()}
    listed = set()
    for name, file_version in ROW.findall(manifest.read_text()):
        if name in listed or not (package / name).resolve().is_relative_to(package.resolve()):
            raise ValueError(f"文件表路径越界或重复：{name}")
        suffix_version = re.search(r"-(V\d+\.\d+\.\d+)$", Path(name).stem)
        if suffix_version and suffix_version[1] != file_version:
            raise ValueError(f"文件表版本不符：{name} / {file_version}")
        listed.add(name)
    if files != listed:
        raise ValueError(f"文件表差异：缺件 {sorted(listed-files)}，漏列 {sorted(files-listed)}")
    course = meta["course_file"]
    if course not in listed or course == manifest.name:
        raise ValueError("course_file 未指向包内课程总文件：" + course)
    levels = {}
    structured = set()
    for path in sorted((package / "关卡").glob("*.md")):
        fields = header(path, ["course_id", "level_id", "file_version"])
        key = fields["level_id"]
        if key in levels or fields["course_id"] != meta["course_id"] or not path.stem.endswith("-" + fields["file_version"]):
            raise ValueError(f"{path.name} 的关 ID 重复、课号或文件版本不符")
        levels[key] = path
        if "profile" in fields:
            structured.add(key)
        elif re.search(r'^```json\s*\{\s*"(?:task|program|assessment|restore)"\s*:', path.read_text(), re.M):
            raise ValueError(f"{path.name} 含关卡源数据，文件头缺少 profile")
    if not levels:
        raise ValueError("关卡目录缺少关文件")
    map_links = re.findall(r"\]\((关卡/[^)]+\.md)\)", (package / course).read_text())
    if set(map_links) != {p.relative_to(package).as_posix() for p in levels.values()}:
        raise ValueError("课程地图中的关文件与包内集合不符")
    result = {"course_id": meta["course_id"], "standard_version": version, "package_version": meta["package_version"],
              "files": len(files), "levels": len(levels), "structured_levels": sorted(structured)}
    if version == "V0.14.2":
        result["audio"] = check_audio((package / course).read_text())
        result["audio_manual_review"] = ["核对触发与反例、素材使用依据、静音可读、单步和连续播放、切关取消"]
    if version in ("V0.14.1","V0.14.2"):
        assets = check_logo(package, course, listed)
        result["course_logo"] = assets
        result["logo_manual_review"] = [
            "核对课名、识别特征、素材作者与使用依据",
            "实际打开两种形态，核对透明底、无固定按钮框、完整可读且等比缩放",
            "在三页测试横屏与窄屏、返回地图、焦点、读屏、存档和缺图回退",
        ]
        if assets["横版"] == assets["图标"]:
            result["logo_manual_review"].append("共用原图，核对 C09 的取图区域和实际紧凑图标")
    declarations = {"profile", "tag_model", "structured_levels"} & meta.keys()
    if not structured and not declarations:
        return result
    if len(declarations) != 3:
        raise ValueError("结构化包需同时声明 profile、tag_model、structured_levels")
    match = re.fullmatch(r"\[([^\[\]]+)\]", meta["structured_levels"])
    ids = [item.strip() for item in match[1].split(",")] if match else []
    if not ids or len(set(ids)) != len(ids) or set(ids) != structured:
        raise ValueError(f"structured_levels 与实际结构化关不符：声明 {ids}，实际 {sorted(structured)}")
    profile_file = "结构化内容标签/平台标签体系-V0.1.0.json"
    if BINDINGS[version]:
        profile_file = TAGS["document"](STANDARDS / BINDINGS[version])["profile_file"]
    profile = json.loads((STANDARDS / profile_file).read_text())
    if meta["profile"] != f"{profile['id']}/{profile['version']}":
        raise ValueError(f"{version} 无法使用 profile {meta['profile']}")
    result["views"] = TAGS["check"](package, profile, pages)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path, nargs="+")
    parser.add_argument("--pages", action="store_true", help="含结构化关时输出两个入口的儿童文字")
    args = parser.parse_args()
    for package in args.package:
        try:
            print(json.dumps(inspect_package(package, args.pages), ensure_ascii=False, indent=2))
        except (ValueError, OSError, KeyError) as error:
            parser.exit(1, f"{package}：{error}\n")
