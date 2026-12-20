import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { description, plain, playable } from './src/tasks.mjs';
const json = (name) => JSON.parse(readFileSync(new URL('./src/' + name + '.json', import.meta.url)));
const { levels, actors } = json('levels');
const active = new Map([...levels, ...json('trials'), ...json('festival')].map((l) => [l.number, l]));
const designs = Array.from({ length: 16 }, (_, k) => k + 1);
const ids = [...designs, 'missing', 'shutter', 'wave'];
for (const [n, l] of active) {
  const d = playable(l, actors);
  assert.equal(d.count, l.beats, l.id);
  if (l.id === 'concert' || l.id === 'partners')
    assert.deepEqual(
      d.parts.map((p) => p.beats.at(-1).n),
      l.parts.map((p) => p[0]),
    );
  if (!ids.includes(l.id)) assert.deepEqual(d, description(n, actors));
}
for (const id of ids) {
  const d = description(id, actors),
    text = plain(d);
  assert.doesNotMatch(text, /两端|一端|[{}]|undefined|第\d+[、，]/);
  assert.deepEqual(
    text
      .split('\n')
      .filter((x) => x.startsWith('第'))
      .map((x) => Number(x.match(/^第(\d+)拍/)[1])),
    Array.from({ length: d.count }, (_, i) => i + 1),
  );
  if (text.includes('号位')) assert.match(text, /从左到右是1号位、2号位、3号位/);
}
const key = process.argv[2];
if (key === 'list') console.log(ids.join(' '));
else if (key === 'wiki') {
  for (const id of ids) {
    const d = description(id, actors);
    console.log(
      '### ' +
        (ids.includes(id) && typeof id === 'number'
          ? String(id).padStart(2, '0') +
            '　' +
            (id === 6
              ? '第一次合舞'
              : id === 12
                ? '三个小影子'
                : id === 13
                  ? '森林人浪'
                  : id === 15
                    ? '精彩瞬间'
                    : active.get(id).title)
          : '试玩版 ' + { missing: '06　漏掉的一跳', shutter: '08　咔嚓！', wave: '12　森林人浪' }[id]) +
        '\n',
    );
    console.log('**共' + d.count + '拍。** ' + d.intro + '\n');
    for (const p of d.parts)
      console.log(
        '**' +
          p.title +
          '**　' +
          p.cue +
          '\n\n' +
          p.beats.map((b) => '- 第' + b.n + '拍　' + b.text).join('\n') +
          '\n',
      );
  }
} else if (key) console.log(plain(description(key, actors)));
else { assert.equal(active.size, 16); console.log('PASS 16 playable, 3 archived tasks'); }
