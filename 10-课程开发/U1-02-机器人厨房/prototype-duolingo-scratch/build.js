/* 构建单文件：bundle 与 Blockly 的图形资源全部内联，双击即可运行。 */
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const MEDIA_SRC = path.join(ROOT, 'node_modules/blockly/media');
const BLOCKLY_LICENSE = path.join(ROOT, 'node_modules/blockly/LICENSE');
const MEDIA_BASE = 'data:text/plain,blockly-media/';

async function bundle(debug, entryPoint, platform) {
  const r = await esbuild.build({
    entryPoints: [entryPoint],
    nodePaths: [path.join(ROOT, 'node_modules')],
    bundle: true,
    minify: !debug, sourcemap: debug ? "inline" : false, format: 'iife', target: ['es2020'], write: false,
    define: {
      __DEBUG__: JSON.stringify(debug),
      __PLATFORM_BUNDLE__: JSON.stringify(platform),
      __MEDIA_BASE__: JSON.stringify(MEDIA_BASE),
      __RENDERER__: JSON.stringify(process.env.RENDERER || 'zelos'),
    },
    loader: { '.webp': 'dataurl', '.svg': 'base64', '.css': 'text' },
    legalComments: 'none',
  });
  return r.outputFiles[0].contents;
}

function mediaMap() {
  const map = {};
  for (const f of fs.readdirSync(MEDIA_SRC)) {
    const buf = fs.readFileSync(path.join(MEDIA_SRC, f));
    const ext = path.extname(f).toLowerCase();
    const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.png' ? 'image/png'
      : ext === '.gif' ? 'image/gif' : ext === '.mp3' ? 'audio/mpeg'
      : ext === '.cur' ? 'image/x-icon' : 'application/octet-stream';
    map[f] = `data:${mime};base64,${buf.toString('base64')}`;
  }
  return map;
}

const PATCH = `
(function(){
  var MEDIA = __MEDIA_MAP__;
  var BASE = __MEDIA_PREFIX__;
  function patch(root){
    if(!root || root.nodeType!==1) return;
    var list=[];
    if(root.tagName==='image') list.push(root);
    if(root.querySelectorAll) list=list.concat([].slice.call(root.querySelectorAll('image')));
    for(var i=0;i<list.length;i++){
      var el=list[i];
      var h=el.getAttribute('href')||el.getAttributeNS('http://www.w3.org/1999/xlink','href')||'';
      if(h.indexOf(BASE)!==0) continue;
      var name=h.slice(BASE.length);
      if(MEDIA[name]){ el.setAttribute('href',MEDIA[name]);
        try{el.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',MEDIA[name]);}catch(e){} }
    }
  }
  function boot(){
    patch(document.documentElement);
    new MutationObserver(function(ms){
      for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;for(var j=0;j<a.length;j++) patch(a[j]);}
    }).observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
})();
`;

async function buildHtml({ debug = false, platform = false, entryPoint = path.join(ROOT, 'src/app.js') } = {}) {
  const art = fs.readFileSync(path.join(ROOT, 'src/assets/robot-chef.webp')).toString('base64');
  const tpl = fs.readFileSync(path.join(ROOT, 'src/template.html'), 'utf8')
    .replace('<!--DISH_ART-->', 'data:image/webp;base64,' + art)
    .replace('<!--LESSON_DIALOG_STYLE-->', () => `<style>${fs.readFileSync(path.join(ROOT, '../../lesson-kit/src/dialog.css'), 'utf8')}</style>`);
  const media = mediaMap();
  // Blockly references icons both in injected CSS and in SVG elements.
  const js = Buffer.from(await bundle(debug, entryPoint, platform)).toString('utf8')
    .replace(/<<<PATH>>>\/([a-z0-9.-]+)/gi, (reference, name) => media[name] || reference);
  const patch = PATCH.replace('__MEDIA_MAP__', JSON.stringify(media))
    .replace('__MEDIA_PREFIX__', JSON.stringify(MEDIA_BASE));
  const license = fs.readFileSync(BLOCKLY_LICENSE, 'utf8');
  const inject = `<script type="text/plain" id="blocklyLicense">${license}</script>\n<script>${patch}</script>\n<script>${js}</script>`;
  return tpl.replace('<!--BUNDLE-->', () => inject);
}

async function build() {
  const html = await buildHtml();
  fs.mkdirSync(DIST, { recursive: true });
  const outName = 'u1-02.html';
  fs.writeFileSync(path.join(DIST, outName), html);
  console.log('单文件', (Buffer.byteLength(html) / 1024).toFixed(0), 'KB，gzip', (zlib.gzipSync(Buffer.from(html)).length / 1024).toFixed(0), 'KB');
  console.log(path.join(DIST, outName));
}

module.exports = { buildHtml };

if (require.main === module) build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
