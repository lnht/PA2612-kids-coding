// 每个编辑页独占一个加密待发槽。确认时只删除发送的那一版，不删除发送期间发生的新修改。
window.openDrafts=async function({me,current,lock,prefix,save,read,write,show,settled}){
  const owner=crypto.randomUUID(),base=prefix+'pending.';
  const slots=new Map(),pending=()=>Object.keys(localStorage).filter(k=>k.startsWith(base));
  const id=(c,l)=>c+'/'+l;
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const visible=r=>me.catalog[r.course]?.format===r.format&&Object.hasOwn(me.catalog[r.course].awards,r.level);
  const slot=(course,level)=>slots.get(id(course,level));
  for(const [course,m] of Object.entries(me.catalog))
    for(const level of Object.keys(m.awards))slots.set(id(course,level),{course,level,format:m.format,rev:0,program:null});
  for(const r of me.drafts)if(visible(r))Object.assign(slot(r.course,r.level),r);
  let timer,busy=false,again=false,problem='',resolving=false;
  function schedule(delay=250){clearTimeout(timer);timer=setTimeout(flush,delay);}
  function enqueue(r){
    const k=base+id(r.course,r.level)+'.'+owner;
    const record=structuredClone({...r,owner,at:Date.now()});
    write(()=>save(k,record));
    problem='草稿等待同步';show();schedule();
  }
  function change(course,level,value){
    const r=slot(course,level);
    if(!current()||!r||equal(r.program,value))return;
    r.program=structuredClone(value);
    enqueue(r);
  }
  // 只接收旧版同一账号加密保存的程序。离线发行的无身份存储永远不读。
  for(const [course,m] of Object.entries(me.catalog)){
    if(course==='command-car'||localStorage.getItem(prefix+'imported.'+course))continue;
    const old=await read(prefix+'d.'+course);
    if(old)for(const level of Object.keys(m.awards)){
      const program=course==='robot-kitchen'?old[level]?.program:old.drafts?.[course==='bp-i01'?level+(['l01','l02'].includes(level)?'-handoff':'-v2'):level];
      const r=slot(course,level);
      if(program!=null&&!equal(r.program,program)){
        r.program=program;r.rev=0;enqueue(r);
      }
    }
    await settled();
    localStorage.setItem(prefix+'imported.'+course,'1');
  }
  const records=[];
  for(const k of pending()){
    const r=await read(k);
    if(r&&visible(r))records.push(r);
  }
  for(const r of records.sort((a,b)=>a.at-b.at))Object.assign(slot(r.course,r.level),r);
  function choose(k,raw,r,remote){
    if(resolving||!current())return;
    resolving=true;
    const box=document.createElement('dialog');
    box.id='draftChoice';
    box.style='margin:auto;width:min(92vw,420px);border:none;padding:24px;border-radius:22px;color:#203d34;font:16px/1.6 system-ui';
    const number=Object.keys(me.catalog[r.course].awards).indexOf(r.level)+1;
    box.innerHTML='<strong>这关有两份不同的程序</strong><p></p><button>使用本机这份</button> <button>使用云端这份</button>';
    box.querySelector('p').textContent=me.catalog[r.course].title+' · 第 '+number+' 关。另一台设备也保存过。选择后会替换另一份，并重新打开页面。';
    box.oncancel=e=>e.preventDefault();
    box.querySelectorAll('button').forEach((b,i)=>{
      b.style='background:'+(i?'#e6f1de':'#33672e')+';color:'+(i?'#254d28':'white')+';border:none;padding:12px;border-radius:15px;font:inherit;cursor:pointer';
      b.onclick=async()=>{
        if(!current())return;
        await settled();
        await navigator.locks.request(prefix+'draft',async()=>{
          if(!current()||localStorage.getItem(k)!==raw)return;
          if(i===1)localStorage.removeItem(k);
          else await save(k,{...r,rev:remote.rev});
        });
        if(current())location.reload();
      };
    });
    document.body.append(box);box.showModal();
  }
  async function flush(){
    if(!current()||resolving)return;
    if(busy){again=true;return;}
    busy=true;problem='';
    try{
      await settled();
      await navigator.locks.request(prefix+'draft',async()=>{
        for(const k of pending()){
          if(!current())break;
          const raw=localStorage.getItem(k),r=await read(k);
          if(!r)continue;
          if(!visible(r)){problem='有草稿待课程恢复后同步';continue;}
          const {course,level,format,rev,program}=r;
          const result=await fetch('/api/draft',{method:'POST',signal:AbortSignal.timeout(10000),
            headers:{'Content-Type':'application/json','X-PA-Tab':me.tag},body:JSON.stringify({course,level,format,rev,program})});
          if(!current())return;
          if([401,403].includes(result.status))return lock('登录已失效，请重新登录。');
          if(result.status===413){problem='程序太大，仅保存在本机';continue;}
          const info=await result.json();
          if(info.unavailable){problem='有草稿待课程恢复后同步';continue;}
          if(result.status===409){
            if(localStorage.getItem(k)===raw){choose(k,raw,r,info);return;}
            again=true;continue;
          }
          if(!result.ok)throw Error('draft');
          const local=slot(course,level);
          if(r.owner===owner||equal(local.program,program))local.rev=info.rev;
          if(localStorage.getItem(k)===raw)localStorage.removeItem(k);
          else{
            // 同一个页面在前一版发送期间继续编辑，下一版以本次确认为基线。
            write(async()=>{
              const later=await read(k);
              if(later&&later.owner===r.owner&&later.rev===rev)await save(k,{...later,rev:info.rev});
            });
            await settled();again=true;
          }
        }
      });
    }catch{problem='草稿等待同步 · 联网后重试';schedule(5000);}
    finally{
      busy=false;show();
      if(again){again=false;schedule();}
    }
  }
  document.addEventListener('visibilitychange',()=>{if(current()&&!document.hidden&&pending().length)schedule(0);});
  addEventListener('online',()=>schedule(0));
  addEventListener('focus',()=>schedule(0));
  schedule(0);
  return {change,get:(c,l)=>slot(c,l)?.program,notice:()=>problem||(pending().length?'草稿等待同步':'')};
};
