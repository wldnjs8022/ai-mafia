import { castMember } from '../../content/index.ts';
import type { PlayerId, ViewPlayer } from '../../core/types.ts';

/** 이 판에 나온 등장인물이 거짓말할 때의 버릇. 배우에게 주는 글이라 뒤에는 연기하는 법이 이어진다. 첫 문장만 쓴다 */
export function tellsOf(players: readonly Pick<ViewPlayer, 'id' | 'name'>[]): { id: PlayerId; name: string; tell: string }[] {
  return players.flatMap(({ id, name }) => {
    const tell = castMember(id)?.tell;
    return tell ? [{ id, name, tell: tell.slice(0, tell.indexOf('다.') + 2).replace('거짓말할 때는 ', '') }] : [];
  });
}
