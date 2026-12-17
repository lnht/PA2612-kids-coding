// 原创头像使用固定编号，已保存的编号不随展示顺序变化。
window.PAAvatars=(()=>{
  const ink='#233d3c',white='#fffaf0',gold='#ffca4d',dark='#324858';
  const path=(d,fill='none',w=3)=>`<path d="${d}" fill="${fill}" stroke-width="${w}"/>`;
  const oval=(x,y,a,b,fill,w=3)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}" stroke-width="${w}"/>`;
  const pair=s=>s+`<g transform="translate(96 0) scale(-1 1)">${s}</g>`;
  const eye=(x=33,y=50)=>pair(oval(x,y,3.6,4.8,ink,0)+oval(x-1,y-2,1,1,'white',0));
  const blush=pair(oval(25,60,5,3,'#fa947b',0));
  const smile=path('M42 60Q48 67 54 60');
  const nose=oval(48,56,4,3,ink,0)+path('M48 58Q44 65 40 60M48 58Q52 65 56 60', 'none',2.5);
  const head=c=>path('M16 54C16 12 80 12 80 54C85 91 11 91 16 54Z',c);
  const ears=(c,a=12)=>pair(oval(23,30,a,a,c));
  const muzzle=oval(48,62,16,11,white,0);
  const triangle=c=>pair(path('M19 44Q13 14 20 15L43 29Z',c)+path('M22 34L21 22L32 29Z','#fea78e',0));
  const face=c=>oval(48,52,26,26,c)+eye(37,52)+smile;
  const hair=path('M21 49Q18 21 46 21Q76 20 75 48Q62 42 59 33Q56 42 43 43L46 37Q37 45 21 49','#734436');
  const specs=pair(oval(35,52,10,10,'#ffffff66'))+path('M45 51Q48 49 51 51')+eye(36,52);
  const defs=[
    ['小猫','#ffedc0',triangle('#ffb852')+head('#ffbd58')+pair(path('M41 27L42 35','none',3))+path('M48 25V35')+eye()+muzzle+nose+pair(path('M9 57L24 59M11 66L24 63','none',2.5))],
    ['小狗','#d5edff',head('#fff5dc')+pair(path('M31 29C20 14 5 41 10 57Q21 65 31 29','#bc7441'))+oval(33,49,10,13,'#c08250',0)+eye()+path('M42 62Q48 78 54 62','#ff8277')+nose],
    ['小兔','#ffe1e9',pair(oval(33,30,10,24,white)+oval(33,29,5,16,'#ffb0ae',0))+head(white)+eye(34,51)+blush+nose],
    ['熊猫','#c9f2e0',ears(ink)+head(white)+pair(oval(32,50,9,11,dark,0)+oval(33,49,3,4,white,0))+blush+nose],
    ['狐狸','#daeaff',triangle('#ff8946')+path('M13 56Q19 22 48 23Q77 22 83 56Q79 76 48 80Q17 76 13 56','#ff8d42')+path('M15 55Q35 49 48 63Q61 49 81 55Q73 75 48 78Q23 75 15 55',white,0)+eye()+oval(48,61,6,4,ink,0)],
    ['狮子','#fff0bc',path('M22 28Q18 12 38 17Q48 4 59 17Q79 12 74 30Q93 31 83 49Q96 63 77 69Q79 87 60 81Q48 95 36 81Q15 87 19 69Q0 61 13 49Q4 31 22 28','#e77639')+ears(gold,8)+oval(48,53,27,26,gold)+eye(36)+muzzle+nose],
    ['老虎','#c7eee9',ears('#f5a03d')+head('#ffb33e')+path('M48 25V37M36 27L39 34M60 27L57 34M17 48L24 51M17 59L24 59M79 48L72 51M79 59L72 59','none',4)+eye()+muzzle+nose],
    ['小熊','#f9e0c8',ears('#ba8055')+ears('#ffcc92',6)+head('#bc845e')+eye()+muzzle+nose+path('M37 24Q43 13 49 22Q58 15 60 25','#bc845e')],
    ['宇航员','#dcdcfb',oval(48,48,35,36,white)+pair(oval(15,48,5,12,gold))+oval(48,48,28,25,'#305478')+path('M28 41Q31 32 44 30','none',4).replace('<path','<path stroke="#acdfff"')+pair(oval(38,49,3,5,'#9bf5ff',0))+path('M43 58Q48 63 53 58','none',2.5).replace('<path','<path stroke="white"')+path('M36 76H60L57 83H39Z','#f48554')],
    ['机器人','#d4f0fc',path('M48 14V30')+oval(48,14,6,6,gold)+pair(oval(15,52,7,12,'#70c4ea'))+path('M16 44Q16 26 32 26H64Q80 26 80 44V62Q80 77 64 77H32Q16 77 16 62Z','#79d1e5')+path('M25 51Q25 38 37 38H59Q71 38 71 51Q71 64 59 64H37Q25 64 25 51Z',white)+eye(37)+path('M42 70H54')],
    ['飞行员','#ffe5b6',oval(48,49,33,33,'#ad633d')+face('#ffc187')+path('M18 42Q48 25 78 42L73 23Q48 2 23 23Z','#994c32')+pair(oval(33,31,13,11,'#88d9e8')+path('M27 32L33 26','none',3).replace('<path','<path stroke="white"'))+path('M46 31H50')+path('M28 73Q48 82 68 73L65 83H31Z','#f86648')],
    ['科学家','#d4f2cb',path('M26 67L12 58L20 46L9 35L26 30L22 16L39 21L50 8L60 22L76 17L73 30L87 35L76 48L83 59L68 69Z',white)+face('#cd885b')+specs+path('M25 40Q24 25 44 25Q59 17 72 40L55 34L47 41L40 34Z',white)],
    ['恐龙','#d9edb8',path('M28 32L32 13L46 24L57 9L63 27L81 22L76 43L87 47L76 59','#f9b23d')+head('#78c97b')+eye(34,45)+path('M21 66Q16 53 37 53H59Q80 53 75 66Q69 80 48 80Q26 80 21 66','#d5ee97')+pair(oval(40,61,2,2,ink,0))+path('M43 69Q48 73 53 69')],
    ['独角兽','#f2dcff',oval(65,47,19,30,'#9581df')+triangle(white)+head(white)+path('M39 33L48 6L57 33Z',gold)+path('M44 22L51 18')+path('M34 31Q59 18 69 38Q56 44 46 35L39 40Z','#e499dc')+eye(34,51)+oval(48,66,19,11,'#ffc0c9',2)+pair(oval(42,65,2,2,ink,0))],
    ['小龙','#ffe3cf',pair(path('M25 36L13 18L24 21L29 10L38 29Z',gold)+path('M20 45L6 37L12 59L23 61Z','#57c5ae'))+head('#61cdb6')+path('M41 34L48 23L55 34L48 41Z','#ffbe4c')+eye()+blush+path('M34 63Q48 72 62 63')+path('M38 65L42 73L46 67M50 67L54 73L58 65',white,2)],
    ['企鹅','#bfe7f4',oval(48,51,32,35,dark)+path('M21 56Q23 23 48 40Q73 23 75 56Q78 81 48 81Q18 81 21 56',white,0)+eye(35,51)+blush+path('M39 59L48 55L57 59L48 66Z',gold,2)+path('M39 18Q42 8 52 12L48 17',dark)]
  ];
  return defs.map(([label,bg,drawing],i)=>({id:i+1,label,svg:`<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="48" cy="48" r="48" fill="${bg}"/><g stroke="${ink}" stroke-linecap="round" stroke-linejoin="round">${drawing}</g></svg>`}));
})();
