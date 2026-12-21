"""Create a checked online course ZIP from a trusted, already assembled local site."""
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

TEST = Path(__file__).resolve().parents[1] / 'tests/course-ui.cjs'


def deliver(source, output, courses):
    source = source.resolve(strict=True)
    if output.exists() or output.suffix != '.zip' or source in output.resolve().parents:
        raise ValueError('请指定应用目录之外的新 ZIP 文件')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        # Only copy manifest members. Never use a running server or its datastore.
        app = Path(tmp) / source.name
        app.mkdir()
        manifest = (source / 'SHA256SUMS').read_bytes()
        files = {'SHA256SUMS': sha256(manifest).hexdigest()}
        (app / 'SHA256SUMS').write_bytes(manifest)
        for line in manifest.decode().splitlines():
            digest, name = line.split('  ', 1)
            path = source / name
            if (name in files or not path.resolve().is_relative_to(source) or
                    path.is_symlink() or Path(name).as_posix() != name or
                    '..' in Path(name).parts or Path(name).is_absolute()):
                raise ValueError(name)
            data = path.read_bytes()
            if sha256(data).hexdigest() != digest:
                raise ValueError('应用摘要不符 ' + name)
            files[name] = digest
            dest = app / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        catalog = json.loads((app / 'catalog.json').read_bytes())
        selected = {arg.split(':')[0]: arg for arg in courses}
        if len(selected) != len(courses) or not selected.keys() <= catalog.keys():
            raise ValueError('课程 ID 重复或不在应用中')
        frozen = json.loads(Path(__file__).with_name('ui-baseline-V1.4.14.json').read_text())['online']
        for key, item in catalog.items():
            entry = 'web/' + item['entry']
            if entry not in files:
                raise ValueError(entry)
            if files[entry] != frozen.get(key):
                selected.setdefault(key, key)
        if not selected:
            raise ValueError('未指定需验收的课程')
        subprocess.run(['node', str(TEST), str(app), *selected.values()], check=True)
        stage = Path(tmp) / 'verified.zip'
        with ZipFile(stage, 'x') as archive:
            for name, digest in files.items():
                data = (app / name).read_bytes()
                if sha256(data).hexdigest() != digest:
                    raise ValueError('验收后文件变化 ' + name)
                item = ZipInfo(app.name + '/' + name)
                item.external_attr = 0o100644 << 16
                archive.writestr(item, data, compress_type=ZIP_DEFLATED)
        with ZipFile(stage) as archive:
            for name, digest in files.items():
                if sha256(archive.read(app.name + '/' + name)).hexdigest() != digest:
                    raise ValueError('压缩包复核失败 ' + name)
        os.link(stage, output)
    print('PASS', sha256(output.read_bytes()).hexdigest(), output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('courses', nargs='+', help='课程ID[:代表关ID[:另一关ID]]')
    args = parser.parse_args()
    deliver(args.source, args.output, args.courses)
