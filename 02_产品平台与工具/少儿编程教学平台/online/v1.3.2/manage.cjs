process.umask(0o077);
const {open,location,random,derive,transaction}=require('./db.cjs');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const path=require('node:path');
const [action,arg]=process.argv.slice(2);
function check(file) {
  const copy=new DatabaseSync(file,{readOnly:true});
  try {
    if (copy.prepare('PRAGMA integrity_check').get().integrity_check!=='ok' ||
        ![1,2,3,4,5,6,7,8].includes(copy.prepare('PRAGMA user_version').get().user_version) ||
        copy.prepare('PRAGMA foreign_key_check').get()) throw Error('备份不可用');
    const version=copy.prepare('PRAGMA user_version').get().user_version;
    if(version===8)copy.prepare("SELECT child,claimed FROM reserved_names LIMIT 0").all();
    if(version>=7)for(const name of ["permissions","invites","reviews"])copy.prepare("SELECT 1 FROM "+name+" LIMIT 0").all();
    if(version>=6){
      copy.prepare('SELECT parent FROM users LIMIT 0').all();
      copy.prepare('SELECT limited FROM sessions LIMIT 0').all();
      for(const table of ['guardians','passes','limits'])copy.prepare('SELECT 1 FROM '+table+' LIMIT 0').all();
    }
    if(version>=5){
      copy.prepare('SELECT stage FROM offerings LIMIT 0').all();
      for(const table of ['study','notes','legacy','trial_wins']) copy.prepare('SELECT 1 FROM '+table+' LIMIT 0').all();
    }
    if(version>=4)copy.prepare('SELECT sharing FROM users LIMIT 0').all();
    if(version>=3){
      copy.prepare('SELECT admin,mustSetup,profileRev FROM users LIMIT 0').all();
      copy.prepare('SELECT uid,course,level,format,rev,payload FROM drafts LIMIT 0').all();
      copy.prepare('SELECT course,version,scope,audience,rev FROM offerings LIMIT 0').all();
      copy.prepare('SELECT id,at,actor,action,target FROM audit LIMIT 0').all();
    }
    for(const table of ['users','sessions','positions','wins']) copy.prepare('SELECT 1 FROM '+table+' LIMIT 1').get();
  } finally {copy.close();}
}
if(action==='restore') {
  check(arg);
  fs.mkdirSync(path.dirname(location()),{recursive:true,mode:0o700});
  // 在同一文件系统的临时目录升级并校验。最终硬链接拒绝覆盖已有库。
  const target=location(),dir=process.env.PA_DATA;
  const stage=fs.mkdtempSync(path.join(path.dirname(target),'.restore-'));
  try{
    process.env.PA_DATA=stage;
    fs.copyFileSync(arg,location(),fs.constants.COPYFILE_EXCL);
    fs.chmodSync(location(),0o600);
    const db=open(false,true);
    try{db.exec('DELETE FROM passes;DELETE FROM sessions;DELETE FROM invites');}finally{db.close();}
    check(location());
    fs.linkSync(location(),target);
  }finally{
    process.env.PA_DATA=dir;
    fs.rmSync(stage,{recursive:true,force:true});
  }
} else if(action==='backup'||action==='migrate'){
  check(location());
  const db=new DatabaseSync(location());
  try{
      if(!arg || fs.existsSync(arg)) throw Error('请选择新的备份路径');
      db.prepare('VACUUM INTO ?').run(path.resolve(arg));
      check(arg);
  }finally{db.close();}
  if(action==='backup')fs.writeFileSync(path.join(path.dirname(location()),'backup-ok'),String(Date.now()));
  if(action==='migrate')open(false,true).close();
} else {
  const db=open(action==='init');
  try {
    if(action==='create-admin'){
      if(!/^[a-zA-Z0-9_-]{3,24}$/.test(arg||'')||db.prepare('SELECT 1 FROM reserved_names WHERE name=?').get(arg))throw Error('名称不可用');
      const password=fs.readFileSync(0,'utf8').replace(/\r?\n$/,'');
      if(password.trim().length<10||password.length>128)throw Error('密码长度为 10–128');
      const salt=random();
      db.prepare('INSERT INTO users(name,salt,hash,vault,admin,mustSetup) VALUES (?,?,?,?,1,0)').run(arg,salt,derive(password,salt),random());
    }else if(action!=='init')throw Error('init | migrate 新备份路径 | create-admin 账号 | backup/restore 备份文件');
  } finally {db.close();}
}
console.log(action,'OK');
