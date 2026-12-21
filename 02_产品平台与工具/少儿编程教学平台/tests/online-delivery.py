"""Exercise the ordinary online assembler with a trusted, verified local site."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

BUILD = Path(__file__).resolve().parents[1] / 'build'
delivery = runpy.run_path(str(BUILD / 'deliver-course.py'))
verify_release = delivery['verify_release']


def require(ok, reason):
    if not ok:
        raise AssertionError(reason)


def assemble(source, dest, *options, error=None, expected_course=None):
    result = subprocess.run([sys.executable, '-B', str(BUILD / 'loading.py'), str(dest),
                             '--source', str(source), *options],
                            text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    archive = dest.with_suffix('.zip')
    receipt = dest.with_suffix('.zip.check.json')
    if error or '--inspect' in options:
        require(not archive.exists() and not receipt.exists(), '未通过检查却留下交付物')
    if error:
        require(result.returncode and error in result.stdout, result.stdout[-6800:])
        if expected_course:
            require('CHECK ' + expected_course in result.stdout.splitlines(), result.stdout[-6800:])
        print('PASS 拦截', expected_course or 'bp-i03', error, flush=True)
    else:
        require(not result.returncode, result.stdout[-6800:])
    return archive, receipt


def broken(source, tmp):
    # Copy manifest members only. Do not modify the source or copy any runtime data.
    site = tmp / 'fixture'
    lines = (source / 'SHA256SUMS').read_text().splitlines()
    entry = 'web/bp-i03.html'
    for line in lines:
        digest, name = line.split('  ', 1)
        require(not Path(name).is_absolute() and '..' not in Path(name).parts, name)
        require(sha256((source / name).read_bytes()).hexdigest() == digest, name)
        (site / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / name, site / name)
    original = (site / entry).read_text()
    for label, css, reason in (
        ('no-home', '.platform-home{display:none!important}', '顶栏 task'),
        ('no-frame', '.editor-head::after{border-bottom:0!important}', '我的程序外框缺失'),
    ):
        data = original.replace('</head>', '<style>' + css + '</style></head>', 1).encode()
        (site / entry).write_bytes(data)
        (site / 'SHA256SUMS').write_text(''.join(
            (sha256(data).hexdigest() + '  ' + entry if line.endswith('  ' + entry) else line)
            + '\n' for line in lines))
        assemble(site, tmp / label, error=reason)


    # Register a synthetic lesson only in the disposable site. The existing
    # course remains valid, so the new layout failure must be discovered by ID.
    (site / entry).write_text(original)
    catalog = json.loads((site / 'catalog.json').read_bytes())
    probe = next(f'bp-i{i:02d}' for i in range(5, 100) if f'bp-i{i:02d}' not in catalog)
    for filename in ('catalog.json', 'design.json'):
        target = site / filename
        data = json.loads(target.read_bytes())
        clone = json.loads(json.dumps(data['bp-i03']).replace('bp-i03', probe))
        target.write_text(json.dumps({probe: clone, **data}, ensure_ascii=False))
    home = site / 'web/index.html'
    text = home.read_text()
    start = text.index('{"name":"星光印刷坊"')
    _, length = json.JSONDecoder().raw_decode(text[start:])
    tile = text[start:start + length].replace('bp-i03', probe)
    home.write_text(text[:start] + tile + ',' + text[start:])
    page = site / 'web' / (probe + '.html')
    page.write_text(original.replace('bp-i03', probe).replace(
        '</head>', '<style>#btnRun{position:fixed!important;left:-2000px!important}</style></head>', 1))
    runpy.run_path(str(BUILD / 'loading.py'))['digest'](site)
    assemble(site, tmp / 'displaced', error='运行按钮缺失、被遮挡或超出运行栏', expected_course=probe)

    # Selection must also include a new ID with identical bytes, even when a
    # developer explicitly names a different course.
    page.write_text(original)
    files = {line.split('  ', 1)[1]: line[:64] for line in lines}
    files['web/' + page.name] = files[entry]
    files['web/bp-i02.html'] = sha256(b'changed').hexdigest()
    for requested in ([], ['bp-i03:first']):
        specs = delivery['select_courses'](site, files, requested)
        require({probe, 'bp-i02', *requested} <= set(specs), specs)
    print('PASS 自动选中新课和改动课', flush=True)


def positive(source, tmp):
    dest = tmp / 'good'
    archive, receipt = assemble(source, dest)
    record = json.loads(receipt.read_bytes())
    checks = record['passed']
    require(checks['course-loading'] and checks['course-sample'] and
            'bp-i03' in checks['course-ui'], checks)
    mount = runpy.run_path(str(BUILD / 'loading.py'))['mount']
    server = (dest / 'server.cjs').read_text()
    require(mount(server) == server, '重复挂载发生变化')
    try:
        mount(server.replace('assets.set(url,null);', ''))
    except ValueError:
        pass
    else:
        raise AssertionError('加载模块挂载不完整')
    manifest = (dest / 'SHA256SUMS').read_bytes()
    files = {'SHA256SUMS': sha256(manifest).hexdigest()}
    for line in manifest.decode().splitlines():
        digest, name = line.split('  ', 1)
        files[name] = digest
    verify_release(archive, receipt, dest.name, files, checks)
    with ZipFile(archive) as z:
        require(z.read('good/web/U1-2.html') == (source / 'web/U1-2.html').read_bytes(),
                '厨房页面变化')
    print('PASS 正常包', checks, flush=True)
    for file in (receipt, archive):
        original = file.read_bytes()
        if file == receipt:
            file.write_text(json.dumps({**record, 'passed': {}}))
        else:
            file.write_bytes(original + b'changed')
        try:
            verify_release(archive, receipt, dest.name, files, checks)
        except ValueError as exc:
            require('交付检查记录' in str(exc), str(exc))
        else:
            raise AssertionError('被改动的交付物通过了复核')
        file.write_bytes(original)
        print('PASS 拦截改动', file.name, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        assemble(args.source, tmp / 'inspect', '--inspect')
        broken(args.source, tmp)
        positive(args.source, tmp)
