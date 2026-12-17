window.mountRanking=function(me,top,current,lock){
  const trophy='<svg viewBox="0 0 48 48" width="28" height="28" aria-hidden="true"><g stroke="#965923" stroke-width="2.4" stroke-linejoin="round"><path d="M14 10H4c0 10 3 15 14 15M34 10h10c0 10-3 15-14 15" fill="#ffdf71"/><path d="M12 6h24q0 21-10 23v7l7 3v3H15v-3l7-3v-7Q12 27 12 6Z" fill="#ffbd36"/></g><path fill="#fff8c6" d="m24 10 2.3 5 5.5.7-4 4 1 5.3-4.8-2.6-4.8 2.6 1-5.3-4-4 5.5-.7Z"/></svg>';
  const button=document.createElement('button');
  button.id='openRank';button.innerHTML=trophy+'排行榜';
  button.setAttribute('aria-haspopup','dialog');top.append(button);
  const box=document.createElement('dialog');
  box.id='rankBoard';box.setAttribute('aria-labelledby','rankTitle');
  box.innerHTML='<header>'+trophy+'<h2 id="rankTitle">编程小达人排行榜</h2><button type="button" aria-label="关闭排行榜">×</button></header><section></section>';
  document.body.append(box);
  const content=box.querySelector('section');
  let course='all',generation=0,timer,previous='';
  const clear=()=>{clearTimeout(timer);generation++;previous='';content.replaceChildren();};
  box.querySelector('header button').onclick=()=>box.close();
  box.onclose=clear;
  button.onclick=()=>{course='all';clear();box.showModal();load();};
  const message=t=>{content.innerHTML='<p role="status"></p>';content.firstChild.textContent=t;};
  function render(board){
    const mine=board.rows.find(r=>r.me);
    const focus=content.contains(document.activeElement)?document.activeElement.dataset.scope:undefined;
    const scroll=content.querySelector('.rankScroll')?.scrollTop||0;
    content.innerHTML='<nav aria-label="榜单范围"></nav><div class="rankNote"></div><div class="rankScroll"><table><thead><tr><th>名次</th><th>小伙伴</th><th>通关</th><th>星星</th></tr></thead><tbody></tbody></table></div><footer><span>只计正式课程 · 先比星星，再比通关数</span><button>关闭分享</button></footer>';
    for(const item of [{id:'all',title:'总榜'},...board.courses]){
      const tab=document.createElement('button');
      tab.textContent=item.title;tab.dataset.scope=item.id;
      tab.setAttribute('aria-pressed',String(course===item.id));
      tab.onclick=()=>{if(course!==item.id){course=item.id;previous='';content.querySelector('.rankScroll').scrollTop=0;load();}};
      content.querySelector('nav').append(tab);
      if(item.id===focus)tab.focus({preventScroll:true});
    }
    content.querySelector('.rankNote').textContent=mine?'我排第 '+mine.rank+' 名　·　共 '+board.rows.length+' 人参与':'暂时没有面向全体学员的课程。';
    const body=content.querySelector('tbody');
    for(const row of board.rows){
      const tr=body.insertRow();tr.className=row.me?'mine':'';
      const medal=tr.insertCell();
      medal.innerHTML='<span class="place">'+row.rank+'</span>';
      if(row.rank<4)medal.dataset.medal=String(row.rank);
      const name=tr.insertCell();
      name.innerHTML='<div>'+window.PAAvatars[row.avatar-1].svg+'<b></b>'+(row.me?'<em>我</em>':'')+'</div>';
      name.querySelector('b').textContent=row.nickname;
      tr.insertCell().innerHTML='<span>'+row.completed+' / '+board.total+'</span><progress max="'+board.total+'" value="'+row.completed+'" aria-label="已完成关卡"></progress>';
      tr.insertCell().innerHTML='<span class="gold">★</span> '+row.stars;
    }
    content.querySelector('.rankScroll').scrollTop=scroll;
    if(me.limited){content.querySelector('footer button').remove();return;}
    content.querySelector('footer button').onclick=()=>change(false,me.profile.profileRev);
  }
  function privateView(rev){
    if(me.limited){message('分享已关闭。登录码学习期间不能修改分享设置。');return;}
    content.innerHTML='<div class="rankPrivate">'+trophy+'<h3>想看看小伙伴的学习进度吗？</h3><p>开启后，参与排行榜的小伙伴能看到你的头像、姓名或小名、通关数和星星。</p><button>开启分享</button><button>暂不开启</button></div>';
    const [yes,no]=content.querySelectorAll('button');
    yes.onclick=()=>change(true,rev);no.onclick=()=>box.close();
  }
  async function change(sharing,profileRev){
    clear();message('正在保存…');
    const token=generation;
    try{
      const res=await fetch('/api/sharing',{method:'POST',headers:{'Content-Type':'application/json','X-PA-Tab':me.tag},
        body:JSON.stringify({sharing,profileRev}),signal:AbortSignal.timeout(7000)});
      if(!current())return;
      if(res.status===401||res.status===403)return lock('登录已失效，请重新登录。');
      if(res.status===409){if(token===generation)message('资料已在其他页面更新，请刷新后重试。');return;}
      if(!res.ok)throw Error();
      const profile=await res.json();
      if(current()&&profile.profileRev>me.profile.profileRev)me.profile=profile;
      if(token===generation)load();
    }catch{if(token===generation)message('无法确认保存结果，请联网后重新打开排行榜。');}
  }
  async function load(){
    if(!box.open||document.hidden||!current())return;
    clearTimeout(timer);
    const token=++generation;
    if(!previous)message('正在查看排行榜…');
    try{
      const res=await fetch('/api/ranking?course='+encodeURIComponent(course),{headers:{'X-PA-Tab':me.tag},cache:'no-store',signal:AbortSignal.timeout(5000)});
      const data=await res.json();
      if(!current()||token!==generation||!box.open)return;
      if(res.status===403&&data.error==='private'){
        previous='';privateView(data.profileRev);return;
      }
      if(res.status===401||res.status===403)return lock('登录已失效，请重新登录。');
      if(res.status===404&&course!=='all'){course='all';previous='';return load();}
      if(!res.ok)throw Error();
      const next=JSON.stringify([course,data]);
      if(next!==previous){render(data);previous=next;}
    }catch{
      if(token!==generation)return;
      previous='';message('暂时看不到排行榜，联网后会自动重试。');
    }finally{
      if(token===generation&&box.open&&current())timer=setTimeout(load,5000);
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();else load();});
  addEventListener('pagehide',clear);
  addEventListener('offline',()=>{if(box.open){clear();message('请联网后查看排行榜。');}});
  addEventListener('online',load);
  addEventListener('focus',load);
};
