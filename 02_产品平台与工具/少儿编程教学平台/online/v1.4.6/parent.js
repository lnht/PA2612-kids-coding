// Inside the authenticated parent dashboard. Never infer presence from a saved position.
function mountPlaying() {
  const list = document.createElement('section');
  list.id = 'playing';
  list.setAttribute('aria-label','正在学习的孩子');
  list.setAttribute('aria-live','polite');
  msg.before(list);
  const dismissed = new Set();
  const storage = 'pa.playing.dismissed';
  try {
    const saved = JSON.parse(sessionStorage.getItem(storage));
    if (Array.isArray(saved)) for (const run of saved) dismissed.add(run);
  } catch {}
  let latest = [], busy = false, revision = 0;
  function render() {
    const alive = new Set();
    for (const c of model?.children || []) {
      const p = latest.find(item => item.child === c.id);
      if (!p || !c.active || dismissed.has(p.run)) continue;
      const m = c.courses.find(m => m.course === p.course);
      if (!m) continue;
      const i = m.levels.findIndex(l => l.id === p.level);
      const lesson = guideLink(m);
      const url = '/family.' + m.course + '.html';
      const place = i < 0 ? '课程地图' : '第 ' + (i+1) + ' 关 · ' + m.levels[i].title;
      const html = `<div class="now-who">${(PAAvatars[c.avatar-1]||PAAvatars[0]).svg}
        <div><b>${label(c)}</b> 正在玩 <b>${safe(m.title)}</b><div class="now-place">${safe(place)}</div></div></div>
        <div class="now-actions">${lesson
         ? '<a href="'+url+'">家长宝典</a>' + (i<0?'':'<a class="now-level" href="'+url+'#l'+String(i+1).padStart(2,'0')+'">直达本关 ›</a>')
         : '<button type="button" class="now-course">查看课程表现 ›</button>'}</div>
        <button type="button" class="now-close" aria-label="关闭${label(c)}的提示">×</button>`;
      let row = list.querySelector('[data-playing="'+c.id+'"]');
      if (!row) {
        row = document.createElement('div');
        row.dataset.playing = c.id;
        list.append(row);
      }
      alive.add(row);
      if (row.content === html && row.run === p.run) continue;
      row.content = html;
      row.run = p.run;
      row.innerHTML = html;
      row.querySelector('.now-close').onclick = () => {
        dismissed.add(p.run);
        if (dismissed.size > 32) dismissed.delete(dismissed.values().next().value);
        try { sessionStorage.setItem(storage,JSON.stringify([...dismissed])); } catch {}
        row.remove();
      };
      row.querySelector('.now-actions').onclick = e => {
        if (!e.target.closest('button,a')) return;
        sessionStorage.setItem('pa.family.child',String(c.id));
        if (!lesson) { selected = c.id; navigate(m.course); }
      };
    }
    for (const row of [...list.children]) if (!alive.has(row)) row.remove();
  }
  async function update() {
    if (document.hidden || busy) return;
    busy = true;
    const version = revision;
    try {
      const data = await api(null,'playing');
      if (version === revision) latest = data.playing;
    } catch { latest = []; }
    finally { busy = false; render(); }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { revision++; latest=[]; render(); }
    else update();
  });
  update();
  setInterval(update,5000);
}
