// 끝난 판을 처음부터 끝까지 글로 옮긴다. 이미 다 드러났으니 속마음과 거짓말도 함께 적는다.

import { ROLE_NAMES, TEAM_NAMES } from '../../content/words.ts';
import { describeCard, momentOf, nameIn, narrate } from '../../core/narrate.ts';
import type { GameView, ViewPlayer } from '../../core/types.ts';

export function fateOf(player: Pick<ViewPlayer, 'death'>): string {
  if (!player.death) return '살아남음';
  return `${player.death.day}일째 ${player.death.cause === 'executed' ? '처형' : '새벽 살해'}`;
}

export function transcriptOf(view: GameView): string {
  const nameOf = nameIn(view);
  const lines = ['설야장', view.winner ? `${TEAM_NAMES[view.winner]} 편이 이겼다.` : '', '', '[손님]'];
  for (const player of view.players) {
    const role = player.role ? ROLE_NAMES[player.role] : '';
    const secret = player.secret ? describeCard(player.secret, nameOf) : '';
    lines.push(`${player.name}: ${role}, ${fateOf(player)}. 비밀: ${secret}`);
  }
  let heading = '';
  for (const event of view.log) {
    // 역할과 비밀은 위에 이미 적었다
    if (event.type === 'dealt') continue;
    const now = event.type === 'ended' ? '끝' : `${event.day}일째 ${momentOf(event)}`;
    if (now !== heading) lines.push('', `[${now}]`);
    heading = now;
    lines.push(narrate(event, nameOf));
    if ('inner' in event && event.inner) {
      if (event.inner.aside) lines.push(`  속마음: ${event.inner.aside}`);
      if (event.inner.lie) lines.push(`  사실은: ${event.inner.lie}`);
    }
  }
  return `${lines.join('\n')}\n`;
}
