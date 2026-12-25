// 밤마다 있었던 일을 기록에서 모아 글로 옮긴다. 다 드러난 뒤의 기록을 받고, 거기 없는 것은 비워 둔다.

import { josa, PLACE_NAMES, WALK_REASONS } from '../../content/words.ts';
import type { NameOf } from '../../core/narrate.ts';
import type { EventOf, EventType, GameEvent, PlayerId, Role } from '../../core/types.ts';

interface Outing {
  walk: EventOf<'walked'>;
  /** 본 사람. 아무도 보지 못했으면 null */
  seenBy: PlayerId | null;
}

export interface NightRecord {
  /** 며칠째 밤인지. 산장 주인이 죽은 밤은 0 */
  day: number;
  /** 말한 차례대로. 마지막 사람이 표적을 정하고 직접 나간다. 주인이 죽은 밤에는 남은 것이 없다 */
  whispers: EventOf<'whisper'>[];
  protect: EventOf<'moved'> | null;
  check: EventOf<'moved'> | null;
  /** 조사받은 사람이 마피아였는지. 경찰이 그 밤에 죽었거나 판이 끝나 듣지 못했어도 적는다. 조사가 없었으면 null */
  checkedMafia: boolean | null;
  /** 그 밤이 지난 아침. 주인이 죽은 밤이면 null */
  morning: EventOf<'morning'> | null;
  /** 밤에 나간 사람들. 판이 그 밤에 끝났으면 비어 있다 */
  outings: Outing[];
}

export function nightsOf(log: readonly GameEvent[]): NightRecord[] {
  const on = <T extends EventType>(day: number, type: T): EventOf<T>[] =>
    log.filter((event): event is EventOf<T> => event.day === day && event.type === type);

  const isMafia = (id: PlayerId) =>
    log.some((event) => event.type === 'dealt' && event.playerId === id && event.role === 'mafia');
  const days = log.flatMap((event) => (event.type === 'opening' ? 0 : event.type === 'nightfall' ? event.day : []));
  return days.map((day) => {
    // 밤이 끝나면 날이 바뀐다. 한 일은 그날의 기록에, 그래서 생긴 일은 이튿날의 기록에 있다
    const moves = on(day, 'moved');
    const check = moves.find((move) => move.action === 'check') ?? null;
    const sightings = on(day + 1, 'sighting');
    // 하룻밤에 두 번 나간 사람도 까닭은 서로 다르다
    const witnessOf = ({ playerId, why }: Outing['walk']) =>
      sightings.find((one) => one.seenId === playerId && one.why === why)?.witnessId ?? null;
    return {
      day,
      whispers: on(day, 'whisper'),
      protect: moves.find((move) => move.action === 'protect') ?? null,
      check,
      checkedMafia: check && isMafia(check.targetId),
      morning: on(day + 1, 'morning')[0] ?? null,
      outings: on(day + 1, 'walked').map((walk) => ({ walk, seenBy: witnessOf(walk) })),
    };
  });
}

export function headlineOf({ morning, outings }: NightRecord, nameOf: NameOf): string {
  if (!morning) {
    const killer = outings.find(({ walk }) => walk.why === 'kill')!.walk.playerId;
    return `${josa(nameOf(killer), '이/가')} 산장 주인을 해쳤다`;
  }
  if (morning.locked) return '모두 문을 잠가 아무도 죽지 않았다';
  if (morning.victimId) return `${josa(nameOf(morning.victimId), '이/가')} 숨졌다`;
  return `의사가 ${josa(nameOf(morning.attackedId!), '을/를')} 살렸다`;
}

/** 역할마다 그 밤에 한 일 */
export function deedsOf(night: NightRecord, nameOf: NameOf): [Role, string][] {
  const { whispers, protect, check, checkedMafia, morning } = night;
  const deeds: [Role, string][] = [];
  const decided = whispers.at(-1);
  if (decided) {
    const who = josa(nameOf(decided.playerId), '이/가');
    const whom = nameOf(decided.targetId);
    deeds.push([
      'mafia',
      morning?.locked
        ? `${who} 여벌 열쇠를 훔쳤다. 다음 표적은 ${josa(whom, '으로/로')} 정했다.`
        : `${who} ${josa(whom, '을/를')} 찾아갔다.`,
    ]);
  }
  if (protect) {
    const { playerId, targetId } = protect;
    const who = josa(nameOf(playerId), '이/가');
    // 이름을 비운 사람은 '나'로 적힌다. "윤세라가 나를 지켰다"는 제 몸을 지켰다는 말로도 읽힌다
    const kept = playerId === targetId ? '자신을 지켰다' : `지킨 사람은 ${josa(nameOf(targetId), '이었다/였다')}`;
    deeds.push(['doctor', `${who} ${kept}.`]);
  }
  if (check) {
    const whom = nameOf(check.targetId);
    const did = `${josa(nameOf(check.playerId), '이/가')} ${josa(whom, '을/를')} 조사했`;
    const truth = `마피아${checkedMafia ? '였다' : '가 아니었다'}.`;
    const died = morning?.victimId === check.playerId;
    deeds.push(['police', died ? `${did}지만 그 밤에 숨졌다. ${josa(whom, '은/는')} ${truth}` : `${did}다. ${truth}`]);
  }
  return deeds;
}

/** 밤에 나간 일을 하나에 한 줄씩. 하룻밤에 두 번 나간 사람의 둘째 일은 언제나 제 비밀 때문이다 */
export function outingLines({ outings }: NightRecord, nameOf: NameOf): string[] {
  const wentOut = (id: PlayerId) => outings.some(({ walk }) => walk.playerId === id);
  return outings.map(({ walk, seenBy }, index) => {
    const before = outings.slice(0, index).find((outing) => outing.walk.playerId === walk.playerId)?.walk;
    const place = before?.place === walk.place ? '처음과 같은 곳' : PLACE_NAMES[walk.place];
    const again = before ? '한 번 더 나와 ' : '';
    const trace = walk.leftTrace ? ' 흔적을 남겼다.' : '';
    const seen = seenBy ? ` ${wentOut(seenBy) ? '' : '잠을 설치던 '}${josa(nameOf(seenBy), '이/가')} 봤다.` : '';
    return `${josa(nameOf(walk.playerId), '은/는')} ${WALK_REASONS[walk.why]} ${again}${place}에 있었다.${trace}${seen}`;
  });
}
