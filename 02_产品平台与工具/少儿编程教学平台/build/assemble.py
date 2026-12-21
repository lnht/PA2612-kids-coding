"""Assemble pinned local course deliveries. Requires Python 3.9+."""
import argparse
import hashlib
import json
import os
import re
import subprocess
import tempfile
import unicodedata
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

BUNDLE = '少儿编程教学平台'
VERSION = 'V0.6.0'
RECEIPT = 'courses.lock.json'
HISTORY = '装配历史.json'
HEX = re.compile('[0-9a-f]{64}')


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return (json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + '\n').encode()


def relative(name):
    require(isinstance(name, str) and name and all(x not in ('', '.', '..') for x in name.split('/'))
            and not any(c in name for c in '\\:#?%') and all(ord(c) >= 32 for c in name),
            f'无效相对路径 {name!r}')
    return name


def local(root, name):
    p = (root / relative(name)).resolve()
    require(p.is_relative_to(root.resolve()), f'路径超出交付目录 {name}')
    return p


def read(root, name, digest):
    p = local(root, name)
    require(p.is_file(), f'缺少文件 {name}')
    data = p.read_bytes()
    require(isinstance(digest, str) and HEX.fullmatch(digest) and sha(data) == digest, f'摘要不符 {name}')
    return data


def validate_progress(p):
    require(isinstance(p, dict), '存档说明应为对象')
    require(all(isinstance(p.get(k), str) and p[k] for k in ('key', 'format')), '缺少存档键或格式')
    require(type(p.get('total')) is int and p['total'] > 0, '星数上限无效')
    reader = p.get('reader')
    require(reader in ('indexes', 'levels', 'stars'), f'未知进度读取方式 {reader}')
    if reader == 'indexes':
        return
    awards = p['awards']
    require(isinstance(awards, dict) and all(type(v) is int and v > 0 for v in awards.values())
            and sum(awards.values()) == p['total'], '逐关奖励与总星数不符')
    aliases = p.get('aliases', {})
    require(isinstance(aliases, dict), '关卡别名应为对象')
    used = set(awards)
    for key, values in aliases.items():
        require(key in awards and isinstance(values, list), '未知关卡别名')
        for old in values:
            require(isinstance(old, str) and old and old not in used, '关卡别名冲突')
            used.add(old)


def collect(catalog_file, previous):
    catalog = json.loads(catalog_file.read_bytes())
    require(isinstance(catalog, dict) and type(catalog.get('schema')) is int and catalog['schema'] == 1,
            '目录清单格式不支持')
    require(isinstance(catalog.get('shell'), dict) and isinstance(catalog.get('courses'), list),
            '平台壳应为文件表，课程应为数组')
    root = catalog_file.parent
    shell = catalog['shell']
    files = {name: read(root, 'shell/' + relative(name), digest) for name, digest in shell.items()}
    template = files.pop('home-template.html').decode()
    require({'manifest.json','design-system.html','favicon.svg','licenses/Blockly/LICENSE'} <= files.keys(), '平台壳缺件')
    files['候选说明.md'] = '解压后打开 index.html。课程版本和文件摘要见 courses.lock.json。\n'.encode()
    files['index.html'] = files[RECEIPT] = b''
    known = dict(previous)
    active = {}
    cards = []
    paths = set()

    def claim(name):
        key = unicodedata.normalize('NFC', relative(name)).casefold()
        require(all(key != p and not key.startswith(p + '/') and not p.startswith(key + '/') for p in paths),
                f'输出路径冲突 {name}')
        paths.add(key)

    for name in files:
        claim(name)
    for pin in catalog['courses']:
        require(isinstance(pin, dict) and isinstance(pin.get('id'), str), '目录条目缺少课程 ID')
        course_id = pin['id']
        try:
            require(re.fullmatch('[a-z][a-z0-9-]*', course_id) and course_id not in active, '重复或无效课程 ID')
            descriptor = local(root, pin['manifest'])
            course = json.loads(read(root, pin['manifest'], pin['sha256']))
            require(isinstance(course, dict) and all(type(course.get(k)) is int and course[k] == 1
                    for k in ('schema', 'platform')), '接入格式或平台版本不支持')
            require(isinstance(course.get('files'), dict), 'files 应为路径到摘要的文件表')
            require(isinstance(course.get('licenses'), list), 'licenses 应为文件路径数组')
            require(course['id'] == course_id and course['version'] == pin['version'], '课程或版本与锁定值不符')
            require(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[a-zA-Z0-9.-]+)?', course['version']), '课程版本无效')
            mount = pin['mount']
            require(isinstance(mount, str), '挂载路径应为字符串')
            prefix = relative(mount) + '/' if mount else ''
            entry = prefix + relative(course['entry'])
            require(course['entry'].endswith('.html') and course['entry'] in course['files'], '入口未列入文件清单')
            for license_path in course['licenses']:
                relative(license_path)
                require(license_path in course['files'] or (not mount and license_path in shell), f'缺少许可 {license_path}')
            p = course['progress']
            validate_progress(p)
            identity = {'entry': entry, 'progress': p}
            if course_id in previous:
                old = previous[course_id]
                require(old['identity'] == identity, '入口或存档约定不兼容，缺少双向兼容依据')
                require(old['version'] != course['version'] or old['manifestSha256'] == pin['sha256'],
                        '同一版本的清单摘要变化')
            for other, info in known.items():
                if other != course_id:
                    require(info['identity']['progress']['key'] != p['key'], f'存档键与 {other} 冲突')
                    require(info['identity']['entry'].casefold() != entry.casefold(), f'输出路径与 {other} 冲突')
            for name, digest in course['files'].items():
                dest = prefix + relative(name)
                claim(dest)
                files[dest] = read(descriptor.parent, name, digest)
            card = course['card']
            require(isinstance(card, dict), '课程卡片应为对象')
            require(type(course.get('levelLink', False)) is bool, 'levelLink 应为布尔值')
            require(isinstance(card['name'], str) and card['name'].strip(), '缺少显示名称')
            require(card['icon'] in ('car','pot','flag','star','puzzle'), '图标不支持')
            cards.append(dict(card, file=entry, progress=p, levelLink=bool(course.get('levelLink'))))
            active[course_id] = course['version']
            known[course_id] = dict(identity=identity, version=course['version'], manifestSha256=pin['sha256'])
        except (ValueError, KeyError, TypeError, OSError) as error:
            raise ValueError(f'{course_id}：{error}') from error

    require(template.count('__COURSE_CARDS__') == 1, '首页缺少唯一清单入口')
    js = json.dumps(cards, ensure_ascii=True).replace('<', r'\u003c')
    files['index.html'] = template.replace('__PLATFORM_VERSION__', VERSION).replace('__COURSE_CARDS__', js).replace(
        '<!--CANDIDATE_LINK-->', ' · 本地候选 · <a href="design-system.html">组件样板</a>').encode()
    manifest = json.loads(files['manifest.json'])
    manifest['description'] = '少儿编程课程入口 · ' + '、'.join(c['name'] for c in cards)
    files['manifest.json'] = encode(manifest)
    files[RECEIPT] = encode({'active': active, 'identities': {k:known[k] for k in active}, 'files': {
        name: sha(data) for name,data in files.items() if name != RECEIPT}})
    return files, known


def check(output):
    directory = output / BUNDLE
    receipt = json.loads((directory / RECEIPT).read_bytes())
    expected = set(receipt['files']) | {RECEIPT}
    require(expected == {p.relative_to(directory).as_posix() for p in directory.rglob('*') if p.is_file()}, '目录成员不匹配')
    with ZipFile(output / (BUNDLE + '.zip')) as archive:
        require(sorted(archive.namelist()) == sorted(BUNDLE + '/' + n for n in expected), 'ZIP 成员不匹配')
        for name in expected:
            data = local(directory, name).read_bytes()
            require(name == RECEIPT or sha(data) == receipt['files'][name], f'交付摘要不符 {name}')
            require(data == archive.read(BUNDLE + '/' + name), f'ZIP 与目录不同 {name}')
    history = json.loads((output / HISTORY).read_bytes())
    for course_id, info in receipt['identities'].items():
        require(history.get(course_id) == info, f'装配历史与候选不同 {course_id}')
    return history


def verify_editors(folder, files):
    # The manifest contract here is platform=1. Standalone previews never enter it.
    # Existing frozen files keep their original UI. Any new ID or rebuilt page is checked.
    frozen = json.loads(Path(__file__).with_name('ui-baseline-V1.4.14.json').read_text())['offline']
    tool = Path(__file__).resolve().parents[2] / '平台基础框架/构建与验证/test-course-ui.cjs'
    identities = json.loads(files[RECEIPT])['identities']
    for course_id, info in identities.items():
        name = info['identity']['entry']
        page = files[name]
        if sha(page) in frozen.get(course_id, []):
            continue
        args = ['node', str(tool), str(folder / name), str(folder / 'index.html')]
        if subprocess.run(args).returncode:
            raise ValueError(f'{course_id} 的首页导航或编程页检查失败，未交付')


def build(catalog, output, previous):
    known = check(previous) if previous else {}
    files, history = collect(catalog, known)
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        stage = Path(tmp) / 'ready'
        folder = stage / BUNDLE
        folder.mkdir(parents=True)
        with ZipFile(stage / (BUNDLE + '.zip'), 'x') as archive:
            for name, data in sorted(files.items()):
                p = folder / name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_bytes(data)
                archive.writestr(ZipInfo(BUNDLE + '/' + name), data, compress_type=ZIP_DEFLATED)
        (stage / HISTORY).write_bytes(encode(history))
        check(stage)
        verify_editors(folder, files)
        try:
            if output.exists():
                compare(stage, output)
            else:
                os.rename(stage, output)
        except OSError:
            if not output.exists():
                raise
            compare(stage, output)
    print(sha((output / (BUNDLE + '.zip')).read_bytes()), output / (BUNDLE + '.zip'))


def compare(stage, output):
    check(output)
    name = BUNDLE + '.zip'
    require(all((stage / f).read_bytes() == (output / f).read_bytes() for f in (name, HISTORY)),
            '目标已有不同候选，请另选新目录')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('catalog', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('--previous', type=Path, help='升级、移除、重新装入或回退时指定当前完整候选')
    args = parser.parse_args()
    try:
        build(args.catalog.resolve(), args.output.resolve(), args.previous)
    except (ValueError, KeyError, TypeError, OSError) as exc:
        parser.exit(1, f'装配失败：{exc}\n')
