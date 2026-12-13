"""验证包间共用依赖及缺件、摘要、版本和循环反例。"""
import copy
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

from build import HERE, ROLES, resolve


def expect_failure(action, message):
    try:
        action()
    except ValueError as error:
        if message not in str(error):
            raise
        print(str(error))
    else:
        raise AssertionError("预期失败：" + message)


def run_check(root, *args, expected=""):
    test = subprocess.run([sys.executable, root / "check.py", *args], cwd=root, capture_output=True, text=True)
    if expected:
        assert test.returncode and expected in test.stderr, test.stderr
        print(next(line for line in test.stderr.splitlines() if expected in line))
    else:
        assert test.returncode == 0, test.stderr


def main(output):
    spec = json.loads((HERE / "dependencies.json").read_text())
    with tempfile.TemporaryDirectory() as work:
        shared = []
        for skill in ROLES:
            with ZipFile(output / f"{skill}-V{spec[skill]['version']}.zip") as archive:
                archive.extractall(work)
            root = Path(work) / skill
            run_check(root, "--examples")
            manifest = json.loads((root / "delivery.json").read_text())
            contract = {p:v["sha256"] for p,v in manifest["files"].items() if v["dependency"] in ("contract","validators")}
            shared.append(contract)
            required = root / next(p for p in contract if p.endswith("附件A-关卡设计模板-V0.1.3.md"))
            data = required.read_bytes()
            required.unlink()
            run_check(root, expected="缺件或越界")
            required.write_bytes(data + b"!")
            run_check(root, expected="摘要不符")
            required.write_bytes(data)
            example = next(root.glob("resources/*/内容设计工具/设计规范与模板/示例/*/内容包清单*.md"))
            import shutil
            unknown = Path(work) / (skill + "-unknown")
            shutil.copytree(example.parent, unknown)
            change = unknown / example.name
            change.write_text(change.read_text().replace("standard_version: V0.14.0","standard_version: V99.0.0"))
            run_check(root, "--course", unknown, expected="无法识别 standard_version V99.0.0")
        assert shared[0] == shared[1], "共用规范不一致"
        print(f"两包共用 {len(shared[0])} 件规范、示例和读取工具，逐件字节相同。")
    broken = copy.deepcopy(spec)
    broken["framework"]["requires"]["validators"] = "9.9.9"
    expect_failure(lambda: resolve(broken, "skill-course-dev"), "版本冲突")
    broken = copy.deepcopy(spec)
    broken["contract"]["requires"]["teaching"] = spec["teaching"]["version"]
    expect_failure(lambda: resolve(broken, "skill-course-design"), "依赖循环")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
