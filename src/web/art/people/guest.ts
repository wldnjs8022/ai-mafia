// 나. 등을 보이고 앉은 사람. 얼굴이 없으니 어깨와 목도리와 해가 대신 말한다

import type { Emotion } from '../../../core/types.ts';
import { head, seat, shrug, sweat } from '../body.ts';
import { C, burst, dot, drip, fill, glint, line, pine, rays, rect, shiver } from '../pen.ts';

const SKIN = '#FFDDBF';

function sun(e: Emotion): string {
  switch (e) {
    case 'angry': return burst(104, 138, 112, C.red);
    case 'sad': return drip(C.snow) + dot(158, 150, 34, C.red);
    case 'surprised': return rays(104, 140, 100, C.red) + dot(154, 56, 34, C.red);
    case 'nervous': return dot(154, 62, 34, C.red) + shiver(32, 122) + shiver(182, 122);
    default: return dot(154, 62, 34, C.red);
  }
}

/** 목도리 끝자락 */
const TAIL: Record<Emotion, string> = {
  calm: 'M122,240 L148,234 L160,296 L132,300Z',
  smug: 'M122,240 L148,234 L160,296 L132,300Z',
  angry: 'M126,240 L140,216 L196,226 L192,254Z',
  nervous: 'M122,240 L148,234 L150,290 L124,292Z',
  sad: 'M120,240 L146,238 L146,308 L118,308Z',
  surprised: 'M126,240 L142,218 L192,192 L198,220Z',
};

export function guest(e: Emotion = 'calm'): string {
  const hair = e === 'surprised' || e === 'angry'
    ? 'M104,82 L114,60 L122,84 L140,72 L140,96 C150,108 154,124 154,142 C154,176 144,200 134,214 H74 C64,200 ' +
      '54,176 54,142 C54,124 58,108 68,96 L68,72 L86,84 L94,60Z'
    : 'M104,82 C140,82 154,108 154,142 C154,176 144,200 134,214 H74 C64,200 54,176 54,142 C54,108 68,82 104,82Z';
  return (
    rect(C.paper) + sun(e) + pine(36, 200, 0.76) + pine(180, 216, 0.66) +
    seat(
      shrug(e, fill('M22,340 C22,262 58,236 104,236 C150,236 186,262 186,340Z', C.violet) + line('M104,262 V320', 4) +
      `<path d="M72,190 H136 V226 H72Z" fill="${C.ink}"/>`) +
      head(
        e,
        dot(54, 156, 9, SKIN, true) + dot(154, 156, 9, SKIN, true) + `<path d="${hair}" fill="${C.ink}"/>` +
          line('M104,104 C92,112 78,126 74,146 M112,106 C124,112 134,126 136,144', 3.5, C.paper),
      ) +
      shrug(
        e,
        fill('M62,206 C80,218 128,218 146,206 C156,216 154,234 146,242 C124,254 84,254 62,242 C54,234 52,216 ' +
          '62,206Z', C.yellow) +
          fill(TAIL[e], C.yellow) + line('M80,226 C96,232 112,232 128,226', 3.5),
      ) +
      (e === 'nervous' ? sweat(168, 104) : e === 'smug' ? glint(34, 146, 0.9, C.yellow) +
      glint(182, 122, 0.7, C.yellow) : ''),
    )
  );
}
