'use strict';
// 一条记录代表一名学生在一个关卡的一种教学状态。事件先按发生时间排序，再以接收序号打破同毫秒平局。
function analyse(data, phase) {
  const { users, courses, events, now } = data;
  const day = (t) => Math.floor((t + 8 * 3600000) / 86400000);
  const week = (t) => day(t) >= day(now) - 6 && day(t) <= day(now);
  const students = new Map(users.map((u) => [u.id, { ...u, days: new Set(), latest: 0, week: false, rows: [] }]));
  // 只给有成绩或活动的学生关卡建立记录。未学关卡在查看单个学生时补齐。
  const entries = new Map(),
    levels = [],
    all = [],
    index = new Map(),
    groups = new Map();
  for (const c of courses) {
    const stages = [];
    groups.set(c.course, stages);
    for (const [i, level] of Object.keys(c.awards).entries()) {
      const item = { course: c.course, level, n: i + 1, design: data.design[c.course][level], rows: [] };
      index.set(c.course + '/' + level, item);
      levels.push(item);
      stages.push(item);
    }
  }
  function blank(uid, l) {
    return {
      uid,
      course: l.course,
      level: l.level,
      n: l.n,
      tries: [],
      hints: 0,
      time: 0,
      latest: 0,
      arrived: false,
    };
  }
  function obtain(uid, c, l) {
    const k = c + '/' + l,
      id = uid + '/' + k;
    if (entries.has(id)) return entries.get(id);
    const stage = index.get(k),
      u = students.get(uid);
    if (!stage || !u) return null;
    const row = blank(uid, stage);
    entries.set(id, row);
    stage.rows.push(row);
    u.rows.push(row);
    all.push(row);
    return row;
  }
  for (const u of students.values())
    for (const win of phase === 'formal' ? u.wins : u.trial) {
      const row = obtain(u.id, win.course, win.level);
      if (row) row.win = win;
    }
  let runs = 0;
  for (const e of events) {
    if (e.phase !== phase) continue;
    const row = obtain(e.uid, e.course, e.level);
    if (!row) continue;
    const u = students.get(e.uid);
    u.days.add(day(e.at));
    u.week ||= week(e.at);
    u.latest = row.latest = e.at;
    row.arrived = true;
    if (e.kind === 'hint') row.hints++;
    if (e.kind === 'active') row.time += e.seconds;
    if (e.kind === 'attempt') {
      if (week(e.at)) runs++;
      row.tries.push(e);
      if (e.ok && !row.first) {
        row.first = row.tries.length;
        row.firstAt = e.at;
        row.firstTime = row.time;
      }
    }
  }
  for (const r of all) {
    r.passed = !!(r.win || r.first);
    r.unknown = !!r.win && (r.win.legacy || !r.first || r.win.updated < (r.tries[0]?.at ?? Infinity) - 300000);
    r.eligible = !r.unknown && r.tries.length > 0;
    r.attention = !r.passed && r.tries.length >= 3;
    r.started = !!(r.arrived || r.win);
  }
  function stats(rows) {
    const eligible = rows.filter((r) => r.eligible);
    const passed = eligible.filter((r) => r.first);
    const tries = passed.map((r) => r.first).sort((a, b) => a - b),
      i = tries.length >> 1;
    return {
      arrived: rows.filter((r) => r.arrived).length,
      attempted: eligible.length,
      once: passed.filter((r) => r.first === 1).length,
      passed: passed.length,
      median: tries.length ? (tries[i] + tries[(tries.length - 1) >> 1]) / 2 : null,
      incomplete: rows.filter((r) => !r.passed && r.tries.length).length,
      hits: rows.reduce((n, r) => n + r.tries.length, 0),
      hints: rows.reduce((n, r) => n + r.hints, 0),
      time: rows.reduce((n, r) => n + r.time, 0),
      completed: rows.filter((r) => r.win).length,
      stars: rows.reduce((n, r) => n + (r.win?.stars || 0), 0),
    };
  }
  for (const l of levels) l.stats = stats(l.rows);
  const learners = [...students.values()];
  for (const u of learners) u.stats = stats(u.rows);
  const cohort = all.filter((r) => r.eligible && week(r.tries[0]?.at));
  const weekly = { once: cohort.filter((r) => r.first === 1).length, attempted: cohort.length };
  const summaries = new Map();
  function course(c) {
    if (summaries.has(c)) return summaries.get(c);
    const stages = groups.get(c),
      rows = stages.flatMap((l) => l.rows);
    const progress = new Map();
    let latest = 0;
    for (const r of rows) {
      progress.set(r.uid, (progress.get(r.uid) || 0) + Number(!!r.win));
      latest = Math.max(latest, r.latest, r.win?.updated || 0);
    }
    const finished = [...progress.values()].filter((n) => n === stages.length).length;
    const info = { stages, rows, started: progress.size, finished, latest, progress, ...stats(rows) };
    summaries.set(c, info);
    return info;
  }
  return {
    learners,
    all,
    levels,
    stats,
    active: learners.filter((u) => u.week).length,
    newWins: all.filter((r) => r.eligible && week(r.firstAt)).length,
    runs,
    weekly,
    course,
    byStudent: (id) => students.get(+id),
    level: (c, l) => index.get(c + '/' + l),
    forStudent: (uid, c) => groups.get(c).map((l) => entries.get(uid + '/' + c + '/' + l.level) || blank(uid, l)),
  };
}
if (typeof module !== 'undefined') module.exports = analyse;
