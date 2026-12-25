// 결과 첫 화면에 적는 글. 왜 끝났는지와 내 눈썰미를 기록에서 셈한다.

import { josa } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { EventOf, GameView, PlayerId } from '../../core/types.ts';

/** 승패는 누가 죽는 순간에만 갈린다. 그래서 마지막 죽음이 곧 끝난 까닭이다 */
export function whyEnded(view: Pick<GameView, 'players' | 'log' | 'counts'>): string {
  const last = view.log.findLast((event): event is EventOf<'died'> => event.type === 'died')!;
  const name = nameIn(view)(last.playerId);
  if (last.role === 'mafia') {
    return `${view.counts.mafia > 1 ? '마지막' : '하나뿐이던'} 마피아 ${josa(name, '을/를')} 처형하자 눈이 그쳤다.`;
  }
  const cause = last.cause === 'executed' ? `${josa(name, '을/를')} 처형하자` : `밤사이 ${josa(name, '이/가')} 숨지자`;
  return `${cause} 살아남은 마피아와 나머지의 수가 같아졌다. 이제 투표로도 막을 수 없다. 눈은 그치지 않는다.`;
}

/** 의심한 사람과 지목 투표에서 고른 사람 가운데 마피아가 얼마나 있었는지. 적을 것이 없으면 비어 있다 */
export function eyesight(view: Pick<GameView, 'players' | 'log'>, marks: readonly PlayerId[]): string[] {
  const isMafia = (id: PlayerId) => view.players.some((player) => player.id === id && player.role === 'mafia');
  const me = view.players.find((player) => player.human);
  const lines: string[] = [];

  if (marks.length > 0) {
    const right = marks.filter(isMafia).length;
    lines.push(`마피아로 의심한 ${marks.length}명 가운데 ${right > 0 ? `${right}명이 진짜였다` : '진짜는 없었다'}.`);
  }

  const picks = view.log
    .flatMap((event) => (event.type === 'nominated' ? event.ballots : []))
    .flatMap(({ playerId, targetId }) => (playerId === me?.id && targetId ? targetId : []));
  // 마피아는 누가 마피아인지 이미 안다. 맞히고 말고 할 것이 없다
  if (me && !isMafia(me.id) && picks.length > 0) {
    const right = picks.filter(isMafia).length;
    lines.push(
      right > 0
        ? `지목 투표에서는 ${picks.length}번 가운데 ${right}번 마피아를 골랐다.`
        : '지목 투표에서는 마피아를 고르지 못했다.',
    );
  }
  return lines;
}
