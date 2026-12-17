// 本服务单进程。账号、课程和审计在同一事务内更新。
const fs = require('node:fs');
const path = require('node:path');
const { transaction, location } = require('./db.cjs');
const catalog = require('./catalog.json');
const own = (o, k) => Object.hasOwn(o, k);
const exact = (obj, keys) => keys.length === Object.keys(obj).length && keys.every((k) => own(obj, k));
module.exports = function operations(db) {
  function offering(course) {
    const versions = catalog[course].releases;
    const row = db.prepare('SELECT * FROM offerings WHERE course=?').get(course);
    return {
      course,
      versions,
      version: versions[0],
      scope: 'all',
      stage: 'formal',
      rev: 0,
      ...row,
      audience: JSON.parse(row?.audience || '[]'),
    };
  }
  function visible(uid, course) {
    const { scope, audience } = offering(course);
    return scope === 'all' || (scope === 'selected' && audience.includes(uid));
  }
  const recording = process.env.PA_PROCESS === '1';
  const design = require('./design.json');
  function dashboard() {
    const users = db
      .prepare('SELECT id,name,nickname,avatar,active,mustSetup,recent FROM users WHERE parent=0 AND admin=0 ORDER BY id DESC')
      .all();
    const activeCourse = (r) => own(catalog, r.course);
    for (const user of users) {
      if (!own(catalog, user.recent)) user.recent = null;
      user.wins = db
        .prepare(
          "SELECT w.course,w.level,w.stars,w.updated,l.uid IS NOT NULL AS legacy FROM wins w LEFT JOIN legacy l ON l.uid=w.uid AND l.course=w.course AND l.level=w.level AND l.phase='formal' WHERE w.uid=?",
        )
        .all(user.id)
        .filter(activeCourse);
      user.trial = db
        .prepare(
          "SELECT w.course,w.level,w.stars,w.updated,l.uid IS NOT NULL AS legacy FROM trial_wins w LEFT JOIN legacy l ON l.uid=w.uid AND l.course=w.course AND l.level=w.level AND l.phase='trial' WHERE w.uid=?",
        )
        .all(user.id)
        .filter(activeCourse);
      user.positions = Object.fromEntries(
        db
          .prepare('SELECT course,level FROM positions WHERE uid=?')
          .all(user.id)
          .filter(activeCourse)
          .map((p) => [p.course, p.level]),
      );
    }
    const courses = Object.keys(catalog).map((c) => ({ ...catalog[c], ...offering(c) }));
    const audit = db
      .prepare(
        'SELECT at,name,action,target FROM audit JOIN users ON actor=users.id ORDER BY audit.id DESC LIMIT 60',
      )
      .all();
    let backup = null;
    try {
      backup = Number(fs.readFileSync(path.join(path.dirname(location()), 'backup-ok'), 'utf8')) || null;
    } catch {}
    const events = db
      .prepare(
        'SELECT id,uid,course,level,phase,kind,at,ok,reason,seconds,program IS NOT NULL AS snapshot FROM study WHERE uid IN (SELECT id FROM users WHERE parent=0 AND admin=0) ORDER BY at,id',
      )
      .all();
    const notes = db.prepare('SELECT * FROM notes').all();
    return {
      users,
      courses,
      audit,
      backup,
      events: events.filter(activeCourse),
      notes: notes.filter(activeCourse),
      recording,
      design,
      now: Date.now(),
    };
  }
  // 事务函数只返回响应值，COMMIT 成功后再由 HTTP 层写回。
  const result = (status, data = {}) => [status, data];
  function admin(actor, body) {
    if (!body) return result(200, dashboard());
    const { action, course, stage, scope, audience, rev, level } = body;
    const fail = (status, error) => result(status, { error });
    const log = (target) =>
      db
        .prepare('INSERT INTO audit(at,actor,action,target) VALUES(?,?,?,?)')
        .run(Date.now(), actor.id, action, target);
    if (action === 'snapshot' && exact(body, ['action', 'id']) && Number.isSafeInteger(body.id)) {
      const row = db.prepare("SELECT course,program FROM study WHERE id=? AND kind='attempt' AND uid IN (SELECT id FROM users WHERE parent=0 AND admin=0)").get(body.id);
      return row && own(catalog, row.course)
        ? result(200, { program: JSON.parse(row.program) })
        : fail(404, '没有这条尝试');
    }
    if (action === 'note') {
      const { problem, suggestion, status, updated } = body;
      if (
        !exact(body, ['action', 'course', 'level', 'problem', 'suggestion', 'status', 'updated']) ||
        typeof course !== 'string' ||
        !own(catalog, course) ||
        typeof level !== 'string' ||
        !own(catalog[course].awards, level) ||
        !['观察中', '待调整', '已复查'].includes(status) ||
        [problem, suggestion].some((x) => typeof x !== 'string' || x.length > 1000) ||
        !problem.trim()
      )
        return fail(400, '请填写观察到的问题，每栏最多 1000 字');
      return transaction(db, () => {
        const old = db.prepare('SELECT updated FROM notes WHERE course=? AND level=?').get(course, level);
        if ((old?.updated || 0) !== updated) return fail(409, '观察记录已有更新，请刷新');
        db.prepare('INSERT OR REPLACE INTO notes VALUES(?,?,?,?,?,?)').run(
          course,
          level,
          problem,
          suggestion,
          status,
          Math.max(updated + 1, Date.now()),
        );
        log(catalog[course].title + ' · ' + level + ' ' + status);
        return result(200);
      });
    }
    if (action === 'course') {
      if (
        !exact(body, ['action', 'course', 'stage', 'scope', 'audience', 'rev']) ||
        typeof course !== 'string' ||
        !own(catalog, course) ||
        !['formal', 'trial', 'off'].includes(stage) ||
        !(stage === 'trial'
          ? ['all', 'selected'].includes(scope)
          : scope === (stage === 'formal' ? 'all' : 'off')) ||
        !Array.isArray(audience) ||
        audience.some(
          (id) => !Number.isSafeInteger(id) || !db.prepare('SELECT 1 FROM users WHERE parent=0 AND admin=0 AND id=?').get(id),
        ) ||
        (scope === 'selected' ? !audience.length : audience.length)
      )
        return fail(400, '请检查状态和学员范围');
      return transaction(db, () => {
        if (offering(course).rev !== rev) return fail(409, '课程已变更，请刷新');
        db.prepare('INSERT OR REPLACE INTO offerings VALUES(?,?,?,?,?,?)').run(
          course,
          offering(course).version,
          scope,
          JSON.stringify(audience),
          rev + 1,
          stage,
        );
        log(
          catalog[course].title +
            ' ' +
            { formal: '正式', trial: '试玩', off: '下架' }[stage] +
            ' · ' +
            { off: '已下架', all: '全体', selected: '指定 ' + audience.length + ' 人' }[scope],
        );
        return result(200);
      });
    }
    return fail(403, '不支持此操作');
  }
  function validRoute(level, program, snapshot = false) {
    const direct = ['l01', 'l02', 'l07'].includes(level);
    const cards = direct || snapshot ? program?.cards : program;
    if (typeof cards !== 'string' || !/^[123LRFPD]*$/.test(cards)) return false;
    if (snapshot || level === 'l02' || level === 'l07') {
      if (!exact(program, ['phase', 'cards']) || !(level === 'l02' ? [0, 1] : [0]).includes(program.phase))
        return false;
    } else if (level === 'l01' && (!exact(program, ['route', 'cards']) || program.route !== 'flags')) return false;
    return level === 'l01'
      ? !/[^123F]/.test(cards)
      : /^l0[2-6]$/.test(level)
        ? !/[PD]/.test(cards)
        : !cards.includes('F');
  }
  function draft(uid, body) {
    const { course, level, rev, format, program } = body;
    if (
      !exact(body, ['course', 'level', 'rev', 'format', 'program']) ||
      typeof course !== 'string' ||
      !own(catalog, course) ||
      typeof level !== 'string' ||
      !own(catalog[course].awards, level) ||
      !Number.isSafeInteger(rev) ||
      rev < 0 ||
      format !== catalog[course].format
    )
      return result(400);
    if (!visible(uid, course)) return result(409, { unavailable: true });
    if (program !== null) {
      if (course === 'bp-i01') {
        if (!validRoute(level, program, false)) return result(400);
      } else if (course === 'command-car') {
        if (
          !Array.isArray(program) ||
          program.length > 2000 ||
          program.some(
            (i) =>
              !i ||
              !['l', 'r', 'p', 'd', 'f'].includes(i.t) ||
              (i.t === 'f' && (!Number.isInteger(i.n) || i.n < 1 || i.n > 20)),
          )
        )
          return result(400);
      } else if (typeof program !== 'object' || Array.isArray(program)) return result(400);
    }
    const payload = JSON.stringify(program);
    if (Buffer.byteLength(payload) > 196608) return result(413);
    return transaction(db, () => {
      const old = db
        .prepare('SELECT rev,payload FROM drafts WHERE uid=? AND course=? AND level=? AND format=?')
        .get(uid, course, level, format);
      if (old?.payload === payload) return result(200, { rev: old.rev });
      if ((old?.rev || 0) !== rev)
        return result(409, { rev: old?.rev || 0, program: JSON.parse(old?.payload || 'null') });
      db.prepare('INSERT OR REPLACE INTO drafts VALUES(?,?,?,?,?,?)').run(
        uid,
        course,
        level,
        format,
        rev + 1,
        payload,
      );
      return result(200, { rev: rev + 1 });
    });
  }
  function study(uid, b) {
    if (!recording) return result(409);
    const { course, level, phase, event, kind, at, ok, reason, seconds, program } = b;
    const attempt = kind === 'attempt';
    const now = Date.now();
    if (
      !exact(b, ['course', 'level', 'phase', 'event', 'kind', 'at', 'ok', 'reason', 'seconds', 'program']) ||
      typeof course !== 'string' ||
      !own(catalog, course) ||
      typeof level !== 'string' ||
      !own(catalog[course].awards, level) ||
      typeof event !== 'string' ||
      !/^[-a-f0-9]{36}$/.test(event) ||
      !['enter', 'attempt', 'hint', 'active'].includes(kind) ||
      !Number.isSafeInteger(at) ||
      at < now - 90 * 86400000 ||
      at > now + 300000 ||
      !Number.isInteger(seconds) ||
      (kind === 'active' ? seconds < 1 || seconds > 30 : seconds !== 0) ||
      typeof reason !== 'string' ||
      reason.length > 160 ||
      (attempt
        ? typeof ok !== 'boolean' || (program !== null && typeof program !== 'object')
        : ok !== null || reason !== '' || program !== null)
    )
      return result(400);
    if (!visible(uid, course) || offering(course).stage !== phase) return result(409);
    if (program !== null) {
      if (course === 'bp-i01') {
        if (!validRoute(level, program, true)) return result(400);
      } else if (course === 'command-car') {
        if (
          !Array.isArray(program) ||
          program.length > 2000 ||
          program.some((i) => !i || !['l', 'r', 'p', 'd', 'f'].includes(i.t))
        )
          return result(400);
      } else if (Array.isArray(program) || !Array.isArray(program.blocks?.blocks)) return result(400);
    }
    const payload = program === null ? null : JSON.stringify(program);
    if (payload && Buffer.byteLength(payload) > 196608) return result(413);
    db.prepare(
      'INSERT OR IGNORE INTO study(uid,event,course,level,phase,kind,at,received,ok,reason,seconds,program) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
    ).run(uid, event, course, level, phase, kind, at, now, attempt ? Number(ok) : null, reason, seconds, payload);
    return result(200);
  }
  return { visible, offering, admin, draft, study, recording };
};
