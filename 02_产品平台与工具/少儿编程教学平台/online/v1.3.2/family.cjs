'use strict';
const { randomInt, createHmac } = require('node:crypto');
const fs=require('node:fs'), path=require('node:path');
const {random, derive, transaction, location}=require('./db.cjs');
const catalog=require('./catalog.json'),design=require('./design.json');
module.exports=function family(db,ops){
  // 仅存不可直接兑换的校验值，密钥与 SQLite 备份分开。恢复备份撤销全部旧码。
  const file=path.join(path.dirname(location()),'pass-key');
  if(!fs.existsSync(file))fs.writeFileSync(file,random(),{mode:0o600,flag:'wx'});
  const secret=fs.readFileSync(file);
  if(secret.length!==64)throw Error('临时登录码密钥不可用');
  const sign=value=>createHmac('sha256',secret).update(value).digest('hex');
  const run=(sql,...args)=>db.prepare(sql).run(...args);
  const get=(sql,...args)=>db.prepare(sql).get(...args);
  const all=(sql,...args)=>db.prepare(sql).all(...args);
  const err=(status,error)=>[status,{error}];
  const deny=()=>err(403,'没有权限，请核对家庭关联。');
  const ok=(body={})=>[200,body];
  const loginName=s=>typeof s==='string' && /^[a-zA-Z0-9_-]{3,24}$/.test(s);
  const limit=(key,count,ms,now)=>{
    const r=get('SELECT * FROM limits WHERE bucket=?',key);
    if(!r||r.until<=now)run('INSERT OR REPLACE INTO limits VALUES(?,?,1)',key,now+ms);
    else if(r.hits>=count)return false;
    else run('UPDATE limits SET hits=hits+1 WHERE bucket=?',key);
    return true;
  };
  function redeem(body,token,start){
    const {name,code}=body;
    if(!loginName(name)||typeof code!=='string'||!/^\d{6}$/.test(code)||Object.keys(body).length!==2)return err(400,'请填写家长账号和六位临时登录码');
    return transaction(db,()=>{
      const now=Date.now();
      run('DELETE FROM limits WHERE until<=?',now);
      if(!limit('all',120,60000,now)||!limit('try:'+sign(name),5,60000,now))return err(429,'请稍后再试');
      const mac=sign(code);
      const row=get(`SELECT p.* FROM passes p JOIN users c ON c.id=p.child JOIN users a ON a.id=p.adult
        JOIN guardians g ON g.child=c.id AND g.adult=a.id
        WHERE a.name=? AND p.signature=? AND c.admin=0 AND c.parent=0 AND c.active=1 AND c.mustSetup=0 AND a.active=1
        AND a.parent=1 AND p.tag IS NULL AND p.expires>?`,name,mac,now);
      const invalid=()=>err(401,'家长账号或临时登录码无效，请联系家长。');
      if(!row){
        // 同一家庭可能有多个未用码。按家长限流，不把错误尝试随意记到某个孩子头上。
        if(!limit('wrong:'+sign(name),9,600000,now)){
          run('DELETE FROM passes WHERE adult=(SELECT id FROM users WHERE name=? AND parent=1) AND tag IS NULL',name);
          // 保留本窗口的错误计数。新码兑换成功或窗口到期才清零。
        }
        return invalid();
      }
      run('DELETE FROM limits WHERE bucket=?','wrong:'+sign(name));
      run('UPDATE limits SET hits=hits-1 WHERE bucket=?','try:'+sign(name));
      run('DELETE FROM sessions WHERE token=? OR expiry<=?',token,now);
      const session=start(row.child,false,random(),row.expires);
      if(run('UPDATE passes SET tag=? WHERE child=? AND tag IS NULL AND expires>?',session.tag,row.child,Date.now()).changes!==1){
        run('DELETE FROM sessions WHERE uid=? AND tag=?',row.child,session.tag);
        return invalid();
      }
      return ok({...session,expires:row.expires});
    });
  }
  function overview(u,only=null){
    const children=all(`SELECT u.id,u.nickname,u.gender,u.avatar,g.relation,u.recent,u.active,u.mustSetup,u.sharing,u.profileRev FROM users u JOIN guardians g
      ON u.id=g.child WHERE g.adult=? AND u.admin=0 AND u.parent=0 AND (? IS NULL OR u.id=?) ORDER BY u.id`,u.id,only,only);
    const now=Date.now();
    for(const c of children){
      const p=get('SELECT adult,issued,expires,tag IS NOT NULL AS used FROM passes WHERE child=? AND expires>?',c.id,now);
      if(p&&!only)c.pass={issued:p.issued,expires:p.expires,used:!!p.used,mine:p.adult===u.id};
      const events=all('SELECT course,level,phase,kind,at,ok,reason FROM study WHERE uid=? ORDER BY at,id',c.id);
      const wins=all("SELECT course,level,stars,updated,'formal' AS phase FROM wins WHERE uid=? UNION ALL SELECT course,level,stars,updated,'trial' AS phase FROM trial_wins WHERE uid=?",c.id,c.id);
      const positions=new Map(all('SELECT course,level FROM positions WHERE uid=?',c.id).map(r=>[r.course,r.level]));
      c.courses=[];
      for(const [k,m] of Object.entries(catalog)){
        if(!ops.visible(c.id,k))continue;
        const phase=ops.offering(k).stage;
        const list=events.filter(v=>v.course===k&&v.phase===phase);
        const done=wins.filter(v=>v.course===k&&v.phase===phase);
        c.courses.push({course:k,title:m.title,phase,position:positions.get(k),last:list.at(-1)?.at,
          levels:Object.entries(m.awards).map(([id])=>{
            const l=design[k][id],tries=list.filter(v=>v.level===id&&v.kind==='attempt');
            const award=done.find(w=>w.level===id),stars=award?.stars||0;
            const legacy=get('SELECT 1 FROM legacy WHERE uid=? AND course=? AND level=? AND phase=?',c.id,k,id,phase);
            return {id,title:l.title,goal:l.goal,question:l.question,stars,tries:tries.length,
              lastOK:tries.length?!!tries.at(-1).ok:null,started:!!stars||list.some(v=>v.level===id),
              first:!tries.length||legacy||(stars&&(!tries.some(x=>x.ok)||award.updated<tries[0].at-300000))?null:!!tries[0].ok,
              hints:list.filter(v=>v.level===id&&v.kind==='hint').length,
              result:tries.length?(tries.at(-1).ok?'已通过':tries.at(-1).reason||'还未通过'):'',at:tries.at(-1)?.at};
          })});
      }
      if(!c.courses.some(m=>m.course===c.recent))c.recent=null;
    }
    return ok({children,now,recording:ops.recording});
  }
  function request(u,b){
    if(!u.parent)return deny();
    if(!b)return overview(u);
    const {action,child,adult,name,password}=b;
    const fields=(...names)=>Object.keys(b).length===names.length+1&&names.every(k=>Object.hasOwn(b,k));
    return transaction(db,()=>{
      const now=Date.now();
      const audit=target=>run('INSERT INTO audit(at,actor,action,target) VALUES(?,?,?,?)',now,u.id,action,target);
      if(!Number.isSafeInteger(child))return deny();
      const c=get('SELECT * FROM users WHERE id=? AND parent=0 AND admin=0',child);
      if(!c)return deny();
      if(!get('SELECT 1 FROM guardians WHERE adult=? AND child=?',u.id,child))return deny();
      if(action==='sharing'&&fields('child','sharing','profileRev')&&typeof b.sharing==='boolean'&&Number.isSafeInteger(b.profileRev)){
        if(!run('UPDATE users SET sharing=?,profileRev=profileRev+1 WHERE id=? AND profileRev=?',Number(b.sharing),child,b.profileRev).changes)
          return err(409,'资料已变化，请刷新。');
        audit(String(c.id));return ok();
      }
      const prev=get('SELECT * FROM passes WHERE child=? AND expires>?',child,now);
      if(action==='revoke'&&fields('child','issued')){
        if(!prev||prev.issued!==b.issued)return err(409,'登录状态已变化，请刷新。');
        run('DELETE FROM passes WHERE child=?',child);audit(String(c.id));return ok();
      }
      if(action!=='issue'||!fields('child','duration','unit','issued')||!c.active||c.mustSetup)return deny();
      if((prev?.issued??null)!==b.issued)return err(409,'登录状态已变化，请刷新。');
      const ms=Math.round(b.duration*(b.unit==='day'?86400000:3600000)),expires=now+ms;
      if(!['day','hour'].includes(b.unit)||typeof b.duration!=='number'||ms<1||!Number.isSafeInteger(expires)||expires>253402300799999)
        return err(400,'请输入有效的正数时长。');
      if(!limit('issue:'+u.id,30,60000,now))return err(429,'生成过于频繁，请稍后再试。');
      let code,mac;
      do{
        code=String(randomInt(1000000)).padStart(6,'0');mac=sign(code);
      }while(get('SELECT 1 FROM passes WHERE signature=?',mac));
      run('DELETE FROM passes WHERE child=?',child);
      run('INSERT INTO passes(child,adult,signature,issued,expires) VALUES(?,?,?,?,?)',child,u.id,mac,now,expires);
      audit(String(c.id));return ok({code,expires,issued:now,name:u.name,nickname:c.nickname});
    });
  }
  function report(u){
    const link=get('SELECT adult FROM guardians WHERE child=?',u.id);
    if(!link||!u.limited)return deny();
    const [,data]=overview({id:link.adult},u.id);
    if(data.children.length!==1)return deny();
    const {id,nickname,avatar,courses,recent}=data.children[0];
    return ok({children:[{id,nickname,avatar,courses,recent,active:true}],now:data.now,expiry:u.expiry,recording:data.recording});
  }
  return {redeem,request,report};
};
