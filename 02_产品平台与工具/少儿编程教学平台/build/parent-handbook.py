"""Build the family handbook upgrade from the verified V1.4.5 site."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json, re, sys

platform = Path(__file__).resolve().parents[1]
baseline = platform / 'dist/V1.4.5/PA2612-online-V1.4.5'
patch = platform / 'online/v1.4.6'
guides = platform.parents[1] / '01_wiki/课程设计'
dest = Path(sys.argv[1]).resolve() / 'PA2612-online-V1.4.6'
sources = [
  ('第1课智能送货车家长宝典-V1.0.0.html','17dab7c298060a2a78b4747f6f35ac7c9179ac5d13abf5cd05f9655cdaea7be9'),
  ('第2课森林劲舞团家长宝典-V1.0.1.html','11869feb6614c7e267233b8560a69b8f73e3dfd9172caba987c1145d015ba172'),
  ('第3课星光印刷坊家长宝典-V1.7.2.html','5228a9a0133bd1b92d8929b6d94d6d7134e562619ea502ac549be2b92d03cc1d'),
  ('第4课怪咖乐队家长宝典-V0.5.0.html','c6d9794c7acd6300556a898c6c2b1a63b0faf62bdce228ab952e589175387f4d'),
]

def digest(data):
    return sha256(data).hexdigest()

def checked(path, expected):
    data = path.read_bytes()
    if digest(data) != expected or path.is_symlink():
        raise ValueError(path)
    return data

manifest = checked(baseline / 'SHA256SUMS', 'bbb170cd2e81f3134903bc63aa086af6c639f07d4d86a598cf6ca29654363323')
files = {}
for line in manifest.decode().splitlines():
    checksum, name = line.split('  ', 1)
    files[name] = checked(baseline / name, checksum)
catalog = json.loads(files['catalog.json'])

def edit(name, old, new, count=1):
    text = files[name].decode()
    if text.count(old) != count:
        raise ValueError((name, old))
    files[name] = text.replace(old, new).encode()

for n, (source, expected) in enumerate(sources, 1):
    course = 'bp-i0' + str(n)
    file = 'family.' + course + '.html'
    text = checked(guides / source, expected).decode()
    if n == 4:
        # Preserve the exact navigation adapter already used by the live band lesson.
        text = text.replace('<nav class="chapters">','<nav class="chapters"><a href="/family.html#bp-i04">‹ 返回家长端</a>')
        if text.encode() != files[file].decode().replace('家长说明','家长宝典').encode():
            raise ValueError('band navigation drift')
    else:
        text = text.replace('<header>', '<header><a class="return-family" href="/family.html#'+course+'">‹ 返回家长端</a>',1)
        text = text.replace('</style>', '.return-family{grid-row:1;grid-column:1/-1;padding-top:6px;font-size:14px;text-decoration:none} @media(min-width:680px){header{row-gap:0}.chapters,#open-toc,header h1{grid-row:2}} </style>',1)
    rows = re.findall(r'<article id="(l\d+)" data-level-id="([^"]+)"', text)
    if rows != [(f'l{i:02}', key) for i,key in enumerate(catalog[course]['awards'],1)]:
        raise ValueError(course)
    if '家长宝典' not in text or '家长说明' in text or '/family.html#'+course not in text:
        raise ValueError(file)
    files[file] = text.encode()

files['playing.cjs'] = (patch/'playing.cjs').read_bytes()
edit('server.cjs',"  'family.bp-i02.html'", "  'family.bp-i01.html','family.bp-i02.html'")
edit('server.cjs','(bp-i02|bp-i03|bp-i04)', '(bp-i01|bp-i02|bp-i03|bp-i04)')
edit('server.cjs','const courses =', "const playing = require('./playing.cjs')(db,ops,catalog);\nconst courses =")
edit('server.cjs',"    if(url==='/api/coach'){", """    if(url==='/api/playing')return send(...playing(u,post,body));
    if(url==='/api/coach'){""")
edit('sync.js','    me.switchPortal=async portal=>{',(patch/'learner.js').read_text()+'\n    me.switchPortal=async portal=>{')
edit('family.js',"['bp-i02','bp-i03','bp-i04']","['bp-i01','bp-i02','bp-i03','bp-i04']",2)
edit('family.js','家长说明','家长宝典',2)
edit('family.js','  const poll=()=>{',(patch/'parent.js').read_text()+'\n  mountPlaying();\n  const poll=()=>{')
files['family.css'] += b'\n' + (patch/'playing.css').read_bytes()
files['SHA256SUMS'] = ''.join(f'{digest(data)}  {key}\n' for key, data in sorted(files.items())).encode()
dest.mkdir(parents=True)
archive = Path(str(dest)+'.zip')
with ZipFile(archive,'x') as z:
    for name, data in sorted(files.items()):
        target = dest/name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        info = ZipInfo(dest.name+'/'+name, (2026,12,20,0,0,0))
        info.external_attr = 0o100644 << 16
        z.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=6)
print('manifest',digest(files['SHA256SUMS']), 'zip',digest(archive.read_bytes()))
