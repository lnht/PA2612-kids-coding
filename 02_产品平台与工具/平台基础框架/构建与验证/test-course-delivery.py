"""Build the sample in isolation. Reject regressions even with valid checksums."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

FRAME = Path(__file__).resolve().parents[1]
ASSEMBLE = FRAME.parent / "少儿编程教学平台/build/assemble.py"
SOURCE = FRAME / "接入样板/机器人快递站/src/app.js"


def put(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    data = (value if isinstance(value, str) else json.dumps(value)).encode()
    path.write_bytes(data)
    return hashlib.sha256(data).hexdigest()


def test(root):
    shell = {key: put(root / 'shell' / key, data) for key, data in {
        'home-template.html': '<h1>平台首页</h1><script>const cards=__COURSE_CARDS__</script>',
        'manifest.json': {}, 'design-system.html': '<h1>组件</h1>',
        'favicon.svg': '<svg/>', 'licenses/Blockly/LICENSE': 'test',
    }.items()}
    script = """const {buildGreenLessonHtml}=require(process.argv[1]);
    buildGreenLessonHtml({entryPoint:process.argv[2],title:'机器人快递站',platform:true})
      .then(html=>require('fs').writeFileSync(process.argv[3],html))"""
    entry = root / 'parcel.html'
    subprocess.run(['node', '-e', script, str(FRAME / '构建与验证/build.cjs'), str(SOURCE), str(entry)], check=True)
    original = entry.read_text()
    for case, style, reason in [
        ('ok', '', None),
        ('home', '.platform-home {display:none!important}', '顶栏'),
        ('frame', '.editor-head::after {border-bottom:0!important}', '我的程序外框'),
        ('duplicate', '', '顶栏'),
        ('covered', '.platform-home {pointer-events:none!important}', '顶栏'),
        ('buttons', '#btnRun {display:none!important}', '运行按钮'),
    ]:
        page = original.replace('</head>', '<style>' + style + '</style></head>')
        if case == 'duplicate':
            page = page.replace('<body>', '<body><a href="index.html">首页</a>')
        course = {'id':'parcel', 'schema':1, 'platform':1, 'version':'1.0.0',
                  'entry':entry.name, 'licenses':[], 'files':{entry.name:put(entry,page)},
                  'card':{'name':'机器人快递站','icon':'puzzle'},
                  'progress':{'key':'parcel.v1','format':'map','total':3,'reader':'stars',
                              'awards':{'next-door':1,'far-desk':2}}}
        pin = {'id':'parcel','version':'1.0.0','mount':'','manifest':'course.json',
               'sha256':put(root/'course.json',course)}
        put(root/'catalog.json', {'schema':1,'shell':shell,'courses':[pin]})
        dest = root / case
        result = subprocess.run(['python3',str(ASSEMBLE),str(root/'catalog.json'),str(dest)],
                                text=True, capture_output=True)
        if reason:
            assert result.returncode and not dest.exists() and reason in result.stderr, result.stderr
        else:
            assert not result.returncode and (dest/'少儿编程教学平台.zip').is_file(), result.stderr
        print('PASS', case, flush=True)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as temp:
        test(Path(temp))
