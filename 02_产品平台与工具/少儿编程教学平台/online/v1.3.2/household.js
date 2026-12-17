'use strict';
const familyFaces=(list,key)=>`<fieldset class="portraits"><legend>选一个头像</legend>${list.map(a=>`<label title="${a.label}"><input required type="radio" name="${key}avatar" value="${a.id}" aria-label="${a.label}">${a.svg}</label>`).join('')}</fieldset>`;
const relationshipOptions=`${['爸爸','妈妈','爷爷','奶奶','外公','外婆','其他'].map(r=>'<option>'+r+'</option>').join('')}`;
window.houseForm=(form,register,onSubmit,current=null)=>{
 const account=()=>`<label>家长账号<input name="aname" required autocomplete="off" pattern="[a-zA-Z0-9_\\-]{3,24}" placeholder="3–24 位英文、数字、下划线或短横线"></label>`;
 const person=(k,list)=>`<label>${k==='a'?'家长姓名':'孩子姓名或小名'}<input name="${k}nick" maxlength="20" required></label>${familyFaces(list,k)}`;
 form.classList.add('house');
 form.innerHTML=`${register?`<section class="block"><h2>1　账号信息</h2>
   <label>注册邀请<input name="code" required autocomplete="off" placeholder="输入一次性邀请"></label>
   ${account()}<label>设置家长密码<input type="password" name="apw" minlength="10" required maxlength="128" placeholder="至少 10 位，请勿与孩子共享" autocomplete="new-password"></label>
   <label>确认密码<input type="password" name="repeat" required autocomplete="new-password"></label></section>
   <section class="block"><h2>2　家长信息</h2>${person('a',AdultFaces)}</section>`:''}
   <section class="${register?'block':''}">${register?'<h2>3　孩子信息</h2>':''}
   <label>我是孩子的<select name="relation" required><option value="">请选择关系</option>${relationshipOptions}</select></label>
   <div id="newchild"><label>孩子性别<select name="gender" required><option value="">请选择</option><option value="boy">男孩</option><option value="girl">女孩</option></select></label>
   ${person('c',PAAvatars)}
   ${current?'':`<label><input name="share" type="checkbox" checked> 分享姓名、头像、进度和星星，参与排行榜</label>
   <small>关闭后不能查榜，学习记录仍会保存。</small>`}</div></section>
   <output role="alert"></output><button class="primary">${register?'完成注册':'保存孩子信息'}</button>`;
 const f=form.elements,msg=form.querySelector('output'),submit=form.querySelector('button');
 if(current){
    f.relation.value=current.relation;f.cnick.value=current.nickname;f.gender.value=current.gender||'';
    f.cavatar.value=String(current.avatar);
 }
 form.onsubmit=async e=>{
   e.preventDefault();
   if(submit.disabled)return;
   const row=k=>({nickname:f[k+'nick'].value.trim(),avatar:+f[k+'avatar'].value});
   const profile={...row('c'),gender:f.gender.value,sharing:current?!!current.sharing:f.share.checked};
   const data={relation:f.relation.value};
   if(current)Object.assign(data,{action:'editChild',profile,child:current.id,profileRev:current.profileRev});
   else{
     data.child=profile;
     if(register){
       data.code=f.code.value.trim();
       if(f.apw.value!==f.repeat.value){msg.textContent='两次密码不一致。';return;}
       data.adult={...row('a'),name:f.aname.value.trim(),password:f.apw.value};
     }
   }
   submit.disabled=true;msg.textContent='正在保存…';
   try{await onSubmit(data);}
   catch(err){
      msg.textContent=err instanceof TypeError?'连接中断，请核对账号状态后重试。':err.message;
   }finally{submit.disabled=false;}
 };
};
if(document.querySelector('#signup'))houseForm(document.querySelector('#signup'),true,async data=>{
 const res=await fetch('/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!res.ok){const d=await res.json();throw Error(d.error||'注册未完成，请检查资料。');}
 document.querySelector('main').innerHTML=`<h1>家庭注册完成</h1><p>家长可用同一个账号进入两端。孩子单独学习时，请在家长端生成临时登录码。</p><p><a href="/login.html?parent">进入家长端</a>　<a href="/login.html?learn">进入学习端</a></p>`;
});
