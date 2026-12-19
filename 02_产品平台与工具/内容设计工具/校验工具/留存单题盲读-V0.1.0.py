"""仅从标准输入读取一份公开或合成任务正文，独立盲读。版本、ID 和历史记录不发给复核者。"""
import argparse
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

MODEL = "deepseek/deepseek-flash"
PROMPT = ("第一次读到这份任务。只看正文，按先后顺序复述一种实际可行的做法。"
          "区分谁做什么、哪些必须、哪里可选。单列不得不猜的地方。"
          "再分别指出中文不自然和表意不准确之处。不要改题、补充隐含要求或推断其他关。限350字。")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("folder", type=Path, help="本地复核目录，勿将原始回复自动发布")
    ap.add_argument("version", help="题面版本，如 V0.7.1")
    ap.add_argument("level_id", help="同号旧题、新题用不同 ID")
    args = ap.parse_args()
    text = sys.stdin.read()
    if not text.strip() or not re.fullmatch(r"V[0-9]+[.][0-9]+[.][0-9]+", args.version):
        ap.error("正文不能为空，版本需为 V主.次.修订")
    if not re.fullmatch(r"[\w-]+", args.level_id):
        ap.error("ID 只用字母、数字、汉字、横线和下划线")
    args.folder.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix=args.level_id + "-" + args.version + "-", dir=args.folder))
    record = {"version":args.version, "id":args.level_id, "tool":"V0.1.0", "model":MODEL,
              "time":datetime.datetime.now(datetime.timezone.utc).isoformat(), "prompt":PROMPT,
              "body":text, "sha256":hashlib.sha256(text.encode()).hexdigest(),
              "review":None, "status":"PENDING", "图文对照":"待验", "判定与多解":"待验",
              "问题与修改":"待核", "复测记录":"待核"}
    path = folder / ("盲读-" + args.version + ".json")
    def save():
        tmp = folder / ".saving"
        tmp.write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, path)
    save()
    print(path, flush=True)
    try:
        command = ["pi","--no-tools","--no-mcp","--no-session","--no-extensions",
                   "--no-skills","--no-context-files","--model",MODEL,"--thinking","low","-p"]
        response = subprocess.run(command, input=PROMPT + "\n" + text, text=True,
                                  capture_output=True, timeout=150, cwd=folder)
        record["review"] = response.stdout
        if response.returncode or not response.stdout.strip() or "DSML" in response.stdout:
            record["status"] = "INVALID"
        else:
            record["status"] = "RECORDED_NEEDS_REVIEW"
    except (OSError, subprocess.TimeoutExpired) as error:
        record.update(status="INVALID", error=type(error).__name__)
    save()
    if record["status"] == "INVALID":
        ap.exit(1, "未获得有效答复，保留待验。\n")


if __name__ == "__main__":
    main()
