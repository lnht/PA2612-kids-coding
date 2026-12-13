"""准备锁定的课程交付输入，输出目录须为空或尚未创建。"""
import argparse
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
PLATFORM = ROOT / '02_产品平台与工具/少儿编程教学平台'
NIGHT = ROOT / '03_平台开发工程/docs/v0.5.0/夜班邮局-离线试验-V0.1.1'


def prepare(work, official):
    work.mkdir(parents=True, exist_ok=True)
    if any(work.iterdir()):
        raise ValueError(f'输入准备目录非空：{work}')
    path = HERE / 'catalog-V0.6.0.json'
    catalog = json.loads(path.read_bytes())
    for name in catalog['shell']:
        src = PLATFORM / 'src/index.html' if name == 'home-template.html' else official / name
        dst = work / 'shell' / name
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
    for pin in catalog['courses']:
        dst = work / pin['manifest']
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(HERE / 'manifests' / (pin['id'] + '-V' + pin['version'] + '.json'), dst)
        source = NIGHT if pin['id'] == 'night-post' else official
        for name in json.loads(dst.read_bytes())['files']:
            target = dst.parent / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source / name, target)
    shutil.copyfile(path, work / 'catalog.json')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('input', type=Path)
    ap.add_argument('--official', type=Path, help='复用已按 V0.4.1 构建的三课成品目录')
    args = ap.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        official = args.official
        if official is None:
            dest = Path(tmp) / 'C'
            subprocess.run(['node', PLATFORM / 'build/offline.cjs', dest], check=True)
            official = dest / '少儿编程平台_V0.4.1'
        prepare(args.input, official)
