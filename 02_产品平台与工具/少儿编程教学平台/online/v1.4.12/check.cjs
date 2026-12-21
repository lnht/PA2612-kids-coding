const { compile } = require('./loading.cjs'),
  fs = require('fs'),
  assert = require('assert/strict');
const catalog = require('./catalog.json');
const read = (file) => fs.readFileSync(__dirname + '/web/' + file);
const files = new Map(
  ['index.html', ...Object.values(catalog).map((c) => c.entry)].map((file) => ['/' + file, read(file)]),
);
const { pages, resources, report } = compile(catalog, files, require('./loading.json'));
assert(!pages.has('/U1-2.html') && !pages.has('/bp-i04.html'));
// Parse transformed inline code, including the delayed course scripts before shipping.
const { Script } = require('node:vm');
for (const [url, { data }] of pages) {
  for (const [, src] of data.toString().matchAll(/<script(?: type="text\/pa-course")?>([\s\S]*?)<\/script>/g))
    new Script(src, { filename: url });
}
for (const key of resources.keys()) assert(!key.includes('robot-kitchen'));
console.log(JSON.stringify(report, null, 2));
