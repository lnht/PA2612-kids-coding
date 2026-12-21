// These functions are serialized into the page. Do not close over Node state.
exports.list = function list(entries) {
  let timer;
  const clear = () => document.getElementById('pa-opening')?.remove();
  addEventListener('pageshow', clear);
  addEventListener(
    'click',
    (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const card = event.target.closest('[data-href],a[href]');
      if (!card) return;
      const dest = new URL(card.dataset.href || card.href, location.href);
      if (dest.origin !== location.origin || !Object.hasOwn(entries, dest.pathname)) return;
      clear();
      const notice = document.createElement('div');
      notice.id = 'pa-opening';
      notice.setAttribute('role', 'status');
      notice.textContent = '正在打开《' + entries[dest.pathname] + '》…';
      notice.style =
        'position:fixed;bottom:7%;left:50%;transform:translateX(-50%);z-index:9999;background:#245637;color:white;font:700 17px system-ui;padding:12px 22px;border-radius:30px;white-space:nowrap;pointer-events:none';
      document.body.append(notice);
      clearTimeout(timer);
      timer = setTimeout(clear, 8000);
    },
    true,
  );
};

exports.page = function page({ title, groups, assets, triggers }) {
  const splash = document.getElementById('pa-opening');
  splash.querySelector('strong').textContent = '正在打开《' + title + '》…';
  const later = setTimeout(() => {
    splash.querySelector('div').hidden = false;
  }, 8000);
  const observer = new MutationObserver(() => {
    if (!document.documentElement.classList.contains('ready')) return;
    clearTimeout(later);
    observer.disconnect();
    splash.remove();
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  splash.querySelector('button').onclick = () => location.reload();

  const panel = document.createElement('aside');
  panel.className = 'pa-media-status';
  panel.setAttribute('role', 'status');
  function message(text, retry) {
    panel.textContent = text;
    if (retry) {
      const button = document.createElement('button');
      button.textContent = '重试';
      button.onclick = retry;
      panel.append(button);
    }
    document.body.append(panel);
  }
  addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.src.startsWith(location.origin + '/course-media/'))
        return;
      message('图片没能加载。', () => {
        panel.remove();
        if (img.isConnected) img.src = img.src;
        else location.reload();
      });
    },
    true,
  );
  if (!Object.keys(groups).length) return;
  // Keep the last few packs. The audio engine owns its own decoded buffer cache.
  const cache = new Map();
  let view;
  const level = () => location.hash.slice(1).split('/')[0];
  function leave() {
    view?.control.abort();
    view = null;
    panel.remove();
  }
  async function get(url, signal) {
    if (cache.has(url)) return cache.get(url);
    const res = await fetch(url, { signal, redirect: 'error' });
    if (!res.ok) throw Error('music ' + res.status);
    const data = await res.json();
    if (signal.aborted) throw Error('cancelled');
    if (cache.size >= 4) cache.delete(cache.keys().next().value);
    cache.set(url, data);
    return data;
  }
  function start() {
    const id = level();
    if (view && view.id === id && !view.failed) return;
    leave();
    if (!Object.hasOwn(groups, id)) return;
    const job = (view = { id, control: new AbortController() });
    const timeout = setTimeout(() => job.control.abort(), 20000);
    const hint = setTimeout(() => {
      if (job === view) message('正在准备音乐…');
    }, 250);
    job.promise = get(groups[id], job.control.signal)
      .then((data) => {
        if (job !== view || level() !== id) return;
        job.data = data;
        panel.remove();
        const target = job.target;
        job.target = null;
        if (target?.isConnected && !document.hidden && job.hash === location.hash) target.click();
      })
      .catch(() => {
        if (job !== view) return;
        job.failed = true;
        job.target = null;
        message('音乐没能加载。', start);
      })
      .finally(() => {
        clearTimeout(timeout);
        clearTimeout(hint);
      });
  }
  addEventListener('hashchange', () => {
    if (view) view.target = null;
    start();
  });
  addEventListener('pagehide', leave);
  addEventListener('pageshow', (event) => {
    if (event.persisted) start();
  });
  addEventListener(
    'click',
    (event) => {
      const target = event.target.closest(triggers);
      if (!target || !Object.hasOwn(groups, level())) return;
      start();
      if (view.data) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      view.target = target;
      view.hash = location.hash;
      message('正在准备音乐，稍后播放…');
    },
    true,
  );
  window.paMediaBytes = async (value) => {
    if (!value.startsWith('@')) return value;
    const key = value.slice(1);
    const job = view;
    if (job && !job.failed) await job.promise;
    if (job !== view) throw Error('cancelled');
    if (job?.data?.[key]) return job.data[key];
    // Out-of-order preview and undeclared routes may request a single known sound.
    const url = assets[key];
    if (!url) throw Error('unknown clip');
    const data = await get(url, job?.control.signal || AbortSignal.timeout(20000));
    return data[key];
  };
  start();
};
