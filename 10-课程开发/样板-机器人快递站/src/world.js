export const world = {
  create: (level) => ({ position: 0, waiting: level.boxes, carrying: false, delivered: 0 }),
  apply(state, action, _amount, _target, level) {
    if (action === 'pick' && state.position === 0 && !state.carrying && state.waiting) {
      state.waiting--;
      state.carrying = true;
      return { ok: true, message: '已取件。' };
    }
    if (action === 'move' && state.position < level.destination) {
      state.position++;
      return { ok: true, message: '走到了第 ' + state.position + ' 格。' };
    }
    if (action === 'deliver' && state.position === level.destination && state.carrying) {
      state.carrying = false;
      state.delivered++;
      return { ok: true, message: '包裹已签收。' };
    }
    return { ok: false, message: { pick: '请在取件台取包裹。', move: '前面到头了。', deliver: '带着包裹到签收台，才能放下。' }[action] };
  },
  judge: (state, level) => state.delivered === level.boxes
    ? { ok: true, message: '包裹已送到。' }
    : { ok: false, message: '签收台还没收到包裹。' },
  render(host, state, level) {
    host.replaceChildren();
    const route = document.createElement('ol');
    route.className = 'parcel-route';
    for (let position = 0; position <= level.destination; position++) {
      const cell = document.createElement('li');
      cell.textContent = position === 0 ? '取件台' : position === level.destination ? '签收台' : '第 ' + position + ' 格';
      if (position === state.position) {
        cell.setAttribute('aria-current', 'step');
        cell.textContent += state.carrying ? ' · 机器人带着包裹' : ' · 机器人';
      }
      route.append(cell);
    }
    host.append(route);
  },
};
