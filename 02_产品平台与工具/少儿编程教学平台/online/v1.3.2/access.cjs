'use strict';
const {random,derive,digest,transaction}=require('./db.cjs');
const {randomBytes}=require('node:crypto');
const validName=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{3,24}$/.test(s);
const person=p=>typeof p?.nickname==='string'&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ·•'-]{0,19}$/u.test(p.nickname)&&p.nickname.trim()===p.nickname&&Number.isInteger(p.avatar)&&p.avatar>=1&&p.avatar<=16;
const relation=r=>['爸爸','妈妈','爷爷','奶奶','外公','外婆','其他'].includes(r);
const password=v=>typeof v==='string'&&v.trim().length>=10&&v.length<=128;
const child=c=>person(c)&&['boy','girl'].includes(c.gender)&&typeof c.sharing==='boolean'&&
 Object.keys(c).every(k=>['nickname','avatar','gender','sharing'].includes(k));
const bad=(error='请核对填写的资料。',status=400)=>[status,{error}];
module.exports=db=>{
 const get=(s,...a)=>db.prepare(s).get(...a),run=(s,...a)=>db.prepare(s).run(...a);
 const exists=n=>get('SELECT 1 FROM users WHERE name=?',n);
 const mine=(u,id)=>Number.isSafeInteger(id)&&get('SELECT u.* FROM users u JOIN guardians g ON g.child=u.id WHERE u.id=? AND g.adult=? AND u.active AND NOT u.admin AND NOT u.parent',id,u.id);
 const roles=id=>db.prepare('SELECT role FROM permissions WHERE uid=?').all(id).map(v=>v.role);
 function createParent(p){
   const salt=random();
   return run('INSERT INTO users(name,salt,hash,vault,parent,sharing,nickname,avatar,mustSetup) VALUES(?,?,?,?,1,0,?,?,0)',
     p.name,salt,derive(p.password,salt),random(),p.nickname,p.avatar).lastInsertRowid;
 }
 function createProfile(p){
   const id=get('SELECT coalesce(max(id),0)+1 id FROM users').id;
   return run('INSERT INTO users(id,name,vault,sharing,nickname,gender,avatar,mustSetup) VALUES(?,?,?,?,?,?,?,0)',
     id,'#'+id,random(),+p.sharing,p.nickname,p.gender,p.avatar).lastInsertRowid;
 }
 function bind(uid,id,r){
   run('INSERT INTO guardians(adult,child,relation) VALUES(?,?,?)',uid,id,r);
   run('INSERT INTO audit(at,actor,action,target) VALUES(?,?,?,?)',Date.now(),uid,'bind',String(id));
   return [200,{id}];
 }
 function invite(u,b){
   if(Object.keys(b).length!==1||b.action!=='invite')return bad();
   const code=randomBytes(18).toString('base64url'),expires=Date.now()+86400000;
   run('DELETE FROM invites WHERE expires<=?',Date.now());
   run('INSERT INTO invites(signature,issuer,expires) VALUES(?,?,?)',digest(code),u.id,expires);
   run('INSERT INTO audit(at,actor,action,target) VALUES(?,?,?,?)',Date.now(),u.id,'invite','new');
   return [200,{code,expires}];
 }
 function join(b,u){
   const keys=u?['action','child','relation']:['code','adult','child','relation'];
   if(Object.keys(b).some(k=>!keys.includes(k)))return bad();
   return transaction(db,()=>{
     const {adult,child:c,relation:r,code}=b;
     if(!u){
       if(typeof code!=='string'||code.length!==24||
          !get('SELECT 1 FROM invites WHERE signature=? AND child IS NULL AND expires>?',digest(code),Date.now()))
         return bad('邀请无效、已使用或已过期。');
       if(!person(adult)||!validName(adult.name)||!password(adult.password)||exists(adult.name)||
          get('SELECT 1 FROM reserved_names WHERE name=?',adult.name))
         return bad('请核对家长资料或更换账号。');
     }
     if(!relation(r))return bad('请选择与孩子的关系。');
     if(!child(c))return bad('请填写完整的孩子资料。');
     const uid=u?.id??createParent(adult);
     if(!u)run('DELETE FROM invites WHERE signature=?',digest(code));
     return bind(uid,createProfile(c),r);
   });
 }
 // 家长资料与密码初始化分开处理。双端由同一份服务端资料决定是否需要补填。
 function missing(u){
   const kids=db.prepare(`SELECT g.child AS id,g.relation,c.nickname FROM guardians g JOIN users c
     ON c.id=g.child WHERE g.adult=? ORDER BY g.child`).all(u.id);
   if(person(u)&&kids.every(k=>relation(k.relation)))return null;
   return {nickname:u.nickname==='家长'&&!u.avatar?'':u.nickname,avatar:u.avatar,profileRev:u.profileRev,children:kids};
 }
 function complete(u,b){
   return transaction(db,()=>{
     const current=missing(get('SELECT * FROM users WHERE id=?',u.id));
     if(!current||current.profileRev!==b.profileRev)return bad('资料已更新，请刷新页面。',409);
     if(!person(b)||Object.keys(b).some(k=>!['nickname','avatar','profileRev','relations'].includes(k)))
       return bad('请填写家长姓名并选择头像。');
     const rows=b.relations;
     if(!Array.isArray(rows)||rows.length!==current.children.length||
       !rows.every(r=>relation(r?.relation)&&Object.keys(r).length===2)||
       !current.children.every(k=>rows.some(r=>r.child===k.id)))
       return bad('请为每个孩子选择与您的关系。');
     run('UPDATE users SET nickname=?,avatar=?,profileRev=profileRev+1 WHERE id=? AND parent=1',b.nickname,b.avatar,u.id);
     for(const r of rows)run('UPDATE guardians SET relation=? WHERE adult=? AND child=?',r.relation,u.id,r.child);
     return [200,{}];
   });
 }
 function status(u,b){
   if(!Number.isSafeInteger(b.id))return bad();
   return transaction(db,()=>{
     if(!run('UPDATE users SET active=? WHERE id=? AND NOT parent AND NOT admin',+(b.action==='enable'),b.id).changes)return bad();
     run('DELETE FROM sessions WHERE uid=?',b.id);
     run('DELETE FROM invites WHERE child=?',b.id);
     run('INSERT INTO audit(at,actor,action,target) VALUES(?,?,?,?)',Date.now(),u.id,b.action,String(b.id));
     return [200,{}];
   });
 }
 function change(u,b){
   const c=mine(u,b.child);
   if(!c||!relation(b.relation)||!child(b.profile))return bad('请核对孩子资料。');
   return transaction(db,()=>{
     const p=b.profile;
     if(!run('UPDATE users SET nickname=?,gender=?,avatar=?,sharing=?,profileRev=profileRev+1 WHERE id=? AND profileRev=?',p.nickname,p.gender,p.avatar,+p.sharing,c.id,b.profileRev).changes)return bad('资料已变化，请刷新后再试。',409);
     run('UPDATE guardians SET relation=? WHERE adult=? AND child=?',b.relation,u.id,c.id);
     return [200,{}];
   });
 }
 return {roles,invite,join,mine,change,status,missing,complete};
};
