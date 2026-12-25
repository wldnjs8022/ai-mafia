// 고은수. 버드나무와 비 · 깃을 세운 외투와 수첩

import type { Emotion } from '../../../core/types.ts';
import {
  arm, eyes, fist, hand, head, leftHand, mouth, neck, seat, shrug, sweat, torso, type Face,
} from '../body.ts';
import { C, at, burst, drip, fill, line, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 148, dx: 22, rx: 11, ry: 10, pr: 7, skin: '#FBDCC6', blush: '#F0A48C', gap: 20, brow: 18, bw: 5,
  my: 182, mw: 14, lid: 0.32, mild: true,
};

/** 늘어진 가지 하나에 잎을 어긋나게 단다 */
const strand = (x: number, y: number, leaves: number): string =>
  line(`M${x},-6 V${y + leaves * 18}`, 3.5) +
  `<path d="${Array.from({ length: leaves }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    return `M${x},${y + i * 18} q${side * 13},8 ${side * 9},27 q${side * -10},-10 ${side * -9},-27Z`;
  }).join('')}" fill="${C.ink}"/>`;

const RAIN = [[60, 14], [96, 30], [128, 8], [18, 128], [36, 168], [12, 214], [30, 254], [152, 40], [190, 236]] as const;

const rain = (col: string): string => line(RAIN.map(([x, y]) => `M${x},${y} l-7,24`).join(' '), 4.5, col);

function mood(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 140, 124, C.red);
    case 'sad': return drip(C.violet);
    case 'surprised': return rays(104, 142, 106, C.red);
    case 'nervous': return shiver(28, 122) + shiver(12, 176);
    default: return rain(C.violet);
  }
}

const pen = (x: number, y: number, r: number): string =>
  at(x, y, r, 1, line('M0,-26 V24', 12) + line('M0,-26 V12', 4.5, C.red) + line('M0,20 V28', 4.5));

const note = (x: number, y: number, r: number): string =>
  at(
    x, y, r, 1,
    fill('M-26,-34 H26 V34 H-26Z', C.ink) + `<path d="M-18,-22 H18 V-2 H-18Z" fill="${C.paper}"/>` +
      line('M-10,-12 H10', 3.5) + line('M-16,-39 v8 M0,-39 v8 M16,-39 v8', 4, C.ink),
  );

const page = (x: number, y: number, r: number): string =>
  at(x, y, r, 1, fill('M-16,-20 H16 V20 H-16Z', C.paper) + line('M-8,-8 H8 M-8,2 H8', 3));

const sleeve = (d: string, w = 34) => arm(d, C.yellow, w);

function hands(e: Emotion): string {
  switch (e) {
    case 'calm':
      return note(76, 278, -6) + fist(48, 290, -80, c.skin, 0.9) + sleeve('M184,336 C186,312 172,298 150,290') +
        pen(120, 272, 30) + fist(134, 284, -70, c.skin, 0.95);
    case 'smug':
      return note(58, 284, 8) + fist(34, 292, -80, c.skin, 0.9) + sleeve('M180,336 C190,294 182,258 166,230') +
        pen(152, 192, -30) + fist(164, 212, -26, c.skin);
    case 'angry':
      return sleeve('M28,268 C40,306 92,300 142,284') + fist(148, 282, 74, c.skin, 0.95) +
        sleeve('M182,268 C170,314 112,310 74,290') + pen(62, 262, -16) + fist(66, 284, -66, c.skin, 0.95);
    case 'nervous':
      return note(66, 280, 10) + sleeve('M26,344 C30,322 38,308 50,300', 30) + fist(58, 296, 60, c.skin, 0.9) +
        sleeve('M180,336 C184,286 168,250 146,226') + pen(124, 196, -58) + fist(144, 210, -40, c.skin) +
        sweat(174, 112);
    case 'sad':
      return sleeve('M26,344 C36,318 58,304 84,298') + sleeve('M182,344 C172,318 150,304 124,298') + note(104, 288, 0) +
        fist(74, 296, 70, c.skin, 0.9) + fist(134, 296, -70, c.skin, 0.9);
    case 'surprised':
      return page(24, 146, -18) + page(184, 226, 20) + pen(180, 150, 40) +
        sleeve('M24,330 C18,302 22,282 32,266') + leftHand(38, 242, -8, c.skin, 1.05) +
        sleeve('M184,336 C184,306 170,284 150,268') + hand(140, 246, -22, c.skin, 1.05);
  }
}

export function eunsu(e: Emotion): string {
  // 속상하면 깃 속으로 숨는다
  const collar = e === 'sad'
    ? fill('M54,240 L46,178 C62,198 86,208 104,210 L100,264Z', C.yellow) +
    fill('M154,240 L162,178 C146,198 122,208 104,210 L108,264Z', C.yellow)
    : fill('M62,236 L50,196 C64,206 78,212 86,214 L104,262Z', C.yellow) +
    fill('M146,236 L158,196 C144,206 130,212 122,214 L104,262Z', C.yellow);
  return (
    rect(C.snow) + mood(e) + strand(188, 14, 10) + strand(162, 6, 3) + strand(136, 0, 1) +
    line('M206,2 C180,10 150,0 118,-2', 9) +
    seat(
      head(
        e,
        fill('M104,72 C64,72 46,98 44,132 C42,166 36,188 26,208 C44,216 64,216 78,210 H130 C144,216 164,216 ' +
          '182,208 C172,188 166,166 164,132 C162,98 144,72 104,72Z', C.deep),
      ) +
      shrug(
        e,
        torso(80, 216, C.yellow) + fill('M80,216 L104,300 L128,216Z', C.ink) + neck(c.skin, 184, 34, 13) +
          (e === 'sad' ? '' : collar) + line('M104,270 V330', 4),
      ) +
      head(
        e,
        fill('M104,96 C140,96 152,120 152,150 C152,182 130,204 104,204 C78,204 56,182 56,150 C56,120 68,96 ' +
          '104,96Z', c.skin) +
          fill('M52,162 C46,112 60,84 104,84 C148,84 162,112 156,162 C150,150 147,134 146,117 C120,121 88,121 ' +
            '62,117 C61,134 58,150 52,162Z', C.deep, false) +
          line('M54,160 C59,150 61,134 62,117 C88,121 120,121 146,117 C147,134 149,150 154,160 M84,119 L88,106 ' +
            'M124,119 L122,106') +
          line('M70,98 C80,88 94,84 108,84', 4, C.paper) +
          eyes(e === 'surprised' ? { ...c, lid: 0, gap: 13 } : e === 'smug' ? { ...c, gap: 14 } : c, e) +
          line('M74,165 q8,5 16,0 M118,165 q8,5 16,0', 2.8) + line('M104,162 l-3,7 h5', 4) + mouth(c, e),
      ) +
      (e === 'sad' ? shrug(e, collar) : '') +
      hands(e),
    )
  );
}
