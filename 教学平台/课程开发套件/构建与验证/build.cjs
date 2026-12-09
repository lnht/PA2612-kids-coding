/* 构建单文件：bundle 与 Blockly 的图形资源全部内联，双击即可运行。 */
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MEDIA_SRC = path.join(ROOT, 'node_modules/blockly/media');
const MEDIA_BASE = 'data:text/plain,blockly-media/';
const MODULE_STYLES = path.join(ROOT, '积木引擎/appearance.css');
const DIALOG_STYLES = path.join(ROOT, '设计系统/dialog.css');

async function bundle(debug, entryPoint, platform) {
  const r = await esbuild.build({
    entryPoints: [entryPoint],
    // Both course and kit imports must resolve to one Blockly registry.
    plugins: [{
      name: 'shared-blockly',
      setup(build) {
        build.onResolve({ filter: /^blockly(?:\/|$)/ }, args => {
          if (args.pluginData === 'kit-blockly') return;
          return build.resolve(args.path, {
            kind: args.kind, resolveDir: ROOT, pluginData: 'kit-blockly',
          });
        });
      },
    }],
    nodePaths: [path.join(ROOT, 'node_modules')],
    bundle: true,
    minify: !debug, sourcemap: debug ? "inline" : false, format: 'iife', target: ['es2020'], write: false,
    define: {
      __DEBUG__: JSON.stringify(debug),
      __PLATFORM_BUNDLE__: JSON.stringify(platform),
      __MEDIA_BASE__: JSON.stringify(MEDIA_BASE),
      __RENDERER__: JSON.stringify(process.env.RENDERER || 'zelos'),
    },
    loader: { '.webp': 'dataurl', '.mp3': 'dataurl', '.svg': 'base64', '.css': 'text' },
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

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

async function buildHtml({ entryPoint, debug = false, title, stageLabel = '舞台与运行结果',
  styles = {}, extraMarkup = '', favicon = true, theme = 'legacy', platform = false, greenSlots = {} } = {}) {
  if (!entryPoint || !title) throw new Error('构建需要 entryPoint 和 title');
  if (!['legacy', 'green'].includes(theme)) throw new Error('未知的课程页面框架：' + theme);
  const shell = theme === 'green' ? 'green-shell.html' : 'shell.html';
  const slots = {
    GREEN_BASE_STYLE: theme === 'green' ? '<style>' + fs.readFileSync(path.join(ROOT, '设计系统/green-base.css'), 'utf8') + '</style>' : '',
    TITLE: escapeHtml(title),
    STAGE_LABEL: escapeHtml(stageLabel),
    FAVICON: favicon ? '<link rel="icon" href="data:,">' : '',
    COMPACT_EDITOR_STYLE: '<style>' + fs.readFileSync(path.join(ROOT, '积木引擎/compact-editor.css'), 'utf8') + '</style>',
    DESIGN_TOKENS: '<style>' + fs.readFileSync(path.join(ROOT, '设计系统/tokens.css'), 'utf8') + '</style>',
    COURSE_MARKUP: extraMarkup,
    EDITOR_OVERLAY: greenSlots.editorOverlay ?? '',
    RESULT_CONTROLS: greenSlots.resultControls ?? '',
    PROGRAM_MODULE_STYLE: '<style>' + fs.readFileSync(MODULE_STYLES, 'utf8') + '</style>',
    LESSON_DIALOG_STYLE: '<style>' + fs.readFileSync(DIALOG_STYLES, 'utf8') + '</style>',
  };
  const tpl = fs.readFileSync(path.join(ROOT, '课程框架', shell), 'utf8')
    .replace(/<!--([A-Z_]+)-->/g, (token, key) => slots[key] ?? styles[key] ?? token)
    .replace(/<!--COURSE_STYLE_[A-Z_]+-->/g, '');
  const media = mediaMap();
  // Blockly references icons both in injected CSS and in SVG elements.
  const js = Buffer.from(await bundle(debug, entryPoint, platform)).toString('utf8')
    .replace(/<<<PATH>>>\/([a-z0-9.-]+)/gi, (reference, name) => media[name] || reference);
  const patch = PATCH.replace('__MEDIA_MAP__', JSON.stringify(media))
    .replace('__MEDIA_PREFIX__', JSON.stringify(MEDIA_BASE));
  const inject = `<script>${patch}</script>\n<script>${js}</script>`;
  return tpl.replace('<!--BUNDLE-->', () => inject);
}

function buildGreenLessonHtml(options) {
  return buildHtml({ ...options, theme: 'green' });
}

module.exports = { buildHtml, buildGreenLessonHtml };
