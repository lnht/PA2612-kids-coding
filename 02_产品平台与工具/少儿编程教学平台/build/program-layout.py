"""V1.4.14 — upgrade only the four shared editors in a verified V1.4.11 site."""
import argparse
import runpy
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[3]
FRAME = ROOT / "02_产品平台与工具/平台基础框架"
HOME = runpy.run_path(str(ROOT / "04_官方课程工程/BP-I03-星光印刷坊/online/build-home.py"))
sha, once = HOME["sha"], HOME["once"]
# Minified aliases from these four locked pages, in order: nameplates, first, next.
LANES = {
    "web/bp-i02.html": ("g", "$", "j"),
    "web/bp-i03.html": ("A", "Q", "et"),
    "web/bp-i04.html": ("T", "K", "de"),
    "web/U1-3.html": ("g", "Mt", "Tt"),
}


def replace_sheet(text, source, start, end, expected):
    # Some courses append newer navigation rules. Preserve those suffixes verbatim.
    def section(css):
        left = css.index(start)
        right = css.index(end, left) + len(end)
        return css[left:right]
    old = section(text)
    if sha(old.encode()) != expected:
        raise ValueError(source)
    return once(text, old, section((FRAME / source).read_text()))


def editor(name, data):
    if name == HOME["ENTRY"]:
        data = HOME["adapt"](data)
    text = replace_sheet(data.decode(), "课程框架/green-course.css",
                         "/* Green course shell extracted",
                         ".lesson-green.green-single-course .topbar-with-mission .wordmark { display: none; }\n}",
                         "d747acf7e5b23b9d5847c5b8a2f8af13e18fb9abc0e784a657d66de063dbb336")
    text = replace_sheet(text, "积木引擎/compact-editor.css",
                         ".lesson-compact-editor { --editor-tool-face-inset:",
                         "border-radius: 12px; background: #273c4e; color: white; font: inherit;\n}",
                         "dd2d51feff32f5d396aae526e7e45b742b22aca988ce263be6d81e12794c316d")
    # The signed-in header includes a nickname the offline editor does not have.
    if name in {"web/bp-i02.html", "web/U1-3.html"}:
        text = once(text, "</head>", """<style>
@media (min-width:761px) and (max-width:839px) {
  .lesson-green:has(.program-footer) #topbar button.pa-account span {
    max-width: min(13ch, 100vw - 704px);
  }
}
@media (min-width:840px) and (max-width:940px) {
  .lesson-green:has(.program-footer) #topbar button.pa-account span {
    max-width: min(13ch, 100vw - 798px);
  }
}
</style></head>""")
    labels, first, second = LANES[name]
    return once(text, f"={second}.left-{first}.left;if(",
                f"=({first}.right+{second}.left)/2-{labels}.getBoundingClientRect().left;if(").encode()


def build(base, dest):
    manifest = (base / "SHA256SUMS").read_bytes()
    if sha(manifest) != HOME["MANIFEST"] or base.resolve() in dest.resolve().parents:
        raise ValueError("请使用完整的 V1.4.11 基线和独立空目录")
    archive = Path(str(dest) + ".zip")
    if archive.exists():
        raise FileExistsError(archive)
    dest.mkdir(parents=True, exist_ok=False)
    files = {}
    changed = set()
    for row in manifest.decode().splitlines():
        expected, name = row.split("  ", 1)
        data = (base / name).read_bytes()
        if sha(data) != expected:
            raise ValueError(name)
        if name in LANES:
            data = editor(name, data)
        target = dest / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        files[name] = sha(data)
        if expected != files[name]:
            changed.add(name)
    if changed != LANES.keys():
        raise ValueError(changed)
    (dest / "SHA256SUMS").write_text("".join(f"{h}  {n}\n" for n, h in files.items()))
    with ZipFile(archive, "x") as z:
        for name in [*files, "SHA256SUMS"]:
            entry = ZipInfo(dest.name + "/" + name, (2026, 12, 21, 0, 0, 0))
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, (dest / name).read_bytes(), compress_type=ZIP_DEFLATED)
    print(sha(archive.read_bytes()), archive)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(args.source, args.output)
