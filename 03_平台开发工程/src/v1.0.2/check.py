"""检查独立交付的材料，派生课程任务页和弹窗。"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--course", type=Path)
    parser.add_argument("--examples", action="store_true")
    args = parser.parse_args()
    base = Path(__file__).resolve().parent
    inventory = json.loads((base / "delivery.json").read_text())
    for name, info in inventory["files"].items():
        file = base / name
        if not file.is_file() or not file.resolve().is_relative_to(base):
            sys.exit(f"{inventory['skill']} → {info['dependency']} 缺件或越界：{name}")
        if hashlib.sha256(file.read_bytes()).hexdigest() != info["sha256"]:
            sys.exit(f"{inventory['skill']} → {info['dependency']} 摘要不符：{name}")
    print(f"{inventory['skill']} {inventory['version']}，{len(inventory['files'])} 件通过完整性检查。", flush=True)
    if inventory["skill"] == "skill-course-dev":
        for tool in ("node", "npm"):
            if not shutil.which(tool):
                sys.exit(f"开发环境缺少 {tool}，请按 README 准备环境。")
        chrome = Path(os.environ.get("CHROME_BIN", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
        if not chrome.is_file() or not os.access(chrome, os.X_OK):
            sys.exit("浏览器回归缺少可执行的 Chrome，请设置 CHROME_BIN。")
    tools = base / "resources/02_产品平台与工具/内容设计工具/校验工具"
    subprocess.run([sys.executable, tools / "核对规范附件-V0.1.1.py"], check=True)
    if args.examples or args.course:
        course = args.course or tools.parent / "设计规范与模板/示例/机器人厨房-l04-V0.1.1"
        subprocess.run([sys.executable, tools / "核对内容包-V0.1.0.py", "--pages", course], check=True)


if __name__ == "__main__":
    main()
