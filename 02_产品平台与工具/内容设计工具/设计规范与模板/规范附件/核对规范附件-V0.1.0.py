"""核对规范正文指定的附件版本、关文件头和逐关字段。"""
import argparse
import json
import re
from pathlib import Path


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"重复字段 {key}")
        result[key] = value
    return result


def json_block(path):
    blocks = re.findall(r"^```json\n(.*?)\n```", path.read_text(), re.M | re.S)
    if len(blocks) != 1:
        raise ValueError(f"{path.name} 应含一个 JSON 数据块")
    return json.loads(blocks[0], object_pairs_hook=unique_keys)


def check(standard, candidate=None):
    binding = json_block(standard)
    template = standard.parent / binding["template_file"]
    schema = json.loads((standard.parent / binding["profile_file"]).read_text(), object_pairs_hook=unique_keys)
    version = binding["template_version"]
    links = re.findall(r"\[附件 A · 逐关填写模板 ([^\]]+)\]\(([^)]+)\)", standard.read_text())
    if links != [(version, binding["template_file"])]:
        raise ValueError("正文的附件链接、版本与机器绑定不一致")
    if candidate is not None and candidate.resolve() != template.resolve():
        raise ValueError("待交付附件与正文锁定的文件不一致")
    if not template.name.endswith("-" + version + ".md"):
        raise ValueError("附件文件名与正文指定版本不符")
    content = template.read_text()
    if f"[规范正文](../{standard.name})" not in content:
        raise ValueError("附件未回指本版规范")
    header = re.match(r"\A---\n(.*?)\n---\n", content, re.S)
    if not header:
        raise ValueError("附件缺少关文件头")
    fields = unique_keys(line.split(": ", 1) for line in header[1].splitlines())
    if set(fields) != {"course_id", "level_id", "file_version", "profile"}:
        raise ValueError("关文件头的字段与协议不符")
    if fields["profile"] != schema["id"] + "/" + schema["version"]:
        raise ValueError("模板与机器字典的体系版本不符")

    def walk(kind, value, path):
        if kind in schema["choices"]:
            return walk(schema["choices"][kind][0], value, path)
        if kind in schema["types"]:
            expected = schema["types"][kind]
            if not isinstance(value, dict) or value.keys() != expected.keys():
                raise ValueError(path + " 的字段与字典不符")
            return sum(walk(t, value[k], path + "." + k) for k, t in expected.items())
        if kind in schema["lists"]:
            if not isinstance(value, list) or len(value) != 1:
                raise ValueError(path + " 需示范一个列表成员")
            return walk(schema["lists"][kind], value[0], path + "[]")
        if kind != "Text" and kind not in schema["leaves"]:
            raise ValueError(path + " 引用了未定义的类型 " + kind)
        if not isinstance(value, str) or not re.fullmatch(r"<[^<>]+>", value):
            raise ValueError(path + " 需给出填写占位")
        return 1

    return walk(schema["root"], json_block(template), schema["root"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("standard", type=Path)
    parser.add_argument("--candidate", type=Path, help="本次拟交付的实际空表")
    args = parser.parse_args()
    try:
        print(f"规范附件匹配，核对了 {check(args.standard, args.candidate)} 个末级字段。")
    except (KeyError, ValueError, OSError) as error:
        parser.exit(1, f"规范附件校验失败：{error}\n")
