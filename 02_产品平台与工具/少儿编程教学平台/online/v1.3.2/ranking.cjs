// 仅聚合全员开放的课程。无论查询哪个榜单，都不向浏览器传递账号和学员 ID。
module.exports=function leaderboard(db,catalog,ops){
  const query=db.prepare(`
    SELECT u.id,u.nickname,u.avatar,w.course,w.level,w.stars
    FROM users u LEFT JOIN wins w ON u.id=w.uid
    WHERE u.admin=0 AND u.parent=0 AND u.active=1 AND u.mustSetup=0 AND u.sharing=1
          AND u.nickname IS NOT NULL AND u.avatar BETWEEN 1 AND 16
    ORDER BY u.id`);
  return (uid,course)=>{
    const courses=Object.keys(catalog).filter(c=>ops.offering(c).stage==='formal')
      .map(id=>({id,title:catalog[id].title,levels:Object.keys(catalog[id].awards).length}));
    const included=new Set(courses.filter(c=>course==='all'||c.id===course).map(c=>c.id));
    if(course!=='all'&&!included.size)return null;
    const total=courses.reduce((n,c)=>n+(included.has(c.id)?c.levels:0),0);
    const byId=new Map();
    if(total)for(const r of query.iterate()){
      if(!byId.has(r.id))byId.set(r.id,{nickname:r.nickname,avatar:r.avatar,me:r.id===uid,completed:0,stars:0});
      if(!included.has(r.course)||catalog[r.course].awards[r.level]!==r.stars)continue;
      const row=byId.get(r.id);
      row.completed++;
      row.stars+=r.stars;
    }
    const rows=[...byId.values()].sort((a,b)=>b.stars-a.stars||b.completed-a.completed);
    rows.forEach((r,i)=>{
      const prev=rows[i-1];
      r.rank=prev&&prev.stars===r.stars&&prev.completed===r.completed?prev.rank:i+1;
    });
    return {courses,total,rows};
  };
};
