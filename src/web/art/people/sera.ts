// 윤세라. 매화 · 높이 묶은 머리와 리본

import type { Emotion } from '../../../core/types.ts';
import {
  arm, cheeks, eyes, fist, hand, head, leftHand, mouth, neck, seat, shrug, sweat, tears, type Face,
} from '../body.ts';
import { C, burst, dot, drip, fill, glint, line, plum, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 144, dx: 21, rx: 11, ry: 14, pr: 8, skin: '#FFE4D0', blush: '#FF9A8A', gap: 26, brow: 20, bw: 5,
  my: 178, mw: 16, lash: true, mild: true,
};

function mood(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 138, 122, C.yellow);
    case 'sad': return drip(C.deep);
    case 'surprised': return rays(104, 140, 104, C.yellow);
    case 'nervous': return shiver(44, 172, C.paper) + shiver(12, 206, C.paper);
    default: return '';
  }
}

/** 묶은 머리도 연기를 한다 */
function ponytail(e: Emotion): string {
  switch (e) {
    case 'surprised':
    case 'angry':
      return fill('M98,64 C120,10 184,8 198,62 C204,96 184,112 198,150 C164,150 150,122 150,102 C146,92 128,92 ' +
        '98,92Z', C.ink, false) +
        line('M136,42 C162,34 180,52 178,80 C176,96 172,108 176,122', 3.5, C.paper);
    case 'sad':
      return fill('M98,64 C136,44 174,70 178,128 C182,176 176,210 190,262 C158,252 142,212 146,168 C150,128 140,98 ' +
        '98,92Z', C.ink, false) +
        line('M140,72 C160,90 164,120 163,150 C162,180 162,200 168,224', 3.5, C.paper);
    default:
      return fill('M98,64 C142,18 198,60 196,132 C195,178 172,196 188,248 C152,238 142,196 150,160 C156,128 142,98 ' +
        '98,92Z', C.ink, false) +
        line('M130,54 C162,56 178,92 176,134 C175,164 162,184 168,214', 3.5, C.paper);
  }
}

const sleeve = (d: string, w = 32) => arm(d, C.violet, w);

/** 몸 뒤로 들어가는 팔. 우쭐하면 꽃받침, 발끈하면 허리에 손 */
const behind = (e: Emotion): string =>
  e === 'smug'
    ? sleeve('M34,330 C34,290 44,262 64,232') + sleeve('M174,330 C174,290 164,262 144,232') +
      leftHand(62, 206, -30, c.skin, 1.1) + hand(146, 206, 30, c.skin, 1.1)
    : e === 'angry'
      ? sleeve('M50,256 C4,268 -2,300 56,304', 30) + sleeve('M158,256 C204,268 210,300 152,304', 30)
      : '';

function hands(e: Emotion): string {
  switch (e) {
    case 'calm':
      return sleeve('M176,330 C176,290 150,280 126,284') + hand(114, 280, -78, c.skin);
    case 'smug':
      return glint(34, 204, 0.9, C.yellow) + glint(182, 262, 0.7, C.yellow);
    case 'angry':
      return fist(58, 298, 74, c.skin, 0.95) + fist(150, 298, -74, c.skin, 0.95);
    case 'nervous':
      return sleeve('M36,330 C42,290 62,266 84,250') + sleeve('M172,330 C166,290 146,266 124,250') +
        fist(88, 228, 14, c.skin, 0.95) + fist(120, 228, -14, c.skin, 0.95) + sweat(48, 118);
    case 'sad':
      return sleeve('M182,330 C204,262 196,190 164,140', 30) + hand(146, 118, -64, c.skin, 0.95) +
        sleeve('M30,330 C40,296 66,284 92,288') + leftHand(100, 284, 74, c.skin, 0.95);
    case 'surprised':
      return sleeve('M24,330 C16,280 20,246 34,214') + sleeve('M184,330 C192,284 188,254 176,226') +
        leftHand(36, 188, -10, c.skin, 1.1) + hand(174, 200, 12, c.skin, 1.1);
  }
}

export function sera(e: Emotion): string {
  const blossoms = e === 'surprised' ? '' : line('M-4,206 C14,196 22,176 22,150', 7) + plum(24, 142, 0.72, 20);
  return (
    rect(C.red) + mood(e) + line('M204,44 C190,36 178,24 172,-4', 7) + blossoms + plum(26, 262, 0.9, 30) +
    seat(
      head(e, ponytail(e) + dot(104, 122, 57, C.ink) +
      `<path d="M48,124 C44,170 50,190 60,204 H148 C160,186 162,160 160,122Z" fill="${C.ink}"/>`) +
      (e === 'angry' ? behind(e) : '') +
      shrug(
        e,
        `<path d="M78,240 L88,212 H120 L130,240 L104,262Z" fill="${C.red}"/>` + neck(c.skin, 180, 44, 13) +
          fill('M34,330 C34,262 56,240 82,232 Q104,258 126,232 C150,240 174,262 174,330Z', C.violet) +
          fill('M82,232 Q104,258 126,232 L140,240 Q104,282 68,240Z', C.paper),
      ) +
      (e === 'smug' ? behind(e) : '') +
      head(
        e,
        fill('M104,92 C140,92 152,116 150,146 C148,178 126,204 104,204 C82,204 60,178 58,146 C56,116 68,92 ' +
          '104,92Z', c.skin) +
          `<path d="M54,140 C52,96 76,76 106,76 C138,76 158,98 154,140 C146,130 140,118 136,104 C114,122 76,116 ` +
            `66,108 C64,122 60,132 54,140Z" fill="${C.ink}"/>` +
          line('M82,92 C92,86 108,84 120,88', 3.5, C.paper) +
          fill('M103,66 C88,36 64,38 64,56 C64,74 84,78 102,70Z', C.yellow) +
          fill('M105,66 C123,40 145,42 143,60 C142,76 123,78 105,70Z', C.yellow) + dot(104, 67, 9, C.yellow, true) +
          cheeks(c, 34, 23, e === 'angry' ? 10 : 8) + eyes(c, e) + line('M104,160 l4,3', 4) + mouth(c, e) +
          (e === 'smug' ? '' : dot(57, 178, 5, C.yellow, true) + dot(151, 178, 5, C.yellow, true)) +
          (e === 'sad' ? tears(c) : ''),
      ) +
      hands(e),
    ) +
    plum(182, 28, 0.78)
  );
}
