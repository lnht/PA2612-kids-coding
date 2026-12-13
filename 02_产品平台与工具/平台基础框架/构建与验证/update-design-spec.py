"""Apply a text draft as a new local design-spec revision."""
import argparse
from datetime import datetime
import fcntl
import os
from pathlib import Path
import re
import sys
import tempfile
from zoneinfo import ZoneInfo
from urllib.parse import urlsplit


def save_snapshot(source, archive, content):
    """固定版本有永久引用位置；移动阅读位置时保留其文档和附件链接。"""
    def redirect(match):
        link = urlsplit(match[1])
        if link.scheme or link.netloc or not link.path or link.path.startswith("/"):
            return match[0]
        target = os.path.relpath(source.parent / link.path, archive)
        if link.path.endswith("/"):
            target += "/"
        return "](" + link._replace(path=target).geturl() + ")"

    snapshot = re.sub(r"\]\(([^()\n]+)\)", redirect, content).encode("utf-8")
    destination = archive / source.name
    if destination.exists():
        if destination.read_bytes() != snapshot:
            sys.exit("归档中已有不同的同版本规范，请核对后重试")
        return
    with tempfile.TemporaryDirectory(dir=archive) as temp:
        staged = Path(temp) / source.name
        staged.write_bytes(snapshot)
        os.link(staged, destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("draft", type=Path, help="基于现行版的 Markdown 草稿")
    parser.add_argument("--bump", choices=["patch", "minor", "major"], default="patch")
    args = parser.parse_args()
    folder = Path(__file__).resolve().parents[1] / "设计系统"
    prefix = "PA2612少儿编程平台设计系统-"
    header = re.compile(r"\A# PA2612 少儿编程平台设计系统 (V(\d+)\.(\d+)\.(\d+))\n\n文档版本 \1 · \d{4}-\d{2}-\d{2}\n")
    draft = args.draft.read_text(encoding="utf-8")
    # Serialize version allocation without touching the shared Git index.
    lock = os.open(folder, os.O_RDONLY)
    try:
        fcntl.flock(lock, fcntl.LOCK_EX)
        current = (folder / "README.md").resolve(strict=True)
        previous = current.read_text(encoding="utf-8")
        old = header.match(previous)
        new = header.match(draft)
        if not old or current.name != prefix + old[1] + ".md":
            sys.exit("现行版文件名与文首版本不一致")
        if not new or new[1] != old[1]:
            sys.exit("草稿须基于现行版 " + old[1] + "，请核对差异后重试")
        if draft[new.end():] == previous[old.end():]:
            print("正文无变化，沿用", old[1])
            return
        a, b, c = map(int, old.groups()[1:])
        if args.bump == "major":
            version = f"V{a + 1}.0.0"
        elif args.bump == "minor":
            version = f"V{a}.{b + 1}.0"
        else:
            version = f"V{a}.{b}.{c + 1}"
        if args.bump != "patch":
            if not sys.stdin.isatty() or input(f"请维护者输入目标版本 {version} 确认升版：") != version:
                sys.exit("未获人工确认，沿用现行版")
        today = datetime.now(ZoneInfo("Asia/Shanghai")).date()
        result = f"# PA2612 少儿编程平台设计系统 {version}\n\n文档版本 {version} · {today}\n" + draft[new.end():]
        target = folder / (prefix + version + ".md")
        archive = folder.parents[2] / "_archived/产品平台与工具/平台基础框架/设计系统"
        archive.mkdir(parents=True, exist_ok=True)
        save_snapshot(current, archive, previous)
        with tempfile.TemporaryDirectory(dir=folder) as temp:
            candidate = Path(temp) / "draft"
            candidate.write_text(result, encoding="utf-8")
            if target.exists():
                if target.read_bytes() != candidate.read_bytes():
                    sys.exit("目标版本已有不同正文，请核对后重试")
            else:
                os.link(candidate, target)
            save_snapshot(target, archive, result)
            pointer = Path(temp) / "README.md"
            pointer.symlink_to(target.name)
            pointer.replace(folder / "README.md")
            current.unlink()
        print(target.name)
    finally:
        os.close(lock)


if __name__ == "__main__":
    main()
