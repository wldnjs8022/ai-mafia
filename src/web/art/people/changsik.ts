// 문창식. 학 · 넘겨 빗은 머리와 조회대의 마이크

import type { Emotion } from '../../../core/types.ts';
import {
  arm, eyes, fist, hand, head, leftHand, mouth, neck, point, seat, shrug, sweat, torso, type Face,
} from '../body.ts';
import { C, L, at, burst, dot, drip, fill, glint, line, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 142, dx: 21, rx: 9, ry: 9, pr: 5.5, skin: '#F6C9A4', blush: '#E89A78', gap: 21, brow: 26, bw: 10,
  my: 187, mw: 17, smile: ['smug'], browColor: C.ink,
};

/** 왼쪽으로 나는 학 */
const crane = (x: number, y: number, s: number, r = 0): string =>
  at(
    x, y, r, s,
    line('M18,6 L46,18 M18,2 L48,10', 4) +
      fill('M-2,2 C-14,-24 0,-46 28,-52 L20,-40 L34,-40 L24,-28 L36,-24 L24,-16 L30,-8 L12,4Z', C.paper) +
      fill('M28,-52 L20,-40 L34,-40 L24,-28 L36,-24 L20,-20 C10,-32 14,-44 28,-52Z', C.ink) +
      line('M-12,4 C-26,8 -26,-10 -42,-10', 12) + line('M-12,4 C-26,8 -26,-10 -42,-10', 4.5, C.paper) +
      fill('M-18,4 C-8,-8 14,-6 28,6 C14,16 -8,16 -18,4Z', C.paper) +
      line('M-49,-8 L-62,-4', 4) + dot(-43, -15, 4.5, C.red),
  );

function sun(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 130, 116, C.yellow);
    case 'sad': return drip(C.ink) + dot(104, 184, 88, C.yellow);
    case 'surprised': return rays(104, 134, 102, C.yellow) + dot(104, 126, 88, C.yellow);
    case 'nervous': return dot(104, 132, 86, C.yellow) + shiver(10, 128, C.paper) + shiver(190, 128, C.paper);
    default: return dot(104, 126, 90, C.yellow);
  }
}

/** 넘겨 빗은 몇 가닥. 마음이 흔들리면 제일 먼저 일어선다 */
const COMB: Record<Emotion, string> = {
  calm: 'M58,112 C70,78 116,68 146,96 M60,104 C76,72 118,62 142,86',
  smug: 'M58,112 C70,78 116,68 146,96 M60,104 C76,72 118,62 142,86',
  angry: 'M66,98 C64,78 58,68 48,60 M84,86 C84,66 80,54 74,44 M104,82 V38 M124,86 C124,66 128,54 134,44',
  nervous: 'M58,112 C70,78 116,68 146,96 M62,98 C76,66 104,74 110,48 M84,82 C98,64 122,74 132,54',
  sad: 'M66,92 C58,100 50,112 48,130 M78,86 C64,92 58,106 62,122 M94,82 C82,88 74,100 78,116',
  surprised: 'M74,90 C58,70 70,54 58,38 M96,82 C88,60 100,46 92,24 M116,82 C116,60 128,48 122,26 M134,90 C140,70 ' +
    '152,62 150,42',
};

/** 조회대에서 떼어 온 듯한 마이크 */
const mic = (x: number, y: number, r: number): string =>
  at(
    x, y, r, 1,
    line('M0,22 V130', 12) + line('M0,22 V130', 4, C.snow) +
      `<rect x="-14" y="-24" width="28" height="44" rx="14" fill="${C.snow}" ${L}/>` +
      line('M-13,-6 H13 M-13,5 H13', 3.5),
  );

const sleeve = (d: string, w = 34) => arm(d, C.violet, w);

function hands(e: Emotion): string {
  switch (e) {
    case 'calm':
      return mic(40, 232, 8) + sleeve('M186,330 C188,300 182,282 172,268') + point(168, 250, 6, c.skin, 1.05);
    case 'smug':
      return mic(40, 232, 8) + sleeve('M184,336 C182,306 160,290 132,288') + hand(120, 284, -76, c.skin) +
        glint(184, 178, 0.9, C.paper);
    case 'angry':
      return mic(34, 242, -8) + fist(38, 280, -96, c.skin) + sleeve('M188,330 C196,288 190,256 176,232') +
        point(172, 212, 10, c.skin, 1.2);
    case 'nervous':
      return mic(36, 240, -4) + sleeve('M186,330 C202,270 194,200 164,146', 30) +
        fill('M126,110 L160,102 L172,134 L150,146 L128,138Z', C.paper) + fist(158, 126, -40, c.skin, 0.95) +
        sweat(44, 134) + sweat(58, 166);
    case 'sad':
      return mic(26, 262, -26) + sleeve('M28,344 C36,318 56,304 82,298') + sleeve('M180,344 C172,318 152,304 126,298') +
        fist(92, 290, 60, c.skin) + fist(116, 290, -60, c.skin);
    case 'surprised':
      return mic(22, 262, -34) + sleeve('M34,330 C34,304 40,286 48,272') + sleeve('M184,330 C190,296 186,270 174,250') +
        leftHand(52, 250, 4, c.skin, 1.05) + hand(172, 226, 10, c.skin, 1.1);
  }
}

/** 코끝에 걸친 돋보기 */
function glasses(e: Emotion): string {
  const half = line('M70,154 H98 C98,172 70,172 70,154Z M110,154 H138 C138,172 110,172 110,154Z M98,156 Q104,152 ' +
    '110,156', 4);
  return at(0, e === 'sad' ? 6 : e === 'nervous' || e === 'surprised' ? 3 : 0, 0, 1, half);
}

export function changsik(e: Emotion): string {
  return (
    rect(C.deep) + sun(e) + crane(168, 52, 0.78, e === 'sad' ? -14 : e === 'surprised' ? 16 : 0) +
    seat(
      shrug(
        e,
        torso(82, 212, C.violet) + fill('M78,212 L104,268 L130,212 L120,202 H88Z', C.paper) +
        neck(c.skin, 184, 28, 18) +
          fill('M97,234 H111 L117,292 L104,306 L91,292Z', C.red) +
          fill('M78,208 L58,220 L98,316 L104,272Z', C.violet) + fill('M130,208 L150,220 L110,316 L104,272Z', C.violet),
      ) +
      head(
        e,
        dot(50, 150, 12, c.skin, true) + dot(158, 150, 12, c.skin, true) +
          fill('M104,74 C140,74 156,98 156,134 V156 C156,188 132,208 104,208 C76,208 52,188 52,156 V134 C52,98 ' +
            '68,74 104,74Z', c.skin) +
          fill('M54,150 C36,148 34,128 42,118 C40,106 50,98 58,102 C62,114 62,132 54,150Z', C.snow) +
          fill('M154,150 C172,148 174,128 166,118 C168,106 158,98 150,102 C146,114 146,132 154,150Z', C.snow) +
          line(COMB[e], 4.5) + eyes(c, e) + line('M104,158 v14 M99,175 q5,4 10,0', 4) + glasses(e) +
          line('M80,176 q-7,8 -4,18 M128,176 q7,8 4,18', 3) + mouth({ ...c, my: 190 }, e),
      ) +
      hands(e),
    )
  );
}
