// 서하늘. 밤하늘 · 양갈래 똥머리와 타로 한 장

import type { Emotion } from '../../../core/types.ts';
import {
  arm, cheeks, eyes, fist, hand, head, leftHand, mouth, neck, seat, shrug, sweat, tears, torso, type Face,
} from '../body.ts';
import { C, L, at, burst, dot, drip, fill, flake, glint, line, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 146, dx: 23, rx: 13, ry: 14, pr: 9.5, skin: '#FFE8DA', blush: '#FFA9A0', gap: 21, brow: 14, bw: 4.5,
  my: 179, mw: 13, lid: 0.16, wavy: true, mild: true,
};
const HAIR = '#EDEBF6';

/** 앞머리에 눈썹이 묻히지 않게, 치켜뜰 때는 눈에 붙여 그린다 */
const brows = (e: Emotion): Face =>
  e === 'surprised' ? { ...c, lid: 0, gap: 13 } : e === 'smug' ? { ...c, gap: 16 } : c;

const STARS = [[24, 150], [186, 118], [14, 206], [190, 178], [54, 20], [36, 262], [96, 14], [186, 232]] as const;

function mood(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 138, 120, C.deep);
    case 'sad': return drip(C.violet);
    case 'surprised': return rays(104, 140, 108, C.yellow);
    case 'nervous': return shiver(24, 118, C.snow) + shiver(188, 108, C.snow);
    default: return '';
  }
}

/** 똥머리는 귀처럼 쫑긋하고 처진다 */
const BUNS: Record<Emotion, readonly [x: number, y: number]> = {
  calm: [38, 66], smug: [38, 66], angry: [40, 64], nervous: [42, 74], sad: [52, 90], surprised: [40, 62],
};

function buns(e: Emotion): string {
  const [dx, y] = BUNS[e];
  return [-1, 1]
    .map((s) => {
      const x = 104 + s * dx;
      const spikes = e === 'angry'
        ? fill(`M${x},${y - 32} l7,13 15,-6 -2,15 14,5 -11,10 8,13 -15,1 0,15 h-32 l0,-15 -15,-1 8,-13 -11,-10 ` +
          `14,-5 -2,-15 15,6Z`, HAIR)
        : dot(x, y, 24, HAIR, true);
      return spikes + line(`M${x - 10},${y - 9} q10,-9 20,0 M${x - 10},${y + 4} q10,-9 20,0`, 3.5);
    })
    .join('');
}

const tarot = (x: number, y: number, r: number, s = 1): string =>
  at(x, y, r, s, `<rect x="-21" y="-33" width="42" height="66" rx="4" fill="${C.red}" ${L}/>` +
  dot(0, -4, 11, C.yellow, true) + line('M-9,18 H9', 4, C.paper));

/** 두 쪽으로 찢긴 한 장 */
const torn = (x: number, y: number, r: number, side: 1 | -1): string =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${side * 1.2} ` +
    `1.2)">${fill('M0,-33 H21 V33 H-2 L6,20 L-4,8 L6,-6 L-4,-18Z', C.red) + line('M8,-4 H14', 5, C.yellow)}</g>`;

const sleeve = (d: string, w = 32) => arm(d, C.violet, w);

function hands(e: Emotion): string {
  switch (e) {
    case 'calm':
      return tarot(154, 266, 10) + sleeve('M184,336 C180,316 168,306 152,302', 30) + fist(140, 294, -70, c.skin, 0.9);
    case 'smug':
      return sleeve('M186,330 C194,292 186,270 170,250') + tarot(140, 206, -26, 0.9) + tarot(160, 200, 0, 0.9) +
      tarot(180, 208, 26, 0.9) +
        fist(162, 236, -6, c.skin) + glint(28, 176, 0.9, C.yellow);
    case 'angry':
      return torn(66, 252, -18, -1) + torn(142, 252, 18, 1) + sleeve('M30,336 C28,316 32,302 42,290') +
      sleeve('M178,336 C180,316 176,302 166,290') +
        fist(54, 276, 20, c.skin) + fist(154, 276, -20, c.skin);
    case 'nervous':
      return sleeve('M34,336 C36,290 48,258 70,234') + sleeve('M174,336 C172,290 160,258 138,234') +
        tarot(104, 214, 4, 1.15) + fist(76, 224, 72, c.skin, 0.9) + fist(132, 226, -72, c.skin, 0.9) + sweat(46, 112);
    case 'sad':
      return sleeve('M34,344 C42,316 64,302 90,294') + sleeve('M174,344 C166,316 144,302 118,294') +
      line('M96,280 q8,10 16,0', 4);
    case 'surprised':
      return tarot(26, 160, -24, 0.8) + tarot(184, 168, 22, 0.8) +
        sleeve('M24,330 C18,300 22,280 34,264') + sleeve('M184,330 C190,300 186,280 174,264') +
        leftHand(40, 240, -6, c.skin, 1.05) + hand(168, 240, 6, c.skin, 1.05);
  }
}

export function haneul(e: Emotion): string {
  return (
    rect(C.ink) + mood(e) + dot(180, 32, 27, C.yellow) + dot(169, 25, 22, e === 'sad' ? C.violet : C.ink) +
    STARS.map(([x, y], i) => flake(x, y, i % 2 ? 3 : 4.5)).join('') +
    seat(
      head(e, buns(e) + fill('M44,138 C42,190 46,222 38,250 H170 C162,222 166,190 164,138Z', HAIR)) +
      shrug(
        e,
        torso(66, 220, C.violet) + neck(c.skin, 184, 34, 13) +
          fill('M66,224 C78,248 130,248 142,224 L132,214 C122,232 86,232 76,214Z', C.violet) +
          line('M88,244 V274 M120,244 V268', 4, C.paper),
      ) +
      head(
        e,
        fill('M104,94 C140,94 156,118 156,146 C156,182 132,202 104,202 C76,202 52,182 52,146 C52,118 68,94 ' +
          '104,94Z', c.skin) +
          fill('M44,158 C36,104 62,74 104,74 C146,74 172,104 164,158 C157,150 153,138 151,124 C146,116 138,111 ' +
            '128,108 L121,116 L113,106 C107,105 101,105 95,106 L87,116 L80,108 C70,111 62,116 57,124 C55,138 ' +
              '51,150 44,158Z', HAIR) +
          cheeks(c, 36, 22, 8) + line('M68,163 v10 M63,168 h10', 3, C.violet) +
          eyes(brows(e), e) + mouth(c, e) + (e === 'sad' ? tears(c, false) : ''),
      ) +
      hands(e),
    )
  );
}
