"""Apply the parent notice palette, on a verified site release."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import argparse

platform = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output',type=Path)
parser.add_argument('--release',choices=['1.4.7','1.4.9'],default='1.4.7')
args = parser.parse_args()
previous, expected = {
    '1.4.7': ('1.4.6','ca4eda251142753d36a3338748b6428f11fe872e57deb6963fcfcdabc5e7dfa1'),
    '1.4.9': ('1.4.8','6f8b8321539cb5e5bba4c6e8034485876364dca0a5783b6cbd54bb26871d24bd')
}[args.release]
base = platform / f'dist/V{previous}/PA2612-online-V{previous}'
target = args.output.resolve() / f'PA2612-online-V{args.release}'
tokens = platform.parent / '平台基础框架/设计系统/parent-notice.css'
styles = platform / 'online/v1.4.7/parent-notice.css'


def checked(file, expected):
    data = file.read_bytes()
    if file.is_symlink() or sha256(data).hexdigest() != expected:
        raise ValueError(file)
    return data


manifest = checked(base / 'SHA256SUMS', expected)
files = {}
for line in manifest.decode().splitlines():
    digest, name = line.split('  ', 1)
    files[name] = checked(base / name, digest)
files['family.css'] += b'\n' + tokens.read_bytes() + styles.read_bytes()
if sha256(files['family.css']).hexdigest() != '3fc1f0a151ca5ad09ae59b2dff40f4c28891b199b33368b374b8baeacf0f851d':
    raise ValueError('提醒样式与已接受的 V1.4.7 不一致')
files['SHA256SUMS'] = ''.join(f'{sha256(data).hexdigest()}  {name}\n'
                              for name, data in sorted(files.items())).encode()
target.mkdir(parents=True)
archive = Path(str(target)+'.zip')
with ZipFile(archive, 'x') as bundle:
    for name, data in sorted(files.items()):
        file = target / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)
        info = ZipInfo(target.name+'/'+name, (2026,12,20,0,0,0))
        info.external_attr = 0o100644 << 16
        bundle.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=6)
print('manifest', sha256(files['SHA256SUMS']).hexdigest(), 'zip', sha256(archive.read_bytes()).hexdigest())
