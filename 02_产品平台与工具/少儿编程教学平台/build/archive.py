"""Pack a reproducible offline course archive or compare it to its delivery directory."""
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

FILES = sorted(("index.html", "U1-1.html", "U1-2.html", "U1-3.html", "design-system.html",
                "manifest.json", "favicon.svg", "licenses/Blockly/LICENSE", "候选说明.md"))


def main(action, folder):
    disk = {p.relative_to(folder).as_posix() for p in folder.rglob("*") if p.is_file()}
    if disk != set(FILES):
        raise ValueError(f"目录缺件 {sorted(set(FILES) - disk)}，额外文件 {sorted(disk - set(FILES))}")
    members = [f"{folder.name}/{name}" for name in FILES]
    archive = folder.with_name(folder.name + ".zip")
    if action == "pack":
        with ZipFile(archive, "x") as z:
            for name, member in zip(FILES, members):
                z.writestr(ZipInfo(member), (folder / name).read_bytes(), compress_type=ZIP_DEFLATED)
    elif action == "check":
        with ZipFile(archive) as z:
            if sorted(z.namelist()) != members:
                raise ValueError(f"ZIP 成员不匹配：{z.namelist()}")
            for name, member in zip(FILES, members):
                if z.read(member) != (folder / name).read_bytes():
                    raise ValueError(f"ZIP 与目录内容不同：{name}")
    else:
        raise ValueError(action)


if __name__ == "__main__":
    main(sys.argv[1], Path(sys.argv[2]))
