// 한도윤. 대나무 · 네모 안경과 확률 곡선이 그려진 판

import type { Emotion } from '../../../core/types.ts';
import { arm, eyes, fist, hand, head, leftHand, mouth, point, seat, shrug, sweat, torso, type Face } from '../body.ts';
import { C, L, at, burst, drip, fill, glint, line, rays, rect, shiver } from '../pen.ts';

const c: Face = {
  x: 104, y: 144, dx: 21, rx: 9, ry: 10, pr: 6, skin: '#FFE0C4', blush: '#FFE0C4', gap: 27, brow: 20, bw: 6,
  my: 182, mw: 14,
};

const leaf = (x: number, y: number, r: number, s = 1) =>
  at(x, y, r, s, `<path d="M0,0 C10,12 10,34 0,52 C-10,34 -10,12 0,0Z" fill="${C.ink}"/>`);

const BAMBOO =
  `<path d="M170,0 H192 V308 H170Z M10,0 H22 V308 H10Z" fill="${C.violet}"/>` +
  line('M167,66 H195 M167,168 H195 M167,258 H195 M8,142 H24 M8,232 H24', 5) +
  leaf(170, 168, 48, 0.9) + leaf(170, 66, 110, 0.7) + leaf(170, 66, 62, 0.75) + leaf(20, 142, -34, 0.75) +
  leaf(20, 142, -78, 0.6);

function mood(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 138, 122, C.yellow);
    case 'sad': return drip(C.snow);
    case 'surprised': return rays(104, 140, 100, C.yellow);
    case 'nervous': return shiver(36, 194);
    default: return '';
  }
}

/** 정수리의 한 올이 속마음을 다 말해 버린다 */
const TUFT: Record<Emotion, string> = {
  calm: 'M88,72 C84,56 92,42 106,30 C106,44 112,54 122,64Z',
  smug: 'M88,72 C78,58 82,38 102,28 C98,42 110,50 122,64Z',
  angry: 'M74,78 L70,42 L88,58 L98,22 L110,54 L132,34 L130,72Z',
  nervous: 'M90,72 C82,62 96,54 88,44 C82,34 96,26 104,18 C100,30 114,34 108,46 C104,54 116,58 120,66Z',
  sad: 'M94,70 C104,46 136,42 146,70 C134,60 122,62 116,74Z',
  surprised: 'M90,72 C93,52 96,36 104,16 C112,36 115,52 118,72Z',
};

const GLASSES =
  `<rect x="65" y="128" width="35" height="31" rx="4" fill="none" ${L}/>` +
  `<rect x="108" y="128" width="35" height="31" rx="4" fill="none" ${L}/>` + line('M100,139 H108', 5);

function glasses(e: Emotion): string {
  switch (e) {
    // 한쪽 알이 번쩍하고 눈을 가린다
    case 'smug': return `<rect x="65" y="128" width="35" height="31" rx="4" fill="${C.paper}"/>` + GLASSES +
    line('M73,150 L84,137 M83,151 L92,140', 4, C.violet);
    case 'sad': return at(0, 13, 0, 1, GLASSES);
    case 'surprised': return at(4, -30, -5, 1, `<path d="M65,128 h35 v31 h-35Z M108,128 h35 v31 h-35Z" ` +
      `fill="${C.snow}"/>` + GLASSES);
    case 'nervous': return at(-8, 10, -4, 1, GLASSES);
    default: return GLASSES;
  }
}

/** 확률 곡선이 그려진 판 */
const board = (x: number, y: number, r: number): string =>
  at(x, y, r, 1, fill('M-31,-36 H31 V36 H-31Z', C.violet) +
  line('M-20,16 C-6,16 -8,-18 0,-18 C8,-18 6,16 20,16 M-22,24 H22', 4, C.paper));

const sleeve = (d: string) => arm(d, C.red, 30);

function hands(e: Emotion): string {
  switch (e) {
    case 'calm':
      return board(150, 266, -10) + sleeve('M36,330 C44,302 76,296 106,294') + fist(120, 290, 74, c.skin, 0.9);
    case 'smug':
      return board(56, 280, 8) + fist(34, 286, -80, c.skin, 0.9) +
        sleeve('M172,330 C184,280 176,236 160,194') + point(162, 172, -34, c.skin, 0.95) +
        glint(40, 130, 0.9, C.yellow);
    case 'angry':
      return board(54, 266, -14) + fist(34, 286, -96, c.skin, 0.95) + 
        sleeve('M176,330 C186,296 182,276 170,254') + point(168, 236, 10, c.skin, 1.1);
    case 'nervous':
      return board(104, 276, 4) + sleeve('M30,336 C32,314 42,300 58,292') +
      sleeve('M178,336 C176,314 166,300 152,292') +
        fist(70, 282, 70, c.skin, 0.9) + fist(140, 284, -70, c.skin, 0.9) + sweat(160, 118) + sweat(44, 116);
    case 'sad':
      return sleeve('M170,330 C168,300 164,290 156,280') + board(134, 306, 24) + fist(150, 276, -20, c.skin, 0.9);
    case 'surprised':
      return board(168, 262, 28) + sleeve('M34,330 C22,288 22,260 32,230') + leftHand(36, 206, -10, c.skin, 1.05) +
        sleeve('M168,336 C166,318 158,304 146,292') + hand(138, 272, -24, c.skin);
  }
}

export function doyun(e: Emotion): string {
  return (
    rect(C.paper) + mood(e) + BAMBOO +
    seat(
      shrug(
        e,
        torso(64, 214, C.red) + fill('M82,212 L68,330 H140 L126,212Z', C.paper) +
        fill('M84,190 H124 V226 Q104,238 84,226Z', C.ink),
      ) +
      head(
        e,
        fill('M104,84 C136,84 148,104 148,138 C148,178 126,208 104,208 C82,208 60,178 60,138 C60,104 72,84 ' +
          '104,84Z', c.skin) +
          `<path d="${TUFT[e]}" fill="${C.ink}"/>` +
          `<path d="M54,150 C46,104 58,68 100,62 C146,58 162,98 154,150 C148,140 146,128 142,112 C122,112 100,108 ` +
            `84,94 C80,106 70,114 66,126 C64,136 60,144 54,150Z" fill="${C.ink}"/>` +
          line('M80,80 C72,86 67,94 65,104', 3.5, C.paper) +
          eyes(c, e) + glasses(e) + line('M104,159 l-4,10 h7', 4) + mouth(c, e),
      ) +
      hands(e),
    )
  );
}
