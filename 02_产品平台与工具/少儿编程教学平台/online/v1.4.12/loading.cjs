// Same transformation at package validation and service startup. Input pages stay self-contained.
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  zlib = require('node:zlib'),
  assert = require('node:assert/strict');
const client = require('./client.cjs');
const opening = fs.readFileSync(__dirname + '/opening.html', 'utf8');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const gzip = (b) => zlib.gzipSync(b, { level: 5 });
const mount = (f, data) =>
  '<script>(' + f.toString() + ')(' + JSON.stringify(data).replace(/</g, '\\u003c') + ')</script>';
const inline = /data:(image\/webp|audio\/mpeg);base64,([a-zA-Z0-9+\/=]+)/g;
function inject(html, at, text) {
  assert.equal(html.split(at).length, 2, 'Missing or ambiguous shell ' + at);
  return html.replace(at, () => at + text);
}
exports.compile = function compile(catalog, files, settings = {}) {
  const resources = new Map(),
    pages = new Map(),
    report = {},
    titles = {};
  for (const [id, c] of Object.entries(catalog)) {
    // External owner and existing bespoke delivery path are never wrapped.
    if (['robot-kitchen', 'bp-i04'].includes(id) || ['U1-2.html', 'bp-i04.html'].includes(c.entry)) continue;
    assert(/^[a-zA-Z0-9_-]+$/.test(id));
    const entry = '/' + c.entry;
    let html = files.get(entry).toString();
    const bytes = Buffer.byteLength(html),
      config = settings[id] || {};
    const groups = {},
      assets = {},
      audio = new Map(),
      chosen = new Set();
    const stats = (report[id] = { bytes, images: 0, packs: 0, inlineAudio: 0, warnings: [] });
    function put(data, extension) {
      const tag = sha(data);
      const url = '/course-media/' + id + '/' + tag + '.' + extension;
      if (!resources.has(url))
        resources.set(url, { data, tag, id, packed: extension === 'json' ? gzip(data) : null });
      return url;
    }
    for (const [, type, b64] of html.matchAll(inline)) {
      if (type === 'audio/mpeg') audio.set(sha(Buffer.from(b64, 'base64')), b64);
    }
    for (const [level, hashes] of Object.entries(config.audio || {})) {
      assert(
        Object.hasOwn(c.awards, level) && Array.isArray(hashes) && hashes.length,
        'Unknown audio group ' + level,
      );
      const bank = {};
      for (const hash of hashes) {
        assert(audio.has(hash), 'Missing declared audio ' + level + ' ' + hash);
        bank[hash] = audio.get(hash);
        chosen.add(hash);
      }
      const url = put(Buffer.from(JSON.stringify(bank)), 'json');
      groups[level] = url;
      for (const hash of hashes) assets[hash] = url;
      stats.packs++;
    }
    if (chosen.size) {
      // Only adapt the platform decoder. Never guess an arbitrary inline sound's use.
      const decoder = /atob\(([\w$]+\[[\w$]+\]\.split\(","\)\[1\])\)/g;
      assert.equal([...html.matchAll(decoder)].length, 1, 'Verify decoder before externalizing sound');
      html = html.replace(decoder, 'atob(await window.paMediaBytes($1))');
    }
    html = html.replace(inline, (all, type, b64) => {
      if (type === 'audio/mpeg') {
        const key = sha(Buffer.from(b64, 'base64'));
        if (chosen.has(key)) return 'data:audio/mpeg;base64,@' + key;
        stats.inlineAudio += all.length;
      } else if (b64.length >= 35000) {
        const raw = Buffer.from(b64, 'base64');
        assert.equal(raw.toString('base64'), b64);
        stats.images++;
        return put(raw, 'webp');
      }
      return all;
    });
    if (stats.inlineAudio > 180000) stats.warnings.push('有较多未分组的内嵌声音，检查能否按关声明。');
    titles[entry] = c.title;
    const props = {
      groups,
      assets,
      title: c.title,
      triggers: '#btnRun,#btnStep,#again,.show-demo' + (config.buttons ? ',' + config.buttons : ''),
    };
    html = inject(html, '<body>', opening + mount(client.page, props));
    const data = Buffer.from(html),
      packed = gzip(data);
    stats.entry = data.length;
    stats.compressed = packed.length;
    stats.declaredClips = chosen.size;
    if (packed.length > 950000) stats.warnings.push('入口压缩后超过 950 kB，请复核慢网计时。');
    pages.set(entry, { data, packed });
  }
  const home = files.get('/index.html').toString();
  pages.set('/index.html', { data: Buffer.from(inject(home, '<body>', mount(client.list, titles))) });
  function sendAsset(req, url, send) {
    const item = resources.get(url) || pages.get(url);
    const headers = {
      'Content-Type': item.id
        ? item.packed
          ? 'application/json'
          : 'image/webp'
        : 'text/html; charset=utf-8',
      Vary: 'Accept-Encoding',
    };
    if (item.id) {
      headers['Cache-Control'] = 'private, no-cache';
      headers.ETag = 'W/"' + item.tag + '"';
      if (req.headers['if-none-match'] === headers.ETag) return send(304, Buffer.alloc(0), headers);
    }
    const zip = item.packed && /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding'] || '');
    if (zip) headers['Content-Encoding'] = 'gzip';
    const body = zip ? item.packed : item.data;
    return send(200, body, { ...headers, 'Content-Length': body.length });
  }
  return { resources, pages, report, sendAsset };
};
