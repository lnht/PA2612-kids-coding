import { programReference } from '../../../02_产品平台与工具/平台基础框架/task-page.js';
import { definitions, roleNames } from './level.js';
import { twoRoutesWithSoldier } from './levels/split.js';
import { typeFor } from './levels/scripts.js';
import { canyonRelayTask } from './task-pilot.js';
import trainingArt from './assets/story-training.webp';
import borderArt from './assets/story-border.webp';

const blockDefinitions = new Map(definitions.map((item) => [item.type, item]));
const stageIntros = {
  'first-radio': {
    title: '电台里的第一声「收到」', image: trainingArt, alt: '霍克拿着电台，身旁的坦克等着过桥去训练旗。',
    description: '你叫霍克，梦想成为玩具共和国的将军。今天，你第一次到训练营报到。教官把电台交给你：“先学会和伙伴配合。等你们练成了，边境岗亭会等着你们来接班。”',
  },
  'two-routes': {
    title: '边境发来的消息', image: borderArt, alt: '霍克和坦克走出营门，看见两条岔路都被红方棋子挡住。',
    description: '霍克，你完成了训练，学会了用电台带队和用雷达探路。山脚岗亭发来求助：去山顶的路被红方玩具兵团挡住了。教官把地图交给你。现在轮到你带队从山脚出发，去山顶升起玩具共和国的旗帜。',
  },
};

const stories = {
  'first-radio': '教官指向河对岸的练习旗。坦克伙伴晃了晃天线：“桥修好就叫我。我听你的！”',
  'two-routes': '你带队走出营门，两条岔路都被守卫挡住了。坦克伙伴停在路口：“霍克，我们等你分配任务。”',
  'two-orders': '刚到下一处岗亭，坦克的直通电台坏了。它们在山丘两边听不到彼此，但都能听见你。',
  'stair-hill': '坡顶的红坦挡住了上山路。坦克停在坡脚看了看：“霍克，这四级台阶好像长得一样。”',
  summit: '山脊分成两条坡道，两头都有人守着。导弹车在山丘旁停下：“两支队伍都平安到了，再叫我。”',
  hill: '山顶前的路上有两张问号卡。坦克拍拍电台：“我先看看里面是谁。要是遇到我够不着的目标，就请导弹车来帮忙。”',
  'final-flag': '你从训练营带来的电台又响了：“霍克，看到山顶那面旗了吗？”队伍聚在河边，等你带大家走完最后一段路。',
};

const tasks = {
  'first-radio': ['叫坦克过桥清除红坦，再去 C8 夺下练习旗。', [
    '士兵走到 C3 架桥，然后广播「桥已修好」。',
    '坦克收到后从桥上过河，走到红坦旁边开炮，再发「可以夺旗」。',
    '士兵收到回报后，走到 C8 的旗台格，再用「夺旗」。',
  ], '这关要学会用「广播」发口令，用「当收到」让队友接着行动。'],
  'wrong-radio': ['让两辆坦克各清除一处守卫，士兵收齐回报后到 D8 夺旗。', [
    '只有士兵从「开始」发一次「分头出发」。两辆坦克各自接收，在自己的岸边行动。',
    '坦克1发「坦克1任务完成」，坦克2发「坦克2任务完成」。士兵等到两条不同的回报，再到 D8 用「夺旗」。',
  ], '这关要学会用一条广播让两个角色同时接令，并在两条回报都到后再行动。'],
  'two-receivers': ['未知敌人只有探测后才能打击。清除两个目标后，士兵到 D8 夺旗。', [
    'B6 是「?-1」。先呼叫雷达探明它，再用导弹车唯一的一枚导弹打 B6。',
    '己方坦克负责看得见的 B8 红坦。坦克只能打相邻格的敌坦和敌方士兵，导弹能打任何类型的敌方棋子。',
    '两处清除后，让士兵走到 D8，用「夺旗」。',
  ], '这关要认识未知敌人与雷达探测，学会按坦克和导弹车的能力分工。'],
  'two-routes': ['清除岔路上的两个守卫，再让士兵到 D8 夺旗。', [
    '任务1是清除 A6 的红坦，交给坦克。任务2是清除 C6 的红方士兵，可以交给坦克，也可以让士兵从相邻格打击。',
    '用广播让队友配合。选择让两辆坦克出动时，可以让士兵等齐「任务1完成」「任务2完成」再出发。',
  ], '这关要学会按目标分配任务。同一个目标能由不同角色完成时，可以设计两套走法。'],
  'two-orders': ['两辆坦克的直通电台坏了，必须由士兵中转。士兵收到「任务1完成」后才发「执行任务2」。', [
    '士兵先发「执行任务1」。坦克1清除 A5 的守卫，再向士兵回报「任务1完成」。',
    '士兵收到回报后发「执行任务2」。坦克2清除 C5 的守卫，再向士兵回报「任务2完成」。',
    '士兵收到最后一条回报后，到 D8 的旗台格用「夺旗」。',
  ], '这关要学会让士兵中转广播，安排两辆坦克按先后顺序行动。'],
  'stair-hill': ['坦克用同一个「重复」走完四级台阶，再通知士兵到 A8 夺旗。', [
    '<strong>坦克最多用 3 个行进积木。</strong>每块接入并启用的移动或「重复」积木都算 1 个，循环里面的也算。',
    '坦克走完编号 1 到 4 的四级台阶，清除 B6 红坦后广播「任务1完成」。士兵收到后走到 A8，用「夺旗」。',
  ], '这关要学会找出走一级台阶的做法，把相同的两步放进一个按次数重复的循环。'],
  'ridge-pass': ['坦克带路，士兵跟上，出谷后到 B6 夺旗。', [
    '青绿色格是峡谷。坦克用「重复到 已出峡谷」探路，每轮先向上、再向右各 1 格，然后在循环里广播「跟上」。',
    '士兵每次收到「跟上」，才向右、向上各 1 格。走完两步后检查自己是否出谷，出谷后走到 B6 再用「夺旗」。',
  ], '这关要学会用「重复到」判断何时停止，让队友收到通知后再跟上。'],
  summit: ['让两辆坦克清通山路。导弹车等齐回报、支援成功后，士兵到 D8 夺旗。', [
    '先探测 B8 的「?-1」。用同一条「执行任务1和2」让两辆坦克出发。',
    '坦克1清除 A6 的守卫后发「任务1完成」，坦克2清除 C6 的守卫后发「任务2完成」。',
    '导弹车必须等齐两条回报再用唯一的一枚导弹打 B8。它发「任务3完成」后，士兵再去 D8 用「夺旗」。',
  ], '这关要学会让支援角色等两个不同的回报，明白先收到哪条都可以。'],
  hill: ['两张问号卡可能是一架飞机和一辆坦克，也可能是两辆坦克。用同一份程序判断分工，最后到 D8 夺旗。', [
    '先探明 D5 的「?-1」和 B7 的「?-2」。每张卡用雷达条件判断。坦克打红坦，唯一的导弹留给飞机。',
    '导弹车按「请攻击?-1」或「请攻击?-2」瞄准对应格。由实际清除该目标的角色发对应的「任务1完成」或「任务2完成」。',
    '士兵收齐两条消息，再走到 D8 的旗台格用「夺旗」。',
  ], '这关要学会用同一次雷达结果来分工，让一套程序应对飞机在不同位置或没有飞机的情况。'],
  'final-flag': ['带队从山脚打通最后两路，让霍克到 F9 夺下总旗。', [
    '士兵先到 C3 架桥，走离桥面，再广播「执行任务1和2」。地面角色要从桥面过河。',
    '坦克1用同一个「重复」走过北1、北2，清除北坡两辆红坦后发「任务1完成」。',
    '坦克2先探明南坡两张卡，再用雷达条件分工。坦克打红坦，导弹车用唯一的导弹打飞机。口令「执行任务3-1」对应 D9，「执行任务3-2」对应 E8。',
    '导弹车支援后发「任务3完成」，坦克2再发「任务2完成」。导弹车收齐任务1和2的回报再发「执行任务4」。',
    '士兵从相邻格清除最后一名守卫，走到 F9，再用「夺旗」。',
  ], '这关把固定次数循环、雷达分支和双消息接收连起来，练习让四个角色配合。'],
};

function asSteps(level, root) {
  const steps = [];
  for (let block = root; block; block = block.next?.block) {
    const def = blockDefinitions.get(typeFor(level, block.type));
    if (!def) throw new Error('参考程序中的未知积木 ' + block.type);
    const fields = block.fields ?? {};
    const option = (items, value) => items?.find(([, key]) => key === value)?.[0];
    const signal = (key) => option(def.messages, key) ?? key;
    const { kind, text } = def;
    const target = option(def.targets, fields.TARGET) ?? fields.TARGET;
    const condition = () => asSteps(level, block.inputs.COND.block)[0].label;
    const body = (key) => asSteps(level, block.inputs?.[key]?.block);
    if (kind === 'if') steps.push({ kind: 'branch', label: condition(), yes: body('DO'),
      ...(block.inputs.ELSE ? { no: body('ELSE') } : {}) });
    else if (kind === 'repeat' || kind === 'until') {
      const fixed = kind === 'repeat';
      steps.push({ kind, label: fixed ? text : condition(),
        instruction: fixed ? text + ' ' + fields.N + ' 次' : text + ' ' + condition(), body: body('DO') });
    } else if (kind === 'receive' || kind === 'receiveAll') {
      const listen = [signal(fields.MESSAGE), signal(fields.MESSAGE2)].filter(Boolean);
      steps.push({ kind: 'terminal', label: text + ' ' + listen.join(' 且 '), listen });
    } else if (kind === 'broadcast') {
      steps.push({ label: text + ' ' + signal(fields.MESSAGE), send: signal(fields.MESSAGE) });
    } else {
      const cell = (fields.COORD_ROW ?? '') + (fields.COORD_COLUMN ?? '');
      const value = option(def.values, fields.VALUE);
      const detail = fields.AMOUNT ? fields.AMOUNT + ' 格' : target || cell;
      steps.push({ kind: kind === 'start' ? 'terminal' : 'action',
        label: [text, detail, value ? '是 ' + value : ''].filter(Boolean).join(' ') });
    }
  }
  return steps;
}

function referencePrograms(level, scripts = level.scripts) {
  return programReference(scripts.map(({ actor, body }) => {
    const steps = asSteps(level, body());
    const name = actor === 'foot' ? '士兵（霍克）' : level.roleNames?.[actor] ?? roleNames[actor];
    return { role: name, title: name + ' · ' + steps[0].label, steps };
  }));
}

export function missionTask(level) {
  if (level.id === 'canyon-relay') return canyonRelayTask;
  const [goal, requirements, overview] = tasks[level.id];
  const main = referencePrograms(level);
  const diagram = level.id === 'two-routes' ? (id) =>
    '<h3>做法一 · 两辆坦克分工</h3>' + main(id) +
    '<h3>做法二 · 霍克处理南边守卫</h3>' + referencePrograms(level, twoRoutesWithSoldier)(id + '-soldier') : main;
  return {
    title: level.title, story: stories[level.id] ?? level.story, stageIntro: stageIntros[level.id],
    goal, requirements, diagram,
    classroom: { overview, topics: level.teaching, question: level.questions?.[0] },
  };
}
