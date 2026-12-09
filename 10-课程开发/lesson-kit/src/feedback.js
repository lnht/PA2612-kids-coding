import press from '../assets/sounds/btn-press.mp3';
import snap from '../assets/sounds/block-snap.mp3';
import remove from '../assets/sounds/block-delete.mp3';
import tick from '../assets/sounds/step-tick.mp3';
import goal from '../assets/sounds/goal-check.mp3';
import error from '../assets/sounds/error-bump.mp3';
import star from '../assets/sounds/star-pop.mp3';
import win from '../assets/sounds/level-win.mp3';

const sounds = {
  'btn-press': press, 'block-snap': snap, 'block-delete': remove, 'step-tick': tick,
  'goal-check': goal, 'error-bump': error, 'star-pop': star, 'level-win': win,
};
const muteKey = 'pa2612.sound.muted';
const active = new Set();
const decoded = new Map();
const liveDecodes = new Map();
let muted = false;
let context;
let pendingResume;
let installed = false;
let playbackGeneration = 0;

try { muted = localStorage.getItem(muteKey) === '1'; } catch { /* Page-local preference when storage is unavailable. */ }

const celebrationSounds = ['star-pop', 'level-win', 'btn-press'];

async function decodeSound(name, decoder) {
  // The MP3 is bundled. No network request is needed.
  const bytes = Uint8Array.from(atob(sounds[name].split(',')[1]), (character) => character.charCodeAt(0));
  return decoder.decodeAudioData(bytes.buffer);
}

function liveSound(name) {
  const ready = decoded.get(name);
  if (ready) return ready;
  if (!liveDecodes.has(name)) {
    const job = decodeSound(name, context).then((buffer) => {
      decoded.set(name, buffer);
      return buffer;
    }).finally(() => liveDecodes.delete(name));
    liveDecodes.set(name, job);
  }
  return liveDecodes.get(name);
}

function prepareCelebration() {
  if (muted || celebrationSounds.every((name) => decoded.has(name))) return;
  const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineContext) return;
  try {
    const decoder = new OfflineContext(1, 1, 44100);
    for (const name of celebrationSounds) {
      if (decoded.has(name) || liveDecodes.has(name)) continue;
      // Only completed preloads enter the playback cache.
      decodeSound(name, decoder).then((buffer) => {
        if (!decoded.has(name)) decoded.set(name, buffer);
      }).catch(() => {});
    }
  } catch { /* The first gesture warms the playback context when preloading is unavailable. */ }
}

function wake() {
  if (muted) return;
  if (!context) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try { context = new AudioContext(); } catch { return; }
  }
  if (context.state !== 'running' && !pendingResume) {
    pendingResume = context.resume().catch(() => {}).finally(() => { pendingResume = null; });
  }
  for (const name of celebrationSounds) Promise.resolve(liveSound(name)).catch(() => {});
}

function refreshMuteButtons() {
  document.querySelectorAll('[data-sound-toggle]').forEach((button) => {
    button.setAttribute('aria-pressed', String(muted));
    button.title = muted ? '音效已静音' : '音效已开启';
    button.querySelector('[data-sound-text]').textContent = muted ? '静音' : '音效';
    button.classList.toggle('sound-muted', muted);
  });
}

function setMuted(value) {
  muted = value;
  playbackGeneration += 1;
  try { localStorage.setItem(muteKey, muted ? '1' : '0'); } catch { /* Page-local preference. */ }
  if (muted) {
    for (const source of active) source.stop();
    active.clear();
  }
  refreshMuteButtons();
}

export function mountSoundToggle(button) {
  if (!button) return;
  refreshMuteButtons();
  button.addEventListener('click', () => {
    setMuted(!muted);
    if (!muted) {
      wake();
      playSound('btn-press');
    }
  });
}

export function installFeedback() {
  if (installed) return;
  installed = true;
  if ('requestIdleCallback' in window) window.requestIdleCallback(prepareCelebration, { timeout: 240 });
  else window.setTimeout(prepareCelebration, 0);
  document.addEventListener('pointerup', wake, { capture: true });
  document.addEventListener('keydown', wake, { capture: true });
  document.addEventListener('click', (event) => {
    wake();
    const button = event.target instanceof Element &&
      event.target.closest('button:not(:disabled), a.button, summary, .course-card, .platform-home');
    if (button && !button.matches('[data-sound-toggle], [data-sound-preview]')) playSound('btn-press');
  }, { capture: true });
  window.addEventListener('storage', (event) => {
    if (event.key === muteKey) setMuted(event.newValue === '1');
  });
}

export async function playSound(name, { rate = 1, valid = () => true, signal } = {}) {
  if (muted || !context || !Object.hasOwn(sounds, name) || !valid() || signal?.aborted) return false;
  const generation = playbackGeneration;
  try {
    const [buffer] = await Promise.all([liveSound(name), pendingResume]);
    if (muted || generation !== playbackGeneration || context.state !== 'running' || !valid() || signal?.aborted) return false;
    const player = context.createBufferSource();
    player.buffer = buffer;
    player.playbackRate.value = rate;
    player.connect(context.destination);
    const stop = () => { if (active.has(player)) player.stop(); };
    player.onended = () => {
      signal?.removeEventListener('abort', stop);
      active.delete(player);
      player.disconnect();
    };
    signal?.addEventListener('abort', stop, { once: true });
    active.add(player);
    player.start();
    return true;
  } catch {
    return false;
  }
}

export function bindWorkspaceFeedback(workspace) {
  let deletionGroup;
  workspace.addChangeListener((event) => {
    if (!event.recordUndo) return;
    if (event.type === 'move' && event.newParentId && event.newParentId !== event.oldParentId &&
        event.reason?.some((reason) => reason === 'drag' || reason === 'connect' || reason === 'snap')) {
      playSound('block-snap');
    }
    if (event.type === 'delete' && (!event.group || event.group !== deletionGroup)) {
      deletionGroup = event.group;
      playSound('block-delete');
    }
  });
}

export function stepFeedback(workspace, id) {
  if (!id) return;
  playSound('step-tick');
  const node = workspace.getBlockById(id)?.getSvgRoot();
  if (!node) return;
  node.classList.remove('execution-pulse');
  node.getBoundingClientRect();
  node.classList.add('execution-pulse');
}

export function errorFeedback(node) {
  playSound('error-bump');
  if (!node) return;
  node.classList.remove('feedback-shake');
  node.getBoundingClientRect();
  node.classList.add('feedback-shake');
}

const starStart = 120;
const starGap = 380;
const starPause = 70;
const starAnimationTime = 250;
const missingEventGrace = 160;
const maxVisualWait = 650;
const confettiCounts = [0, 10, 20, 32];
const confettiColors = ['#eeb33e', '#55a340', '#76a1dc', '#d57a8d', '#f5ce75'];

function launchConfetti(row, count) {
  const layer = document.createElement('span');
  layer.className = 'win-confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let index = 0; index < confettiCounts[count]; index++) {
    const piece = document.createElement('i');
    const side = count > 1 && index % 2 ? -1 : 1;
    const spread = [0, 56, 110, 145][count];
    piece.style.setProperty('--piece-x', count === 1 ? '50%' : side === 1 ? '61%' : '39%');
    piece.style.setProperty('--piece-dx', ((count === 1 && index % 2 ? -1 : side) * (16 + index * 47 % spread)) + 'px');
    piece.style.setProperty('--piece-rise', -(28 + index * 19 % (30 + count * 10)) + 'px');
    piece.style.setProperty('--piece-fall', (22 + index * 13 % (28 + count * 15)) + 'px');
    piece.style.setProperty('--piece-spin', (side * (170 + index * 77 % 420)) + 'deg');
    piece.style.setProperty('--piece-color', confettiColors[index % confettiColors.length]);
    piece.style.setProperty('--piece-delay', (index % 5 * 19) + 'ms');
    layer.append(piece);
  }
  row.append(layer);
  return layer;
}

export function winFeedback(dialog) {
  const row = dialog.querySelector('.win-stars');
  const stars = [...(row?.querySelectorAll('.icon') ?? [])];
  const count = Math.min(stars.length, 3);
  const valid = () => dialog.open;
  const playback = new AbortController();
  dialog.addEventListener('close', () => playback.abort(), { once: true });
  if (!count) {
    playSound('level-win', { valid, signal: playback.signal });
    return;
  }
  const timers = [];
  const schedule = (callback, delay) => {
    if (!valid()) return;
    timers.push(setTimeout(() => { if (valid()) callback(); }, delay));
  };
  const afterVisual = (star, callback, pause = 0) => {
    const animation = star.getAnimations?.().find(({ animationName, playState }) =>
      animationName === 'feedback-pop' && (playState === 'running' || playState === 'paused'));
    if (!animation) {
      schedule(callback, pause);
      return;
    }
    let settled = false;
    const run = () => {
      if (settled) return;
      settled = true;
      schedule(callback, pause);
    };
    animation.finished.then(run, run);
    schedule(() => {
      if (settled) return;
      // Reveal the star before playing its cue if an animation never completes.
      star.style.animation = 'none';
      run();
    }, maxVisualWait);
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    playSound('level-win', { valid, signal: playback.signal });
    if (motion.matches) return;
    const layer = launchConfetti(row, count);
    schedule(() => layer.remove(), 1000);
  };

  stars.forEach((star, index) => {
    const start = starStart + index * starGap;
    let played = false;
    const playStar = () => {
      if (played) return;
      played = true;
      playSound('star-pop', { rate: 1 + index * 0.12, valid, signal: playback.signal });
    };
    star.style.setProperty('--star-delay', start + 'ms');
    if (motion.matches) schedule(playStar, start);
    else {
      star.addEventListener('animationstart', playStar, { once: true, signal: playback.signal });
      schedule(() => { if (!played) afterVisual(star, playStar); }, start + missingEventGrace);
    }
  });
  const lastStart = starStart + (stars.length - 1) * starGap;
  if (motion.matches) schedule(finish, lastStart + starPause);
  else {
    const finalStar = stars[stars.length - 1];
    finalStar.addEventListener('animationend', () => schedule(finish, starPause),
      { once: true, signal: playback.signal });
    // A missing event can fall back to the timer. A delayed animation must finish first.
    schedule(() => { if (!finished) afterVisual(finalStar, finish, starPause); },
      lastStart + starAnimationTime + missingEventGrace);
  }

  dialog.addEventListener('close', () => {
    timers.forEach(clearTimeout);
    row.querySelector('.win-confetti')?.remove();
  }, { once: true });
}
