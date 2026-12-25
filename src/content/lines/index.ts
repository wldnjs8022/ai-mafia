import { NO_NAME } from '../../core/game.ts';
import type { PlaceId, PlayerId } from '../../core/types.ts';
import { josa, PLACE_NAMES, type Particle } from '../words.ts';
import { bokja } from './bokja.ts';
import { changsik } from './changsik.ts';
import { doyun } from './doyun.ts';
import { duchil } from './duchil.ts';
import { eunsu } from './eunsu.ts';
import { haneul } from './haneul.ts';
import { manseok } from './manseok.ts';
import type { CharacterScript } from './moves.ts';
import { sera } from './sera.ts';

export const SCRIPTS: Record<PlayerId, CharacterScript> = {
  bokja,
  duchil,
  sera,
  doyun,
  manseok,
  haneul,
  changsik,
  eunsu,
};

export interface Slots {
  target?: { id: PlayerId; name: string };
  other?: { id: PlayerId; name: string };
  place?: PlaceId;
}

/** 이 인물이 저 사람을 부르는 말 */
export function callOf(script: CharacterScript, who: { id: PlayerId; name: string }): string {
  return script.calls[who.id] ?? (who.name === NO_NAME ? script.stranger : script.guest.replaceAll('{name}', who.name));
}

/** 대사의 자리표를 채운다. 채울 것이 없는 자리표가 있으면 던진다 */
export function fillLine(text: string, script: CharacterScript, slots: Slots): string {
  return text.replace(/\{(\w+)(?::([^}]+))?\}/g, (whole, slot: string, particle?: string) => {
    const word =
      slot === 'place'
        ? slots.place && PLACE_NAMES[slots.place]
        : slot === 'target' || slot === 'other'
          ? slots[slot] && callOf(script, slots[slot])
          : undefined;
    if (!word) throw new Error(`채울 수 없는 자리표 ${whole}: ${text}`);
    return particle ? josa(word, particle as Particle) : word;
  });
}
