// 아침마다 알게 되는 것을 쪽지 한 장짜리 글로. 무대, 단서 쪽지, 수첩이 함께 쓴다.

import { josa, PLACE_NAMES } from '../../content/words.ts';
import { nameIn } from '../../core/narrate.ts';
import type { EventOf, GameEvent, GameView, PlayerId, WalkReason } from '../../core/types.ts';

export interface Clue {
  seq: number;
  day: number;
  heading: string;
  text: string;
  /** 모두가 아는 일이 아니라 나만 (또는 그 사람만) 아는 일 */
  secret: boolean;
}

// 의사가 막아 아무도 죽지 않은 밤에도 맞는 말이어야 한다
const WALKS: Record<WalkReason, (place: string) => string> = {
  kill: (place) => `사람을 해치러 나갔다가 ${place} 쪽을 지나 방으로 돌아왔다.`,
  steal: (place) => `주인 방에서 여벌 열쇠를 훔쳐 ${place} 쪽을 지나 방으로 돌아왔다.`,
  check: (place) => `조사하러 나가 ${josa(place, '을/를')} 지났다.`,
  protect: (place) => `지키러 나가 ${josa(place, '을/를')} 지났다.`,
  secret: (place) => `비밀 때문에 ${place}에 다녀왔다.`,
};

const SEEN_WHY: Record<WalkReason, string> = {
  kill: '사람을 해치러 나온 길이었다.',
  steal: '여벌 열쇠를 훔쳐 돌아가는 길이었다.',
  check: '누군가를 조사하러 가는 길이었다.',
  protect: '누군가를 지키러 가는 길이었다.',
  secret: '자기 비밀 때문에 나온 길이었다.',
};

export function clueFrom(event: GameEvent, view: GameView): Clue | null {
  const nameOf = nameIn(view);
  const mine = (id: PlayerId) => id === view.meId;
  const base = { seq: event.seq, day: event.day };
  switch (event.type) {
    case 'trace': {
      const place = PLACE_NAMES[event.place];
      const left = event.leftById ? ` ${josa(nameOf(event.leftById), '이/가')} 남긴 흔적이다.` : '';
      return { ...base, heading: `흔적, ${place}`, text: event.text + left, secret: false };
    }
    case 'walked': {
      const place = PLACE_NAMES[event.place];
      // 흔적은 이 글보다 나중에 드러난다. 드러나기 전에도 뒤에도 맞는 말로 적는다
      const left = event.leftTrace ? ' 다니다가 흔적을 남겼다.' : '';
      const worry = mine(event.playerId) ? ' 누가 봤을지도 모른다.' : '';
      return {
        ...base,
        heading: mine(event.playerId) ? '지난밤의 나' : `지난밤의 ${nameOf(event.playerId)}`,
        text: WALKS[event.why](place) + left + worry,
        secret: true,
      };
    }
    case 'sighting': {
      const place = PLACE_NAMES[event.place];
      const seen = nameOf(event.seenId);
      // 누가 봤는지 아는 사람은 그 사람이 그날 나갔는지도 안다. 발걸음이 먼저 적히므로 여기서 가를 수 있다
      const wentOut = view.log.some(
        (one) => one.type === 'walked' && one.day === event.day && one.playerId === event.witnessId,
      );
      const awake = wentOut ? '새벽에 오가다' : '잠을 설치다 새벽에';
      const why = event.why ? ` ${josa(seen, '은/는')} ${SEEN_WHY[event.why]}` : '';
      return {
        ...base,
        heading: mine(event.witnessId) ? '나만 본 것' : `${josa(nameOf(event.witnessId), '이/가')} 본 것`,
        text: `${awake} ${place} 쪽에서 ${josa(seen, '을/를')} 봤다.${why}`,
        secret: true,
      };
    }
    case 'checked':
      return {
        ...base,
        heading: mine(event.playerId) ? '조사 결과' : `${nameOf(event.playerId)}의 조사 결과`,
        text: `${josa(nameOf(event.targetId), '은/는')} 마피아${event.mafia ? '다' : '가 아니다'}.`,
        secret: true,
      };
    default:
      return null;
  }
}

export function cluesIn(view: GameView): Clue[] {
  return view.log.flatMap((event) => clueFrom(event, view) ?? []);
}

/** 일어나지 않아서 사건으로는 남지 않았지만 나는 아는 것. 어디 있었느냐는 물음에 지어내지 않고 답할 수 있다 */
export function quietNights(view: GameView, outings: readonly EventOf<'walked'>[]): Clue[] {
  const me = view.players.find((player) => player.id === view.meId);
  if (!me) return [];
  const last = me.death ? me.death.day - (me.death.cause === 'murdered' ? 1 : 0) : view.day;
  const partner = view.players.find((player) => player !== me && me.role === 'mafia' && player.role === 'mafia');
  return view.log.flatMap(({ type, seq, day }) => {
    if ((type !== 'opening' && type !== 'morning') || day > last) return [];
    const walks = outings.filter((walk) => walk.day === day);
    // 판을 끝낸 밤에는 발걸음이 남지 않는다. 그 밤에 일하러 나간 사람에게 방에 있었다고 하지 않는다
    const worked = view.log.some(
      (event) =>
        event.day === day - 1 &&
        ((event.type === 'moved' && event.targetId !== me.id) || event.type === 'whisper') &&
        event.playerId === me.id,
    );
    const clues: Clue[] = [];
    if (walks.length === 0 && !worked) {
      clues.push({ seq, day, heading: '지난밤의 나', text: '방에서 나가지 않았다.', secret: true });
    }
    // 이튿날부터는 사람이 표적을 정하고 직접 나간다. 주인이 죽은 밤만 누가 나갔는지 헷갈린다
    if (type === 'opening' && partner && !walks.some((walk) => walk.why === 'kill')) {
      const text = `산장 주인을 해친 사람은 ${josa(partner.name, '이었다/였다')}.`;
      clues.push({ seq, day, heading: '지난밤의 동료', text, secret: true });
    }
    return clues;
  });
}
