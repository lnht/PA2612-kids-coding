// 在一个临时安装位置依次放入 C、E、无邮局版、兼容试验版、回退版。浏览器配置贯穿全程。
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {puppeteer, chrome} = require('../../../02_产品平台与工具/平台基础框架/构建与验证/test-browser.cjs');
const {loadDraft, defaults} = require('../v0.4.0/verify-candidate.cjs');
const [baseline, variants] = process.argv.slice(2).map(v => path.resolve(v));
const bundle = '少儿编程教学平台';
const entry = 'courses/night-post/night-post.html';
const post = 'night-post.v1';
const kitchen = 'robot-kitchen.u1-02.v2';
const brigade = 'toy-brigade-u1-03-v1';
const car = 'car-stars-v1';

async function main() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'course-e-save-'));
  const install = path.join(root, 'install');
  const browser = await puppeteer.launch({executablePath:chrome, headless:true});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()); });
    await page.setOfflineMode(true);
    await page.setViewport({width:1280,height:850});
    const open = (file, suffix = '') => page.goto(pathToFileURL(path.join(install, file)).href + suffix);
    const home = () => open('index.html');
    const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const seed = (key, value) => page.evaluate((k,v) => localStorage.setItem(k, JSON.stringify(v)),key,value);
    const cards = () => page.$$eval('.game', nodes => nodes.map(n => n.querySelector('.prog').textContent.trim()));
    async function change(source) {
      await page.goto('about:blank');
      await fs.rm(install,{recursive:true,force:true});
      await fs.cp(source, install,{recursive:true});
      await home();
    }
    const version = id => change(path.join(variants,id,bundle));
    const clickCourse = async file => {
      await Promise.all([page.waitForNavigation(),page.click('[data-href="' + file + '"]')]);
    };
    await change(baseline);
    await clickCourse('U1-1.html');
    await seed(car,[0,2]);
    await open('U1-2.html','#l04');
    await seed(kitchen,{levels:{l04:{stars:2}}});
    const draftIds = await loadDraft(page, defaults.partial);
    await open('U1-3.html','#first-radio/code');
    const {firstRadio} = await import('../../../04_官方课程工程/U1-03-玩具兵团/src/levels/first-radio.js');
    const {scopedBlock} = await import('../../../04_官方课程工程/U1-03-玩具兵团/src/levels/scripts.js');
    const roots = firstRadio.scripts.map(script => ({
      ...scopedBlock(firstRadio, script.body()), id:'saved-' + script.id,
      x:8 + firstRadio.roles.indexOf(script.actor)*250, y:script.y,
    }));
    await seed(brigade,{stars:{'switched-targets':3},drafts:{'first-radio':{blocks:{languageVersion:0,blocks:roots}}}});
    await page.reload();
    await page.waitForSelector('[data-id="saved-tank"]');
    await home();
    assert.deepEqual(await cards(), ['2/20','2/48','3/22']);
    await version('four');
    assert.deepEqual(await cards(), ['2/20','2/48','3/22','0/2']);
    await open('index.html','?lv=5');
    await clickCourse('U1-1.html');
    assert.equal(await page.evaluate(() => li),4);
    assert.equal(await page.evaluate(() => !!passed[0] && !!passed[2]),true);
    await open('U1-2.html','#l04');
    await page.click('#startCode');
    for (const id of draftIds) await page.waitForSelector('[data-id="' + id + '"]');
    assert.equal((await read(kitchen)).levels.l04.stars,2);
    await open('U1-3.html','#first-radio/code');
    for (const b of roots) await page.waitForSelector('[data-id="' + b.id + '"]');
    assert.equal((await read(brigade)).stars['switched-targets'],3);
    console.log('PASS 从 C 原地升级，三课首页星数 2/20、2/48、3/22；小车旧选关入口、厨房草稿、兵团历史奖励和多角色草稿恢复');
    await home();
    await clickCourse(entry);
    assert.equal(await page.$$eval('.course-card', a=>a.length),2);
    await page.goBack();
    assert.deepEqual(await cards(),['2/20','2/48','3/22','0/2']);
    await clickCourse(entry);
    const chain = ['start','pick','move','deliver','look'].reduceRight((next,t) => ({
      id:'post-test-' + t,type:'post_' + t,...(next ? {next:{block:next}} : {}),
    }),null);
    await seed(post,{stars:{'moon-desk':1},drafts:{'first-letter':{blocks:{languageVersion:0,blocks:[chain]}}}});
    await page.reload();
    await open(entry,'#first-letter/code');
    const look = '#ws .blocklyBlockCanvas [data-id="post-test-look"]';
    await page.waitForSelector(look);
    await version('removed');
    assert.deepEqual(await cards(),['2/20','2/48','3/22']);
    await version('readded');
    assert.deepEqual(await cards(),['2/20','2/48','3/22','1/2']);
    await open(entry,'#first-letter/code');
    await page.waitForSelector(look);
    console.log('PASS 移除和加回：原三课星数保持，邮局既有星星和五块草稿恢复');
    await version('upgrade');
    await clickCourse(entry);
    assert.match(await page.title(),/修订试验/);
    await open(entry,'#moon-desk');
    const paper = await page.$eval('.np-print a', a=>a.href);
    assert.match(paper,/print\/counter.html$/);
    await page.goto(paper);
    assert.match(await page.$eval('section:nth-of-type(2)',s=>s.textContent),/家长页/);
    await open(entry,'#first-letter/code');
    await page.waitForSelector(look);
    await page.$eval(look,e=>e.querySelector('.blocklyPath').dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true})));
    await page.waitForFunction(sel=>!document.querySelector(sel),{},look);
    await page.click('#btnRun');
    await page.waitForSelector('.win-dialog[open]');
    await page.click('.win-dialog [value="continue"]');
    const upgraded = await read(post);
    assert.equal(upgraded.stars['first-letter'],1);
    assert.ok(!JSON.stringify(upgraded.drafts['first-letter']).includes('post-test-look'));
    await version('rollback');
    assert.deepEqual(await cards(),['2/20','2/48','3/22','2/2']);
    await open(entry,'#first-letter/code');
    assert.equal(await page.title(),'夜班邮局');
    await page.waitForSelector('[data-id="post-test-deliver"]');
    assert.equal(await page.$(look),null);
    assert.deepEqual((await read(post)).drafts['first-letter'],upgraded.drafts['first-letter']);
    await page.click('#btnRun');
    await page.waitForSelector('.win-dialog[open]');
    assert.deepEqual((await read(post)).stars,upgraded.stars);
    console.log('PASS 修订版标题与改名纸页可见；删积木并获首星，回退旧版后读回新草稿与 2 星，再通关不重复发奖');
    const other = path.join(root,'other');
    await fs.cp(install,other,{recursive:true});
    await page.goto(pathToFileURL(path.join(other,'index.html')).href);
    console.log('OBS 换目录，同一 Chrome 配置，首页星数 ' + (await cards()).join('、'));
    assert.deepEqual(errors,[]);
    console.log('PASS 页面未发出远端请求，无脚本异常');
  } finally { await browser.close(); await fs.rm(root,{recursive:true,force:true}); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
