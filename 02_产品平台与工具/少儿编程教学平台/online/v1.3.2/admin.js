'use strict';
const $ = (s) => document.querySelector(s);
const tag = localStorage.getItem('pa.session');
let data,
  model,
  phase = 'formal';
const labels = {
  bind:'家庭关联', invite:'签发注册邀请',

  enable: '启用',
  disable: '停用',
  course: '调整课程',
  note: '教学观察',
};
const scopes = { all: '全部学员', off: '已下架', selected: '指定学员' };
const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const date = (n) => new Date(n).toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' });
function leave() {
  document.body.replaceChildren();
  location.replace('/op');
}
addEventListener('storage', () => {
  if (localStorage.getItem('pa.session') !== tag) leave();
});
addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
addEventListener('pagehide', () => {
  document.body.hidden = true;
});
async function api(body, url = '/api/admin') {
  if (!tag || tag !== localStorage.getItem('pa.session')) return leave();
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { 'X-PA-Tab': tag, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if ([401, 403].includes(res.status)) return leave();
  const info = await res.json();
  if (!res.ok) throw Error(info.error || '请检查输入后重试');
  return info;
}
const logoutAdmin = async () => {
  try {
    await api({}, '/api/logout');
  } finally {
    if (localStorage.getItem('pa.session') === tag) {
      localStorage.removeItem('pa.session');
      document.cookie = 'paDevice=; Path=/; Max-Age=0';
    }
    leave();
  }
};
const panel = $('#panel'),
  dialog = $('dialog'),
  notice = $('#notice');
const stages = { formal: '正式', trial: '试玩', off: '下架' };
const sheet = (names, rows) =>
  rows.length
    ? `<div class="sheet"><table><thead><tr>${names.map((n) => '<th>' + n + '</th>').join('')}</tr></thead><tbody>${rows.map((r) => '<tr>' + r.map((c) => '<td' + (typeof c === 'object' ? ' class="wrap"' : '') + '>' + (typeof c === 'object' ? c[0] : c) + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`
    : '<p class="muted">暂无符合条件的记录</p>';
const course = (id) => data.courses.find((c) => c.course === id);
const showTime = (n) => (n ? date(n) : '—');
const duration = (n) => (n ? (n >= 60 ? Math.floor(n / 60) + '分' : '') + (n % 60 ? (n % 60) + '秒' : '') : '—');
const percent = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '—');
const rate = (a, b) => (b ? `<b>${percent(a, b)}</b> <small>${a} / ${b}${b < 5 ? ' · 小样本' : ''}</small>` : '—');
const first = (s) => rate(s.once, s.attempted);
const chip = (word, type = '') => `<span class="tag ${type}">${word}</span>`;
const badge = (c) => chip(stages[c.stage], c.stage === 'trial' ? 'warn' : c.stage === 'off' ? 'off' : '');
const metrics = (items) =>
  '<div class="grid">' +
  items
    .map(([label, value, tip]) => `<div class="metric">${label}<b>${value}</b><small>${tip}</small></div>`)
    .join('') +
  '</div>';
const name = (u) => esc(u.nickname || u.name);
const person = (u) =>
  `<a class="person" href="#students/${u.id}">${PAAvatars[u.avatar - 1]?.svg || ''}<span>${name(u)}<small>${esc(u.name)}${!u.active ? ' · 已停用' : u.mustSetup ? ' · 待设置' : ''}</small></span></a>`;
const progress = (n, total) =>
  `<span class="bar"><span class="track"><i style="width:${percent(n, total)}"></i></span>${n} / ${total}</span>`;
const title = (l) => `第 ${l.n} 关 · ${esc(l.design.title)}`;
const levelLink = (l) => `<a href="#courses/${l.course}/level/${l.level}">${title(l)}</a>`;
const history = (r) => `#students/${r.uid}/${r.course}/${r.level}`;
const choice = (value, label, selected) =>
  `<option value="${value}" ${selected === value ? 'selected' : ''}>${label}</option>`;
const group = (title, content, tail = '') =>
  `<section><div class="row"><h2>${title}</h2>${tail}</div>${content}</section>`;
const breadcrumb = (url, text) => `<div class="crumb"><a href="#${url}">← ${text}</a></div>`;
const headline = (text, subtitle, extra = '') =>
  `<div class="row"><div><h1>${text}</h1><small>${subtitle}</small></div><div class="tools">${extra}<div class="switch" aria-label="分析范围">${['formal', 'trial'].map((v) => `<button data-phase="${v}" aria-pressed="${phase === v}">${stages[v]}数据</button>`).join('')}</div></div></div>`;
const defs = `<details><summary>统计方法与缺失数据</summary><div>到达按有过程记录的学生去重。一次通过率 = 首次有效尝试即通过的人数 ÷ 有有效尝试的人数。最终通过率采用同一分母。跨关汇总时，每名学生每关各计一次。首通次数中位数只统计已通过者。少于 5 个样本时仅供逐条核查。
旧成绩计入进度，缺少首次过程的过关不补算通过率。进入页面、暂停和等待输入不算尝试。时长只计前台近期有操作的采样时间，短时或离线记录可能缺失。— 表示无可用样本。星星和运行结果只作练习参考。</div></details>`;
function matrix(list) {
  if (data.courses.length > 6)
    return sheet(
      ['学生', '学过课程', '累计通关', '最近学习', '最近活动'],
      list.map((u) => {
        const last = u.rows.reduce((prev, r) => (r.latest > (prev?.latest || 0) ? r : prev), null);
        const c = course(last?.course || (phase === 'formal' ? u.recent : null));
        return [
          person(u),
          new Set(u.rows.map((r) => r.course)).size,
          u.stats.completed,
          c ? '<a href="#students/' + u.id + '/' + c.course + '">' + esc(c.title) + '</a>' : '—',
          showTime(u.latest),
        ];
      }),
    );
  return sheet(
    ['学生', ...data.courses.map((c) => c.title), '最近活动'],
    list.map((u) => [
      person(u),
      ...data.courses.map((c) => {
        const rows = model.forStudent(u.id, c.course);
        return `<a href="#students/${u.id}/${c.course}">${progress(rows.filter((r) => r.win).length, rows.length)}</a>`;
      }),
      showTime(u.latest),
    ]),
  );
}
function overview() {
  const { active, weekly, newWins, runs, learners, all, levels } = model;
  const recent = [...learners].sort((a, b) => b.latest - a.latest);
  const stuck = all.filter((r) => r.attention).sort((a, b) => b.tries.length - a.tries.length);
  const focus = levels
    .filter((l) => l.stats.attempted && l.stats.once / l.stats.attempted < 0.6)
    .sort((a, b) => b.stats.incomplete - a.stats.incomplete || b.stats.attempted - a.stats.attempted);
  const empty = '<p class="muted">暂无符合条件的记录</p>';
  return (
    headline('教学概览', '近 7 天 · 含今天，按北京时间统计') +
    metrics([
      ['活跃学生', active + ' 人', '有学习活动的学生'],
      ['新增通关', newWins + ' 关', '按学生和关卡去重'],
      ['有效尝试', runs + ' 次', '已得到结果的运行'],
      [
        '一次通过率',
        percent(weekly.once, weekly.attempted),
        weekly.attempted
          ? weekly.once + ' / ' + weekly.attempted + ' 个首次尝试' + (weekly.attempted < 5 ? ' · 小样本' : '')
          : '本周暂无首次尝试',
      ],
    ]) +
    '<div class="split">' +
    group(
      '可能需要帮助的学生',
      '<small>累计尝试至少 3 次，仍未过关</small>' +
        (stuck
          .slice(0, 4)
          .map(
            (r) =>
              `<div class="attention">${person(model.byStudent(r.uid))}<a href="${history(r)}">${course(r.course).title} · 第 ${r.n} 关</a>${chip(r.tries.length + ' 次', 'warn')}</div>`,
          )
          .join('') || empty),
      '<a href="#students/attention">全部 ' + stuck.length + ' 项 →</a>',
    ) +
    group(
      '值得复查的关卡',
      '<small>累计一次通过率低于 60%，优先看未过关人数</small>' +
        (focus
          .slice(0, 4)
          .map(
            (l) =>
              `<div class="attention"><div>${levelLink(l)}<small>${course(l.course).title} · ${l.stats.incomplete} 人未过</small></div><div>${first(l.stats)}</div></div>`,
          )
          .join('') || empty),
      '<a href="#courses/focus">全部 ' + focus.length + ' 关 →</a>',
    ) +
    '</div>' +
    group('学生进度', matrix(recent.slice(0, 8)), '<a href="#students">查看全部学生 →</a>') +
    defs
  );
}
function students(filter) {
  return (
    headline(
      '学生',
      '可按姓名或档案编号查找，点击进度查看逐关记录',
      '',
    ) +
    `<section><div class="tools"><input id="search" type="search" placeholder="搜索姓名或档案编号" aria-label="搜索姓名或档案编号"><select id="filter" aria-label="筛选学生">${[
      ['', '全部学生'],
      ['attention', '需要帮助'],
      ['active', '已启用'],
      ['off', '已停用'],
      ['pending', '待建档'],
    ]
      .map((a) => choice(...a, filter))
      .join(
        '',
      )}</select><select id="sort" aria-label="排序"><option value="latest">最近活动优先</option><option value="completed">已过关数最多</option><option value="days">活跃天数最多</option></select></div><div id="results"></div></section>`
  );
}
function updateList() {
  const q = $('#search').value.trim().toLowerCase(),
    key = $('#sort').value,
    f = $('#filter').value;
  const list = model.learners.filter(
    (u) =>
      (u.name + ' ' + (u.nickname || '')).toLowerCase().includes(q) &&
      (!f ||
        { active: u.active, off: !u.active, pending: u.mustSetup, attention: u.rows.some((r) => r.attention) }[f]),
  );
  const score = (u) => (key === 'days' ? u.days.size : key === 'completed' ? u.stats.completed : u.latest);
  list.sort((a, b) => score(b) - score(a));
  $('#results').innerHTML =
    f === 'attention'
      ? sheet(
          ['学生', '关卡', '尝试', '最近活动', '详情'],
          list.flatMap((u) =>
            u.rows
              .filter((r) => r.attention)
              .map((r) => [
                person(u),
                levelLink(model.level(r.course, r.level)),
                r.tries.length,
                date(r.latest),
                `<a href="${history(r)}">查看程序 →</a>`,
              ]),
          ),
        )
      : matrix(list);
}
function student(u, id, level) {
  const c =
    course(id) || course(phase === 'formal' ? u.recent : null) || course(u.rows[0]?.course) || data.courses[0];
  const start =
    breadcrumb('students', '所有学生') +
    headline(
      name(u),
      esc(u.name) + '　' + (u.active ? (u.mustSetup ? '待建档' : '已启用') : '已停用'),
      `<button data-action="${u.active ? 'disable' : 'enable'}" data-id="${u.id}">${u.active ? '停用' : '启用'}档案</button>`,
    );
  if (level) {
    const l = model.level(c.course, level),
      r = model.forStudent(u.id, c.course).find((r) => r.level === level);
    return (
      start +
      group(
        c.title + ' · ' + title(l),
        `<p>${esc(l.design.goal)}</p><div class="row"><a href="#students/${u.id}/${c.course}">← 逐关进度</a><a href="#courses/${c.course}/level/${l.level}">查看全班与教学设计 →</a></div>`,
      ) +
      metrics([
        ['有效尝试', r.tries.length || '—', r.win ? '已获得 ' + r.win.stars + ' 颗星' : '暂无星星'],
        [
          '首次通过',
          r.eligible && r.first ? '第 ' + r.first + ' 次' : '—',
          r.unknown ? '缺少首次过程' : '仅计有结果的尝试',
        ],
        ['查看提示', r.arrived ? r.hints : '—', '含主动打开任务帮助'],
        ['活跃时长', duration(r.time), '截至首通 ' + duration(r.eligible ? r.firstTime : 0)],
      ]) +
      group(
        '尝试记录',
        sheet(
          ['次序', '发生时间', '结果', '本次反馈', '程序'],
          r.tries
            .map((e, i) => [
              i + 1,
              date(e.at),
              e.ok ? chip('通过') : chip('未通过', 'warn'),
              [esc(e.reason || '—')],
              e.snapshot ? `<button data-snapshot="${e.id}">查看程序</button>` : '未记录',
            ])
            .reverse(),
        ),
      ) +
      defs
    );
  }
  return (
    start +
    metrics([
      ['已过关', u.stats.completed + ' 关', u.stats.stars + ' 颗星星'],
      ['学习天数', u.days.size || '—', '最近 ' + showTime(u.latest)],
      ['有效尝试', u.stats.hits || '—', '累计活跃 ' + duration(u.stats.time)],
      ['一次通过率', percent(u.stats.once, u.stats.attempted), u.stats.once + ' / ' + u.stats.attempted + ' 关'],
    ]) +
    studentCourses(u, c) +
    group(
      c.title,
      sheet(
        ['关卡', '进度', '星星', '尝试', '首通', '提示', '活跃时长', '最近活动', '记录'],
        model
          .forStudent(u.id, c.course)
          .map((r) => [
            levelLink(model.level(r.course, r.level)),
            r.win
              ? chip('已通过')
              : r.first
                ? chip('已通过 · 待同步')
                : r.attention
                  ? chip('需要帮助', 'warn')
                  : r.arrived
                    ? '练习中'
                    : '—',
            r.win?.stars || '—',
            r.tries.length || '—',
            r.eligible && r.first ? '第 ' + r.first + ' 次' : '—',
            r.arrived ? r.hints : '—',
            duration(r.time),
            showTime(r.latest),
            r.started ? `<a href="${history(r)}">查看 →</a>` : '—',
          ]),
      ),
      u.positions[c.course] ? '共享续学位置 · ' + title(model.level(c.course, u.positions[c.course])) : '',
    ) +
    defs
  );
}
function tabs(items, active, base) {
  return (
    '<div class="tabs">' +
    items
      .map(([k, label]) => `<a href="#${base}/${k}" ${active === k ? 'aria-current="page"' : ''}>${label}</a>`)
      .join('') +
    '</div>'
  );
}
// 筛选仅在本次管理员页面内保存，换账号时随页面销毁。
const library = { query: '', stage: 'all', sort: 'default', page: 1, size: 10, unpassed: false, scroll: 0 };
function courses() {
  const list = data.courses;
  const filters = [['all', '全部'], ...Object.entries(stages)];
  return (
    headline('课程总览', `${list.length} 门课程 · ${model.levels.length} 关　当前统计${stages[phase]}记录`) +
    `<section class="library">
      <div class="row">
        <div class="course-filters" role="group" aria-label="课程当前状态">${filters
          .map(
            ([stage, label]) =>
              `<button data-stage="${stage}" aria-pressed="${library.stage === stage}">${label} <b>${stage === 'all' ? list.length : list.filter((c) => c.stage === stage).length}</b></button>`,
          )
          .join('')}</div>
        <div class="tools">
          <input id="course-query" type="search" placeholder="搜索课程、关卡或课程编号" aria-label="搜索课程、关卡或课程编号" value="${esc(library.query)}">
          <select id="course-order" aria-label="课程排序">${[
            ['default', '按课表顺序'],
            ['recent', '最近学习优先'],
            ['learners', '学习人数最多'],
            ['low', '一次通过率最低'],
            ['stuck', '未过关人次最多'],
            ['name', '按课程名称'],
          ]
            .map(([v, s]) => choice(v, s, library.sort))
            .join('')}</select>
        </div>
      </div>
      <div class="row library-count"><span id="course-count" class="muted" role="status"></span>
        <label><input id="course-unpassed" type="checkbox" ${library.unpassed ? 'checked' : ''}> 只看有人尝试后未过的课</label>
      </div>
      <div id="course-results"></div></section>` +
    defs
  );
}
function drawLibrary() {
  const q = library.query.trim().toLowerCase();
  const notes = new Map();
  for (const n of data.notes) notes.set(n.course, (notes.get(n.course) || 0) + 1);
  const matches = [];
  for (const c of data.courses) {
    if (library.stage !== 'all' && c.stage !== library.stage) continue;
    const info = model.course(c.course);
    if (library.unpassed && !info.incomplete) continue;
    let hit;
    if (q && !(c.title + ' ' + c.course).toLowerCase().includes(q)) {
      hit = info.stages.find((l) => l.design.title.toLowerCase().includes(q));
      if (!hit) continue;
    }
    matches.push({ ...c, ...info, hit });
  }
  const byFirst = (c) => (c.attempted ? c.once / c.attempted : Infinity);
  const sorters = {
    recent: (a, b) => b.latest - a.latest,
    learners: (a, b) => b.started - a.started,
    low: (a, b) => byFirst(a) - byFirst(b) || b.attempted - a.attempted,
    stuck: (a, b) => b.incomplete - a.incomplete,
    name: (a, b) => a.title.localeCompare(b.title, 'zh-CN'),
  };
  if (sorters[library.sort]) matches.sort(sorters[library.sort]);
  const count = matches.length,
    pages = Math.max(1, Math.ceil(count / library.size));
  library.page = Math.max(1, Math.min(pages, library.page));
  const start = (library.page - 1) * library.size,
    visible = matches.slice(start, start + library.size);
  $('#course-count').textContent = count
    ? `共 ${count} 门 · 显示第 ${start + 1}–${start + visible.length} 门`
    : '没有找到匹配的课程';
  document
    .querySelectorAll('[data-stage]')
    .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stage === library.stage)));
  const results = $('#course-results');
  if (!count) {
    results.innerHTML =
      '<div class="empty-library"><p>试试更短的课程名，或放宽筛选条件。</p><button data-clear-library>清除筛选</button></div>';
    return;
  }
  const columns = ['课程与状态', '整课完成率', '一次通过率', '最终通过率', '未过关人次', '操作'];
  const rows = visible.map((c) => {
    const url = '#courses/' + c.course;
    return `<article class="course-row" data-course-id="${c.course}" role="row">
    <div role="cell" class="course-identity">
      <div><a href="${url}">${esc(c.title)}</a> ${badge(c)}</div>
      <small>${c.stages.length} 关 · ${c.started} 人学习 · ${c.hits} 次尝试</small>
      ${c.hit ? `<small>匹配关卡　${levelLink(c.hit)}</small>` : ''}
    </div>
    <div role="cell" data-label="整课完成率"><b>${percent(c.finished, c.started)}</b><small>${c.started ? c.finished + ' / ' + c.started + ' 人' : '暂无学习记录'}</small></div>
    <div role="cell" data-label="一次通过率">${first(c)}</div>
    <div role="cell" data-label="最终通过率">${rate(c.passed, c.attempted)}</div>
    <div role="cell" data-label="未过关人次"><a href="${url}/levels">${c.incomplete ? chip(c.incomplete + ' 人次', 'warn') : '0'}</a><small>首通中位数 ${c.median === null ? '—' : c.median + ' 次'}</small></div>
    <div role="cell" class="row-actions"><a href="${url}/levels">关卡分析</a><a href="${url}/settings">设置</a><a href="${url}/design">教学设计 · ${notes.get(c.course) || 0} 条观察</a></div>
    </article>`;
  });
  results.innerHTML =
    `<div role="table" aria-label="课程表现"><div class="course-row column-labels" role="row">${columns.map((x) => '<span role="columnheader">' + x + '</span>').join('')}</div>${rows.join('')}</div>` +
    (count > 10
      ? `<div class="pager"><select id="course-size" aria-label="每页显示课程数">${[10, 20, 50].map((n) => choice(n, '每页 ' + n + ' 门', library.size)).join('')}</select>
    ${pages > 1 ? `<button data-page="${library.page - 1}" ${library.page === 1 ? 'disabled' : ''}>上一页</button>
    <select id="course-page" aria-label="跳至第几页">${Array.from({ length: pages }, (_, i) => choice(i + 1, i + 1 + ' / ' + pages + ' 页', library.page)).join('')}</select>
    <button data-page="${library.page + 1}" ${library.page === pages ? 'disabled' : ''}>下一页</button>` : ''}</div>`
      : '');
}
function resetList(patch) {
  Object.assign(library, { page: 1, scroll: 0 }, patch);
  drawLibrary();
  scrollTo(0, 0);
}
function jumpPage(n) {
  resetList({ page: Number(n) });
  document.querySelector('.course-identity a')?.focus({ preventScroll: true });
}
function studentCourses(u, current) {
  if (data.courses.length <= 6)
    return tabs(
      data.courses.map((m) => [m.course, m.title]),
      current.course,
      'students/' + u.id,
    );
  return `<div class="tools course-picker"><input id="student-search" type="search" placeholder="搜索课程名称" aria-label="搜索课程名称"><select id="student-course" aria-label="选择课程" data-uid="${u.id}">${studentOptions(current.course, '')}</select><button id="student-go">查看进度</button></div>`;
}
function studentOptions(id, q) {
  const rows = data.courses.filter((c) => c.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    rows.map((c) => choice(c.course, esc(c.title), id)).join('') || '<option value="">没有匹配的课程</option>'
  );
}
function levelTable(list) {
  return sheet(
    ['关卡', '到达', '尝试人数', '一次通过率', '最终通过率', '首通次数中位数', '仍未过', '提示次数', '设计难度'],
    list.map((l) => {
      const s = l.stats;
      return [
        levelLink(l) + '<small>' + course(l.course).title + '</small>',
        s.arrived,
        s.attempted,
        first(s),
        rate(s.passed, s.attempted),
        s.median ?? '—',
        s.incomplete,
        s.hints,
        l.design.dims?.join(' · ') || '待评估',
      ];
    }),
  );
}
function coursePage(c, tab = 'summary', id) {
  const info = model.course(c.course),
    base = 'courses/' + c.course;
  const start =
    breadcrumb('courses', '全部课程') +
    headline(
      c.title + ' ' + badge(c),
      info.stages.length + ' 关 · ' + scopes[c.scope] + '　当前分析' + stages[phase] + '记录',
    ) +
    tabs(
      [
        ['summary', '课程概览'],
        ['levels', '关卡分析'],
        ['design', '教学设计'],
        ['settings', '课程设置'],
      ],
      tab === 'level' ? 'levels' : tab,
      base,
    );
  if (tab === 'settings') return start + settings(c);
  if (tab === 'level') return start + levelPage(model.level(c.course, id));
  if (tab === 'levels')
    return (
      start +
      group('逐关表现', levelTable(info.stages), '<small>难度顺序为知识、信息、时序、操作、帮助、开放</small>') +
      defs
    );
  if (tab === 'design')
    return (
      start +
      group(
        '教学设计与优化观察',
        sheet(
          ['关卡', '教学目标', '设计难度', '观察状态', '问题与建议'],
          info.stages.map((l) => {
            const note = noteOf(l);
            return [
              levelLink(l),
              [esc(l.design.goal)],
              l.design.dims?.join(' · ') || '待评估',
              note ? chip(note.status) : '—',
              [note ? esc(note.problem) + '<small>' + esc(note.suggestion) + '</small>' : '—'],
            ];
          }),
        ),
        '<small>点击关卡查看题面、带教与观察记录</small>',
      )
    );
  const max = Math.max(1, ...info.stages.map((l) => l.stats.arrived));
  return (
    start +
    metrics([
      ['学习人数', info.started + ' 人', '有成绩或过程记录'],
      ['整课完成率', percent(info.finished, info.started), info.finished + ' / ' + info.started + ' 人'],
      ['一次通过率', percent(info.once, info.attempted), info.once + ' / ' + info.attempted + ' 个首次尝试'],
      ['有效尝试', info.hits + ' 次', '累计活跃 ' + duration(info.time)],
    ]) +
    group(
      '逐关到达与通过',
      `<div class="chart">${info.stages.map((l) => `<a href="#${base}/level/${l.level}" title="${title(l)} · 到达 ${l.stats.arrived} 人，通过 ${l.stats.passed} 人">${l.stats.passed}/${l.stats.arrived}<span style="height:${Math.max(2, (123 * l.stats.arrived) / max)}px"><i style="height:${l.stats.arrived ? percent(l.stats.passed, l.stats.arrived) : '0%'}"></i></span>${l.n}</a>`).join('')}</div>`,
      '<small>深绿为有首通记录人数 / 浅绿为到达人数，点击柱子看详情</small>',
    ) +
    group(
      '优先复查',
      levelTable(
        info.stages
          .filter((l) => l.stats.incomplete)
          .sort((a, b) => b.stats.incomplete - a.stats.incomplete)
          .slice(0, 5),
      ),
      `<a href="#${base}/levels">查看全部关卡 →</a>`,
    ) +
    defs
  );
}
const noteOf = (l) => data.notes.find((n) => n.course === l.course && n.level === l.level);
function levelPage(l) {
  const { stats: s, design: d } = l,
    note = noteOf(l),
    reasons = new Map();
  const rows = l.rows
    .filter((r) => r.started)
    .sort((a, b) => Number(a.passed) - Number(b.passed) || b.tries.length - a.tries.length);
  for (const r of rows)
    for (const t of r.tries) if (!t.ok) reasons.set(t.reason, (reasons.get(t.reason) || 0) + 1);
  const dims = ['知识结构', '信息负担', '对象与时序', '操作负担', '教学帮助', '任务开放度'];
  const desc = [
    ['学习目标', d.goal],
    ['任务与要求', d.task],
    ['可以先问', d.question],
    ['带教提示', d.guide],
  ];
  return (
    `<div class="row" style="margin-top:18px"><h2>${title(l)}</h2><a href="#courses/${l.course}/levels">返回关卡列表</a></div>` +
    metrics([
      ['到达人数', s.arrived + ' 人', s.attempted + ' 人有可统计尝试'],
      [
        '一次通过率',
        percent(s.once, s.attempted),
        s.once + ' / ' + s.attempted + (s.attempted < 5 ? ' · 小样本' : ''),
      ],
      ['最终通过率', percent(s.passed, s.attempted), s.passed + ' / ' + s.attempted],
      ['首通次数中位数', s.median ?? '—', s.hits + ' 次尝试 · ' + s.hints + ' 次提示'],
    ]) +
    '<div class="split">' +
    group(
      '原教学设计',
      `<dl>${desc
        .filter((v) => v[1])
        .map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`)
        .join('')}</dl>
    ${d.solution ? `<details><summary>查看参考解</summary><div>${esc(d.solution)}</div></details>` : ''}
    <p class="muted">依据 · ${esc(d.source)}</p>`,
      d.mode ? chip(esc(d.mode)) : '',
    ) +
    group(
      '设计难度与实际反馈',
      `<p class="dimensions">${d.dims ? dims.map((k, i) => `<b>${k} ${d.dims[i]}</b>`).join('') : '待评估 · 暂无六维复核表'}</p><p class="muted">${esc(d.basis || '')}</p>
    <h3>未通过时的反馈</h3>${sheet(
      ['游戏反馈', '次数'],
      [...reasons].sort((a, b) => b[1] - a[1]).map(([msg, n]) => [[esc(msg || '未提供反馈')], n]),
    )}<small>一次运行计一次，游戏反馈仅供查阅。</small>`,
    ) +
    '</div>' +
    group(
      '学生表现',
      sheet(
        ['学生', '结果', '尝试', '首次通过', '提示', '累计活跃', '尝试记录'],
        rows.map((r) => [
          person(model.byStudent(r.uid)),
          r.passed ? chip('已通过') : r.tries.length ? chip('仍未通过', 'warn') : '已进入',
          r.tries.length || '—',
          r.eligible && r.first ? '第 ' + r.first + ' 次' : '—',
          r.arrived ? r.hints : '—',
          duration(r.time),
          `<a href="${history(r)}">查看 →</a>`,
        ]),
      ),
      chip(s.incomplete + ' 人尝试后未过', s.incomplete ? 'warn' : 'off'),
    ) +
    group(
      '优化观察',
      `<form id="note"><div class="split"><label>观察到的问题<textarea name="problem" required maxlength="1000" placeholder="写下观察到的行为，避免记录孩子的姓名">${esc(note?.problem || '')}</textarea></label>
    <label>调整建议<textarea name="suggestion" maxlength="1000">${esc(note?.suggestion || '')}</textarea></label></div>
    <div class="row"><small>仅保存到教学工作台，课程内容保持原样。${note ? '上次更新 ' + date(note.updated) : ''}</small><div class="tools"><select name="status" aria-label="观察状态">${['观察中', '待调整', '已复查'].map((k) => choice(k, k, note?.status)).join('')}</select><button class="primary">保存观察</button></div></div></form>`,
    ) +
    defs
  );
}
function settings(c) {
  return group(
    '课程开放状态',
    `<form id="stage"><label>课程状态　<select name="stage">${Object.entries(stages)
      .map(([k, v]) => choice(k, v, c.stage))
      .join('')}</select></label>
  <div id="trial"><label>开放对象　<select name="scope">${choice('all', '全部学生', c.scope)}${choice('selected', '指定学生', c.scope)}</select></label>
  <div class="tools" id="audience">${data.users.map((u) => `<label><input type="checkbox" name="audience" value="${u.id}" ${c.audience.includes(u.id) ? 'checked' : ''}> ${name(u)} · ${esc(u.name)}</label>`).join('')}</div></div>
  <p class="advice" id="effect"></p><small>调整后学生需重新打开页面。保留原有成绩和草稿，试玩与正式分开计星，共用编辑草稿和续学位置。</small>
  <p><button class="primary">保存课程状态</button></p></form>`,
  );
}
function effect() {
  const form = $('#stage'),
    v = form.elements.stage.value;
  $('#trial').hidden = v !== 'trial';
  $('#audience').hidden = form.elements.scope.value !== 'selected';
  $('#effect').textContent = {
    formal: '所有学生可进入，正式成绩计入已开启分享的学生排行榜。',
    trial: '只对开放对象可见，试玩成绩单独保存。课程退出正式榜，转正后恢复正式成绩。',
    off: '所有学生都无法打开课程，课程退出排行榜。历史数据仍可查看。',
  }[v];
}
function system() {
  return (
    '<h1>系统设置</h1>' + group('家庭注册邀请',`<p>仅供新家庭注册，每份邀请限用一次，24 小时有效。</p>
    <button id="issueInvite">生成邀请</button><p id="inviteResult" role="status"></p>`)+
    group('孩子档案管理',`<select id="managed" aria-label="孩子档案">${data.accounts.map(k=>`<option value="${k.id}">${esc(k.name)} · ${k.active?'使用中':'停用'}</option>`).join('')}</select>
      <button id="toggleOne">更改状态</button>`)+
    group(
      '运行状态',
      `<p>学习过程记录　${data.recording ? chip('已启用') : chip('未启用', 'off')}</p><p>上次备份　${data.backup ? date(data.backup) : '暂无本机备份记录'}</p><small>备份和采集开关由服务器维护者管理。</small>`,
    ) +
    group(
      '最近的管理操作',
      sheet(
        ['时间', '操作人', '操作', '对象'],
        data.audit.map((a) => [
          date(a.at),
          esc(a.name),
          labels[a.action] || '管理操作',
          [esc(a.target.replace(/V\d+\.\d+\.\d+/g, ''))],
        ]),
      ),
    )
  );
}
const route = () => location.hash.slice(1).split('/');
function render() {
  const [view = 'home', id, tab, level] = route();
  if (!model || model.source !== data || model.phase !== phase) {
    model = analyse(data, phase);
    model.phase = phase;
    model.source = data;
  }
  document.querySelectorAll('nav a').forEach((a) => {
    if (a.hash === '#' + (view || 'home')) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  for(const a of document.querySelectorAll('nav a'))a.hidden=a.hash==='#system'?!data.system:!data.operator;
  if ((view==='system'&&data.system)||!data.operator){
    panel.innerHTML=system();
    for(const id of ['toggleOne'])$('#'+id).onclick=()=>{
      const target=data.accounts.find(k=>k.id===Number($('#managed').value));if(!target)return;
      const action=target.active?'disable':'enable';
      confirmAction({action,id:target.id},labels[action],target.name+' · 将保留学习记录。停用会结束登录。');
    };
    $('#issueInvite').onclick=async()=>{
      const out=$('#inviteResult');
      try{
        const r=await api({action:'invite'});
        out.textContent='一次性邀请　'+r.code+'　截止 '+date(r.expires)+'。请单独交给家长，刷新后不再显示。';
      }catch(e){out.textContent=e.message;}
    };
    return;
  }
  if(view==='review'){drawQueue();return;}
  if (view === 'system') panel.innerHTML = '无系统管理权限。';
  else if (view === 'students') {
    const u = model.byStudent(id);
    panel.innerHTML = u ? student(u, tab, level) : students(id);
    if (!u) updateList();
  } else if (view === 'courses') {
    panel.innerHTML =
      id === 'focus'
        ? breadcrumb('home', '教学概览') +
          headline('值得复查的关卡', '累计一次通过率低于 60%') +
          group(
            '关卡表现',
            levelTable(model.levels.filter((l) => l.stats.attempted && l.stats.once / l.stats.attempted < 0.6)),
          ) +
          defs
        : course(id)
          ? coursePage(course(id), tab, level)
          : courses();
  } else panel.innerHTML = overview();
  if(!data.system)panel.querySelectorAll('[data-action]').forEach(el=>el.remove());
  if ($('#course-results')) drawLibrary();
  if ($('#stage')) effect();
  if (!data.recording && view !== 'system')
    panel.insertAdjacentHTML('afterbegin', '<p class="advice">当前未启用过程记录。已有成绩仍可查看。</p>');
}
function safeRender() {
  try {
    render();
  } catch {
    panel.innerHTML = '<p>无法显示这一页。<a href="#home">返回教学概览</a></p>';
  }
}
async function refresh(message = '') {
  try {
    if ($('#pa-account').disabled) {
      const me = await api(undefined, '/api/account');
      if (!me?.admin || me.tag !== tag) return leave();
      window.mountPAAccount(me, logoutAdmin, true);
      $('#pa-account').disabled = false;
    }
    data = await api();
    if (!data) return;
    safeRender();
    notice.textContent = message;
  } catch {
    notice.textContent = '读取失败，请检查网络后刷新。';
  }
}
function modal(heading, content) {
  $('#content').innerHTML = `<h2 id="subject">${heading}</h2>${content}<p class="error" role="alert"></p>`;
  dialog.showModal();
}
function preview(program) {
  if (typeof program?.cards === 'string') {
    const words = { L: '左转', R: '右转', F: '货送', P: '装货', D: '卸货' };
    return (
      (program.phase ? '第二单\n' : '') +
      (program.cards.length > 500 ? '仅展示前 500 条\n' : '') +
      [...program.cards.slice(0, 500)].map((v, i) => i + 1 + '. ' + (words[v] || '前进 ' + v + ' 格')).join('\n')
    );
  }
  if (Array.isArray(program))
    return (
      (program.length > 500 ? '显示前 500 条指令\n' : '') +
      program
        .slice(0, 500)
        .map(
          (item, i) =>
            i +
            1 +
            '. ' +
            { l: '左转', r: '右转', p: '装货', d: '卸货', f: '前进 ' + Number(item?.n) + ' 格' }[item?.t],
        )
        .join('\n')
    );
  const blocks = program?.blocks?.blocks;
  const lines = [];
  function visit(b, depth = 0) {
    if (!b || depth > 50 || lines.length >= 500) return;
    if (b.type) {
      const label = program.paLabels?.[b.id];
      const raw =
        String(b.type) +
        ' ' +
        Object.entries(b.fields || {})
          .map(([k, v]) => k + '=' + String(v))
          .join(' ');
      lines.push('  '.repeat(depth) + (typeof label === 'string' && label ? label : raw));
    }
    for (const [key, child] of Object.entries(b.inputs || {})) {
      if (!child?.block && !child?.shadow) continue;
      lines.push(
        '  '.repeat(depth + 1) +
          ({ COND: '判断条件', DO: '执行', ELSE: '否则', THEN: '满足时', TIMES: '次数' }[key] || key),
      );
      visit(child?.block || child?.shadow, depth + 2);
    }
    visit(b.next?.block, depth);
  }
  if (Array.isArray(blocks)) blocks.forEach((b) => visit(b));
  return lines.join('\n') || JSON.stringify(program, null, 2);
}
function confirmAction(body, heading, tip) {
  modal(heading,`<form id="confirm"><p>${esc(tip)}</p><button class="primary">确认${labels[body.action]||'保存'}</button></form>`);
  $('#confirm').onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const params = Object.fromEntries(new FormData(form));
    form.querySelector('button').disabled = true;
    try {
      await api({ ...body, ...params });
      if (body.stage && body.stage !== 'off') phase = body.stage;
      dialog.close();
      await refresh('已保存');
    } catch (err) {
      form.querySelector('button').disabled = false;
      $('.error').textContent = err.message;
    }
  };
}
panel.addEventListener('click', async (e) => {
  if ($('#course-results') && e.target.closest('a')) library.scroll = scrollY;
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.stage) return resetList({ stage: b.dataset.stage });
  if (b.dataset.page) return jumpPage(b.dataset.page);
  if (b.hasAttribute('data-clear-library')) {
    Object.assign(library, { query: '', stage: 'all', unpassed: false, page: 1, scroll: 0 });
    safeRender();
    $('#course-query').focus();
    return;
  }
  if (b.id === 'student-go') {
    const select = $('#student-course');
    if (select.value) location.hash = 'students/' + select.dataset.uid + '/' + select.value;
    return;
  }
  const { phase: v, snapshot, action, id } = b.dataset;
  if (v) {
    phase = v;
    notice.textContent = '';
    safeRender();
  }
  if (snapshot) {
    try {
      const { program } = await api({ action: 'snapshot', id: +snapshot });
      modal(
        '运行时的程序',
        `<small>只读快照 · 按执行结构展示，不会改动当前草稿。</small><pre>${esc(preview(program))}</pre><details><summary>原始积木数据</summary><div>${esc(JSON.stringify(program, null, 2))}</div></details>`,
      );
    } catch (err) {
      notice.textContent = err.message;
    }
  }
  if (action) {
    const u = model.byStudent(id);
    confirmAction(
      { action,id:u?.id },
      labels[action],
      (u ? (u.nickname || '') + ' · ' + u.name + '　' : '') +
        {
          disable: '将立即退出所有设备，保留学习记录。',
          enable: '恢复登录，继续原有学习进度。',
        }[action],
    );
  }
});
panel.onchange = (e) => {
  const el = e.target;
  if (el.id === 'course-size') return resetList({ size: Number(el.value) });
  if (el.id === 'course-page') return jumpPage(el.value);
  if (el.id === 'course-order') return resetList({ sort: el.value });
  if (el.id === 'course-unpassed') return resetList({ unpassed: el.checked });
  if (e.target.closest('#stage')) effect();
  if (e.target.matches('#filter,#sort')) updateList();
};
panel.oninput = (e) => {
  if (e.target.id === 'course-query') resetList({ query: e.target.value });
  if (e.target.id === 'student-search') {
    const select = $('#student-course');
    select.innerHTML = studentOptions(select.value, e.target.value);
    $('#student-go').disabled = !select.value;
  }
  if (e.target.id === 'search') updateList();
};
panel.onsubmit = async (e) => {
  e.preventDefault();
  const form = e.target,
    params = new FormData(form),
    [, id, , level] = route(),
    c = course(id);
  if (form.id === 'stage') {
    const stage = params.get('stage'),
      scope = stage === 'off' ? 'off' : stage === 'formal' ? 'all' : params.get('scope');
    const audience = scope === 'selected' ? params.getAll('audience').map(Number) : [];
    if (scope === 'selected' && !audience.length) {
      notice.textContent = '请至少选择一名学生';
      return;
    }
    confirmAction(
      { action: 'course', course: id, stage, scope, audience, rev: c.rev },
      '调整' + c.title,
      stages[c.stage] +
        ' → ' +
        stages[stage] +
        ' · ' +
        (audience.length ? '指定 ' + audience.length + ' 人' : scopes[scope]) +
        '。' +
        $('#effect').textContent,
    );
  } else if (form.id === 'note') {
    try {
      await api({
        action: 'note',
        course: id,
        level,
        updated: noteOf(model.level(id, level))?.updated || 0,
        ...Object.fromEntries(params),
      });
      await refresh('观察已保存，教学设计保持原样。');
      notice.scrollIntoView();
    } catch (err) {
      notice.textContent = err.message;
      notice.scrollIntoView();
    }
  }
};
dialog.onclose = () => $('#content').replaceChildren();
$('#refresh').onclick = () => refresh('数据已刷新');
addEventListener('hashchange', () => {
  dialog.close();
  notice.textContent = '';
  if (data) safeRender();
  scrollTo(0, location.hash === '#courses' ? library.scroll : 0);
});
refresh();

async function drawQueue(){
  panel.innerHTML='<h1>关卡复核</h1><section id="inbox">正在读取…</section>';
  const box=$('#inbox');
  const title=r=>esc((data.courses.find(c=>c.course===r.course)?.title||r.course)+' · '+(data.design[r.course]?.[r.level]?.title||r.level)+' · '+(r.phase==='formal'?'正式':'试玩'));
  try{
    const q=await api({action:'queue'},'/api/review');
    box.innerHTML=group('复核申请',q.tickets.map(r=>`<article><h3>${title(r)}</h3><p>${date(r.at)}　${esc(r.ok?'运行通过':r.reason)} · 提交时该关 ${r.stars} 星</p>
      <button data-open-ticket="${r.attempt}">查看任务与现场</button><div></div>
      ${r.reply?'<p>已反馈 · '+esc(r.reply)+'</p>':`<p><textarea aria-label="复核意见" maxlength="500" placeholder="写明判定、保存情况和下一步建议。证据不足时说明缺什么。"></textarea><button data-resolve="${r.id}">提交反馈</button></p>`}</article>`).join('')||'暂无申请')+
      group('常见失败原因','<p>按课程、关卡、教学状态和失败原因汇总已记录的未通过尝试。同一孩子重复尝试计多次，人数按组去重。一次通过率请看课程关卡分析。</p>'+sheet(['课程与关卡','原因','失败次数','人数'],q.causes.map(r=>[title(r),esc(r.reason||'原因未记录'),r.attempts,r.learners])));
    for(const b of box.querySelectorAll('[data-open-ticket]'))b.onclick=async()=>{
      const target=b.nextElementSibling;
      try{
        const r=await api({action:'read',attempt:+b.dataset.openTicket},'/api/review');
        target.innerHTML='<p>现行任务 · '+esc(r.task)+'</p><p>当前记录 · '+(r.receipt?esc(r.receipt.stars)+' 星 '+date(r.receipt.updated):'无星星回执')+'</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(r.program?preview(r.program):'未保存程序，无法仅凭结果还原过程')+'</pre>';
      }catch(e){target.textContent=e.message;}
    };
    for(const b of box.querySelectorAll('[data-resolve]'))b.onclick=async()=>{
      const reply=b.previousElementSibling.value.trim();
      if(!reply){notice.textContent='请先填写复核意见';return;}
      try{await api({action:'reply',id:+b.dataset.resolve,reply},'/api/review');await drawQueue();}
      catch(e){notice.textContent=e.message;}
    };
  }catch(e){box.textContent=e.message;}
}
