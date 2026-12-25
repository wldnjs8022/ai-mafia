// 누가 언제 누구에게 표를 던졌는지. 구경하는 자리와 수첩이 함께 쓴다.

import { nameIn } from '../../core/narrate.ts';
import type { PlayerId } from '../../core/types.ts';
import type { Snapshot } from '../session.ts';

/** 그 사람이 던진 표를 하루에 한 줄씩. 아직 여는 중인 투표는 결과가 새지 않게 뺀다 */
export function votesBy({ view, now, counting }: Snapshot, id: PlayerId): string[] {
  const nameOf = nameIn(view);
  const byDay = new Map<number, string[]>();
  const add = (day: number, text: string) => byDay.set(day, [...(byDay.get(day) ?? []), text]);
  for (const event of view.log) {
    if (counting && event.seq === now?.seq) continue;
    if (event.type === 'nominated') {
      const ballot = event.ballots.find((one) => one.playerId === id);
      if (ballot) add(event.day, ballot.targetId ? `${nameOf(ballot.targetId)} 지목` : '기권');
    } else if (event.type === 'judged') {
      const judgement = event.judgements.find((one) => one.playerId === id);
      if (judgement) add(event.day, `${nameOf(event.nomineeId)} 처형 ${judgement.guilty ? '찬성' : '반대'}`);
    }
  }
  return [...byDay].map(([day, texts]) => `${day}일째 ${texts.join(', ')}`);
}
