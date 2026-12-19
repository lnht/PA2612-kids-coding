// Inserted after course initialization in sync.js. Never queue or replay presence.
if (me.recording && !me.demo && !me.admin && typeof crypto.randomUUID === 'function' && typeof AbortSignal.timeout === 'function') {
  const course = Object.keys(me.catalog).find(k => '/' + me.catalog[k].entry === location.pathname);
  if (course) {
    const page = crypto.randomUUID();
    let seq = 0, last = Date.now(), live = false, changed = true;
    function pulse(leaving = false) {
      const next = !leaving && !document.hidden && current() && Date.now() - last < 90000;
      if (!next && !live) return;
      live = next;
      const id = location.hash.slice(1).split('/')[0];
      const level = Object.hasOwn(me.catalog[course].awards, id) ? id : null;
      const payload = {page, seq: ++seq, course, level, live, changed};
      changed = false;
      fetch('/api/playing', {
        method:'POST', headers:{'X-PA-Tab':me.tag,'Content-Type':'application/json'},
        body:JSON.stringify(payload), keepalive:!live, signal:AbortSignal.timeout(5000)
      }).catch(() => {}); // Expiry also handles a lost pagehide.
    }
    function active(force) {
      const resume = !changed && Date.now() - last > 2000;
      last = Date.now();
      changed = true;
      if (force || resume || !live) pulse();
    }
    for (const name of ['pointerdown','keydown','wheel','touchstart'])
      addEventListener(name, () => active(false), {capture:true,passive:true});
    addEventListener('hashchange', () => active(true));
    addEventListener('pagehide', () => pulse(true));
    addEventListener('pageshow', e => { if(e.persisted) active(true); });
    document.addEventListener('visibilitychange', () => document.hidden ? pulse(true) : active(true));
    setInterval(() => pulse(), 10000);
    pulse();
  }
}
