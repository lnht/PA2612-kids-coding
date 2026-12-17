'use strict';
const design=require('./design.json');
module.exports=(db,ops,catalog)=>{
 const get=(sql,...args)=>db.prepare(sql).get(...args);
 const all=(sql,...args)=>db.prepare(sql).all(...args);
 const valid=(c,l)=>typeof c==='string'&&typeof l==='string'&&Object.hasOwn(catalog,c)&&Object.hasOwn(catalog[c].awards,l);
 const receipt=(uid,c,l,phase)=>get("SELECT stars,updated FROM "+(phase==='formal'?'wins':'trial_wins')+" WHERE uid=? AND course=? AND level=?",uid,c,l)||null;
 const blocked=[403,{error:'无法访问这条学习记录。'}];
 return (u,roles,b)=>{
   const operator=u.admin&&roles.includes('operator');
   if(!b||u.admin&&!operator)return blocked;
   if(operator&&b.action==='queue'){
     const tickets=all(`SELECT r.*,s.course,s.level,s.phase,s.uid,s.at,s.ok,s.reason,s.program IS NOT NULL AS snapshot FROM reviews r JOIN study s ON s.id=r.attempt ORDER BY resolved IS NULL DESC,submitted DESC`);
     const causes=all(`SELECT course,level,phase,reason,count(*) AS attempts,count(distinct uid) AS learners FROM study
       WHERE kind='attempt' AND ok=0 AND uid IN (SELECT id FROM users WHERE admin=0 AND parent=0)
       GROUP BY course,level,phase,reason ORDER BY attempts DESC`);
     return [200,{tickets,causes}];
   }
   if(operator&&b.action==='reply'&&Number.isSafeInteger(b.id)&&typeof b.reply==='string'&&b.reply.trim()&&b.reply.length<=500){
     const r=db.prepare('UPDATE reviews SET reply=?,resolved=?,reviewer=? WHERE id=? AND resolved IS NULL').run(b.reply.trim(),Date.now(),u.id,b.id);
     return r.changes?[200,{}]:[409,{error:'该记录已处理，请刷新。'}];
   }
   const uid=u.parent?b.child:u.id;
   if(!Number.isSafeInteger(uid)||u.parent&&!get('SELECT 1 FROM guardians WHERE adult=? AND child=?',u.id,uid))return blocked;
   const visible=r=>valid(r.course,r.level)&&ops.visible(uid,r.course)&&ops.offering(r.course).stage===r.phase;
   if(!operator&&b.action==='recent'){
     const list=all(`SELECT s.id,s.at,s.course,s.level,s.phase,s.ok,s.reason,r.submitted,r.reply FROM study s LEFT JOIN reviews r ON s.id=r.attempt
       WHERE s.uid=? AND s.kind='attempt' ORDER BY s.at DESC,s.id DESC LIMIT 60`,uid);
     return [200,{rows:list.filter(visible).map(r=>({...r,title:catalog[r.course].title+' · '+design[r.course][r.level].title}))}];
   }
   if(!operator&&u.parent&&b.action==='history'&&valid(b.course,b.level)&&ops.visible(uid,b.course)){
     const {course:c,level:l}=b,phase=ops.offering(c).stage;
     const rows=all(`SELECT s.id,s.at,s.kind,s.ok,s.reason,s.program IS NOT NULL AS snapshot,r.submitted,r.reply FROM study s LEFT JOIN reviews r ON s.id=r.attempt
      WHERE s.uid=? AND s.course=? AND s.level=? AND s.phase=? AND s.kind!='active' ORDER BY s.at DESC,s.id DESC LIMIT 100`,uid,c,l,phase);
     const {title,guide,question,goal}=design[c][l];
     return [200,{rows,title,guide,question,goal,receipt:receipt(uid,c,l,phase)}];
   }
   if(!Number.isSafeInteger(b.attempt))return blocked;
   const r=get("SELECT * FROM study WHERE id=? AND kind='attempt'",b.attempt);
   if(!r||!valid(r.course,r.level))return blocked;
   if(operator?!get('SELECT 1 FROM reviews WHERE attempt=?',r.id):uid!==r.uid||!visible(r))return blocked;
   const state=receipt(r.uid,r.course,r.level,r.phase);
   if(!operator&&b.action==='flag'){
      db.prepare('INSERT OR IGNORE INTO reviews(attempt,actor,submitted,stars) VALUES(?,?,?,?)').run(r.id,u.id,Date.now(),state?.stars||0);
      return [200,{submitted:true}];
   }
   if(b.action==='read')return [200,{program:r.program?JSON.parse(r.program):null,receipt:state,task:design[r.course][r.level].task}];
   return blocked;
 };
};
