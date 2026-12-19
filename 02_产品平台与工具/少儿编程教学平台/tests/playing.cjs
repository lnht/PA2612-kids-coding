// Controlled server time and learner lifecycle. No persistent store or real browser account.
const assert=require('node:assert/strict'), {randomUUID}=require('node:crypto'), vm=require('node:vm'), fs=require('node:fs');
const src=__dirname+'/../online/v1.4.6/';
let now=100,allowed=true;
const catalog={demo:{entry:'demo.html',awards:{first:1,next:1}}};
const handle=require(src+'playing.cjs')({prepare:()=>({get:()=>allowed})},{recording:true,visible:()=>true},catalog,()=>now);
const user={portal:'learn',id:5,tag:'x'}, parent={portal:'parent',id:9};
const get=()=>handle(parent,false)[1].playing;
const page=randomUUID(), other=randomUUID();
const post=(page,seq,level,live=true,changed=true)=>handle(user,true,{page,seq,course:'demo',level,live,changed});
post(page,1,'first');
const run=get()[0].run;
post(other,1,'next');
post(page,2,'first',true,false);
assert.equal(get().length,1);
assert.equal(get()[0].level,'next');
post(other,3,'next',false);
post(other,2,'next');
assert.equal(get()[0].run,run);
allowed=false;
assert.deepEqual(get(),[]);
allowed=true;
now+=26001;
assert.deepEqual(get(),[]);
post(page,3,'next');
assert.notEqual(get()[0].run,run);
assert.equal(post(page,4,'bad')[0],400);
assert.equal(handle({portal:'demo'},true,{})[0],403);

const events={}, payloads=[];
let poll;
const document={hidden:false,addEventListener:(k,f)=>events[k]=f};
vm.runInNewContext(fs.readFileSync(src+'learner.js','utf8'),{
  me:{recording:true,catalog},location:{pathname:'/demo.html',hash:'#first/code'},
  crypto:{randomUUID},document,Date:{now:()=>now},current:()=>true,AbortSignal,
  addEventListener:document.addEventListener,setInterval:f=>{poll=f;},
  fetch:async (url,opts)=>payloads.push(JSON.parse(opts.body))
});
assert.equal(payloads.at(-1).level,'first');
now+=90000;poll();assert.equal(payloads.at(-1).live,false);
events.pointerdown();assert.equal(payloads.at(-1).live,true);
document.hidden=true;events.visibilitychange();assert.equal(payloads.at(-1).live,false);
document.hidden=false;events.visibilitychange();assert.equal(payloads.at(-1).live,true);
events.pagehide();assert.equal(payloads.at(-1).live,false);
console.log('PASS 26s expiry, 90s idle, visibility, resume, last interaction, deduplication, out-of-order leave, authorization');
