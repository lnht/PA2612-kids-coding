import soldier from './assets/stage/green-soldier.webp';
import tank from './assets/stage/green-tank.webp';
import launcher from './assets/stage/green-launcher.webp';
import helicopter from './assets/stage/green-helicopter.webp';
import scout from './assets/stage/green-scout.webp';
import redSoldier from './assets/stage/red-soldier.webp';
import redTank from './assets/stage/red-tank.webp';
import redLauncher from './assets/stage/red-launcher.webp';
import redHelicopter from './assets/stage/red-aircraft.webp';
import redScout from './assets/stage/red-scout.webp';
import flag from './assets/stage/flag.webp';
import bridge from './assets/stage/bridge.webp';
import buildPad from './assets/stage/build-pad.webp';
import gravel from './assets/stage/gravel.webp';
import gravelAlt from './assets/stage/gravel-alt.webp';
import sand from './assets/stage/sand.webp';
import river from './assets/stage/river.webp';
import mound from './assets/stage/mound.webp';
import ridge from './assets/stage/ridge.webp';
import unknown from './assets/stage/mystery-card.webp';
import heading from './assets/stage/heading.webp';
import greenTeam from './assets/stage/green-team.webp';
import redTeam from './assets/stage/red-team.webp';
import shell from './assets/stage/shell.webp';
import missile from './assets/stage/missile.webp';

export { default as courseCrest } from './assets/stage/course-crest.webp';
export { default as rewardStar } from './assets/stage/reward-star.webp';

const piece = (src, facing = 'east') => ({ src, facing });

export const stageArt = {
  teams: {
    green: { foot: piece(soldier), tank: piece(tank), launcher: piece(launcher), helicopter: piece(helicopter), scout: piece(scout) },
    red: { foot: piece(redSoldier, 'west'), tank: piece(redTank), launcher: piece(redLauncher, 'west'), helicopter: piece(redHelicopter), scout: piece(redScout, 'west') },
  },
  flag,
  paint: {
    bridge, 'build-pad': buildPad, gravel, 'gravel-alt': gravelAlt, sand, river, mound, ridge,
    unknown, heading, 'green-team': greenTeam, 'red-team': redTeam, shell, missile,
  },
};
