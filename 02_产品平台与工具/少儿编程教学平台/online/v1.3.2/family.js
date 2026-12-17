(async()=>{
'use strict';
const $=s=>document.querySelector(s), tag=localStorage.getItem('pa.session');
const sheet=$('#sheet'),panel=$('#sheet section'),msg=$('#feedback');
const safe=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const label=c=>safe(c.nickname);
const stamp=t=>new Date(t).toLocaleString('zh-CN',{hour12:false});
const limited=location.search==='?report';
let filter='all',selected=Number(sessionStorage.getItem('pa.family.child')),course,model,seq=0,offset=0,writing=false;
const now=()=>Date.now()+offset;
const child=()=>model?.children.find(c=>c.id===selected);
function leave(){document.body.replaceChildren();location.replace(limited?'/login.html?expired=1':'/login.html?parent');}
function check(){if(!tag||tag!==localStorage.getItem('pa.session'))return leave();}
check();
addEventListener('storage',check);
addEventListener('pagehide',()=>{document.body.hidden=true;sheet.close();});
addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
async function api(body,url='family'){
  check();
  const res=await fetch('/api/'+url,{headers:{'X-PA-Tab':tag,'Content-Type':'application/json'},
    method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(9000)});
  check();
  if(res.status===401||(!body&&res.status===403))return leave();
  const data=await res.json();
  if(!res.ok)throw Error(data.error||'操作未完成，请刷新后再试。');
  return data;
}
function error(e){return e instanceof TypeError||e instanceof DOMException?'连接中断，请刷新核对最新状态。':e.message;}
async function refresh(){
  const id=++seq;
  try{
    const data=await api(null,limited?'my-report':'family');
    if(id!==seq)return;
    model=data;offset=data.now-Date.now();msg.textContent='';
    if(!child()){selected=data.children[0]?.id;course=null;filter='all';}
    draw();
    const digits=$('#digits');
    if(digits){
      const pass=child()?.pass, same=pass&&pass.issued===Number(digits.dataset.issued);
      if(!same||pass.used){
        show(same?'孩子已登录':'本次临时登录码已失效',same?
          '<p>'+label(child())+' 将在 '+stamp(pass.expires)+' 自动退出。</p>':'<p>请关闭窗口，查看最新登录状态。</p>');
      }
    }
  }catch(e){if(id===seq)msg.textContent=error(e);}
}
function show(title,html){
  panel.innerHTML='<h2 id="heading">'+title+'</h2>'+html;
  $('#sheet output').textContent='';
  if(!sheet.open)sheet.showModal();
}
sheet.querySelector('.close').onclick=()=>sheet.close();
sheet.oncancel=e=>{if(writing)e.preventDefault();};
sheet.onclose=()=>{panel.replaceChildren();};
async function execute(fn){
  if(writing)return;
  writing=true;seq++;
  const busy=[...document.querySelectorAll('button:not(:disabled)')];
  busy.forEach(b=>b.disabled=true);
  try{await fn();}
  catch(e){(sheet.open?$('#sheet output'):msg).textContent=error(e);}
  finally{busy.forEach(b=>b.disabled=false);writing=false;}
}
const mode=l=>l.stars?'won':l.started?'active':'new';
const count=(levels,key)=>levels.filter(l=>mode(l)===key).length;
function rate(levels){
  const known=levels.filter(l=>typeof l.first==='boolean');
  return known.length?Math.round(100*known.filter(l=>l.first).length/known.length)+'%':'—';
}
const stars=levels=>levels.reduce((n,l)=>n+l.stars,0);
const brief=t=>t?new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'';
const icons={
  'bp-i01':'<path d="M3 6h11v11H3zM14 10h4l4 4v3h-8"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  'robot-kitchen':'<path d="M6 14a5 5 0 0 1 1-10 6 6 0 0 1 10 0 5 5 0 0 1 1 10v7H6zM6 17h12M10 11v2m4-2v2"/>',
  'toy-brigade':'<rect x="4" y="7" width="16" height="14" rx="4"/><path d="M12 7V3h2M8 12v2m8-2v2m-6 3h4M2 12v4m20-4v4"/>',
  'bp-i03':'<path d="m12 2 3 6.5 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>'
};
function icon(m){
  return `<span class="art" data-icon="${safe(m.course)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8" aria-hidden="true">${icons[m.course]||icons['bp-i03']}</svg></span>`;
}
function metrics(ls){
  const n=ls.filter(l=>typeof l.first==='boolean').length;
  return `<div class="metrics"><div><b>${count(ls,'won')}<i> / ${ls.length}</i></b>已过关</div>
    <div><b><em>★</em> ${stars(ls)}</b>获得星星</div>
    <div title="按有首次尝试记录的关卡计算"><b>${rate(ls)}</b>一次通过率</div></div>
    <small class="sample">${n?'一次通过率按 '+n+' 关的首次尝试计算':'暂无可判断的首次尝试记录'}</small>`;
}
function list(c){
  const ls=c.courses.flatMap(m=>m.levels),last=Math.max(0,...c.courses.map(k=>k.last||0));
  const courses=[...c.courses].sort((a,b)=>Number(b.course===c.recent)-Number(a.course===c.recent)||(b.last||0)-(a.last||0));
  return `<section class="summary"><div class="row"><h1>${label(c)}的学习</h1><small>${last?'最近学习 '+brief(last):'暂无学习时间记录'}</small></div>${metrics(ls)}</section>
  <div class="row title"><h2>课程列表 <small>${courses.length}</small></h2><button id="reload">↻ 刷新</button></div>
  <div class="course-list">${courses.map(m=>{
    const done=count(m.levels,'won'),n=m.levels.length,at=m.levels.findIndex(l=>l.id===m.position);
    const last=at>=0?'上次学到第 '+(at+1)+' 关':done||m.last?'已开始':'未开始';
    return `<button class="course" data-course="${safe(m.course)}">${icon(m)}
      <span><b>${safe(m.title)}${m.phase==='trial'?' · 试玩':''}</b>
      <small>${done===n?'全部通过':last} · <em>★</em> ${stars(m.levels)}</small>
      <progress value="${done}" max="${n}" aria-label="通过进度"></progress></span>
      <span class="amount">${done}/${n} 关<small>一次通过 ${rate(m.levels)}</small></span><span aria-hidden="true">›</span></button>`;
  }).join('')||'<p>暂无可用课程</p>'}</div>`;
}
function levelRow(l,i,m,open){
  const status=l.stars?'★ '+l.stars+' 已通过':l.started?'练习中':'未开始';
  const notes=[];
  if(l.tries)notes.push(l.first===true&&l.tries===1?'一次通过':(l.first===true?'首次通过 · ':'')+'尝试 '+l.tries+' 次');
  if(l.stars&&l.first===null)notes.push('首试记录不足');
  if(l.hints)notes.push('提示 '+l.hints+' 次');
  if(l.lastOK===true&&!l.stars)notes.push('最近运行通过，暂无星星回执');
  const failure=l.lastOK===false?(l.stars?'最近重试未通过':'最近失败')+' · '+safe(l.result):'';
  return `<details data-key="${l.id}" ${open.has(l.id)?'open':''}><summary id="level-${i}">
    <div class="level-head"><b>${i+1}. ${safe(l.title)}</b><strong class="${mode(l)}">${status}</strong></div>
    ${notes.length||m.position===l.id?`<small>${m.position===l.id?'<mark>上次学到这里</mark> ':''}${notes.join(' · ')}</small>`:''}
    ${failure?`<div class="reason">${failure}</div>`:''}</summary>
    <p>目标 · ${safe(l.goal)}</p>
    ${l.at?'<small>最近运行 '+brief(l.at)+' · '+(l.lastOK?'通过':'未通过')+'</small>':''}
    ${l.question?'<p class="question">问问孩子 · '+safe(l.question)+'</p>':''}
    ${limited?'':`<button data-history="${l.id}">回看过程与复核</button>`}</details>`;
}
function detail(c,m,open){
  const ls=m.levels;
  return `<div class="row title"><button id="back">‹ 全部课程</button><button id="reload">↻ 刷新</button></div>
    <section class="summary"><h1>${safe(m.title)}${m.phase==='trial'?' · 试玩':''}</h1>${metrics(ls)}</section>
    <div class="title"><h2>关卡表现</h2></div>
    <div class="filters">${[['all','全部'],['won','已通过'],['active','练习中'],['new','未开始']].map(([k,text])=>`<button data-filter="${k}" aria-pressed="${filter===k}">${text} ${k==='all'?ls.length:count(ls,k)}</button>`).join('')}</div>
    <section class="levels">${ls.map((l,i)=>filter==='all'||mode(l)===filter?levelRow(l,i,m,open):'').join('')||'<p>没有符合条件的关卡</p>'}</section>`;
}
function navigate(next){
  course=next;filter='all';draw();window.scrollTo(0,0);
}
function draw(){
  const c=child(),view=$('#view'),focus=document.activeElement?.id;
  if(!limited)drawMenus(c);
  if(!c){view.innerHTML='<p>请在顶部添加孩子。</p>';return;}
  const m=c.courses.find(k=>k.course===course);
  const same=view.dataset.user===String(c.id)&&view.dataset.course===(m?.course||'');
  const open=new Set(same?[...view.querySelectorAll('details[open]')].map(el=>el.dataset.key):[]);
  view.dataset.user=c.id;view.dataset.course=m?.course||'';
  view.innerHTML=(m?detail(c,m,open):list(c))+`<small class="sync-hint">${limited?'仅查看本次学习档案 · '+brief(model.expiry)+' 到期':model.recording?'每 15 秒更新 · 离线进度同步后可见':'过程记录未开启'}</small>`;
  if($('#reload'))$('#reload').onclick=refresh;
  if($('#back'))$('#back').onclick=()=>navigate(null);
  for(const b of view.querySelectorAll('[data-course]'))b.onclick=()=>navigate(b.dataset.course);
  for(const b of view.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;draw();};
  for(const b of view.querySelectorAll('[data-history]'))b.onclick=()=>showHistory(tag,c.id,m.course,b.dataset.history);
  if(focus&&!document.activeElement?.id)document.getElementById(focus)?.focus({preventScroll:true});
}
function drawMenus(c){
  const trigger=$('#currentKid'),menu=$('#kidMenu');
  trigger.hidden=false;
  trigger.innerHTML=c?`${(PAAvatars[c.avatar-1]||PAAvatars[0]).svg}<span>${label(c)}</span>⌄`:'添加孩子';
  $('#kids').innerHTML=model.children.map(k=>`<button class="kid" data-id="${k.id}" aria-pressed="${selected===k.id}">${(PAAvatars[k.avatar-1]||PAAvatars[0]).svg}${label(k)}${selected===k.id?' ✓':''}</button>`).join('');
  function close(){menu.hidden=true;trigger.setAttribute('aria-expanded','false');}
  trigger.onclick=()=>{if(!menu.hidden)return close();menu.hidden=false;trigger.setAttribute('aria-expanded','true');};
  menu.onclick=close;
  for(const b of $('#kids').children)b.onclick=()=>{
    selected=Number(b.dataset.id);sessionStorage.setItem('pa.family.child',String(selected));navigate(null);
  };
  const actions=$('#kidActions');
  $('#settings').hidden=!c;
  if(!c){actions.innerHTML='';$('#go').disabled=true;return;}
  const p=c.pass,allowed=c.active&&!c.mustSetup;
  $('#go').disabled=!allowed;
  $('#go').onclick=()=>execute(()=>start(c.id));
  $('#settings').onclick=()=>{
    show('孩子资料','<form id="editChild"></form>');
    houseForm($('#editChild'),false,async data=>{await api(data);sheet.close();await refresh();},c);
  };
  const which=label(c);
  actions.innerHTML=`<small>${which} · ${p?(p.used?'已登录':'等待登录')+' · 剩 '+Math.max(1,Math.ceil((p.expires-now())/60000))+' 分钟':'孩子设置'}</small>
    <button id="issue" ${allowed?'':'disabled'}>${p?'重新生成':'生成'}临时登录码</button>
    ${p?`<button id="end">${p.used?'结束本次登录':'撤销临时登录码'}</button>`:''}
    <button id="share" role="switch" aria-checked="${!!c.sharing}">排行榜分享 <i>${c.sharing?'开':'关'}</i></button>`;
  $('#issue').onclick=()=>issue(c);
  $('#share').onclick=()=>{if(confirm(c.nickname+(c.sharing?'将退出排行榜。关闭后不能看榜，学习记录照常保存。':'将向其他参与者展示姓名、头像、星星和进度，确定开启分享吗？')))execute(async()=>{
    await api({action:'sharing',child:c.id,profileRev:c.profileRev,sharing:!c.sharing});await refresh();
  });};
  if(p)$('#end').onclick=()=>{
    if(confirm('确认结束 '+c.nickname+' 的本次登录授权？未同步的作品需要在原设备重新进入此档案后同步。'))execute(async()=>{
      await api({action:'revoke',child:c.id,issued:p.issued});await refresh();
    });
  };
}
function issue(c){
  show('给 '+label(c)+' 临时登录码',`<form id="duration"><label for="period">从生成起有效</label><div class="flex">
    <input id="period" value="2" type="number" step="any" min="0" required>
    <select aria-label="单位" id="unit"><option value="hour">小时</option><option value="day">天</option></select></div>
    <p class="question" id="until"></p><small>只能登录一次，退出后需要新码。时长越长，临时登录码泄露的风险越高。</small>
    ${c.pass?'<p class="warn">原码将失效，用原码登录的孩子也会退出。</p>':''}
    <button class="primary">${c.pass?'结束旧授权并生成新码':'生成临时登录码'}</button></form>`);
  const duration=()=>Number($('#period').value),unit=()=>$('#unit').value;
  const preview=()=>{
    const t=now()+Math.round(duration()*(unit()==='day'?86400000:3600000));
    $('#until').textContent=t>now()&&t<=253402300799999?'预计 '+stamp(t)+' 自动退出':'请输入有效的正数时长，可用小数。';
  };
  preview();$('#duration').oninput=preview;
  $('#duration').onsubmit=e=>{
    e.preventDefault();
    execute(async()=>{
      const r=await api({action:'issue',child:c.id,issued:c.pass?.issued??null,duration:duration(),unit:unit()});
      show('给 '+safe(c.nickname)+' 的临时登录码',`<p>家长账号　<b>${safe(r.name)}</b></p>
        <div id="digits" data-issued="${r.issued}">${r.code.slice(0,3)} ${r.code.slice(3)}</div>
        <p>${stamp(r.expires)} 自动退出</p><small id="countdown"></small>
        <p class="question">让孩子选「学习端」，输入家长账号，在密码框中输入这 6 位数字。关闭后无法再查看原码。</p>
        <button id="copy" class="primary">复制登录信息</button>`);
      $('#copy').onclick=async e=>{
        try{await navigator.clipboard.writeText([r.nickname+'，可以开始学习啦！',location.origin+'/login.html?learn','家长账号 '+r.name,'临时登录码 '+r.code,'请选择学习端，在密码框中输入上面 6 位数字。',stamp(r.expires)+' 前有效，限用一次。'].join('\n'));e.target.textContent='已复制';}
        catch{e.target.textContent='请手动复制上方数字';}
      };
      const currentDigits=$('#digits');
      const timer=setInterval(()=>{
        if($('#digits')!==currentDigits)return clearInterval(timer);
        if(now()>=r.expires){clearInterval(timer);sheet.close();refresh();return;}
        $('#countdown').textContent='剩余 '+Math.ceil((r.expires-now())/60000)+' 分钟';
      },1000);
      await refresh();
    });
  };
}
async function start(id,demo=false){
  const data=await api({child:id,demo},'start');
  localStorage.setItem('pa.session',data.tag);location.replace('/index.html');
}
$('#add').onclick=()=>{
  show('添加孩子','<form id="create"></form>');
  houseForm($('#create'),false,async data=>{
    const result=await api({...data,action:'add'});
    selected=result.id;sessionStorage.setItem('pa.family.child',String(selected));course=null;sheet.close();await refresh();
  });
};
try{
  if(limited){
    $('nav').innerHTML='<button id="exit">退出</button>';
    $('#go').hidden=false;
    $('#go').onclick=()=>location.replace('/index.html');
    $('#exit').onclick=async()=>{try{await api({},'logout');}finally{if(localStorage.getItem('pa.session')===tag)localStorage.removeItem('pa.session');leave();}};
    await refresh();
    if(!model)return leave();
    const ttl=model.expiry-model.now,began=performance.now(),wall=Date.now();
    const verify=async()=>{
      if(Math.max(performance.now()-began,Date.now()-wall)>=ttl)return leave();
      try{await api(null,'lease');}catch{}
    };
    setInterval(verify,4000);setInterval(refresh,15000);
    addEventListener('focus',verify);document.addEventListener('visibilitychange',verify);
    if(ttl<=2147483647)setTimeout(leave,Math.max(0,ttl));
    return;
  }
  const me=await api(null,'account');
  if(me.parentSetup){
    const info=me.parentSetup;
    const root=$('main');
    root.className='parent-onboarding';
    root.innerHTML=`<section class="block"><h1>补全家长信息</h1>
      <p>请家长本人填写。保存后，下次登录无需重复填写。</p>
      <form id="parentDetails" class="house">
        <div><label>家长姓名<input name="anick" autocomplete="name" required maxlength="20" placeholder="请输入您的姓名"></label>
        ${info.children.map(k=>`<label>我是${safe(k.nickname)}的<select name="relation-${k.id}" required>
            <option value="">请选择关系</option>${relationshipOptions}</select></label>`).join('')}</div>
        ${familyFaces(AdultFaces,'a')}
        <div class="finish"><output role="alert"></output>
          <button class="primary">保存并${me.choose?'选择孩子':'进入家长端'}</button></div>
      </form></section>`;
    const form=$('#parentDetails'), fields=form.elements;
    fields.anick.value=info.nickname||'';
    if(info.avatar)fields.aavatar.value=String(info.avatar);
    for(const k of info.children)fields['relation-'+k.id].value=k.relation||'';
    form.onsubmit=async e=>{
      e.preventDefault();
      const submit=form.querySelector('button'),out=form.querySelector('output');
      if(submit.disabled)return;
      submit.disabled=true;out.textContent='';
      try{
        const relations=info.children.map(k=>({child:k.id,relation:fields['relation-'+k.id].value}));
        await api({nickname:fields.anick.value.trim(),avatar:+fields.aavatar.value,profileRev:info.profileRev,relations},'parent-profile');
        location.replace('/family.html');
      }catch(err){out.textContent=error(err);submit.disabled=false;}
    };
    $('#pa-account').textContent='退出登录';
    $('#pa-account').onclick=async()=>{
      try{await api({},'logout');if(tag===localStorage.getItem('pa.session'))localStorage.removeItem('pa.session');leave();}
      catch(err){form.querySelector('output').textContent=error(err);}
    };
    return;
  }
  if(me.choose){
    $('strong').lastChild.textContent='学习端';
    $('main').innerHTML=`<h1>今天谁来学习？</h1><p>家长可随时切换两端。孩子独自学习时，请用临时登录码。</p><div id="chooser">${me.children.map(k=>`<button class="kid" data-id="${k.id}" ${!k.active?'disabled':''}>${(PAAvatars[k.avatar-1]||PAAvatars[0]).svg}${safe(k.nickname)}${!k.active?'（已停用）':k.mustSetup?'（请先用孩子资料完成设置）':''}</button>`).join('')}</div><button id="demo">我自己体验课程</button><div id="fail" role="alert"></div>`;
    const go=(id,demo)=>start(id,demo).catch(()=>$('#fail').textContent='无法进入，请重新登录');
    for(const b of $('#chooser').children)b.onclick=()=>go(+b.dataset.id,false);
    $('#demo').onclick=()=>go(null,true);
    $('#demo').insertAdjacentHTML('afterend','<button class="portal-btn" id="toParent" aria-label="切换到家长端"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h17l-4-4M21 17H4l4 4"/></svg>切换到家长端</button>');
    $('#toParent').onclick=async()=>{
      try{
        const info=await api({portal:'parent'},'switch');
        localStorage.setItem('pa.session',info.tag);location.replace('/family.html');
      }catch(err){$('#fail').textContent=error(err);}
    };
    $('#pa-account').textContent='退出登录';$('#pa-account').onclick=async()=>{await api({},'logout');localStorage.removeItem('pa.session');leave();};
    return;
  }

  window.mountPAAccount(me,async()=>{
    try{await api({},'logout');}catch{}
    if(tag===localStorage.getItem('pa.session')){
      localStorage.removeItem('pa.session');document.cookie='paDevice=; Path=/; Max-Age=0';
    }
    leave();
  },true);
  $('#go').hidden=false;$('#go').disabled=true;
  $('#pa-edit').insertAdjacentHTML('afterend','<div id="kidActions"></div>');
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#childPicker')){$('#kidMenu').hidden=true;$('#currentKid').setAttribute('aria-expanded','false');}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#kidMenu').hidden)$('#currentKid').click();});
  await refresh();
  const poll=()=>{if(!document.hidden&&$('#kidMenu').hidden&&$('#pa-menu').hidden&&(!document.querySelector('dialog[open]')||$('#digits'))&&!writing)refresh();};
  setInterval(poll,15000);setInterval(()=>{if($('#digits'))poll();},5000);document.addEventListener('visibilitychange',poll);
}catch(e){msg.textContent=error(e);}
})();
