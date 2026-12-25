// 한 사람이 지금까지 한 말. 수첩이 날마다 나누어 보여 준다.

import { nameIn } from '../../core/narrate.ts';
import type { GameView, PlayerId } from '../../core/types.ts';

export interface Saying {
  seq: number;
  /** 누구에게 한 말인지 */
  to: string;
  text: string;
}

export interface DayOfSayings {
  day: number;
  sayings: Saying[];
}

/** 입 밖으로 낸 말만 담는다. 다 보며 구경할 때도 속마음은 넣지 않는다 */
export function sayingsBy(view: GameView, id: PlayerId): DayOfSayings[] {
  const nameOf = nameIn(view);
  const days: DayOfSayings[] = [];
  for (const event of view.log) {
    if (event.type !== 'said' || event.playerId !== id) continue;
    let to = '모두에게';
    if (event.kind === 'defense') to = '마지막 변론';
    else if (event.toId) to = event.toId === view.meId ? '나에게' : `${nameOf(event.toId)}에게`;
    if (days.at(-1)?.day !== event.day) days.push({ day: event.day, sayings: [] });
    days.at(-1)!.sayings.push({ seq: event.seq, to, text: event.text });
  }
  return days;
}
