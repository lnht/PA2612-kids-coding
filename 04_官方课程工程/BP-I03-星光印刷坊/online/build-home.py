"""Build a local third-lesson navigation candidate from the V1.4.11 online input."""
import argparse
from pathlib import Path

from hashlib import sha256


def sha(data):
    return sha256(data).hexdigest()


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError("课程页标记不唯一或已变化")
    return text.replace(old, new)


ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT / "02_产品平台与工具/少儿编程教学平台/dist/V1.4.11/PA2612-online-V1.4.11"
MANIFEST = "3e822cbbcfaa5d4e26349b9f21f11de431d0949673e4e1106d415592d4e9400d"
ENTRY = "web/bp-i03.html"


def adapt(data):
    # Only this bundled revision uses these aliases. Keep the original store,
    # study hooks, wordmark (ef), and shared Home renderer and image.
    if sha(data) != "ae1827ca9504a58b78ff0ee43983942e3cdf6b0abd134dedc727a554ebffcc25":
        raise ValueError("第三课输入已变化，请复核顶栏接口")
    page = once(
        data.decode(),
        'homeHref:null,level:N',
        'homeHref:null,platformHref:"index.html",'
        'brandWordmark:"data:image/svg+xml;base64,"+ef,linkBrandToMap:!0,level:N',
    )
    # The map no longer needs its separate text link.
    page = once(page, 'KE({id:"bp-i03",courseMap:YE', 'KE({id:"bp-i03",homeHref:null,courseMap:YE')
    # Retire only the old post-render logo replacement, which removes the divider.
    old_logo = (
        'let s=Ye("#topbar a.wordmark");if(s){let f=new Image(208,56);'
        r'f.alt="\u661F\u5149\u5370\u5237\u574A",f.src="data:image/svg+xml;base64,"+ef,'
        r's.classList.add("course-brand"),s.title="\u8FD4\u56DE\u661F\u5149\u5370\u5237\u574A'
        r'\u5173\u5361\u5730\u56FE",s.replaceChildren(f)}'
    )
    page = once(page, old_logo, "")
    css = Path(__file__).with_name("home.css").read_text()
    return once(page, "</head>", "<style>" + css + "</style></head>").encode()


def build(out):
    manifest = (BASE / "SHA256SUMS").read_bytes()
    if sha(manifest) != MANIFEST:
        raise ValueError("自用站基线与 V1.4.11 不符")
    # Copy verified application files only, never a runtime data directory.
    if BASE in out.resolve().parents:
        raise ValueError("请将候选输出到原包以外的新目录")
    out.mkdir(parents=True, exist_ok=False)
    checks = []
    for line in manifest.decode().splitlines():
        expected, name = line.split("  ", 1)
        data = (BASE / name).read_bytes()
        if sha(data) != expected:
            raise ValueError(name)
        if name == ENTRY:
            data = adapt(data)
        dest = out / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        checks.append(f"{sha(data)}  {name}\n")
    (out / "SHA256SUMS").write_text("".join(checks))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    build(parser.parse_args().output)
