// 오복자. 국화 · 뽀글파마와 국자

import type { Emotion } from '../../../core/types.ts';
import {
  arm, cheeks, eyes, fist, hand, head, leftHand, mouth, neck, seat, shrug, sweat, tears, torso, type Face,
} from '../body.ts';
import { C, at, burst, dot, drip, fill, glint, line, mum, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 148, dx: 21, rx: 10, ry: 10, pr: 6, skin: '#FFD9B5', blush: '#F4896B', gap: 21, brow: 17, bw: 5,
  my: 178, mw: 17, smile: ['calm'], wink: true,
};

const CURLS = [
  [104, 76, 29], [75, 84, 26], [133, 84, 26], [57, 109, 24], [151, 109, 24],
  [51, 138, 21], [157, 138, 21], [56, 163, 16], [152, 163, 16],
] as const;
const BANGS = [[78, 104, 17], [104, 98, 18], [130, 104, 17]] as const;
const SWIRLS = [[104, 74], [74, 84], [134, 84], [55, 110], [153, 110], [104, 100]] as const;

const ladle = (x: number, y: number, r: number): string =>
  at(
    x, y, r, 1,
    line('M0,60 L3,-82', 13) + line('M0,60 L3,-82', 5, C.yellow) +
      fill('M-20,-104 H27 C27,-78 14,-69 3,-69 C-8,-69 -20,-78 -20,-104Z', C.yellow),
  );

/** 해가 곧 이 사람의 기운이다 */
function sun(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 130, 116, C.red);
    case 'sad': return drip(C.snow) + dot(104, 176, 88, C.red);
    case 'surprised': return rays(104, 134, 100, C.red) + dot(104, 128, 88, C.red);
    case 'nervous': return dot(104, 132, 86, C.red) + shiver(10, 128) + shiver(190, 96);
    default: return dot(104, 128, 90, C.red);
  }
}

function hands(e: Emotion): string {
  const right = (d: string) => arm(d, C.violet);
  switch (e) {
    case 'calm':
      return ladle(170, 268, 0) + fist(170, 268, -90, c.skin, 0.95);
    case 'smug':
      return arm('M22,322 C22,296 28,280 38,266', C.violet) + leftHand(42, 244, -14, c.skin, 1.05) +
        ladle(172, 268, 7) + fist(172, 268, -84, c.skin, 0.95) + glint(184, 118, 0.8, C.yellow);
    case 'angry':
      return arm('M22,326 C16,298 26,276 40,262', C.violet) + fist(44, 248, 14, c.skin, 1.05) +
        right('M190,326 C192,292 186,262 178,234') + ladle(174, 214, 9) + fist(174, 214, -82, c.skin);
    case 'nervous':
      return right('M172,322 C182,290 180,270 168,250') + hand(164, 226, 14, c.skin, 1.1) +
        line('M192,204 q6,10 2,24', 4) + sweat(148, 124);
    case 'sad':
      return arm('M36,344 C44,318 66,306 84,296', C.violet) + right('M172,344 C164,318 142,306 124,296') +
        fist(92, 284, 24, c.skin) + fist(116, 284, -24, c.skin);
    case 'surprised':
      return arm('M26,326 C22,286 30,254 48,226', C.violet, 32) + right('M182,326 C186,286 178,254 160,226') +
        leftHand(54, 204, 14, c.skin) + hand(154, 204, -14, c.skin);
  }
}

export function bokja(e: Emotion): string {
  const flower = e === 'calm' || e === 'nervous' || e === 'sad';
  return (
    rect(C.paper) + sun(e) + mum(172, 38, 0.92) + (flower ? mum(28, 226, 0.8) : '') +
    seat(
      shrug(
        e,
        torso(74, 214, C.violet) + neck(c.skin, 184, 30, 17) +
          fill('M66,226 L82,218 L88,250 H120 L126,218 L142,226 L138,330 H70Z', C.paper) + line('M88,250 H120', 4),
      ) +
      head(
        e,
        CURLS.map(([x, y, r]) => dot(x, y, r, C.ink)).join('') +
          fill('M104,102 C140,102 154,124 154,152 C154,184 134,200 104,200 C74,200 54,184 54,152 C54,124 68,102 ' +
            '104,102Z', c.skin) +
          BANGS.map(([x, y, r]) => dot(x, y, r, C.ink)).join('') +
          line(SWIRLS.map(([x, y]) => `M${x - 9},${y + 3} a9,9 0 1 1 11,8`).join(''), 3, C.paper) +
          dot(54, 170, 5.5, C.yellow, true) + dot(154, 170, 5.5, C.yellow, true) +
          cheeks(c, 34, 20, 9) + eyes(c, e) + line('M100,160 q4,5 9,0', 4) + mouth(c, e) +
          line('M71,177 q-3,6 0,11 M137,177 q3,6 0,11', 3) + (e === 'sad' ? tears(c, false) : ''),
      ) +
      hands(e),
    )
  );
}
