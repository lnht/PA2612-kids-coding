// The IDs remain the same across title and map revisions so old drafts still open.
export const campaign = {
  'first-radio': {
    title: '架桥抢渡', rank: '列兵',
    story: '营地外的小河拦住了你和坦克，对岸还有一辆红方坦克守着旗台。「你修好桥再叫我，我去清除守卫。」',
    ending: '坦克过河清除了守卫。你收到回报，拿下训练旗。前方那段河的两岸都有守卫。',
  },
  'wrong-radio': {
    title: '两岸出击', rank: '上等兵',
    story: '这里没有桥。两辆坦克分在两岸，各有一辆红方坦克拦路。坦克2把电台贴到耳边。「只喊一次，他会跟我一起听见吗？」',
    ending: '一声口令，两声「收到」。两岸已经畅通，训练场最后一段还盖着一张问号卡。',
  },
  'two-receivers': {
    title: '雷达突击', rank: '下士',
    story: '一张问号卡挡在路前，远处还有一辆看得见的红坦克。导弹车摇了摇盒子。「只有一枚。先看清情况，再把任务交给下一位。」',
    ending: '两枚红方棋子退场，你拿下练习旗。营门一开，山脚两座小丘之间已经有红队在守路。',
  },
  'two-routes': {
    title: '双路破阵', rank: '少尉', opposition: '双岔守备队', site: '山脚双岔口', position: [24, 62],
    story: '刚出营，两座丘就堵住直路。北边的红坦交给坦克，南边的红方士兵可以交给坦克，也可以由士兵从下方处理。',
    ending: '山脚的第一面旗到手。丘陵后两条直路还没合拢，前面各有一辆红坦克。下一段要给两队各自的口令。',
  },
  'two-orders': {
    title: '攻破双岗', rank: '中尉', opposition: '双岗坦克队', site: '南北关卡', position: [51, 62],
    story: '两辆坦克之间的直通电台坏了。士兵是指挥官，坦克的回报和出发口令都由士兵中转。坦克2等指挥官通知，再开始任务。',
    ending: '两车各听清了自己的口令。过了直路，丘壁开始合拢。导弹车晃了晃盒子，里面只响了一声。',
  },
  hill: {
    title: '环丘攻坚', rank: '上尉', opposition: '环丘守备队', site: '环丘石窝', position: [38, 21],
    story: '开阔地和山丘间各有一张问号卡。坦克看见南侧有一条路。「两个地方我都能到旁边。先探明敌人，再决定那枚导弹留给谁。」',
    ending: '两处都已清通。坦克望着前面的坡数起来。「一阶、两阶、三阶、四阶。每一级的走法都一样吗？」',
  },
  'stair-hill': {
    title: '突破台阶坡', rank: '少校', opposition: '坡顶哨队', site: '台阶坡', position: [77, 62],
    story: '坡顶有一辆红坦守着。坦克停在坡脚，朝四个停靠点看了看。「找出一级的走法，就能一路走到坡顶。」',
    ending: '坡顶打通了。下一段丘壁越靠越紧，坦克回头喊了一声。「接下来我开路。等我回报安全，你就跟上。」',
  },
  'ridge-pass': {
    title: '冲出窄口', rank: '中校', opposition: '阶梯峡谷', site: '山谷窄口', position: [79, 42],
    story: '峡谷又窄又陡。士兵说：「你先探一级，我听到安全就跟上。」坦克发动了，峡谷里响起一声回音。',
    ending: '坦克和士兵都走出了峡谷。士兵收起旗子，问：「下一个窄口，换我来发口令怎么样？」',
  },
  'canyon-relay': {
    title: '峡谷接力', rank: '上校', opposition: '阶梯峡谷', site: '山谷接力点', position: [52, 42],
    story: '又到了一个窄口。士兵说：「我先发令。等你回报安全，我跟上，再告诉你什么时候继续。」',
    ending: '两人一段段接力，走出了峡谷。前面还要过北坡和南坡，两边各有一辆红坦克。',
  },
  summit: {
    title: '攻克山脊', rank: '大校', opposition: '山脊守备队', site: '山顶哨口', position: [25, 42],
    story: '北坡、南坡各有一辆红坦克，更高处的问号卡被小丘围住。导弹车把手放在发射键上。「谁先报都行。两条坡道全通了，我再发射。」',
    ending: '两路的回话齐了，导弹车发射一次，哨口已经打开。翻过山脊，河水在总旗台下绕过两道防线。南坡还有两张问号卡。',
  },
  'final-flag': {
    title: '决战总旗台', rank: '少将', opposition: '旗台守卫队', site: '山顶总旗台', position: [68, 19],
    story: '山顶前的河挡住了队伍。对岸北坡两辆红坦守着台阶，南坡盖着两张问号卡，旗台前还有最后一名守卫。士兵先架桥，北路上坡，南路再决定谁去对付飞机。',
    ending: '你把总旗插好，按下那部从营地带来的电台。「绿队到山顶了。一路都通了。」山脚回了一声：「收到。一路辛苦了！」',
  },
};

const ranks = ['新兵', '列兵', '上等兵', '下士', '少尉', '中尉', '上尉', '少校', '中校', '上校', '大校', '少将'];

export function currentRank(levels, stars) {
  const highest = levels.reduce((rank, level) =>
    stars(level.id) > 0 ? Math.max(rank, ranks.indexOf(level.rank)) : rank, 0);
  return ranks[highest];
}
