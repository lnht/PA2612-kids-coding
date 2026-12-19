"""核对现行三份附件、两份字典，以及历史规范声明的附件 A。"""
import argparse
import json
import re
import runpy
from pathlib import Path

STANDARDS = Path(__file__).resolve().parents[1] / "设计规范与模板"
LEGACY = runpy.run_path(str(STANDARDS / "规范附件/核对规范附件-V0.1.0.py"))
CURRENT = STANDARDS / "课程内容设计规范-V0.14.3.md"


def check(standard, candidate=None):
    count = LEGACY["check"](standard, candidate)
    binding = LEGACY["json_block"](standard)
    if standard.name == "课程设计内容包规范-V0.13.1.md":
        return count
    if binding.get("standard_version") not in ("V0.14.0","V0.14.1","V0.14.2","V0.14.3") or not standard.stem.endswith("-" + binding["standard_version"]):
        raise ValueError("无法识别规范版本")
    source = standard.read_text()
    if binding["standard_version"] == "V0.14.3":
        template = (standard.parent / binding["template_file"]).read_text()
        for row in ("## 难度与奖励", "| 项目 | 数值 | 设计依据 |", "| 建议难度 |", "| 首通星数 |"):
            if template.count(row) != 1:
                raise ValueError("附件 A 缺少唯一的 " + row)
    for letter, prefix in (("B", "course"), ("C", "manifest")):
        path_key = f"{prefix}_template_file"
        path = standard.parent / binding[path_key]
        version = binding[f"{prefix}_template_version"]
        links = re.findall(rf"\[附件 {letter} · [^\]]+ (V[\d.]+)\]\(([^)]+)\)", source)
        if links != [(version, binding[path_key])] or not path.stem.endswith("-" + version):
            raise ValueError(f"附件 {letter} 的版本、正文链接与绑定不一致")
        content = path.read_text()
        if f"../{standard.name})" not in content or f"附件 {letter} · " not in content:
            raise ValueError(f"{path.name} 缺少附件身份或规范回指")
        if binding["standard_version"] == "V0.14.3" and not all(x in content for x in ("建议难度", "首通星数")):
            raise ValueError(f"附件 {letter} 需对照逐关难度与奖励")
        if binding["standard_version"] in ("V0.14.2","V0.14.3") and "sound-" not in content:
            raise ValueError("未交接课程音效")
        if binding["standard_version"] in ("V0.14.1","V0.14.2","V0.14.3"):
            if "course-logo" not in content:
                raise ValueError(f"附件 {letter} 未交接课程 Logo")
            if letter == "C" and ("standard_version: "+binding["standard_version"]) not in content:
                raise ValueError("清单模板与规范版本不一致")
    for name in ("profile", "platform_dictionary"):
        dictionary = json.loads((standard.parent / binding[name + "_file"]).read_text())
        if f"{dictionary['id']}/{dictionary['version']}" != binding[name] or dictionary["uses"] != binding["tag_model"]:
            raise ValueError(f"{name} 的对象名、版本或使用标准与绑定不符")
    return count


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("standard", type=Path, nargs="?", default=CURRENT)
    parser.add_argument("--candidate", type=Path, help="本次交付的实际附件 A")
    args = parser.parse_args()
    try:
        print(f"{args.standard.name} 附件绑定匹配，逐关模板覆盖 {check(args.standard, args.candidate)} 个末级字段。")
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"规范附件校验失败：{error}\n")
