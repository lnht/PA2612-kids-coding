"""从固定依赖声明生成两份独立 Skill。默认校验输入锁，--lock 用于显式更新锁。"""
import argparse
import hashlib
import json
import os
import re
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
LINK = re.compile(r'(!?)\[([^\]\n]*)\]\(([^)\n]+)\)')
ROLES = ("skill-course-design", "skill-course-dev")


def resolve(spec, skill):
    chosen = {}

    def visit(key, version, chain):
        trace = " → ".join([*chain, key])
        if key in chain:
            raise ValueError("依赖循环：" + trace)
        if key not in spec or spec[key]["version"] != version:
            raise ValueError(f"依赖缺失或版本冲突：{trace} 要求 {version}，可用 {spec.get(key, {}).get('version')}")
        if key in chosen:
            return
        for dep, want in spec[key]["requires"].items():
            visit(dep, want, [*chain, key])
        chosen[key] = spec[key]

    visit(skill, spec[skill]["version"], [])
    return chosen


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + "\n").encode()


def collect(groups):
    sources = {}
    for key, group in groups.items():
        for pattern in group["files"]:
            matches = sorted(p for p in ROOT.glob(pattern) if p.is_file() and not p.name.startswith('.'))
            if not matches:
                raise ValueError(f"{key} 未找到 {pattern}")
            for p in matches:
                if not p.resolve().is_relative_to(ROOT):
                    raise ValueError(f"依赖越界：{p}")
                sources[p] = key
    return sources


def destination(p):
    if p.name == "SKILL.md" or p == HERE / "check.py":
        return Path(p.name)
    if p.parent == HERE and p.name.endswith("-start.md"):
        return Path("README.md")
    if p.name == "LICENSE":
        return Path("licenses/Blockly/LICENSE")
    if p.parent.name == "references":
        return Path("references") / p.name
    return Path("resources") / p.relative_to(ROOT)


def document(p, targets, external):
    source = re.sub(r'<!-- 仓库专用 -->.*?<!-- 仓库专用结束 -->\s*', '', p.read_text(), flags=re.S)
    if p.parent == HERE:
        return source.encode()  # 快速开始已经按打包后的路径书写。
    def link(match):
        image, label, url = match.groups()
        name, sep, fragment = url.partition("#")
        if not name or name.startswith(("<", "http:", "https:", "mailto:")):
            return match[0]
        target = (p.parent / name).resolve()
        dest = targets.get(target)
        if dest is None:
            # 专题文献和历史链接保留来源登记，不创建返回仓库的依赖。
            external.add(name)
            return label + "（项目参考）"
        relative = os.path.relpath(dest, targets[p].parent)
        return f"{image}[{label}]({relative}{sep}{fragment})"
    return LINK.sub(link, source).encode()


def bundle(spec, skill):
    groups = resolve(spec, skill)
    sources = collect(groups)
    common = collect(resolve(spec, "validators"))
    targets = {p: destination(p) for p in sources}
    members, inventory, lock = {}, {}, {}
    for p, key in sorted(sources.items()):
        name = str(targets[p])
        if name in members:
            raise ValueError("包内路径重复：" + name)
        original = p.read_bytes()
        refs = set()
        links = {q: targets[q] for q in common} if p in common else targets
        data = document(p, links, refs) if p.suffix == ".md" else original
        members[name] = data
        src = str(p.relative_to(ROOT))
        lock[src] = digest(original)
        inventory[name] = dict(dependency=key, source=src, source_sha256=lock[src], sha256=digest(data))
        if refs:
            inventory[name]["project_references"] = sorted(refs)
    for name, data in members.items():
        if not name.endswith(".md"):
            continue
        for _, _, target in LINK.findall(data.decode()):
            dest = target.split('#')[0]
            if dest and not dest.startswith(('<', 'http:', 'https:', 'mailto:')):
                if os.path.normpath(os.path.join(os.path.dirname(name),dest)) not in members:
                    raise ValueError(f"包内链接缺件：{name} → {target}")
    members["delivery.json"] = encode(dict(skill=skill, version=groups[skill]["version"],
        dependencies={key:{k:v for k,v in g.items() if k!='files'} for key,g in groups.items()}, files=inventory))
    return members, lock


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("output", type=Path)
    ap.add_argument("--lock", action="store_true")
    args = ap.parse_args()
    spec = json.loads((HERE / "dependencies.json").read_text())
    packages = {skill:bundle(spec, skill) for skill in ROLES}
    lock = {key:value for _, hashes in packages.values() for key,value in hashes.items()}
    lock["dependencies.json"] = digest((HERE / "dependencies.json").read_bytes())
    lockfile = HERE / "dependencies.lock.json"
    if args.lock:
        lockfile.write_bytes(encode(lock))
    else:
        expected = json.loads(lockfile.read_text())
        for name in sorted(lock.keys() | expected.keys()):
            if lock.get(name) != expected.get(name):
                raise ValueError("来源锁不匹配：" + name)
    args.output.mkdir(exist_ok=True, parents=True)
    for skill,(members, _) in packages.items():
        version = spec[skill]["version"]
        target = args.output / f"{skill}-V{version}.zip"
        with tempfile.TemporaryDirectory(dir=args.output) as temp:
            stage = Path(temp) / target.name
            with ZipFile(stage,"w") as archive:
                for name, data in sorted(members.items()):
                    archive.writestr(ZipInfo(skill + "/" + name), data, compress_type=ZIP_DEFLATED)
            if target.exists() and target.read_bytes() != stage.read_bytes():
                raise ValueError(f"已存在不同版本产物，请使用新的输出目录：{target}")
            os.replace(stage, target)
        print(f"{digest(target.read_bytes())}  {target}")


if __name__ == "__main__":
    main()
