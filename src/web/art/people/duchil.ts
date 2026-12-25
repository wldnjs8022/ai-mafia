// 강두칠. 소나무 · 기사 모자와 팔짱

import type { Emotion } from '../../../core/types.ts';
import {
  arm, eyes, fist, hand, head, leftHand, mouth, neck, point, seat, shrug, sweat, torso, type Face,
} from '../body.ts';
import { C, at, burst, dot, drip, fill, glint, line, pine, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 146, dx: 21, rx: 10, ry: 9, pr: 5.5, skin: '#E9AE7C', blush: '#D98A5B', gap: 16, brow: 25, bw: 10,
  my: 187, mw: 15, lid: 0.34,
};
const GREY = '#8F8A86';
const STACHE = '#5E5853';

const CAP =
  fill('M42,108 C32,72 62,56 104,56 C146,56 176,72 166,108Z', C.violet) +
  line('M62,78 C74,68 88,66 98,66', 4, C.paper) +
  fill('M50,104 H158 V120 H50Z', C.ink) + fill('M46,120 C70,112 138,112 162,120 C152,134 56,134 46,120Z', C.ink) +
  dot(104, 98, 11, C.yellow, true);

/** 콧수염이 입보다 말이 많다 */
function mustache(e: Emotion): string {
  switch (e) {
    case 'sad':
      return fill('M104,168 C92,164 78,172 70,196 C84,196 98,188 104,178 C110,188 124,196 138,196 C130,172 116,164 ' +
        '104,168Z', STACHE);
    case 'angry':
      return fill('M104,163 C92,159 76,166 64,187 C82,187 96,183 104,175 C112,183 126,187 144,187 C132,166 116,159 ' +
        '104,163Z', STACHE);
    case 'smug':
      return fill('M104,167 C92,164 80,170 74,182 C88,184 98,182 104,177 C114,183 136,182 146,162 C134,170 116,162 ' +
        '104,167Z', STACHE);
    default:
      return fill('M104,167 C92,164 80,170 74,182 C88,184 98,182 104,177 C110,182 120,184 134,182 C128,170 116,164 ' +
        '104,167Z', STACHE);
  }
}

function mood(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 136, 128, C.red);
    case 'sad': return drip(C.violet);
    case 'surprised': return rays(104, 140, 96, C.paper);
    case 'nervous': return shiver(16, 118);
    default: return '';
  }
}

const sleeve = (d: string, w = 36) => arm(d, C.paper, w);

function hands(e: Emotion): string {
  switch (e) {
    case 'calm':
      return sleeve('M24,266 C38,304 90,296 144,278') + fist(150, 276, 74, c.skin, 0.95) +
        sleeve('M186,266 C172,310 112,306 68,284') + fist(60, 278, -66, c.skin, 0.95);
    case 'smug':
      return sleeve('M24,266 C40,306 100,304 152,292') + sleeve('M184,318 C176,286 164,262 152,240') +
        point(146, 218, -34, c.skin, 0.95) + glint(28, 164, 0.8, C.paper);
    case 'angry':
      return sleeve('M190,328 C192,300 186,286 174,272') + fist(168, 256, -12, c.skin, 1.05) +
      sleeve('M18,326 C14,296 24,272 40,254') +
        point(46, 236, 12, c.skin, 1.15);
    case 'nervous':
      return sleeve('M24,266 C40,306 90,304 132,290') + fist(138, 286, 74, c.skin, 0.95) +
        sleeve('M184,326 C200,268 194,206 170,156', 32) + fist(163, 134, -30, c.skin) + sweat(40, 146);
    case 'sad':
      return at(104, 268, 0, 0.62, `<g transform="translate(-104 -92)">${CAP}</g>`) +
        sleeve('M22,344 C28,318 42,304 58,294', 34) + sleeve('M186,344 C180,318 166,304 150,294', 34) +
        fist(64, 288, 66, c.skin, 0.95) + fist(144, 288, -66, c.skin, 0.95);
    case 'surprised':
      return sleeve('M18,326 C14,300 18,282 26,266', 34) + sleeve('M190,326 C194,300 190,282 182,266', 34) +
        leftHand(30, 240, -12, c.skin, 1.05) + hand(178, 240, 12, c.skin, 1.05);
  }
}

export function duchil(e: Emotion): string {
  const bare = e === 'sad' || e === 'surprised';
  return (
    rect(C.yellow) + mood(e) + line('M178,74 C186,130 178,190 192,240', 9) + pine(172, 38, 0.92) + pine(28, 190, 0.6) +
    seat(
      shrug(
        e,
        torso(88, 212, C.paper) + fill('M66,220 L82,210 L104,250 L126,210 L142,220 C150,262 146,300 146,330 H62 ' +
          'C62,300 58,262 66,220Z', C.ink) +
          fill('M80,210 L104,246 L128,210 L120,204 H88Z', C.paper) + neck(c.skin, 184, 28, 19) +
          fill('M97,236 H111 L116,300 H92Z', C.red),
      ) +
      head(
        e,
        fill('M56,124 C56,92 78,80 104,80 C130,80 152,92 152,124 V160 C152,186 138,206 104,206 C70,206 56,186 ' +
          '56,160Z', c.skin) +
          dot(54, 152, 9, c.skin, true) + dot(154, 152, 9, c.skin, true) +
          (bare
            ? fill('M54,140 C46,88 74,72 104,72 C134,72 162,88 154,140 C148,132 146,120 144,110 C120,104 88,104 ' +
              '64,110 C62,120 60,132 54,140Z', GREY)
            : `<path d="M54,112 H64 V146 H54Z M144,112 H154 V146 H144Z" fill="${GREY}"/>`) +
          eyes(e === 'surprised' ? { ...c, lid: 0 } : c, e) + line('M104,150 L98,166 H108', 4.5) + mouth(c, e) +
          mustache(e) +
          (bare ? '' : at(0, 0, 0, 1, CAP)),
      ) +
      (e === 'surprised' ? at(110, 44, 12, 0.86, `<g transform="translate(-104 -92)">${CAP}</g>`) : '') +
      hands(e),
    )
  );
}
