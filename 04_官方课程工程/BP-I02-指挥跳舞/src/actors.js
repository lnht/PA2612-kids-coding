import { modal } from '../../../02_产品平台与工具/平台基础框架/index.js';
import { portraits } from './art.js';
import config from './levels.json';

const animals = ['小老鼠', '大熊猫', '小狗'];
// Validate stored names too. These labels are interpolated into course copy and SVG.
export function validNames(values) {
  return (
    Array.isArray(values) &&
    values.length === animals.length &&
    values.every((v) => typeof v === 'string' && /^[\p{L}\p{N}]{1,4}$/u.test(v)) &&
    !values.includes('摄影师') &&
    new Set(values).size === values.length
  );
}
export function nameCast(actors, onSave, index) {
  const dialog = modal({
    title: '给舞伴取个名字吧！',
    name: 'name-cast',
    body:
      '<p>点名字就能改，也可以直接用现在的名字。</p><div class="cast-list">' +
      animals
        .map(
          (animal, i) =>
            '<label><img alt="" src="' +
            portraits[i] +
            '"><span>' +
            animal +
            '</span><input aria-label="' +
            animal +
            '的名字" autocomplete="off" spellcheck="false" value="' +
            actors[i] +
            '" placeholder="' +
            config.actors[i] +
            '"></label>',
        )
        .join('') +
      '</div><p class="name-note" aria-live="polite">名字最多写 4 个字。不填就用默认名字。</p>',
    actions:
      '<button type="button" class="button" id="defaultNames">恢复默认名</button>' +
      '<button type="submit" class="button primary" value="save" autofocus>取好啦！</button>',
  });
  const inputs = [...dialog.querySelectorAll('input')];
  inputs.forEach((input) => {
    input.onfocus = () => input.select();
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        dialog.querySelector('form').requestSubmit();
      }
    };
  });
  dialog.querySelector('#defaultNames').onclick = () =>
    inputs.forEach((input, i) => (input.value = config.actors[i]));
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const values = inputs.map((input, i) => input.value.trim() || config.actors[i]);
    if (!validNames(values)) {
      const note = dialog.querySelector('.name-note');
      note.textContent = values.includes('摄影师')
        ? '摄影师是猫头鹰。给舞伴换个名字吧！'
        : new Set(values).size !== values.length
          ? '给每位舞伴取个不同的名字吧！'
          : '名字只能用汉字、字母或数字，最多 4 个字。';
      note.classList.add('invalid');
      return;
    }
    dialog.close();
    onSave(values);
  };
}
