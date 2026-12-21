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


def check_program_demo(entry, data):
    # Standard developer control and the unmarked button in legacy band bundles.
    text = data.decode('utf-8')
    if ('data-pa-program-demo' in text or '__PA_PROGRAM_DEMO__' in text or
            ('id="demo"' in text and ('载入示范' in text or
                                    r'\u8f7d\u5165\u793a\u8303' in text.lower()))):
        raise ValueError(entry + ' 含开发用载入示范，请从源码使用在线构建入口生成')


def select_courses(app, files, courses):
    catalog = json.loads((app / 'catalog.json').read_bytes())
    selected = {arg.split(':')[0]: arg for arg in courses}
    if len(selected) != len(courses) or not selected.keys() <= catalog.keys():
        raise ValueError('课程 ID 重复或不在应用中')
    frozen = json.loads(Path(__file__).with_name('ui-baseline-V1.4.14.json').read_text())['online']
    for key, item in catalog.items():
        entry = 'web/' + item['entry']
        if entry not in files:
            raise ValueError(entry)
        check_program_demo(entry, (app / entry).read_bytes())
        if files[entry] != frozen.get(key):
            selected.setdefault(key, key)
    # Always exercise the common UI on the reference lesson, even on a
    # loader-only change. Explicit IDs can add checks, never remove them.
    if 'bp-i03' in catalog:
        selected.setdefault('bp-i03', 'bp-i03')
    if not selected:
        raise ValueError('没有可验收的课程')
    return list(selected.values())


def check_browser(script, app, *courses):
    result = subprocess.run(['node', str(TEST.with_name(script)), str(app), *courses],
                            stdout=subprocess.PIPE, text=True)
    print(result.stdout, end='', flush=True)
    result.check_returncode()
    return result.stdout.splitlines()


def verify_release(archive, receipt, root, files, checks):
    """Reopen the actual ZIP and receipt before either becomes a deliverable."""
    report = json.loads(receipt.read_bytes())
    if report != {
        'version': 1, 'zip_sha256': sha256(archive.read_bytes()).hexdigest(),
        'manifest_sha256': files['SHA256SUMS'], 'passed': checks,
    } or not checks.get('course-ui'):
        raise ValueError('交付检查记录与压缩包不符')
    with ZipFile(archive) as z:
        if z.namelist() != [root + '/' + name for name in files]:
            raise ValueError('压缩包文件列表不符')
        for name, digest in files.items():
            if sha256(z.read(root + '/' + name)).hexdigest() != digest:
                raise ValueError('压缩包复核失败 ' + name)


def deliver(source, output, courses):
    source = source.resolve(strict=True)
    receipt = output.with_suffix('.zip.check.json')
    if receipt.exists() or output.exists() or output.suffix != '.zip' or source in output.resolve().parents:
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
        specs = select_courses(app, files, courses)
        lines = check_browser('course-ui.cjs', app, *specs)
        completed = [json.loads(line.removeprefix('UI_VERIFIED ')) for line in lines if line.startswith('UI_VERIFIED ')]
        if completed != [specs]:
            raise ValueError('课程界面检查未完整执行')
        checks = {'course-ui': specs}
        if 'loading.cjs' in files or 'loading-report.json' in files:
            for suite in ('course-sample', 'course-loading'):
                lines = check_browser(suite + '.cjs', app)
                if 'SUITE_VERIFIED ' + suite not in lines:
                    raise ValueError(suite + ' 未完成')
                checks[suite] = True
        stage = Path(tmp) / 'verified.zip'
        with ZipFile(stage, 'x') as archive:
            for name, digest in files.items():
                data = (app / name).read_bytes()
                if sha256(data).hexdigest() != digest:
                    raise ValueError('验收后文件变化 ' + name)
                item = ZipInfo(app.name + '/' + name)
                item.external_attr = 0o100644 << 16
                archive.writestr(item, data, compress_type=ZIP_DEFLATED)
        record = Path(tmp) / 'checks.json'
        record.write_text(json.dumps({
            'version': 1, 'zip_sha256': sha256(stage.read_bytes()).hexdigest(),
            'manifest_sha256': files['SHA256SUMS'], 'passed': checks,
        }, indent=2) + '\n')
        verify_release(stage, record, app.name, files, checks)
        os.link(record, receipt)
        try:
            os.link(stage, output)
        except OSError:
            receipt.unlink()
            raise
    print('PASS', sha256(output.read_bytes()).hexdigest(), output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('courses', nargs='*', help='课程ID[:代表关ID[:另一关ID]]')
    args = parser.parse_args()
    deliver(args.source, args.output, args.courses)
