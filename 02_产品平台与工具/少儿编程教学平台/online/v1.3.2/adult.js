// 与孩子的动物头像分开，关系由家长单独填写。
window.AdultFaces=['山茶','薄荷','星夜','向阳','云杉','晨光','青禾','琥珀','清风','紫藤','麦穗','海盐','枫叶','银杏','雨竹','晚霞'].map((label,i)=>{
 const [bg,coat]=[['#fde1cc','#cc5538'],['#d3f2df','#228575'],['#e3deff','#6353ae'],['#ffe8a9','#b16b21'],['#d9edfa','#35709d'],['#ffdada','#b64a71'],['#e5edc6','#54834c'],['#ffdeac','#b46245']][i%8];
 const hair=['#503838','#21373b','#663f32','#343745','#855130','#c6c5bc','#3f4442','#72635b'][i%8],skin=['#ffdab5','#e9b083','#ffddb7'][i%3];
 const fringe=['M14 28Q13 8 34 10Q54 11 49 31L43 23Q27 29 24 20Z','M15 29Q10 12 28 11Q48 5 50 27Q34 26 31 18Z','M14 31Q12 10 29 12Q51 9 49 30L42 22L40 25L24 20Z','M14 32Q11 9 33 11Q51 11 49 30Q41 23 38 16Q28 28 14 32'][i%4];
 return {id:i+1,label,svg:`<svg viewBox="0 0 64 64" aria-hidden="true" style="border-radius:50%" xmlns="http://www.w3.org/2000/svg">
 <circle cx="32" cy="32" r="32" fill="${bg}"/><g fill="${hair}">${i%4===0?'<circle cx="32" cy="11" r="9"/>':''}${i%3===0?'<rect x="12" y="14" width="40" height="40" rx="17"/>':''}</g>
 <path d="M5 66Q8 48 32 48T59 66" fill="${coat}"/><path fill="white" d="M21 50L32 61 43 50"/>
 <g fill="${skin}"><circle cx="16" cy="33" r="5"/><circle cx="48" cy="33" r="5"/><rect x="16" y="13" width="32" height="38" rx="16"/></g>
 <path d="${fringe}" fill="${hair}"/><g stroke="#3a3029" fill="none" stroke-linecap="round"><path d="M25 32v2m14-2v2" stroke-width="3"/>
 ${i%2?'<g stroke-width="1.6"><circle cx="24" cy="33" r="6"/><circle cx="40" cy="33" r="6"/><path d="M30 32h4"/></g>':''}
 <path d="M28 41q4 4 8 0" stroke-width="2"/></g>${[2,7,13].includes(i)?`<path d="M16 33Q21 49 32 45Q44 49 48 33Q48 53 32 53T16 33" fill="${hair}"/>`:''}</svg>`};
});
