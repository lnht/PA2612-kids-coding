"""从独立成品演练增减、替换、回退及错误输入。所有变体仅在新测试目录产生。"""
import argparse
import copy
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

ASSEMBLER = Path(__file__).resolve().parents[3] / '02_产品平台与工具/少儿编程教学平台/build/assemble.py'
NAME = '少儿编程教学平台'


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')


def run(catalog, dest, previous=None, error=None):
    args = [sys.executable, ASSEMBLER, catalog, dest]
    if previous:
        args.extend(['--previous', previous])
    proc = subprocess.run(args, capture_output=True, text=True)
    if error:
        assert proc.returncode and error in proc.stderr, proc.stderr
        print(proc.stderr.strip())
    elif proc.returncode:
        raise ValueError(proc.stderr)
    else:
        print(proc.stdout.strip())


def exercise(source, work):
    inputs = work / 'inputs'
    shutil.copytree(source, inputs)
    catalog_file = inputs / 'catalog.json'
    catalog = json.loads(catalog_file.read_bytes())
    three = dict(catalog, courses=catalog['courses'][:-1])
    three_file = inputs / 'three.json'
    write(three_file, three)
    run(three_file, work / 'three')
    run(catalog_file, work / 'four', work / 'three')
    run(three_file, work / 'removed', work / 'four')
    gone = work / 'removed' / NAME
    assert not (gone / 'courses/night-post').exists()
    assert len(json.loads((gone / 'courses.lock.json').read_bytes())['active']) == 3
    run(catalog_file, work / 'readded', work / 'removed')
    zipname = NAME + '.zip'
    assert digest(work / 'three' / zipname) == digest(work / 'removed' / zipname)
    original = digest(work / 'four' / zipname)
    assert digest(work / 'readded' / zipname) == original

    # 独立开发者交来的兼容修订。正文标题可见，第二关纸页随版更名。
    updated = copy.deepcopy(catalog)
    pin = updated['courses'][-1]
    pin['version'] = '0.1.2-test.1'
    pin['manifest'] = 'packages/post-update/course.json'
    desc = inputs / pin['manifest']
    shutil.copytree((inputs / catalog['courses'][-1]['manifest']).parent, desc.parent)
    value = json.loads(desc.read_bytes())
    value['version'] = pin['version']
    entry = desc.parent / value['entry']
    html = entry.read_text()
    assert '<title>夜班邮局</title>' in html and 'print/moon-desk.html' in html
    entry.write_text(html.replace('<title>夜班邮局</title>', '<title>夜班邮局 · 修订试验</title>')
                     .replace('print/moon-desk.html', 'print/counter.html'))
    old, new = 'print/moon-desk.html', 'print/counter.html'
    (desc.parent / old).rename(desc.parent / new)
    value['files'][new] = value['files'].pop(old)
    value['files'][value['entry']] = digest(entry)
    write(desc, value)
    pin['sha256'] = digest(desc)
    upgrade = inputs / 'upgrade.json'
    write(upgrade, updated)
    run(upgrade, work / 'upgrade', work / 'four')
    after = work / 'upgrade' / NAME
    assert not (after / 'courses/night-post' / old).exists()
    assert (after / 'courses/night-post' / new).is_file()
    for n in ('U1-1.html','U1-2.html','U1-3.html'):
        assert digest(after / n) == digest(work / 'four' / NAME / n)
    run(catalog_file, work / 'rollback', work / 'upgrade')
    assert digest(work / 'rollback' / zipname) == original
    print('PASS 3→4→3→4、替换、回退；三门官方课字节保持，重新加入及回退 ZIP 一致')

    badcat = inputs / 'invalid.json'
    target = work / 'four'
    def reject(obj, expected):
        write(badcat, obj)
        run(badcat, target, target, expected)
        assert digest(target / zipname) == original

    reject(dict(catalog, courses=catalog['courses'] + [catalog['courses'][-1]]), '课程 ID')
    reject(updated, '目标已有不同候选')
    saved = desc.read_bytes()
    for label, edit in [
        ('存档键', lambda c: c['progress'].update(key='car-stars-v1')),
        ('输出路径', lambda c: c.update(entry='U1-1.html', files={'U1-1.html': '0'*64})),
        ('存档约定不兼容', lambda c: c['progress'].update(format='night-post-v2')),
        ('接入格式', lambda c: c.update(platform=99)),
        ('接入格式', lambda c: c.update(schema=True)),
        ('文件表', lambda c: c.update(files=[])),
        ('缺少许可', lambda c: c['files'].pop('licenses/Blockly/LICENSE')),
        ('入口未列入', lambda c: c.update(entry='missing.html')),
        ('缺少文件', lambda c: c['files'].update({'print/absent.html':'0'*64})),
        ('摘要不符', lambda c: c['files'].update({c['entry']:'0'*64})),
    ]:
        case = copy.deepcopy(updated)
        last = case['courses'][-1]
        item = json.loads(saved)
        if label in ('存档键','输出路径'):
            item['id'] = last['id'] = 'another-course'
            if label == '输出路径':
                last['mount'] = ''
                item['progress']['key'] = 'another-key'
        edit(item)
        write(desc, item)
        last['sha256'] = digest(desc)
        reject(case, label)
    desc.write_bytes(saved)
    run(catalog_file, target, target)
    print('PASS 拒收异常输入和覆盖已有不同候选；原目录和 ZIP 通过重验')


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('source', type=Path)
    ap.add_argument('new_test_dir', type=Path)
    args = ap.parse_args()
    exercise(args.source.resolve(), args.new_test_dir.resolve())
