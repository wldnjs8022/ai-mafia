// 백만석. 단풍 · 부풀린 앞머리와 자동차 열쇠

import type { Emotion } from '../../../core/types.ts';
import {
  arm, cheeks, eyes, fist, hand, head, leftHand, mouth, neck, seat, shrug, sweat, torso, type Face,
} from '../body.ts';
import { C, at, burst, drip, fill, glint, line, maple, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 142, dx: 22, rx: 9, ry: 10, pr: 5.5, skin: '#FBC797', blush: '#EE8A5F', gap: 20, brow: 22, bw: 8,
  my: 176, mw: 24, goldTooth: true, smile: ['calm', 'smug'],
};

function mood(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 136, 124, C.red);
    case 'sad': return drip(C.ink);
    case 'surprised': return rays(104, 140, 104, C.yellow);
    case 'nervous': return shiver(18, 122, C.paper) + shiver(188, 150, C.paper);
    default: return '';
  }
}

/** 앞머리의 부피가 곧 자신감이다 */
function quiff(e: Emotion): string {
  const hair = (d: string) => `<path d="${d}" fill="${C.ink}"/>`;
  switch (e) {
    case 'sad':
      return hair('M44,150 C36,100 50,76 86,76 C128,66 172,84 174,122 C176,146 158,158 142,146 C150,134 144,122 ' +
        '128,118 C104,116 82,114 66,102 C58,116 54,134 44,150Z') +
        line('M92,88 C120,82 148,90 158,114', 5, C.paper);
    case 'angry':
      return hair('M44,150 C38,96 46,74 74,66 L76,42 L94,56 L106,30 L122,50 L144,28 L146,52 L172,46 L162,70 ' +
        'L182,82 L158,106 C162,122 166,136 162,150 C154,142 152,126 148,112 C120,118 88,112 66,98 C58,114 54,134 ' +
          '44,150Z') +
        line('M88,72 C106,62 132,62 148,74', 6, C.paper) + line('M84,88 C108,96 134,94 152,86', 3.5, C.paper);
    case 'surprised':
      return hair('M44,150 C38,96 46,78 74,70 C70,30 118,8 150,22 C176,34 178,84 158,106 C162,122 166,136 162,150 ' +
        'C154,142 152,126 148,112 C120,118 88,112 66,98 C58,114 54,134 44,150Z') +
        line('M90,60 C92,38 116,26 142,34', 6, C.paper) + line('M84,84 C108,92 136,90 156,76', 3.5, C.paper);
    default:
      return hair('M44,150 C38,96 46,74 78,66 C86,34 150,24 172,56 C184,76 172,100 158,106 C162,122 166,136 ' +
        '162,150 C154,142 152,126 148,112 C120,118 88,112 66,98 C58,114 54,134 44,150Z') +
        line('M92,60 C108,44 138,42 152,58', 6, C.paper) + line('M84,82 C108,92 138,90 158,78', 3.5, C.paper);
  }
}

/** 고리에 매달린 열쇠. 팔 차가 언제나 한 대 있다 */
const carKey = (x: number, y: number, r: number): string =>
  at(
    x, y, r, 1,
    line('M0,-12 a11,11 0 1 1 -0.1,0', 9) + line('M0,-12 a11,11 0 1 1 -0.1,0', 3.5, C.yellow) +
      fill('M-9,10 H9 V30 H4 V50 H-4 V30 H-9Z', C.yellow),
  );

const sleeve = (d: string, w = 34) => arm(d, C.paper, w);

function hands(e: Emotion): string {
  switch (e) {
    case 'calm':
      return sleeve('M190,330 C196,298 188,272 174,252') + carKey(158, 256, 8) + fist(166, 234, -14, c.skin);
    case 'smug':
      return sleeve('M14,330 C6,300 10,280 22,264') + leftHand(26, 242, -16, c.skin, 1.12) +
        sleeve('M192,330 C200,300 194,280 182,264') + hand(176, 242, 16, c.skin, 1.12) + glint(30, 158, 0.9, C.yellow);
    case 'angry':
      return sleeve('M14,330 C8,300 16,278 32,262') + sleeve('M192,330 C200,300 190,278 174,262') +
        fist(38, 246, 14, c.skin, 1.12) + fist(168, 246, -14, c.skin, 1.12);
    case 'nervous':
      return sleeve('M26,336 C28,312 36,298 48,288') + sleeve('M182,336 C180,312 172,298 160,288') +
        leftHand(54, 266, 8, c.skin, 1.05) + hand(154, 266, -8, c.skin, 1.05) +
        sweat(172, 136) + sweat(42, 126);
    case 'sad':
      return sleeve('M24,344 C32,318 52,304 80,296') + sleeve('M184,344 C176,318 156,304 128,296') +
        fist(90, 288, 60, c.skin) + fist(118, 288, -60, c.skin);
    case 'surprised':
      return sleeve('M20,330 C12,286 18,254 34,224', 32) + sleeve('M188,330 C196,286 190,254 174,224', 32) +
        leftHand(38, 200, 4, c.skin, 1.1) + hand(170, 200, -4, c.skin, 1.1);
  }
}

export function manseok(e: Emotion): string {
  const low = e === 'calm' || e === 'nervous' || e === 'sad';
  return (
    rect(C.violet) + mood(e) + maple(180, 30, 0.8, 14) + maple(184, 104, 0.52, -20, C.yellow) +
    (low ? maple(24, 206, 0.6, 30) : '') +
    seat(
      shrug(
        e,
        torso(92, 210, C.paper) + neck(c.skin, 186, 26, 22) +
          fill('M80,208 L104,262 L128,208 L118,200 H90Z', C.red) +
          fill('M97,222 H111 L117,296 L104,312 L91,296Z', C.yellow) +
          fill('M80,206 L52,222 L62,246 L50,252 L98,320 L104,272Z', C.paper) +
          fill('M128,206 L156,222 L146,246 L158,252 L110,320 L104,272Z', C.paper),
      ) +
      head(
        e,
        fill('M104,88 C146,88 160,116 160,148 C160,186 136,206 104,206 C72,206 48,186 48,148 C48,116 62,88 ' +
          '104,88Z', c.skin) +
          quiff(e) + cheeks(c, 38, 22, 9) + eyes(c, e) + line('M98,154 q7,8 14,0', 4.5) + mouth(c, e),
      ) +
      hands(e),
    )
  );
}
