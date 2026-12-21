"""Apply platform delivery to a verified family site. Archive only after browser acceptance."""

import json, hashlib, subprocess, shutil, argparse
from pathlib import Path
import sys

platform = Path(__file__).resolve().parents[1]
module = platform / "online/v1.4.12"
baseline = platform / "dist/V1.4.15/PA2612-online-V1.4.15"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def ensure(ok, reason):
    if not ok:
        raise ValueError(reason)


def once(s, old, new):
    ensure(s.count(old) == 1, "Missing or ambiguous mount " + old)
    return s.replace(old, new)


def mount(raw):
    markers = (
        ("const oldPress =",
         """const delivery=require('./loading.cjs').compile(catalog,assets,require('./loading.json'));
for(const url of delivery.resources.keys()) assets.set(url,null);
const oldPress ="""),
        ("const course = bandFiles.has(url) ?",
         "const course = delivery.resources.get(url)?.id || (bandFiles.has(url) ?"),
        ("'/' + catalog[c].entry === url);", "'/' + catalog[c].entry === url));"),
        ("      return send(200, previous ? oldPress",
         """      if(!previous && (delivery.pages.has(url)||delivery.resources.has(url)))
        return delivery.sendAsset(req,url,send);
      return send(200, previous ? oldPress"""),
    )
    if "require('./loading.cjs')" not in raw:
        for old, new in markers:
            raw = once(raw, old, new)
    ensure(all(raw.count(new) == 1 for _, new in markers), "unexpected delivery mount")
    ensure(
        raw.index("if (course && !ops.visible")
        < raw.index("return delivery.sendAsset"),
        "course permission order",
    )
    return raw


def command(*args, cwd=None):
    subprocess.run(args, cwd=cwd, check=True)


def digest(app):
    data = "".join(
        sha(p.read_bytes()) + "  " + p.relative_to(app).as_posix() + "\n"
        for p in sorted(app.rglob("*"))
        if p.is_file() and p != app / "SHA256SUMS"
    )
    (app / "SHA256SUMS").write_text(data)


def build(source, target, settings):
    root = target.resolve()
    ensure(
        all(not Path(str(root) + suffix).exists() for suffix in ("", ".zip", ".zip.check.json")),
        "Use a fresh output directory",
    )
    manifest = (source / "SHA256SUMS").read_bytes()
    if source == baseline:
        ensure(
            sha(manifest)
            == "e64f78427cc6c70b77f75a07c9316e41bbdfe110634b5ec30f4346864e86fab1",
            "unexpected release",
        )
    root.mkdir(parents=True)
    for line in manifest.decode().splitlines():
        checksum, rel = line.split("  ", 1)
        p = source / rel
        ensure(
            p.resolve().is_relative_to(source)
            and not Path(rel).is_absolute()
            and ".." not in Path(rel).parts
            and not p.is_symlink(),
            rel,
        )
        data = p.read_bytes()
        ensure(sha(data) == checksum, rel)
        (root / rel).parent.mkdir(parents=True, exist_ok=True)
        (root / rel).write_bytes(data)
    server = root / "server.cjs"
    server.write_text(mount(server.read_text()))
    for file in ("client.cjs", "loading.cjs", "opening.html", "check.cjs"):
        shutil.copyfile(module / file, root / file)
    config = json.loads((module / "loading.json").read_text())
    if (root / "loading.json").exists():
        config.update(json.loads((root / "loading.json").read_text()))
    if settings:
        config.update(json.loads(settings.read_text()))
    ensure("robot-kitchen" not in config, "Kitchen is excluded")
    (root / "loading.json").write_text(json.dumps(config, indent=2) + "\n")
    command("node", "--check", "server.cjs", cwd=root)
    report = subprocess.check_output(["node", "check.cjs"], cwd=root)
    (root / "loading-report.json").write_bytes(report)
    print(report.decode(), flush=True)
    ensure(
        (root / "web/U1-2.html").read_bytes()
        == (source / "web/U1-2.html").read_bytes(),
        "Kitchen mismatch",
    )
    digest(root)


def release(root):
    # One writer owns the tested snapshot, browser checks and release artifacts.
    command(sys.executable, str(platform / "build/deliver-course.py"),
            str(root), str(root) + ".zip")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("target", type=Path)
    parser.add_argument("--source", type=Path, default=baseline)
    parser.add_argument("--groups", type=Path)
    parser.add_argument(
        "--inspect",
        action="store_true",
        help="Unverified directory only. No release ZIP.",
    )
    args = parser.parse_args()
    build(args.source.resolve(), args.target, args.groups)
    if not args.inspect:
        release(args.target.resolve())
