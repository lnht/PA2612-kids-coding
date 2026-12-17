// 登录后按服务端快照初始化三种旧格式。旧离线键永远不参与读取或迁移。
(async () => {
  const sessionKey='pa.session';
  const login=()=>location.replace('/login.html');
  const tag=localStorage.getItem(sessionKey);
  let locked=false, pendingIO=Promise.resolve(), retry, busy=false, again=false, fault=false;
  const current=()=>!locked && tag && localStorage.getItem(sessionKey)===tag;
  function lock(message){
    if(locked)return;
    locked=true;
    document.documentElement.classList.add('ready');
    document.body.replaceChildren();
    document.body.style='display:grid;place-content:center;gap:18px;background:white;color:#253c32;font:18px system-ui;height:100svh';
    const a=document.createElement('a');
    a.href='/login.html';a.textContent='重新登录';
    document.body.append(message,a);
  }
  function leave(){
    locked=true;
    document.documentElement.classList.remove('ready');
    location.replace('/login.html');
  }
  window.addEventListener('storage',e=>{
    if((!e.key||e.key===sessionKey)&&!current()&&!locked)leave();
  });
  addEventListener('pagehide',()=>document.documentElement.classList.remove('ready'));
  addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
  if(!tag)return login();
  async function request(url,body){
    const r=await fetch(url,{headers:{'X-PA-Tab':tag},signal:AbortSignal.timeout(8000),...(body?{
      method:'POST',headers:{'Content-Type':'application/json','X-PA-Tab':tag},
      body:JSON.stringify(body),keepalive:true
    }:{})});
    if(r.status===401 || r.status===403)lock('登录已失效，请重新登录。');
    if(url==='/api/progress'&&r.status===409)return r.json();
    if(!r.ok)throw Error('请求失败 '+r.status);
    return r.json();
  }
  try {
    const me=await request('/api/me');
    if(!current()||tag!==me.tag)return lock('登录已变更。');
    if(me.limited){
      // 服务器给出剩余时长，单调计时避免本机时钟被回拨。休眠后也用实际流逝时间复核。
      const badge=document.createElement('div');
      badge.style.cssText='position:fixed;bottom:6px;left:8px;background:#204935;color:white;border-radius:12px;z-index:9998;padding:5px 10px;font:13px system-ui;pointer-events:none';
      document.body.append(badge);
      let remaining=me.expiry-me.now, started=performance.now(), wall=Date.now(),checking=false,ended=false;
      const until=new Date(me.expiry).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
      function end(){
        if(ended||localStorage.getItem(sessionKey)!==tag)return;
        ended=true;
        lock('本次登录已结束。');
        localStorage.removeItem(sessionKey);
        location.replace('/login.html?expired=1');
      }
      function tick(){
        const left=remaining-Math.max(performance.now()-started,Date.now()-wall);
        if(left<=0)return end();
        badge.textContent=left>300000?'临时登录码 · '+until+' 退出':'还剩 '+Math.ceil(left/1000)+' 秒，请保存作品';
      }
      async function check(){
        tick();
        if(ended||checking||localStorage.getItem(sessionKey)!==tag)return;
        checking=true;
        try{
          const r=await fetch('/api/lease',{headers:{'X-PA-Tab':tag},signal:AbortSignal.timeout(4500)});
          if([401,403].includes(r.status))return end();
          if(r.ok){
            const t=await r.json();
            remaining=Math.min(remaining,t.expiry-t.now+performance.now()-started);
            tick();
          }
        }catch{}finally{checking=false;}
      }
      tick();setInterval(tick,500);setInterval(check,5000);
      for(const event of ['focus','online','pageshow','visibilitychange'])addEventListener(event,check);
    }
    const {catalog,last,wins}=me;
    const entries=Object.entries(catalog);
    const byKey=new Map(entries.map(([id,m])=>[m.key,id]));
    const prefix='pa.v1.'+me.vault.slice(0,16)+'.';
    const key=await crypto.subtle.importKey('raw',Uint8Array.from(me.vault.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt','decrypt']);
    const enc=new TextEncoder();
    async function save(k,data){
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(k)},key,enc.encode(JSON.stringify(data)));
      let raw=String.fromCharCode(...iv);
      for(const n of new Uint8Array(bytes))raw+=String.fromCharCode(n);
      localStorage.setItem(k,btoa(raw));
    }
    async function read(k){
      const s=localStorage.getItem(k);
      if(!s)return null;
      const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));
      const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12),additionalData:enc.encode(k)},key,b.slice(12));
      return JSON.parse(new TextDecoder().decode(plain));
    }
    const status=document.createElement('span');
    status.id='saveState';status.setAttribute('role','status');
    status.style='font:600 13px system-ui;color:#365e24';
    const home=location.pathname==='/'||location.pathname==='/index.html';
    let exiting=false;
    async function logout(){
        if(exiting)return;
        exiting=true;
        await pendingIO;
        if(!current())return;
        localStorage.removeItem(sessionKey);
        lock('已在本机退出。');
        try{await request('/api/logout',{});login();}
        catch{if(!localStorage.getItem(sessionKey))document.cookie='paDevice=; Path=/; Max-Age=0';document.body.prepend('网络中断，服务器会话尚未注销。联网后请重新登录。');}
    }
    if(home){
      status.style.display='block';
      document.querySelector('.top').append(status);
    }else{
      // 课程栏仅在未同步时出现，避开主要操作区。
      status.style.cssText+=';position:fixed;bottom:8px;right:10px;z-index:9999;background:#fffbed;border-radius:14px;padding:4px 10px;pointer-events:none';
      document.body.append(status);
    }
    const queued=()=>Object.keys(localStorage).filter(k=>k.startsWith(prefix+'q.'));
    const starKey=w=>w.course+'/'+w.level;
    const receipts=new Set(wins.map(starKey)),unconfirmed=new Set();
    function confirmStars(items){
      for(const w of items){receipts.add(starKey(w));unconfirmed.delete(starKey(w));}
    }
    let cloud,progressText='已保存',retrying=false;
    function starStatus(course,level){
      if(receipts.has(course+'/'+level))return '★ 星星已保存到账号';
      if(fault)return '保存遇到问题，请先别关页面';
      if(blocked.has(course))return '课程已暂停，星星暂存在这台设备';
      if(!navigator.onLine||retrying)return '星星还没同步，联网后会自动重试';
      return '正在保存星星，请稍等…';
    }
    function show(text){
      if(text)progressText=text;
      const draft=cloud?.notice();
      // 进度、草稿分别确认。一项等待同步时，不用另一项的状态替换它。
      const line=unconfirmed.size&&!held?(!navigator.onLine||retrying?'星星等待同步 · 联网后自动重试':'正在保存星星…'):progressText;
      text=[line==='已保存'&&draft?'':line,draft].filter(Boolean).join(' · ');
      status.textContent=fault?'本机存储失败，请勿关页':text;
      status.hidden=!home && !fault && text==='已保存';
      window.dispatchEvent(new Event('pa-save-change'));
    }
    let writing=0;
    function write(job){
      writing++;
      pendingIO=pendingIO.then(job).catch(()=>{fault=true;show('');}).finally(()=>writing--);
    }
    let revision=me.rev;
    let versions=me.versions;
    let conflict=false,held=false;
    const blocked=new Set();
    const canSync=item=>catalog[item.course]?.stage===(item.phase||'formal')&&!blocked.has(item.course);
    const instance=crypto.randomUUID();
    let seq=0;
    async function flush(){
      if(!current())return;
      if(busy){again=true;return;}
      busy=true;
      clearTimeout(retry);
      try{
        await pendingIO;
        await navigator.locks.request(prefix+'sync',async()=>{
          const records=[];
          for(const k of queued()){
            const event=await read(k);
            if(event)records.push({k,...event});
          }
          // 每条记录只来自一门课。隐藏课程的队列继续加密留在本机，重开时按新权限补传。
          const available=records.filter(e=>!e.position||canSync(e.position))
            .filter(e=>e.wins.every(w=>canSync(w)));
          held=available.length!==records.length;
          if(!current())return;
          if(!available.length){
            // 另一标签页可能已代表本页清空队列。重新读取账号确认，不能靠队列消失推断已保存。
            if(unconfirmed.size&&!held&&!writing){
              const snapshot=await request('/api/me');
              if(current()&&snapshot.tag===tag)confirmStars(snapshot.wins);
            }
            return;
          }
          const awards=new Map(),latest=new Map();
          for(const e of available){
            for(const w of e.wins)awards.set(w.course+'/'+w.level,w);
            if(!e.position)continue;
            const prev=latest.get(e.position.course);
            if(!prev||e.position.rev>prev.position.rev||
              (e.position.rev===prev.position.rev && e.time>prev.time))latest.set(e.position.course,e);
          }
          const ordered=[...latest.values()].sort((a,b)=>a.time-b.time);
          const newest=ordered.at(-1);
          const result=await request('/api/progress',{rev:newest?.rev??revision,
            positions:ordered.map(e=>e.position),wins:[...awards.values()]});
          if(!current())return;
          if(result.blocked){
            result.blocked.forEach(c=>blocked.add(c));
            again=true;return;
          }
          confirmStars(awards.values());
          retrying=false;
          revision=Math.max(revision,result.rev);
          versions=result.versions;
          // 旧版本只合并星星。不要用过期位置重试覆盖另一设备的进度。
          if(newest)conflict=!result.moved || result.accepted.length!==ordered.length;
          for(const e of available)localStorage.removeItem(e.k);
          await pendingIO;
          for(const k of queued()){
            const e=await read(k);
            if(!e?.position)continue;
            const prev=latest.get(e.position.course);
            if(prev?.owner!==e.owner || prev.position.rev!==e.position.rev ||
               !result.accepted.includes(e.position.course))continue;
            e.position.rev=versions[e.position.course];
            if(result.moved && newest.owner===e.owner && e.rev===newest.rev)e.rev=result.rev;
            await save(k,e);
          }
          if(home && newest && (!queued().length||held)){await pendingIO;location.reload();}
        });
        if(current())show(held?'部分课程暂停 · 记录暂存本机':queued().length?'等待同步':conflict?'星星已保存 · 续学位置以服务器为准':'已保存');
      }catch{
        retrying=true;
        show('等待同步 · 联网后自动保存');
        retry=setTimeout(flush,5000);
      }finally{
        busy=false;
        if(again){again=false;flush();}
      }
    }
    function enqueue(newWins,position){
      if(!current()||(!newWins.length&&!position))return;
      for(const w of newWins)if(!receipts.has(starKey(w)))unconfirmed.add(starKey(w));
      show('等待同步');
      for(const w of newWins)w.phase=catalog[w.course].stage;
      if(position)position.phase=catalog[position.course].stage;
      if(position)position.rev=versions[position.course]||0;
      const e={wins:newWins,position,rev:revision,time:performance.timeOrigin+performance.now(),owner:instance};
      const k=prefix+'q.'+instance+'.'+(++seq);
      write(()=>save(k,e));
      pendingIO.then(flush);
    }
    cloud=await openDrafts({me,current,lock,prefix,save,read,write,show,settled:()=>pendingIO});
    const data={};
    const draftKey=(c,l)=>c==='bp-i01'?l+(['l01','l02'].includes(l)?'-handoff':'-v2'):l;
    const carIds=Object.keys(catalog['command-car']?.awards||{});
    for(const [course] of entries){
      const draft=await read(prefix+'d.'+course);
      data[course]=course==='command-car'?[]:course==='robot-kitchen'?
        {levels:draft||{},last:last[course]||null}:{...draft,drafts:draft?.drafts||{},stars:{},last:last[course]||null};
    }
    for(const [course,m] of entries){
      if(course==='command-car')continue;
      const d=data[course];
      for(const level of Object.keys(m.awards)){
        const program=cloud.get(course,level);
        if(d.levels){
          if(program!=null)(d.levels[level]??={}).program=program;
          else if(d.levels[level])delete d.levels[level].program;
        }else if(program!=null)d.drafts[draftKey(course,level)]=program;
        else delete d.drafts[draftKey(course,level)];
      }
    }
    function merge(w){
      if(!Object.hasOwn(catalog,w.course))return;
      const d=data[w.course];
      if(Array.isArray(d)){
        const idx=carIds.indexOf(w.level);
        if(!d.includes(idx))d.push(idx);
      }else if(d.levels)(d.levels[w.level]??={}).stars=w.stars;
      else d.stars[w.level]=w.stars;
    }
    wins.forEach(merge);
    for(const k of queued())(await read(k))?.wins.filter(canSync).forEach(w=>{
      merge(w);if(!receipts.has(starKey(w)))unconfirmed.add(starKey(w));
    });
    const earned=(course,d,level)=>Array.isArray(d)?Number(d.includes(carIds.indexOf(level))):
      d.levels?d.levels[level]?.stars:d.stars[level];
    let carIndex=-1;
    const draftCache={};
    const printPrefs=new Map();
    if(catalog['bp-i03'] && location.pathname==='/bp-i03.html')for(const suffix of ['order','plate']){
      const k=catalog['bp-i03'].key+'.'+suffix;
      printPrefs.set(k,await read(prefix+'pref.'+k));
    }
    window.paStore={
      starStatus,
      // 游戏中一律用孩子的姓名或小名。改名后按需读取，换人后不暴露上个账号的姓名。
      get displayName(){return current()?(me.profile.nickname||me.name):'';},
      settled:()=>pendingIO,
      getItem(k){
        if(printPrefs.has(k))return current()&&printPrefs.get(k)!=null?JSON.stringify(printPrefs.get(k)):null;
        const course=byKey.get(k);return current()&&course?JSON.stringify(data[course]):null;},
      carDraft(i){return structuredClone(cloud.get('command-car',carIds[i])||[]);},
      saveCar(i,items){cloud.change('command-car',carIds[i],items.length?items:null);},
      car(i){
        if(i===carIndex)return;
        carIndex=i;
        window.paStudy?.enter(carIds[i]);
        enqueue([],{course:'command-car',level:carIds[i]});
      },
      setItem(k,raw){
        if(printPrefs.has(k)){
          if(!current())return;
          const value=JSON.parse(raw);
          printPrefs.set(k,value);
          write(()=>save(prefix+'pref.'+k,value));
          return;
        }
        const course=byKey.get(k);
        if(!course||!current())return;
        const d=JSON.parse(raw),old=data[course],added=[];
        for(const [level,stars] of Object.entries(catalog[course].awards)){
          if(earned(course,d,level)===stars && earned(course,old,level)!==stars)added.push({course,level,stars});
        }
        data[course]=d;
        const pos=d.last && (old.last!==d.last||!draftCache[course])?{course,level:d.last}:null;
        enqueue(added,pos);
        if(!Array.isArray(d)){
          for(const level of Object.keys(catalog[course].awards)){
            const get=v=>v.levels?v.levels[level]?.program:v.drafts?.[draftKey(course,level)];
            const value=get(d)??null;
            if(JSON.stringify(get(old)??null)!==JSON.stringify(value))cloud.change(course,level,value);
          }
          const {last:ignored,stars,...rest}=d;
          const draft=d.levels?Object.fromEntries(Object.entries(d.levels).map(([id,{stars,...v}])=>[id,v])):rest;
          const json=JSON.stringify(draft);
          if(json!==draftCache[course]){
            draftCache[course]=json;
            write(()=>save(prefix+'d.'+course,draft));
          }
        }
      }
    };
    if(!current())return lock('账号已切换。');
    if(me.recording)window.paStudy=window.openStudy({me,current,prefix,save,read,write,settled:()=>pendingIO});
    for(const inert of document.querySelectorAll('script[type="text/pa-course"]')){
      const script=document.createElement('script');
      script.textContent=inert.textContent;
      inert.replaceWith(script);
    }
    me.switchPortal=async portal=>{
      if(exiting||!current())return;
      exiting=true;
      try{
        await pendingIO;
        if(!current())return;
        if(fault)throw Error('本机存储失败，请先保留当前页面。');
        if(!navigator.onLine)throw Error('网络中断，请联网后再切换。');
        if(queued().length)await flush();
        await pendingIO;
        if(!current())return;
        if(fault||writing||queued().length||unconfirmed.size||cloud?.notice()||
           Object.keys(localStorage).some(k=>k.startsWith(prefix+'study.')))
          throw Error('还有记录没有同步，请稍后再切换。');
        if(me.limited){location.replace('/family.html?report');return;}
        const result=await request('/api/switch',{portal});
        if(!current())return;
        localStorage.setItem(sessionKey,result.tag);
        if(result.child)sessionStorage.setItem('pa.family.child',String(result.child));
        location.replace('/family.html');
      }catch(e){exiting=false;if(current())alert(e.message||'切换失败，请稍后重试。');}
    };
    window.mountPAAccount(me,logout);
    if(!me.demo){
      const script=document.createElement('script');script.src='/review.js';
      script.onload=()=>window.enableReviews(me.tag);document.head.append(script);
    }
    if(home){
      const top=document.querySelector('.top');
      top.querySelector('h1').innerHTML='<img src="/favicon.svg" alt="">少儿编程平台';
      const summary=document.createElement('section');
      summary.id='summary';
      summary.innerHTML='<div><h2><span id="firstName"></span>，你好！</h2><p></p></div>';
      summary.querySelector('span').textContent=me.profile.nickname||me.name;
      summary.querySelector('p').textContent=entries.length?'已完成 '+wins.length+' 关　·　获得 '+wins.reduce((n,r)=>n+r.stars,0)+' 颗星星':'暂时没有可学课程，请联系管理员。';
      top.after(summary);
      if (!me.admin&&!me.demo) window.mountRanking(me,top,current,lock);
      else {
        const note=document.createElement('p');
        note.textContent='家长体验 · 单独保存进度，不计入学生统计和排行榜';
        summary.append(note);
      }
      const hint=top.querySelector('p');
      hint.textContent='选一门课，开始挑战';
      summary.append(hint);
      for(const card of document.querySelectorAll('.game')){
        if(!entries.some(([,m])=>m.entry===card.dataset.href))card.remove();
      }
      for(const [course,m] of entries){
        if(m.stage==='trial')document.querySelector('[data-href="'+m.entry+'"] .lv').textContent='试玩';
        const count=Object.keys(m.awards).filter(l=>earned(course,data[course],l)).length;
        document.querySelector('[data-href="'+m.entry+'"] .tip').textContent='已完成 '+count+' / '+Object.keys(m.awards).length+' 关';
      }
      if(me.recent){
        const m=catalog[me.recent],level=last[me.recent],n=Object.keys(m.awards).indexOf(level)+1;
        const resume=document.createElement('a');
        resume.href=m.entry+(me.recent==='command-car'?'?lv='+n:'#'+level);
        resume.id='resume';resume.textContent='继续学习 · '+m.title+' 第 '+n+' 关 →';
        resume.style='display:inline-block;color:white;background:#4c8331;box-shadow:0 3px #365e24;padding:10px 20px;border-radius:22px;text-decoration:none;font-size:16px;font-weight:700;margin:12px 0 5px';
        hint.replaceWith(resume);
      }
    }
    document.documentElement.classList.add('ready');
    // 浏览器唤醒时可能没有 online 事件。只在有待发记录时补传，避免空轮询接口。
    function resume(){
      if(!current()||document.hidden)return;
      if(queued().length||unconfirmed.size||retrying)flush();
    }
    addEventListener('online',flush);
    addEventListener('offline',()=>show());
    document.addEventListener('visibilitychange',resume);
    addEventListener('pageshow',resume);
    setInterval(resume,10000);
    addEventListener('focus',()=>{if(!current()&&!locked)leave();else flush();});
    addEventListener('beforeunload',e=>{if((fault||writing)&&current()){e.preventDefault();e.returnValue=true;}});
    flush();
  }catch(e){
    lock('学习记录加载失败，请检查网络与浏览器存储权限。');
    console.error(e);
  }
})();
