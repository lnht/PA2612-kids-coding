// 过程队列和进度、草稿分开。只在开启采集的登录会话中运行。
window.openStudy = ({ me, current, prefix, save, read, write, settled }) => {
  const course = Object.keys(me.catalog).find((c) => location.pathname === '/' + me.catalog[c].entry);
  const meta = me.catalog[course],
    queue = prefix + 'study.';
  let level,
    busy = false,
    again = false,
    last = Date.now(),
    activity = last,
    elapsed = 0;
  async function flush() {
    if (!current()) return;
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    try {
      await settled();
      await navigator.locks.request(queue, async () => {
        for (const k of Object.keys(localStorage)
          .filter((k) => k.startsWith(queue))
          .sort()) {
          if (!current()) break;
          const body = await read(k);
          if (!body) continue;
          if (Date.now() - body.at > 90 * 86400000) {
            localStorage.removeItem(k);
            continue;
          }
          if (me.catalog[body.course]?.stage !== body.phase) {
            localStorage.removeItem(k);
            continue;
          }
          const res = await fetch('/api/study', {
            method: 'POST',
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(8000),
            headers: { 'X-PA-Tab': me.tag, 'Content-Type': 'application/json' },
          });
          if (res.ok || res.status === 400 || res.status === 413) localStorage.removeItem(k);
          else if (res.status === 409) localStorage.removeItem(k);
          else break;
        }
      });
    } catch {
      /* 联网后重试 */
    } finally {
      busy = false;
      if (again) {
        again = false;
        flush();
      }
    }
  }
  let sequence = 0;
  function record(kind, fields = {}) {
    if (!level || !current()) return;
    const e = {
      course,
      level,
      kind,
      event: crypto.randomUUID(),
      phase: meta.stage,
      at: Date.now(),
      seconds: 0,
      reason: '',
      program: null,
      ok: null,
      ...fields,
    };
    write(() => save(queue + e.at + '.' + String(++sequence).padStart(10, '0') + '.' + e.event, e));
    settled().then(flush);
  }
  function tick(end = false) {
    const now = Date.now();
    if (level && document.visibilityState === 'visible' && document.hasFocus())
      elapsed += Math.max(0, Math.min(now, activity + 30000) - last);
    last = now;
    if (elapsed >= 15000 || end) {
      while (elapsed >= 1000) {
        const seconds = Math.min(30, Math.floor(elapsed / 1000));
        record('active', { seconds });
        elapsed -= seconds * 1000;
      }
    }
  }
  function enter(id) {
    if (!meta || !Object.hasOwn(meta.awards, id) || level === id) return;
    tick(true);
    level = id;
    elapsed = 0;
    activity = last;
    record('enter');
  }
  function hint() {
    record('hint');
  }
  function attempt(id, ok, reason, get, workspace) {
    try {
      enter(id);
      if (id !== level) return;
      tick(true);
      let program = null;
      try {
        const raw = get();
        if (workspace) {
          try {
            const labels = Object.create(null);
            for (const block of workspace.getAllBlocks(false)) {
              const parts = block.inputList
                .flatMap((input) => input.fieldRow.map((f) => f.getText?.()))
                .filter(Boolean);
              labels[block.id] = parts.join(' ').slice(0, 100);
            }
            raw.paLabels = labels;
          } catch {
            /* 旧积木保留原始字段 */
          }
        }
        const value = JSON.stringify(raw);
        if (value && new Blob([value]).size <= 196608) program = JSON.parse(value);
      } catch {
        /* 快照不可用时仍保留运行结果 */
      }
      record('attempt', { ok: !!ok, reason: ok ? '' : String(reason || '未达到关卡目标').slice(0, 160), program });
    } catch {
      /* 不改变游戏判定 */
    }
  }
  if (meta) {
    const route = () => {
      const id = location.hash.slice(1).split('/')[0];
      if (Object.hasOwn(meta.awards, id)) enter(id);
      else if (course !== 'command-car' && level) {
        tick(true);
        level = null;
      }
    };
    for (const type of ['pointerdown', 'keydown', 'wheel'])
      addEventListener(
        type,
        () => {
          tick();
          activity = Date.now();
        },
        { capture: true, passive: true },
      );
    document.addEventListener(
      'click',
      (e) => {
        if (e.target.closest('#btnTaskHelp')) hint();
      },
      true,
    );
    addEventListener('hashchange', route);
    addEventListener('blur', () => tick(true));
    addEventListener('focus', () => {
      last = activity = Date.now();
    });
    document.addEventListener('visibilitychange', () => {
      last = Date.now();
    });
    setInterval(() => {
      route();
      tick();
    }, 1000);
    route();
  }
  const resume=()=>{if(current()&&!document.hidden&&Object.keys(localStorage).some(k=>k.startsWith(queue)))flush();};
  document.addEventListener('visibilitychange',resume);
  addEventListener('focus',resume);
  addEventListener('online', flush);
  setInterval(flush, 15000);
  flush();
  return { enter, hint, attempt };
};
