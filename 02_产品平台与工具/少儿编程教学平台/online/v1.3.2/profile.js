(()=>{
  'use strict';
  const avatars=location.pathname==='/family.html'?window.AdultFaces:window.PAAvatars;
  const session='pa.session';
  const login=()=>location.replace((location.pathname.startsWith('/op/')||location.pathname==='/admin.html')?'/op':'/login.html');
  const icon=(d)=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const editIcon=icon('M15 5l4 4M4 20l5-1L21 7a2 2 0 000-3l-1-1a2 2 0 00-3 0L5 15z');
  const exitIcon=icon('M10 4H5a2 2 0 00-2 2v12a2 2 0 002 2h5M9 12h12m-5-5 5 5-5 5');
  function editor(el,account,initial,done,cancel){
    const profile=account.profile||account;
    const staff=!!(account.admin||account.parent),role=account.parent?'家长':account.admin?'管理员':'学生';
    const tag=account.tag;
    const reset=initial && account.reset;
    el.innerHTML=`<form class="pa-form" autocomplete="off">
      <h1 id="pa-title">${reset?'设置新密码':initial?'认识一下你':'编辑个人信息'}</h1>
      <div class="pa-sub">${initial?role+'账号 <b></b>':'登录账号 <b></b> · '+role}</div>
      <div class="pa-columns">
      <div class="pa-data">
        ${reset?'':`<label for="pa-nick">${staff?'显示姓名':'姓名或小名'}</label><input id="pa-nick" type="text" name="nickname" placeholder="大家怎么称呼你？" required maxlength="20" autocomplete="off">
        <fieldset><legend>性别</legend><div class="pa-genders"><label><input type="radio" name="gender" value="boy" required>${staff?'男':'男孩'}</label><label><input type="radio" name="gender" value="girl" required>${staff?'女':'女孩'}</label></div></fieldset>`}
        ${initial?`<label for="pa-new">设置新密码</label><input id="pa-new" type="password" autocomplete="new-password" placeholder="至少 10 位，不能与原密码相同" name="password" minlength="10" maxlength="128" required>
        <label for="pa-repeat">再输一次新密码</label><input id="pa-repeat" type="password" autocomplete="new-password" name="repeat" placeholder="再输入一遍" required maxlength="128">`:'<p class="pa-help">修改资料不会改变登录账号和已保存的进度。</p>'}
      </div>
      ${reset?'':`<fieldset class="pa-choices"><legend>选一个头像</legend>
        <div class="pa-grid">${avatars.map(a=>`<label title="${a.label}"><input type="radio" name="avatar" value="${a.id}" aria-label="${a.label}" required>${a.svg}<span>✓</span></label>`).join('')}</div>
      </fieldset>`}
      </div>
      ${reset||staff?'':`<label class="pa-share"><span>在排行榜分享进度和星星<small>开启后，参与排行榜的小伙伴能看到我的头像、姓名或小名、通关数和星星。关闭后，我不再上榜，也看不到排行榜。进度照常保存，教学记录不受影响。</small></span><input type="checkbox" role="switch" name="sharing" id="pa-sharing" aria-label="在排行榜分享进度和星星"></label>`}
      <output role="alert"></output>
      <div class="pa-actions">${initial?'':'<button type="button" class="pa-cancel">取消</button>'}
      <button type="submit">${initial?(account.parent?'保存并进入家庭陪学':staff?'保存并进入工作台':'保存，开始学习'):'保存修改'}</button></div>
    </form>`;
    const f=el.querySelector('form'),msg=f.querySelector('output');
    if(account.parent&&!reset)f.querySelector('.pa-genders').closest('fieldset').remove();
    if(!reset&&!staff)f.elements.sharing.checked=profile.sharing!==false;
    f.querySelector('b').textContent=account.name;
    if(!initial){
      f.elements.nickname.value=profile.nickname||'';
      if(!account.parent)f.elements.gender.value=profile.gender;
      f.elements.avatar.value=String(profile.avatar);
      f.querySelector('.pa-cancel').onclick=cancel;
    }
    f.onsubmit=async event=>{
      event.preventDefault();
      if(localStorage.getItem(session)!==tag)return login();
      const data=new FormData(f),body={profileRev:profile.profileRev};
      if(!reset){
        body.nickname=data.get('nickname').trim();
        if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ·•'-]{0,19}$/u.test(body.nickname)){
          msg.textContent='请输入 1 至 20 个字的名字或小名，以文字或数字开头。';return;
        }
        if(!staff)body.sharing=f.elements.sharing.checked;
        body.gender=data.get('gender');body.avatar=Number(data.get('avatar'));
      }
      if(initial){
        body.password=data.get('password');
        if(body.password!==data.get('repeat')){msg.textContent='两次输入的密码不一致。';return;}
      }
      const save=f.querySelector('[type=submit]');
      if(save.disabled)return;
      save.disabled=true; msg.textContent='正在保存…';
      try{
        const response=await fetch(initial?'/api/setup':'/api/profile',{method:'POST',
          headers:{'Content-Type':'application/json','X-PA-Tab':tag},body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
        if(localStorage.getItem(session)!==tag || [401,403].includes(response.status))return login();
        const result=await response.json();
        if(!response.ok){
          msg.textContent=result.error==='password'?'新密码至少 10 位，不能与原密码相同。':
            response.status===409?'资料在其他页面有更新，请取消后重新打开。':'保存失败，请检查填写内容。';
          return;
        }
        if(initial){localStorage.setItem(session,result.tag);location.replace(account.parent?'/family.html':staff?'/op/home':'/index.html');}
        else done(result);
      }catch{msg.textContent=initial?'无法确认保存结果，请检查网络。请尝试用新密码登录。':'网络中断，请检查后重试。';}
      finally{save.disabled=false;}
    };
  }
  async function setup(){
    const el=document.getElementById('setup'),tag=localStorage.getItem(session);
    if(!tag)return login();
    addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    addEventListener('storage',()=>{if(localStorage.getItem(session)!==tag)login();});
    document.querySelector('#switch').onclick=async e=>{
      e.preventDefault();
      if(localStorage.getItem(session)===tag){
        localStorage.removeItem(session);
        try{await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json','X-PA-Tab':tag},body:'{}',signal:AbortSignal.timeout(4000)});}
        catch{if(!localStorage.getItem(session))document.cookie='paDevice=; Path=/; Max-Age=0';}
      }
      login();
    };
    try{
      const res=await fetch('/api/setup',{headers:{'X-PA-Tab':tag}});
      if(!res.ok)return login();
      const account=await res.json();
      if(account.tag!==tag)return login();
      editor(el,account,true);
    }catch{el.textContent='账号暂时无法读取，请联网后刷新页面。';}
  }
  if(document.body.classList.contains('pa-setup')){setup();return;}
  window.mountPAAccount=(me,logout,workbench=false)=>{
    const menu=document.createElement('div');
    menu.className='pa-menu';menu.id='pa-menu';menu.hidden=true;
    menu.innerHTML=`<div class="pa-summary"><i></i><div><b></b><small></small></div></div>
      <button id="pa-edit">${editIcon}编辑个人信息</button>
      <button id="pa-password">${icon('M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v2')}修改密码</button>
      <button id="logout">${exitIcon}退出账号</button>`;
    const dialog=document.createElement('dialog');
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    dialog.className='pa-card';dialog.setAttribute('aria-labelledby','pa-title');
    document.body.append(menu,dialog);
    menu.addEventListener('click',e=>{if(e.target.closest('button'))hide();});
    if(me.demo)for(const k of ['#pa-edit','#pa-password'])menu.querySelector(k).hidden=true;
    let anchor;
    const hide=()=>{menu.hidden=true;anchor?.setAttribute('aria-expanded','false');};
    function draw(){
      const svg=(avatars[me.profile.avatar-1]||avatars[0]).svg;
      anchor.innerHTML=svg+'<span></span>'+icon('M6 9l6 6 6-6');
      const displayName=me.profile.nickname||me.name;
      anchor.querySelector('span').textContent=displayName;
      anchor.setAttribute('aria-label','账号菜单，'+displayName);
      anchor.title=displayName;document.querySelector('#firstName')?.replaceChildren(displayName);
      menu.querySelector('i').innerHTML=svg;
      menu.querySelector('b').textContent=displayName;
      menu.querySelector('small').textContent=me.demo?'家长体验':me.parent?me.name+' · 家长':me.admin?me.name+' · 运营平台':me.limited?'临时登录码':'学习端';
      if(workbench) document.querySelector('#pa-prompt')?.remove();
    }
    function place(){
      if(menu.hidden)return;
      const box=anchor.getBoundingClientRect();
      menu.style.right=Math.max(8,innerWidth-box.right)+'px';
      menu.style.top=(box.bottom+6)+'px';
    }
    let portalButton;
    function bind(){
      const next=document.getElementById('whoBtn')||document.getElementById('pa-account');
      if(!next||next===anchor)return;
      hide();anchor=next;
      if(portalButton)anchor.before(portalButton);
      anchor.className='pa-account';
      anchor.setAttribute('aria-controls',menu.id);
      anchor.removeAttribute('aria-haspopup');
      anchor.setAttribute('aria-expanded','false');
      anchor.onclick=()=>{
        if(!menu.hidden)return hide();
        menu.hidden=false;anchor.setAttribute('aria-expanded','true');place();
        menu.querySelector('button').focus({preventScroll:true});
      };
      draw();
    }
    const bar=document.getElementById('topbar');
    if(bar){
      new MutationObserver(bind).observe(bar,{childList:true,subtree:true});
    }else if(!workbench){
      const button=document.createElement('button');button.type='button';button.id='pa-account';
      document.querySelector('#app .acts,body > .top').append(button);
    }
    bind();
    document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!anchor?.contains(e.target))hide();});
    document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&!anchor?.contains(e.target))hide();});
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!menu.hidden){e.stopPropagation();hide();anchor.focus();}
    },true);
    addEventListener('resize',place);addEventListener('scroll',place,true);
    if(me.admin){
      if(workbench&&!me.profile.nickname){
        const prompt=document.createElement('button');
        prompt.type='button'; prompt.id='pa-prompt';
        prompt.textContent='完善个人资料，选择姓名和头像 →';
        prompt.onclick=()=>menu.querySelector('#pa-edit').click();
        document.querySelector('main').prepend(prompt);
      }
    }
    menu.querySelector('#pa-password').onclick=()=>{
      hide();
      dialog.innerHTML=`<form class="pa-form pa-password-form">
        <h1 id="pa-title">修改密码</h1><div class="pa-sub">登录账号 <b></b></div>
        <div class="pa-data">
          <label for="pa-current">当前密码</label><input id="pa-current" type="password" autocomplete="current-password" required maxlength="128">
          <label for="pa-new">新密码</label><input id="pa-new" type="password" autocomplete="new-password" required minlength="10" maxlength="128" placeholder="至少 10 位，不能与当前密码相同">
          <label for="pa-repeat">确认新密码</label><input id="pa-repeat" type="password" autocomplete="new-password" required maxlength="128">
        </div>
        <p class="pa-help">修改后，此浏览器保持登录，其他设备需要重新登录。</p>
        <output role="alert"></output>
        <div class="pa-actions"><button type="button" class="pa-cancel">取消</button><button type="submit">保存新密码</button></div></form>`;
      const form=dialog.querySelector('form'), msg=form.querySelector('output');
      form.querySelector('b').textContent=me.name;
      const cancel=form.querySelector('.pa-cancel'),save=form.querySelector('[type=submit]');
      cancel.onclick=()=>dialog.close();
      form.onsubmit=async event=>{
        event.preventDefault();
        if(save.disabled)return;
        if(localStorage.getItem(session)!==me.tag)return login();
        const current=form.querySelector('#pa-current').value, password=form.querySelector('#pa-new').value;
        if(password!==form.querySelector('#pa-repeat').value){msg.textContent='两次输入的新密码不一致。';return;}
        if(password.trim().length<10||password===current){msg.textContent='新密码至少 10 位，不能和当前密码相同。';return;}
        save.disabled=cancel.disabled=true;
        msg.textContent='正在保存…';
        try{
          const r=await fetch('/api/password',{method:'POST',headers:{'Content-Type':'application/json','X-PA-Tab':me.tag},
            body:JSON.stringify({current,password}),signal:AbortSignal.timeout(12000)});
          if(localStorage.getItem(session)!==me.tag||[401,403].includes(r.status))return login();
          if(!r.ok){
            const detail=await r.json();
            msg.textContent=r.status===429?'尝试过多，请稍后再试。':detail.error==='current'?'当前密码不正确。':'未保存，请检查输入后重试。';
            return;
          }
          if(!form.isConnected)return;
          form.innerHTML='<h1 id="pa-title">密码已修改</h1><p>其他设备已退出登录。</p><div class="pa-actions"><button type="button">完成</button></div>';
          form.querySelector('button').onclick=()=>dialog.close();
          form.querySelector('button').focus();
        }catch{msg.textContent='无法确认结果，请联网后用新密码尝试登录。';}
        finally{save.disabled=cancel.disabled=false;}
      };
      dialog.showModal();
    };
    dialog.addEventListener('cancel',e=>{if(dialog.querySelector('[type=submit]:disabled'))e.preventDefault();});
    menu.querySelector('#logout').onclick=()=>{hide();logout();};
    dialog.onclose=()=>{dialog.replaceChildren();anchor?.focus({preventScroll:true});};
    async function refresh(){
      try{
        const res=await fetch('/api/account',{headers:{'X-PA-Tab':me.tag}});
        if(res.status===401||res.status===403)return login();
        if(!res.ok)return;
        const info=await res.json();
        if(info.tag===me.tag&&info.profile.profileRev>me.profile.profileRev){me.profile=info.profile;draw();}
      }catch{}
    }
    if(me.admin||me.parent)addEventListener('focus',refresh);
    menu.querySelector('#pa-edit').onclick=()=>{
      hide();
      editor(dialog,me,false,value=>{me.profile=value;draw();dialog.close();},()=>{dialog.close();refresh();});
      dialog.showModal();
    };
    if(!me.parent&&!me.admin){
      menu.querySelector('#pa-password').remove();menu.querySelector('#pa-edit').remove();
      const go=document.createElement('button');
      go.id='toParent';go.type='button';go.className='portal-btn';
      go.setAttribute('aria-label','切换到家长端');go.title='切换到家长端';
      go.innerHTML=icon('M15 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M12 7a3.5 3.5 0 1 1-7 0a3.5 3.5 0 1 1 7 0 M16 4a3.5 3.5 0 0 1 0 7 M18 14a4 4 0 0 1 4 4v2')+'<span><i>切换到</i>家长端</span>';
      go.onclick=()=>me.switchPortal('parent');
      portalButton=go;if(anchor)anchor.before(go);
      if(!me.limited){
        const swap=document.createElement('button');swap.id='swapChild';swap.textContent='切换孩子';
        swap.onclick=()=>me.switchPortal('choose');menu.querySelector('#logout').before(swap);
      }
    }
  };
})();
