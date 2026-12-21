import { mountSingleRoleCourse } from './single-role.js';
import { icon } from './lesson-shell.js';
import styles from './course-map.css';

const groups = [
  {
    key: 'teach',
    title: '教学关',
    help: '跟着做一次',
    path: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  },
  {
    key: 'main',
    title: '正式关',
    help: '自己来完成',
    path: 'M5 6h14l2 14H3L5 6ZM9 9V5a3 3 0 0 1 6 0v4M9 14l2 2 5-5',
  },
  {
    key: 'challenge',
    title: '挑战关',
    help: '选做 · 试试新办法',
    path: 'M7 3h10v7a5 5 0 0 1-10 0ZM7 5H2q0 8 6 8m9-8h5q0 8-6 8M12 15v5m-5 1h10',
  },
];

// Registration order within each group is authoritative. Never key saved work by index.
export function orderCourseLevels(levels) {
  const seen = new Set();
  const buckets = new Map(groups.map((g) => [g.key, []]));
  for (const [i, level] of levels.entries()) {
    const id = level?.id;
    if (
      typeof id !== 'string' ||
      !/^[\w-]+$/.test(id) ||
      id === 'map' ||
      id in Object.prototype ||
      seen.has(id)
    )
      throw Error('第 ' + (i + 1) + ' 项关卡 ID 缺失、重复或保留 ' + id);
    seen.add(id);
    const list = buckets.get(level.group);
    if (!list) throw Error('请核对关卡类别 ' + id);
    if (!level.title?.trim() || ![1, 2, 3].includes(level.stars)) throw Error('请核对关名和星数 ' + id);
    if (level.groupIndex !== undefined && level.groupIndex !== list.length + 1)
      throw Error('类内序号冲突 ' + id);
    list.push({ ...level, groupIndex: list.length + 1 });
  }
  return [...buckets.values()].flat().map((level, i) => {
    if (level.index !== undefined && level.index !== i + 1) throw Error('全课序号冲突 ' + level.id);
    return { ...level, index: i + 1 };
  });
}

function node(parent, tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text != null) el.textContent = text;
  parent.append(el);
  return el;
}
function symbol(path) {
  return (
    '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    path +
    '"/></svg>'
  );
}

// Course content supplies story, illustration and registered levels. Progress stays with the host.
export function renderCourseMap(container, { title, courseMap, levels, stars }) {
  const entries = orderCourseLevels(levels);
  if (!courseMap.story?.trim()) throw Error('请补充整课背景故事 ' + title);
  if (!document.getElementById('course-map-style')) {
    const sheet = document.createElement('style');
    sheet.id = 'course-map-style';
    sheet.textContent = styles;
    document.head.append(sheet);
  }
  const buckets = new Map(groups.map((g) => [g.key, []]));
  let completed = 0;
  for (const level of entries) {
    const earned = stars(level.id);
    const score = Number.isInteger(earned) ? Math.min(level.stars, Math.max(0, earned)) : 0;
    if (score > 0) completed++;
    buckets.get(level.group).push({ ...level, score });
  }
  container.replaceChildren();
  const root = node(container, 'section', 'green-route route-map');
  const hero = node(root, 'section', 'route-story');
  const prose = node(hero, 'div', 'route-copy');
  if (courseMap.caption) node(prose, 'p', 'route-brow', courseMap.caption);
  const heading = node(prose, 'h1', '', title);
  heading.id = 'mapTitle';
  heading.tabIndex = -1;
  node(prose, 'p', 'route-prose', courseMap.story);
  const { image, alt } = courseMap;
  function missingArt() {
    console.warn('请核对课程背景图及替代说明', title);
    node(hero, 'p', 'route-fallback', alt?.trim() || '课程插画暂未提供，可以直接选择关卡。');
  }
  if (image) {
    const art = node(hero, 'img', 'route-art');
    if(courseMap.panorama)root.classList.add('route-panorama');
    if (!alt?.trim()) console.warn('请补充背景图替代说明', title);
    art.alt = alt?.trim() || title + '主题插画';
    art.onerror = () => {
      root.classList.remove('route-panorama');art.remove();
      missingArt();
    };
    art.src = image;
  } else missingArt();
  const board = node(root, 'section', 'route-board');
  const head = node(board, 'div', 'route-heading');
  node(head, 'h2', '', '选择关卡');
  node(head, 'span', 'route-overall', '已通过 ' + completed + ' / ' + entries.length + ' 关');
  const main = [...buckets.get('teach'), ...buckets.get('main')];
  if (main.length && buckets.get('challenge').length && main.every((level) => level.score > 0))
    node(board, 'p', 'route-optional', '主线已通过，挑战关可以选做。');
  for (const { key, title: name, help, path } of groups) {
    const list = buckets.get(key);
    const section = node(board, 'section', 'route-group ' + key);
    const h = node(section, 'h3', 'route-label');
    h.id = 'group-' + key;
    h.tabIndex = -1;
    section.setAttribute('aria-labelledby', h.id);
    node(h, 'span', 'route-emblem').innerHTML = symbol(path);
    node(h, 'span', '', name);
    node(h, 'small', '', help);
    if (!list.length) {
      node(section, 'p', 'route-empty', '暂时没有' + name + '。');
      continue;
    }
    const grid = node(section, 'div', 'route-grid');
    for (const level of list) {
      const a = node(grid, 'a', 'course-card route-order');
      a.href = '#' + level.id;
      a.dataset.groupIndex = String(level.groupIndex);
      const detail = level.focus || '';
      const rating = '已获得 ' + level.score + ' 颗星，可获得 ' + level.stars + ' 颗星';
      a.setAttribute(
        'aria-label',
        [name, '第' + level.index + '关', level.title, detail, level.score ? '已通过' : '未通过', rating]
          .filter(Boolean)
          .join('，'),
      );
      const mark = node(a, 'span', 'route-mark');
      const fallback = () => {
        mark.innerHTML = symbol(path);
      };
      if (level.mapIcon) {
        const img = node(mark, 'img', '');
        img.alt = '';
        img.onerror = fallback;
        img.src = level.mapIcon;
      } else fallback();
      const text = node(a, 'span', 'route-text');
      const label = node(text, 'strong', '');
      node(label, 'span', 'route-index', String(level.index).padStart(2, '0'));
      node(label, 'span', 'route-name', level.title);
      if (detail) node(text, 'span', 'route-focus', detail);
      const score = node(a, 'span', 'course-stars route-rating' + (level.score ? ' earned' : ''));
      score.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < level.stars; i++)
        node(score, 'span', i < level.score ? 'won' : '').innerHTML = icon('star');
    }
  }
}

// All consumers of the host (including picker, reward and next) see the same sequence.
export function mountMappedCourse({ courseMap, levels, homeHref, ...options }) {
  return mountSingleRoleCourse({
    ...options, homeHref,
    levels: orderCourseLevels(levels),
    renderMap(container, state) {
      renderCourseMap(container, { ...state, courseMap });
    },
  });
}
