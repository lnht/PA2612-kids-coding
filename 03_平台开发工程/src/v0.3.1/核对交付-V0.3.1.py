"""从产品命令入口回归既有清单、新版示例及损坏副本。"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PRODUCT = ROOT / "02_产品平台与工具/内容设计工具"
STANDARDS = PRODUCT / "设计规范与模板"
VERIFY = PRODUCT / "校验工具/核对内容包-V0.1.0.py"
ATTACH = PRODUCT / "校验工具/核对规范附件-V0.1.1.py"
EXAMPLE = STANDARDS / "示例/机器人厨房-l04-V0.1.1"
COURSES = ROOT / "04_官方课程工程"


def run(tool, *args, expected_error=None):
    process = subprocess.run([sys.executable, tool, *args], capture_output=True, text=True)
    if expected_error is not None:
        if process.returncode == 0 or expected_error not in process.stderr:
            raise AssertionError((args, expected_error, process.stdout, process.stderr))
        return process.stderr.strip().split("：", 1)[-1]
    if process.returncode:
        raise RuntimeError(process.stderr)
    return process.stdout


def main():
    standard = STANDARDS / "课程内容设计规范-V0.14.0.md"
    current = STANDARDS / "规范附件/附件A-关卡设计模板-V0.1.3.md"
    previous = STANDARDS / "规范附件/附件A-逐关填写模板-V0.1.1.md"
    print(run(ATTACH, standard, "--candidate", current).strip())
    print(run(ATTACH, STANDARDS / "课程设计内容包规范-V0.13.1.md", "--candidate", previous).strip())
    print(run(ATTACH, standard, "--candidate", previous, expected_error="待交付附件"))
    with tempfile.TemporaryDirectory() as temp:
        sandbox = Path(temp) / "standards"
        shutil.copytree(STANDARDS, sandbox)
        target = sandbox / standard.name
        target.write_text(target.read_text().replace('"manifest_template_version": "V0.1.1"',
                                                     '"manifest_template_version": "V9.9.9"'))
        print(run(ATTACH, target, expected_error="附件 C"))
    baseline = [
        ("U1-02-机器人厨房/交付成果/课程设计内容包-V0.2.0", 39, 18, []),
        ("U1-02-机器人厨房/教学设计/课程设计内容包-V0.3.2", 44, 20, ["l20"]),
        ("U1-03-玩具兵团/交付成果/课程设计内容包-V0.2.0", 25, 11, []),
        ("U1-03-玩具兵团/教学设计/课程设计内容包-V0.3.0", 29, 13, []),
        ("U1-04-认识Scratch/教学设计/课程设计内容包-V0.1.1", 10, 3, ["connect"]),
    ]
    for name, files, levels, structured in baseline:
        result = json.loads(run(VERIFY, COURSES / name))
        assert result["standard_version"] == "V0.13.0"
        assert (result["files"], result["levels"], result["structured_levels"]) == (files, levels, structured)
        print(name, files, levels, structured)
    with tempfile.TemporaryDirectory() as temp:
        fixture = Path(temp) / "legacy-structured"
        shutil.copytree(COURSES / baseline[1][0], fixture)
        manifest, = fixture.glob("内容包清单-*.md")
        manifest.write_text(manifest.read_text().replace("standard_version: V0.13.0", "standard_version: V0.13.1"))
        result = json.loads(run(VERIFY, fixture))
        assert result["standard_version"] == "V0.13.1" and result["structured_levels"] == ["l20"]
        print("V0.13.1 临时声明样本使用旧版字典读通")
    example = json.loads(run(VERIFY, "--pages", EXAMPLE))
    views = example["views"]["l04"]
    assert set(views) == {"task_page", "task_dialog"}
    assert example["files"] == 5 and example["standard_version"] == "V0.14.0"
    reader, = EXAMPLE.glob("参考附件/阅读稿/*.md")
    task_page, dialog = reader.read_text().split("## 编程内任务弹窗")
    for view, text in ((views["task_page"], task_page), (views["task_dialog"], dialog)):
        for section in view:
            value = section["value"]
            if isinstance(value, dict) and "steps" in value:
                value = value["steps"]
            for line in value if isinstance(value, list) else [value]:
                if isinstance(line, str):
                    assert line in text, section["path"]
    print("新版示例的文件、关字段及两个入口读稿匹配")
    authored = ROOT / "03_平台开发工程/docs/v0.3.1/独立试填-小灯顺序闪亮-V0.1.0"
    handoff = json.loads(run(VERIFY, "--pages", authored))
    assert (handoff["files"], handoff["structured_levels"]) == (5, ["l01"])
    assert set(handoff["views"]["l01"]) == {"task_page", "task_dialog"}
    print("独立试填的小灯单关包可由产品命令读取")
    errors = [
        ("内容包清单*.md", "standard_version: V0.14.0", "standard_version: V9.9.9", "standard_version"),
        ("内容包清单*.md", "profile: level/", "profile: platform/", "profile"),
        ("内容包清单*.md", "[l04]", "[l04, l04]", "structured_levels"),
        ("关卡/*.md", '"kitchen.start"', '"missing.start"', "program.stage.setting"),
        ("关卡/*.md", '"title":', '"bad_title":', "bad_title"),
        ("关卡/*.md", '"diagram": "../参考附件/', '"diagram": "../缺失/', "task.help.solution.diagram"),
        ("内容包清单*.md", "course_file: 课程总体设计", "course_file: 缺失", "course_file"),
        ("参考附件/流程图/*.svg", None, None, "缺件"),
    ]
    for pattern, old, new, message in errors:
        with tempfile.TemporaryDirectory() as temp:
            package = Path(temp) / "case"
            shutil.copytree(EXAMPLE, package)
            path, = package.glob(pattern)
            if old is None:
                path.unlink()
            else:
                source = path.read_text()
                assert old in source, old
                path.write_text(source.replace(old, new, 1))
            print(run(VERIFY, package, expected_error=message))


if __name__ == "__main__":
    main()
