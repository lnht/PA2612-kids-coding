"""从按路径排列的 UTF-8 CSV 生成离线设计复核页。"""
import csv, sys
from itertools import groupby, combinations
from pathlib import Path
from html import escape as e
from math import prod

fields='路径 编号 关名 类型 目标 关联能力 K I T O H A 新组合 依据 处理 来源'.split()
dims='KITOHA'
def read(src):
    with src.open(encoding='utf-8-sig',newline='') as f:
        rows=list(csv.DictReader(f))
    if not rows: raise ValueError('空表')
    seen=set()
    for n,r in enumerate(rows,2):
        if None in r or any(not (r.get(k) or '').strip() for k in fields): raise ValueError(f'第{n}行缺项或多列')
        if r['编号'] in seen: raise ValueError('重复编号 '+r['编号'])
        seen.add(r['编号'])
        if any(r[k] not in ('0','1','2') for k in dims) or r['新组合'] not in ('0','1'): raise ValueError(f'第{n}行档位非法')
        if not (src.parent/r['来源']).is_file(): raise ValueError('找不到 '+r['来源'])
        r['v']=tuple(int(r[k]) for k in dims)
    if len(list(groupby(rows,key=lambda r:r['路径'])))!=len(set(r['路径'] for r in rows)): raise ValueError('同路径需连续排列')
    return rows

def scores(v):
    old=((1,1.3,1.8),(1,1.2,1.6),(1,1.2,1.5),(1,1.1,1.3),(1,1.2,1.5),(1,1.15,1.4))
    k,i,*rest=v
    return [round(x,10) for x in (1.2**sum(v),prod(w[j] for w,j in zip(old,v)),1.3**k*1.1**i*1.2**sum(rest),1.1**k*1.3**i*1.2**sum(rest))]
def report(rows):
    p=['<!doctype html><html lang="zh-CN"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><title>关卡难度复核</title><style>body{max-width:1080px;margin:auto;padding:3%;background:#f8f7f1;color:#153c40;font:16px/1.6 system-ui}section{overflow:auto;background:white;padding:1em}tr:target{background:#ffeac1}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}td{min-width:90px}td:nth-last-child(-n+2){min-width:210px}svg{font-size:13px}a{color:#05655d}b{color:#a1431e}</style><h1>关卡难度复核 · V0.1.0</h1><p>按目录路径分段，纵轴为等步长指数，横轴为关卡。橙点表示跨两档或多维同升。点编号看详情。新组合另列，需人工复核。跨目标仅用来检查跨度。六位依次为结构、信息、时序、操作、帮助撤除、开放度。</p>']
    counts=[[0]*4 for _ in range(3)]
    for path,items in groupby(rows,key=lambda r:r['路径']):
        group=list(items)
        for a,b in combinations(group,2):
            delta=[(x>y)-(x<y) for x,y in zip(scores(a['v']),scores(b['v']))]
            for cnt,j in zip(counts,delta[1:]):
                cnt[0 if delta[0]*j<0 else 1 if not delta[0] and j else 2 if delta[0] and not j else 3]+=1
        width=max(450,60*len(group)+50)
        p.append(f'<h2>{e(path)} · {len(group)} 关</h2><section><svg width="{width}" height="268">')
        for t in (1,3,5,7,9):
            y=245-24*t
            p.append(f'<text x="6" y="{y}">{t}</text><path d="M25 {y}H{width}" stroke="#ddd"/>')
        prev=None
        table=['<table><tr><th>编号与目标<th>六维<th>指数<th>相邻变化<th>复核<th>依据<th>处理']
        for j,r in enumerate(group):
            v=r['v']
            s=scores(v)[0]
            x,y=60+60*j,245-24*s
            change='起点'
            alerts=[]
            if prev is not None:
                diff=[a-b for a,b in zip(v,prev)]
                change=f'{s/scores(prev)[0]:.2f}× '+''.join(f'{k}{z:+}' for k,z in zip(dims,diff) if z)
                if max(diff)>=2: alerts.append('跨档')
                if sum(z>0 for z in diff)>=2: alerts.append('多维')
                p.append(f'<path d="M{x-60} {py}L{x} {y}" pointer-events="none" stroke="#12756a" stroke-width="2"/>')
            color='#be4c1c' if alerts else '#12756a'
            if prev is not None and v==prev and 2 in v: alerts.append('同档封顶，查新增步骤')
            if r['新组合']=='1': alerts.append('新组合')
            key=f'r{len(p)}'
            name=e(r['编号'])
            p.append(f'<a href="#{key}"><rect x="{x-26}" width="52" height="265" fill="transparent"/><circle cx="{x}" cy="{y}" r="6" fill="{color}"/><text x="{x}" y="{y-12}" text-anchor="middle">{s:.2f}</text><text x="{x}" y="253" text-anchor="middle">{name}</text></a>')
            table.append(f'<tr id="{key}"><td>{name} {e(r["关名"])}<br>{e(r["目标"])}<td>{"".join(map(str,v))}<td>{s:.2f}<td>{change}<td><b>{" ".join(alerts)}</b><td>{e(r["依据"])}<td>{e(r["处理"])}')
            prev,py=v,y
        p.extend(['</svg></section><section>',*table,'</table></section>'])
    p.append('<h2>权重敏感性</h2>各路径内所有关卡对，仅作数学检验，含不同目标。相对等步长依次列出逆序、打破平局、变成平局、关系不变。')
    for name,c in zip(('旧系数','结构偏重','信息偏重'),counts):
        p.append(f'<p>{name}　{" / ".join(map(str,c))}</p>')
    return ''.join(p)+'</html>'
if __name__=='__main__':
    if len(sys.argv)!=3: sys.exit('用法：python3 评估关卡-V0.1.0.py 输入.csv 输出.html')
    src,dst=map(Path,sys.argv[1:])
    if dst.suffix!='.html' or dst.resolve()==src.resolve(): sys.exit('请另存为 .html')
    rows=read(src)
    html=report(rows)
    dst.write_text(html,encoding='utf-8')
    print(len(rows),dst)
