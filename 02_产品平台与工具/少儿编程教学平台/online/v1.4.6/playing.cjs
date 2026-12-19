// Single server process. No learning history, programs or credentials leave the server.
const { randomUUID } = require('node:crypto');

module.exports = function playing(db, ops, catalog, clock = Date.now) {
  const pages = new Map();
  let order = 0;
  const ttl = 26000;
  const authorized = db.prepare(`SELECT 1 FROM guardians g
    JOIN users c ON c.id=g.child JOIN sessions s ON s.uid=c.id
    WHERE g.adult=? AND c.id=? AND c.active AND NOT c.parent AND NOT c.admin
    AND s.portal='learn' AND s.tag=? AND s.expiry>?`);
  function expire(now) {
    for (const [key, page] of pages) if (page.until <= now) pages.delete(key);
  }
  const sweep = setInterval(() => expire(clock()), ttl);
  sweep.unref();
  return function handle(user, post, body) {
    const now = clock();
    expire(now);
    if (!post) {
      if (user.portal !== 'parent' || user.limited) return [403];
      const kids = new Map();
      for (const p of pages.values()) {
        if (!p.live || !authorized.get(user.id, p.child, p.tag, now) || !ops.visible(p.child, p.course)) continue;
        const prior = kids.get(p.child);
        if (!prior || p.touched > prior.touched)
          kids.set(p.child, p);
      }
      return [200, { playing: [...kids.values()].map(({child, course, level, run}) => ({child, course, level, run})) }];
    }
    if (user.portal !== 'learn' || !ops.recording) return [403];
    const {page, seq, course, level, live, changed} = body;
    if (typeof page !== 'string' || !/^[a-f0-9-]{36}$/.test(page) ||
        !Number.isSafeInteger(seq) || seq < 1 || typeof live !== 'boolean' ||
        typeof changed !== 'boolean' || typeof course !== 'string' || !Object.hasOwn(catalog, course) ||
        !(level === null || (typeof level === 'string' && Object.hasOwn(catalog[course].awards, level))))
      return [400];
    if (!ops.visible(user.id, course)) return [403];
    const key = user.tag + ':' + page;
    const prev = pages.get(key);
    if (prev && seq <= prev.seq) return [200];
    if (!prev && [...pages.values()].filter(p => p.tag === user.tag).length >= 32) return [429];
    pages.set(key, {child:user.id, tag:user.tag, course, level, seq, live, until:now + ttl,
      run: prev && prev.course === course ? prev.run : randomUUID(),
      touched: changed || !prev ? ++order : prev.touched});
    return [200];
  };
};
