import { programReference, renderStructuredTask, taskStartLabel } from '../../../../lesson-kit/task-page.js';
import journeyArt from '../assets/story-journey.webp';
import east from '../assets/world-food-east.webp';
import west from '../assets/world-food-west.webp';
import jpFlag from '../assets/flags/jp.svg';
import vnFlag from '../assets/flags/vn.svg';
import inFlag from '../assets/flags/in.svg';
import trFlag from '../assets/flags/tr.svg';
import itFlag from '../assets/flags/it.svg';
import maFlag from '../assets/flags/ma.svg';
import snFlag from '../assets/flags/sn.svg';
import peFlag from '../assets/flags/pe.svg';
import mxFlag from '../assets/flags/mx.svg';
import brFlag from '../assets/flags/br.svg';
import { countryMaps } from './country-maps.js';
import { expeditionBoard, guideLabel } from './index.js';

const flags = {
  JPN: jpFlag, VNM: vnFlag, IND: inFlag, TUR: trFlag, ITA: itFlag,
  MAR: maFlag, SEN: snFlag, PER: peFlag, MEX: mxFlag, BRA: brFlag,
};

function registerArt() {
  const style = document.documentElement.style;
  if (style.getPropertyValue('--trip-east')) return;
  style.setProperty('--trip-east', `url('${east}')`);
  style.setProperty('--trip-west', `url('${west}')`);
}

function art(index, alt = '', extra = '') {
  registerArt();
  const sheet = index < 6 ? '--trip-east' : '--trip-west';
  const column = (index % 6) % 3;
  const row = Math.floor((index % 6) / 3);
  return `<div class="trip-art ${extra}" ${alt ? `role="img" aria-label="${alt}"` : 'aria-hidden="true"'}
    style="background-image:var(${sheet});background-position:${column * 50}% ${row * 100}%"></div>`;
}

export const tripThumbnail = (level) => art(level.chapter.art, '', 'trip-thumb');
export function tripFlag(chapter) {
  const image = flags[chapter.travel.map];
  return image ? `&nbsp;<img class="course-flag" src="data:image/svg+xml;base64,${image}" alt="">` : '';
}
export const finaleImage = () => art(11, '炒菜小机器人在决赛舞台端起一篮芝士面包，彩纸和奖杯围着它。', 'trip-finale');

function countryMap(chapter) {
  const { stop, pin: [x, y], shape } = countryMaps[chapter.travel.map];
  return `<figure class="country-map">
    <svg viewBox="0 0 340 188" role="img" aria-label="${chapter.country}轮廓示意，标记${stop}">
      <g class="map-waves" fill="none" stroke-linecap="round">
        <path d="M19 70q5-5 10 0t10 0t10 0m256 85q5-5 10 0t10 0m-284 10q5-5 10 0t10 0t10 0m214-84q5-5 10 0t10 0t10 0"/>
        <path d="M33 77h16m257 85h12m-260 11h12m231-85h13"/>
      </g>
      <path class="map-land" d="${shape}" />
      <g class="map-north" transform="translate(26 27)" aria-hidden="true">
        <circle r="14"/><path d="M0-6L4 4 0 2 -4 4Z"/>
        <text y="-17" text-anchor="middle">北</text>
      </g>
      <g class="map-pin" transform="translate(${x} ${y})">
        <circle class="map-pin-base" r="5"/>
        <path d="M0 0c-2-5-8-9-8-15a8 8 0 0 1 16 0C8-9 2-5 0 0Z"/>
        <circle cx="0" cy="-15" r="2.6"/>
      </g>
    </svg>
    <figcaption><span aria-hidden="true"></span>${stop} <small>旅行地点示意</small></figcaption>
  </figure>`;
}

const tripLearning = [
  '这关要学会在重复接单时，按每一张订单选择饭团馅料。',
  '这关要练习把条件循环和分支接在一起，先把米纸泡软，再决定用哪种馅。',
  '这关要学会在同一个循环里按锅温调节，让锅到合适的温度再做薄饼。',
  '这关要学会对同一份食物分两次观察，先烤一面，翻面后再观察另一面。',
  '这关要学会在循环里随时判断两侧火候，必要时把披萨转半圈。',
  '这关要练习在同一个循环里分别查看上下两层，把已经熟的一层先取出。',
  '这关要练习在同一个循环里先后取出熟食，再分开处理汤量和米饭。',
  '这关要练习先把模具准备好，再用同样的步骤连续做两份。',
  '这关要学会在按订单循环时，分别用两个分支选择馅料和辣度。',
  '这关要把几个按条件停止的循环接起来，用同一份程序处理不同盘数与数量。',
];

function referenceStep(id, node) {
  if (typeof node === 'string') return { label: guideLabel(id, 'action', node) };
  const label = node.condition ? guideLabel(id, 'condition', node.condition) : '';
  if (node.kind === 'if') return { kind: 'branch', label,
    yes: [referenceStep(id, node.yes)], no: [referenceStep(id, node.no)] };
  return { kind: node.kind, label, instruction: label ? '重复到 ' + label : '重复 ' + node.count + ' 次',
    body: node.body.map((step) => referenceStep(id, step)) };
}

export function expeditionTask(level) {
  const chapter = level.chapter;
  const { steps, flow } = chapter.process;
  const program = [{ kind: 'terminal', label: '开始' }, ...flow.map((step) => referenceStep(level.id, step))];
  return {
    title: chapter.title,
    story: level.brief.require,
    stageIntro: level.index === 9 ? {
      title: '一封来自远方的邀请函', image: journeyArt,
      alt: '你和阿厨拆开邀请函，带着美食护照去日本学做饭团。',
      description: '你和阿厨通过了 Yummy 餐厅的试炼，成为正式厨师，还拿到了「小厨星」！一封邀请函和一本空白的美食护照送到了餐厅。全球美食挑战的第一站在日本。接下来，你们要跟各地厨师学做菜，带着自己的作品闯进决赛，争取「全球小厨神」的称号！',
    } : undefined,
    goal: '<span class="trip-mission">这次要做　' + level.brief.goal + '</span>',
    requirements: [],
    classroom: {
      overview: tripLearning[level.index - 9],
      topics: [],
    },
    reference: steps,
    diagram: programReference([{ title: '阿厨', steps: program }]),
  };
}

export function renderTripTask(host, level, selected, onChoice, onStart) {
  const c = level.chapter;
  const { travel, recipe } = c;
  const choices = level.choices ?? [];
  const task = expeditionTask(level);
  task.extraBrief = choices.length ? `<section class="trip-challenge" id="tripChallenge" aria-label="编程准备">
      <div class="recipe-planner">${choices.map(([id, label, values]) => `<fieldset><legend>${label}</legend><div class="recipe-options">${values.map((value) =>
        `<label><input type="radio" name="${id}" value="${value}" ${value === selected[id] ? 'checked' : ''}><span>${value}</span></label>`).join('')}</div></fieldset>`).join('')}</div>
      <p class="trip-choice-note" role="status"></p>
    </section>` : '';
  task.practice = `<div class="trip-notes">
    <section class="trip-culture trip-country" aria-labelledby="trip-country-title">
      <h4 id="trip-country-title">来到${c.country}</h4>
      <p class="trip-region">${travel.region}</p>
      ${countryMap(c)}
      <p>${travel.location}</p>
    </section>
    <section class="trip-culture trip-food-note" aria-labelledby="trip-food-title">
      <h4 id="trip-food-title">${c.dish}</h4>
      <p class="trip-taste">${c.taste}</p>
      <section class="trip-recipe" aria-labelledby="trip-recipe-title">
        <h5 id="trip-recipe-title">${level.dishName}的做法</h5>
        <p><strong>材料</strong> ${recipe.ingredients}</p>
        <ol class="trip-copy-steps">${recipe.steps.map((step) => `<li>${step}</li>`).join('')}</ol>
        <p class="trip-recipe-note"><strong>注意</strong> ${recipe.note}</p>
      </section>
    </section>
  </div>`;
  const start = `<button class="button primary" id="startCode" type="button">${taskStartLabel}</button>`;
  renderStructuredTask(host, task, start, `<div class="trip-hero">${art(c.art, c.alt)}<p>${c.dish}</p></div>`);

  function update() {
    const ready = choices.every(([id]) => selected[id]);
    if (choices.length) host.querySelector('.trip-choice-note').textContent = ready ? '' : '先选好自己的做法，再去编程。';
    host.querySelector('#startCode').disabled = !ready;
  }

  host.querySelectorAll('.recipe-options input').forEach((input) => {
    input.onchange = () => {
      selected[input.name] = input.value;
      onChoice(selected);
      update();
    };
  });
  host.querySelector('#startCode').onclick = onStart;
  update();
}

export function renderTripStage(host, w, level, motion) {
  const entries = expeditionBoard(w);
  host.innerHTML = `<div class="trip-stage" aria-label="${level.chapter.dish}的厨房状态">
    ${kitchenScene(w, motion)}
    <dl>${entries.map(([label, value]) => `<div><dt>${label}</dt><dd>${Array.isArray(value)
      ? `<meter min="0" max="${value[1]}" value="${Math.min(value[0], value[1])}" aria-label="${label}"></meter> ${value.join(' / ')}`
      : value}</dd></div>`).join('')}</dl>
    <div class="trip-served"><strong>已上桌 ${w.served.length}</strong>${foodPreview(w)}${w.served.length
      ? `<ul>${w.served.map((dish) => `<li>${dish}</li>`).join('')}</ul>` : '<p>正在等你的第一道成品。</p>'}</div>
  </div>`;
}

function kitchenScene(w, motion) {
  const prop = kitchenProp(w);
  const reactions = { wait: '…', look: '?', error: '!', heat: '♨' };
  return `<div class="live-kitchen ${motion || 'idle'}" aria-hidden="true">
    <div class="live-robot"><i class="robot-antenna"></i><i class="robot-arm"></i>
      <div class="robot-mask"><i></i><i></i><b></b></div><i class="robot-wheel"></i>
      ${reactions[motion] ? `<span class="robot-reaction">${reactions[motion]}</span>` : ''}
    </div>
    <div class="live-worktop"><div class="worktop-prop">${prop}</div></div>
  </div>`;
}

function kitchenProp(w) {
  const label = (text) => `<span class="prop-label">${text}</span>`;
  const disk = (className) => `<span class="prop-disk ${className}"></span>`;
  if (w.id === 'l09') {
    const note = w.customerOrder ? label(w.customerOrder + '订单') : '';
    const ingredient = w.filling ? (w.filling === '鲑鱼' ? 'salmon' : 'plum') : '';
    return note + (w.step >= 4 ? disk('onigiri ' + ingredient)
      : w.step >= 2 ? disk('rice ' + ingredient) : label(w.served.length === 3 ? '便当交齐' : '空便当盒'));
  }
  if (w.id === 'l10') {
    const wet = w.soak >= w.config.folds[w.served.length];
    return w.paper ? disk('paper ' + (wet ? 'soft' : 'dry') + (w.filling ? ' filling' : '')) : label('米纸在台面');
  }
  if (w.id === 'l11' || w.id === 'l12') {
    const hot = w.id === 'l11' ? w.seconds : w.heat[Math.max(0, w.side)];
    return `<span class="prop-pan ${hot >= 2 ? 'hot' : ''}">${w.batter || w.side >= 0 ? disk('flatbread ' + (hot >= 2 ? 'gold' : '')) : ''}</span>`
      + (w.side >= 0 ? label('第' + (w.side + 1) + '面') : '');
  }
  if (w.id === 'l13') {
    return `<span class="prop-oven ${w.inOven ? 'hot' : ''}">${w.inOven ? `<i class="prop-pizza"><i style="--heat:${w.heat[0]}"></i><i style="--heat:${w.heat[1]}"></i></i>` : ''}</span>`;
  }
  if (w.id === 'l14') {
    return `<div class="prop-steamer"><span class="${w.grainOut ? 'empty' : ''}">${w.grainOut ? '上层已取出' : '上层 · 粗麦粒'}</span>
      <span class="${w.vegOut ? 'empty' : ''}">${w.vegOut ? '下层已取出' : '下层 · 蔬菜'}</span></div>`;
  }
  if (w.id === 'l15') {
    const items = w.loaded ? [!w.fishOut && '鱼', !w.vegOut && '菜', w.rice > 0 && '米饭'].filter(Boolean) : [];
    return `<div class="prop-pot">${items.map(label).join('')}</div>` + label(w.broth + ' 勺汤');
  }
  if (w.id === 'l16') {
    return `<div class="prop-mold ${w.choices.shape === '方形' ? 'square' : ''}">${Array.from({ length: w.layer }, (_, index) =>
      `<span class="${index === 1 ? 'filled' : ''}"></span>`).join('')}</div>`;
  }
  if (w.id === 'l17') {
    return (w.step >= 2 ? disk('tortilla ' + (w.filling ? 'filled' : '') + (w.sauce === '辣' ? ' spicy' : '')) : label('等客人点单'));
  }
  return w.inOven ? `<span class="prop-oven hot">${label(w.seconds + ' 秒')}</span>`
    : w.balls ? `<div class="trip-plate">${Array.from({ length: w.balls }, () => '<span class="trip-food"></span>').join('')}</div>`
      : label(w.readyDough ? '面团已拌好' : '空烤盘');
}

function foodPreview(w) {
  if (!w.served.length) return '';
  if (w.id === 'l16') {
    const classes = ['trip-food', 'stack', w.choices.shape === '方形' ? 'square' : '',
      w.choices.filling === '牛油果' ? 'avocado' : ''].join(' ');
    return `<div class="trip-plate" aria-hidden="true">${w.served.map(() => `<span class="${classes}"></span>`).join('')}</div>`;
  }
  if (w.id === 'l18') {
    const classes = ['trip-food', w.choices.size === '大颗' ? 'large' : '',
      w.choices.topping === '香草点缀' ? 'herb' : ''].join(' ');
    return `<div class="trip-plate ${w.choices.topping === '双排摆盘' ? 'dual' : ''}" aria-hidden="true">${Array
      .from({ length: w.config.portions[w.served.length - 1] }, () => `<span class="${classes}"></span>`).join('')}</div>`;
  }
  return `<div class="trip-plate" aria-hidden="true">${w.served.map((dish) => `<span class="finished-token ${w.id === 'l09' ? 'onigiri' + (dish.includes('鲑鱼') ? ' salmon' : ' plum') : ''}"></span>`).join('')}</div>`;
}
