(()=>{
function preview(program) {
  if (typeof program?.cards === 'string') {
    const words = { L: '左转', R: '右转', F: '货送', P: '装货', D: '卸货' };
    return (
      (program.phase ? '第二单\n' : '') +
      (program.cards.length > 500 ? '仅展示前 500 条\n' : '') +
      [...program.cards.slice(0, 500)].map((v, i) => i + 1 + '. ' + (words[v] || '前进 ' + v + ' 格')).join('\n')
    );
  }
  if (Array.isArray(program))
    return (
      (program.length > 500 ? '显示前 500 条指令\n' : '') +
      program
        .slice(0, 500)
        .map(
          (item, i) =>
            i +
            1 +
            '. ' +
            { l: '左转', r: '右转', p: '装货', d: '卸货', f: '前进 ' + Number(item?.n) + ' 格' }[item?.t],
        )
        .join('\n')
    );
  const blocks = program?.blocks?.blocks;
  const lines = [];
  function visit(b, depth = 0) {
    if (!b || depth > 50 || lines.length >= 500) return;
    if (b.type) {
      const label = program.paLabels?.[b.id];
      const raw =
        String(b.type) +
        ' ' +
        Object.entries(b.fields || {})
          .map(([k, v]) => k + '=' + String(v))
          .join(' ');
      lines.push('  '.repeat(depth) + (typeof label === 'string' && label ? label : raw));
    }
    for (const [key, child] of Object.entries(b.inputs || {})) {
      if (!child?.block && !child?.shadow) continue;
      lines.push(
        '  '.repeat(depth + 1) +
          ({ COND: '判断条件', DO: '执行', ELSE: '否则', THEN: '满足时', TIMES: '次数' }[key] || key),
      );
      visit(child?.block || child?.shadow, depth + 2);
    }
    visit(b.next?.block, depth);
  }
  if (Array.isArray(blocks)) blocks.forEach((b) => visit(b));
  return lines.join('\n') || JSON.stringify(program, null, 2);
}
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const time=t=>new Date(t).toLocaleString('zh-CN',{hour12:false});
const result=r=>r.kind==='hint'?'查看提示':r.kind==='enter'?'进入关卡':r.ok?'运行通过':r.reason||'未达到目标';
const receipt=r=>r?'已保存 '+r.stars+' 星 · '+time(r.updated):'暂无该关星星回执';
window.showHistory=async(tag,child,course,level)=>{
 const dialog=document.createElement('dialog');
 dialog.style.cssText='background:#f6f9f3;color:#173f34;border:1px solid #d1e1cc;border-radius:20px;width:min(94vw,620px);max-height:86dvh;overflow:auto;text-align:left;padding:20px;font:16px/1.6 system-ui;overflow-wrap:anywhere';
 dialog.innerHTML=`<style>.pa-log article{background:white;padding:14px;border-radius:15px;margin:12px 0}.pa-log button{color:#265937;border:1px solid #b7cdb4;background:#fff;font:inherit;padding:8px 12px;border-radius:12px;margin:5px 6px 5px 0;cursor:pointer}.pa-log pre{white-space:pre-wrap;max-height:280px;overflow:auto;background:#eff4ec;padding:8px}.pa-log p{margin:6px 0}.pa-log small{color:#557261;display:block}</style><div class="pa-log"><button style="float:right">关闭</button><h3>${child?'回看学习过程':'最近的尝试与反馈'}</h3><div role="status">正在读取…</div></div>`;
 document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.onkeydown=e=>e.stopPropagation();dialog.showModal();
 const area=dialog.querySelector('[role=status]');
 async function request(action,attempt){
   const res=await fetch('/api/review',{method:'POST',body:JSON.stringify({action,child,course,level,attempt}),headers:{'Content-Type':'application/json','X-PA-Tab':tag}});
   if(!res.ok||tag!==localStorage.getItem('pa.session'))throw Error('请重新登录后再试。');
   return res.json();
 }
 try{
  const data=await request(child?'history':'recent');
  const rows=data.rows;
  area.innerHTML=(child?`<h3>${esc(data.title)}</h3><p>目标 · ${esc(data.goal)}</p><p>陪学建议 · ${esc(data.guide||data.question)}</p><small>本关当前记录 · ${receipt(data.receipt)}，不代表每次尝试的结果</small>`:'')+
    (rows.length?'按时间从新到旧显示，只有已同步的尝试可申请复核。':'暂无已同步记录。请联网后回到原课程，稍后再看。')+
    rows.map((r,i)=>`<article><small>${time(r.at)}　${esc(r.title)}</small><b>${esc(result(r))}</b>
    ${r.snapshot?`<p><button data-read="${i}">对比上次程序</button></p><div></div>`:r.kind==='attempt'?'<p>这次没有程序快照</p>':''}
    ${r.submitted?`<p>${r.reply?'复核反馈 · '+esc(r.reply):'已提交，等待复核'}</p>`:!r.kind||r.kind==='attempt'?`<p><button data-flag="${r.id}">我认为已经完成</button></p>`:''}</article>`).join('');
  for(const b of area.querySelectorAll('[data-flag]'))b.onclick=async()=>{
    if(!confirm('将本次运行结果和已有程序快照提交给平台复核？'))return;
    b.disabled=true;
    try{await request('flag',+b.dataset.flag);b.parentNode.textContent='已提交，等待复核';}
    catch{b.textContent='提交失败，点击重试';b.disabled=false;}
  };
  for(const b of area.querySelectorAll('[data-read]'))b.onclick=async()=>{
    const i=+b.dataset.read,prev=rows.slice(i+1).find(r=>r.kind==='attempt');
    const box=b.parentElement.nextElementSibling;
    try{
      const current=preview((await request('read',rows[i].id)).program);
      const before=prev?.snapshot?preview((await request('read',prev.id)).program):null;
      const lines=current.split('\n'),old=before?.split('\n')||[];
      const n=Array.from({length:Math.max(lines.length,old.length)},(_,i)=>i).find(i=>lines[i]!==old[i]);
      box.innerHTML='<p></p><pre>'+esc(current)+'</pre>'+(before?'<b>上次程序</b><pre>'+esc(before)+'</pre>':'');
      box.querySelector('p').textContent=before?(n===undefined?'两次显示的指令相同':'从第 '+(n+1)+' 行开始不同'):'本次程序 · 缺少上次快照';
    }catch{box.textContent='暂时无法读取。';}
  };
 }catch{area.textContent='读取失败，请检查登录和网络。';}
};
window.enableReviews=tag=>{
 const menu=document.querySelector('#pa-menu');
 if(!menu)return;
 const b=document.createElement('button');b.textContent='尝试与复核';b.id='attempts';
 b.onclick=()=>{menu.hidden=true;window.showHistory(tag);};menu.querySelector('#logout').before(b);
};
})();
