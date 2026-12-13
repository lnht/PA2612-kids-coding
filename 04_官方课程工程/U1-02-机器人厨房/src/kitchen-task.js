import { programReference } from '../../../02_产品平台与工具/平台基础框架/task-page.js';
import { kitchenBlocks } from './kitchen-blocks.js';
import { tomatoEggTask } from './task-pilot.js';
import schoolArt from './assets/story-school.webp';

const names = new Map(kitchenBlocks.map(({ type, text }) => [type, text]));
const begin = { kind: 'terminal', label: '开始' };
const action = (type) => ({ label: names.get('kc_' + type) });
const recipe = (...types) => types.map(action);
const until = (condition, ...body) => ({ kind: 'until', label: action(condition).label, body,
  instruction: '重复到 ' + action(condition).label });
const repeat = (count, ...body) => ({ kind: 'repeat', instruction: '重复 ' + count + ' 次', body });
const egg = until('egg_golden', action('stir_egg'));
const cookEgg = [...recipe('pour_oil', 'add_egg'), egg];

const dishes = {
  l01: [recipe('add_bottom_bun', 'add_patty', 'add_lettuce', 'add_cheese', 'add_top_bun', 'serve')],
  l02: [[...recipe('pour_oil', 'add_rice', 'add_egg'), repeat(8, action('stir_rice')), action('serve')]],
  l03: [[...cookEgg, action('serve')]],
  l05: [[action('add_pork'), until('pork_boiled', action('boil_pork')), ...recipe('pork_to_board', 'slice_pork', 'pour_oil', 'add_pork_slices'),
    until('pork_curled', action('stir_pork')), action('serve')]],
  l06: [[...cookEgg, { kind: 'branch', label: action('order_sweet').label, yes: recipe('add_sugar'), no: recipe('add_salt') }, action('serve')]],
  l07: [[repeat(2, ...cookEgg, action('pack_box'))]],
  l08: [
    [...recipe('pour_oil', 'add_corn', 'add_egg'), until('all_food_ready', action('stir_creative')), action('serve')],
    [...recipe('pour_oil', 'add_pepper', 'add_mushroom', 'add_water'), until('all_food_ready', action('simmer_creative')),
      ...recipe('add_salt', 'mix_creative', 'serve')],
  ],
};

const schoolIntro = {
  title: '烹饪学校开课啦',
  image: schoolArt,
  alt: '你和阿厨来到烹饪学校，站在料理台前等待上课。',
  description: '你收到了一名机器人伙伴，她叫阿厨。今天，你们一起到烹饪学校报到。阿厨会挥锅铲，还需要你用程序积木教她怎样做菜。学好基本功，你们就能去真正的餐厅试试身手！',
};

const stories = {
  l01: '老师端出一份汉堡。阿厨看看料理台上的食材：“东西都齐了，你来教我先放哪一层？”',
  l02: '下课铃一响，教室里就闻到了蛋炒饭的香味。阿厨拿起锅铲：“同一个动作做很多次，有没有办法少搭几块积木？”',
  l03: '老师给了阿厨一大碗鸡蛋和一小碗鸡蛋。阿厨看看两口锅：“它们会一样快熟吗？”',
  l05: '餐厅今天有一道回锅肉。阿厨把锅、盘子和砧板排在台上，等你教她怎么在这几个地方切换。',
  l06: '两位客人喜欢不同的口味。第一位已经坐下，阿厨悄悄问你：“我该怎么记住客人想要哪一种？”',
  l07: '外带窗口来了一张订单，要一大一小两盒炒鸡蛋。阿厨拿来两个餐盒，想用一份程序把它们都做好。',
  l08: '见习快结束了。主厨把料理台留给你和阿厨：“今天做一道你们自己的拿手菜吧！”',
};
const learning = {
  l01: '这关要学会按顺序搭积木，让阿厨从「开始」往下做。',
  l02: '这关要学会用「重复」控制一个动作要做几次。',
  l03: '这关要学会用「重复到」观察鸡蛋的颜色，判断什么时候停炒。',
  l05: '这关要学会把两段「重复到」和中间只做一次的动作按顺序接起来。',
  l06: '这关要学会用「如果／否则」按客人口味选择调味。',
  l07: '这关要学会在一个循环里再放一个循环，分别控制盒数和火候。',
  l08: '这关要把已经学过的顺序和循环用起来，设计一道自己的菜。',
};
const extraRequirements = {
  l03: '用「重复到」观察鸡蛋的颜色，在金黄色时结束翻炒。',
  l05: '煮肉和炒肉片分别用「重复到」，让阿厨看着食材的状态决定什么时候停。',
  l06: '程序运行时客人才选甜口或咸口。用「如果／否则」写好两种做法，再装盘。',
  l07: '用一个大循环做两盒，小循环写在里面，观察每一份鸡蛋何时变金黄。',
};

export function kitchenTask(level) {
  if (level.id === 'l04') return tomatoEggTask;
  const { id, title, brief, design } = level;
  const reference = dishes[id].map((steps, index) => ({
    title: id === 'l08' ? ['玉米炒蛋', '青椒焖蘑菇'][index] : '阿厨',
    steps: [begin, ...steps],
  }));
  return {
    title, story: stories[id], stageIntro: id === 'l01' ? schoolIntro : undefined,
    goal: brief.require.replace('帮机器人', '帮阿厨'),
    requirements: [brief.goal, extraRequirements[id]].filter(Boolean),
    classroom: {
      overview: learning[id],
      topics: design.concept ? [[design.concept.title, design.concept.explanation]] : [],
      question: design.question,
    },
    reference: id === 'l08' ? ['以下是两种可试的菜。任何一份完成装盘后，按提示给菜起名。'] : design.reference,
    diagram: programReference(reference),
  };
}
