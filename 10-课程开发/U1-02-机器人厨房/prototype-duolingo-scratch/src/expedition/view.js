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
import { prologue } from './content.js';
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

function programSequence(level, nodes) {
  const label = (kind, name) => guideLabel(level.id, kind, name);
  return `<ol class="program-flow">${nodes.map((node) => {
    if (typeof node === 'string') {
      const action = node === '$start' ? '开始' : node === '$end' ? '完成' : label('action', node);
      return `<li><div class="flow-action">${action}</div></li>`;
    }
    if (node.kind === 'if') {
      return `<li><div class="flow-branch">
        <div class="flow-guide-label">如果「${label('condition', node.condition)}」</div>
        <div class="flow-options">
          <div><strong>是</strong>${programSequence(level, [node.yes])}</div>
          <div><strong>否则</strong>${programSequence(level, [node.no])}</div>
        </div>
      </div></li>`;
    }
    const condition = node.kind === 'until';
    const title = condition ? `重复到「${label('condition', node.condition)}」` : `重复 ${node.count} 次`;
    return `<li><div class="flow-repeat">
      <div class="flow-guide-label">${title}</div>
      ${condition ? '<p>还没达到条件，就做下面的事。</p>' : ''}
      ${programSequence(level, node.body)}
      <p class="flow-return"><span aria-hidden="true">↶</span> ${condition ? '做完再检查。条件成立就跳出循环。' : '还没做满就回到本轮第一步。'}</p>
    </div></li>`;
  }).join('')}</ol>`;
}

export function flowHint(level) {
  const { flow, steps } = level.chapter.process;
  return `<details class="trip-process">
    <summary>过程提示</summary>
    <div class="trip-process-body">
      <h3>流程图</h3>${programSequence(level, ['$start', ...flow, '$end'])}
      <h3>编程步骤</h3><ol class="trip-copy-steps">${steps.map((step) => `<li>${step}</li>`).join('')}</ol>
    </div>
  </details>`;
}

export function renderTripTask(host, level, selected, onChoice, onStart) {
  const c = level.chapter;
  const { travel, recipe } = c;
  const choices = level.choices ?? [];
  host.innerHTML = `<article class="trip-page">
    <section class="trip-hero">
      ${art(c.art, c.alt)}
      <div>
        <h1 id="taskTitle" tabindex="-1">${c.title}</h1>
        <p class="trip-intro">${level.brief.require}</p>
        <p class="trip-mission"><strong>这次要做</strong> ${level.brief.goal}</p>
        ${level.index === 9 ? `<details class="trip-invitation"><summary>查看比赛邀请函</summary>
          ${prologue.map((text) => `<p>${text}</p>`).join('')}
        </details>` : ''}
      </div>
    </section>
    <div class="trip-notes">
      <section class="trip-culture trip-country" aria-labelledby="trip-country-title">
        <h2 id="trip-country-title">来到${c.country}</h2>
        <p class="trip-region">${travel.region}</p>
        ${countryMap(c)}
        <p>${travel.location}</p>
      </section>
      <section class="trip-culture trip-food-note" aria-labelledby="trip-food-title">
        <h2 id="trip-food-title">${c.dish}</h2>
        <p class="trip-taste">${c.taste}</p>
        <section class="trip-recipe" aria-labelledby="trip-recipe-title">
          <h3 id="trip-recipe-title">${level.dishName}的做法</h3>
          <p><strong>材料</strong> ${recipe.ingredients}</p>
          <ol class="trip-copy-steps">${recipe.steps.map((step) => `<li>${step}</li>`).join('')}</ol>
          <p class="trip-recipe-note"><strong>注意</strong> ${recipe.note}</p>
        </section>
      </section>
    </div>
    <section class="trip-challenge" id="tripChallenge" aria-label="编程准备">
      ${choices.length ? `<div class="recipe-planner">${choices.map(([id, label, values]) => `<fieldset><legend>${label}</legend><div class="recipe-options">${values.map((value) =>
        `<label><input type="radio" name="${id}" value="${value}" ${value === selected[id] ? 'checked' : ''}><span>${value}</span></label>`).join('')}</div></fieldset>`).join('')}</div>` : ''}
      ${flowHint(level)}
      <div class="design-footer"><p class="trip-choice-note" role="status"></p>
        <button class="button primary" id="startCode" type="button">去编程 →</button></div>
    </section>
  </article>`;

  function update() {
    const ready = choices.every(([id]) => selected[id]);
    host.querySelector('.trip-choice-note').textContent = ready ? '' : '先选好自己的做法，再去编程。';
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
