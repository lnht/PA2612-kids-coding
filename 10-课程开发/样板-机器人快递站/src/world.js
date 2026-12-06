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
  render(host, state, level, art) {
    host.replaceChildren();
    const route = document.createElement('ol');
    route.className = 'parcel-route';
    route.style.setProperty('--stops', level.destination + 1);
    route.setAttribute('aria-label', '送件线路');
    for (let position = 0; position <= level.destination; position++) {
      const cell = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = position === 0 ? '取件台' : position === level.destination ? '签收台' : '第 ' + position + ' 格';
      const picture = document.createElement('img');
      picture.alt = '';
      if (position === state.position) {
        cell.setAttribute('aria-current', 'step');
        picture.src = art.robot;
        picture.alt = state.carrying ? '带着包裹的机器人' : '机器人';
      } else if ((position === 0 && state.waiting) || (position === level.destination && state.delivered)) {
        picture.src = art.parcel;
        picture.alt = '包裹';
      }
      if (picture.hasAttribute('src')) cell.append(picture);
      cell.append(label);
      route.append(cell);
    }
    host.append(route);
  },
};
