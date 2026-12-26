// 사건을 글로 옮긴다. AI에게 주는 기록, 화면의 기록, 복사하는 대본이 함께 쓴다.

import { secretPlace, secretTitle } from '../content/index.ts';
import { josa, PLACE_NAMES, ROLE_NAMES, TEAM_NAMES, WALK_REASONS } from '../content/words.ts';
import { locksFirstNight } from './rules.ts';
import type { GameEvent, GameView, PlayerId, Role, Secret } from './types.ts';

export type NameOf = (id: PlayerId) => string;

export function nameIn(view: Pick<GameView, 'players'>): NameOf {
  const names = new Map(view.players.map((player) => [player.id, player.name]));
  return (id) => names.get(id) ?? id;
}

/** "마피아 2명, 경찰 1명, …" 없는 역할은 뺀다 */
export function describeCounts(counts: Record<Role, number>): string {
  return (Object.keys(ROLE_NAMES) as Role[])
    .filter((role) => counts[role] > 0)
    .map((role) => `${ROLE_NAMES[role]} ${counts[role]}명`)
    .join(', ');
}

/** 하루 중 언제 일어난 일인지 */
export function momentOf(event: GameEvent): string {
  switch (event.type) {
    case 'opening':
    case 'dealt':
    case 'morning':
    case 'brink':
    case 'trace':
    case 'walked':
    case 'sighting':
    case 'checked':
      return '아침';
    case 'said':
    case 'silent':
    case 'confessed':
      return event.kind === 'talk' ? '토론' : event.kind === 'defense' ? '변론' : '뒷이야기';
    case 'nominated':
      return '투표';
    case 'judged':
      return '찬반';
    case 'died':
      return event.cause === 'executed' ? '찬반' : '아침';
    case 'nightfall':
    case 'whisper':
    case 'moved':
      return '밤';
    case 'ended':
      return '끝';
  }
}

/** 대사를 따옴표로 감싼다. 안쪽 따옴표는 바꿔서 남의 대사를 흉내 내지 못하게 한다 */
export function quote(text: string): string {
  return `"${text.replace(/["“”]/g, "'")}"`;
}

/** 앞면이 드러난 비밀 카드. 밤에 가는 곳까지 보인다 */
export function describeCard(secret: Secret, nameOf: NameOf): string {
  return `"${secretTitle(secret, nameOf)}" (밤에 가는 곳: ${secretPlace(secret)})`;
}

/** 밤에 찾아간 사람을 '을/를'까지 붙여 적는다. 의사는 자신을 지키기도 한다 */
export function whomOf({ playerId, targetId }: { playerId: PlayerId; targetId: PlayerId }, nameOf: NameOf): string {
  return playerId === targetId ? '자신을' : josa(nameOf(targetId), '을/를');
}

/** 한 사건을 한 줄로. 속마음은 넣지 않는다 */
export function narrate(event: GameEvent, nameOf: NameOf): string {
  switch (event.type) {
    case 'opening': {
      const guests = Object.values(event.counts).reduce((sum, count) => sum + count, 0);
      return `산장 주인이 자기 방에서 숨진 채 발견됐다. 밤사이 폭설로 길과 전화가 끊겨 아무도 나갈 수 없다. 남은 손님은 ${describeCounts(event.counts)}이다.${
        locksFirstNight(guests) ? ' 오늘 밤은 모두 방문을 걸어 잠그기로 했다.' : ''
      }`;
    }
    case 'dealt':
      return `${nameOf(event.playerId)}의 역할은 ${ROLE_NAMES[event.role]}. 비밀: ${secretTitle(event.secret, nameOf)}`;
    case 'morning':
      if (event.locked) {
        return '모두 방문을 걸어 잠가 밤사이 아무도 죽지 않았다. 그런데 주인 방에 걸려 있던 여벌 열쇠 꾸러미가 사라졌다. 오늘 밤부터는 문을 잠가도 소용없다.';
      }
      return event.victimId
        ? `밤사이 ${josa(nameOf(event.victimId), '이/가')} 숨졌다.`
        : '밤사이 누군가 습격당했지만 의사가 살려 냈다. 아무도 죽지 않았다.';
    case 'brink':
      return '오늘 아무도 처형하지 못하면 밤사이 마피아가 이길 수 있다.';
    case 'trace':
      return `흔적(${PLACE_NAMES[event.place]}): ${event.text}`;
    case 'walked':
      return `${josa(nameOf(event.playerId), '은/는')} 밤에 ${WALK_REASONS[event.why]} ${PLACE_NAMES[event.place]}에 있었다.`;
    case 'sighting':
      return `${josa(nameOf(event.witnessId), '이/가')} 밤에 ${PLACE_NAMES[event.place]} 쪽에서 ${josa(nameOf(event.seenId), '을/를')} 봤다.`;
    case 'checked':
      return `${josa(nameOf(event.playerId), '이/가')} 알아낸 것: ${josa(nameOf(event.targetId), '은/는')} 마피아${event.mafia ? '다' : '가 아니다'}.`;
    case 'said': {
      const target = event.toId ? ` → ${nameOf(event.toId)}` : '';
      const gesture = event.gesture ? ` (${event.gesture})` : '';
      return `${nameOf(event.playerId)}${target}${gesture}: ${quote(event.text)}`;
    }
    case 'silent':
      // 변론은 누가 물어서 하는 말이 아니다
      return `${josa(nameOf(event.playerId), '은/는')} ${event.kind === 'defense' ? '아무 말도 하지' : '대답하지'} 않았다.`;
    case 'confessed':
      return `${josa(nameOf(event.playerId), '이/가')} 비밀 카드를 뒤집었다. 진짜 카드다: ${describeCard(event.secret, nameOf)}`;
    case 'nominated': {
      const ballots = event.ballots.map(({ playerId, targetId, line }) => {
        const choice = targetId ? nameOf(targetId) : '기권';
        return `${nameOf(playerId)}→${choice}${line ? `(${quote(line)})` : ''}`;
      });
      const result = event.nomineeId
        ? `${josa(nameOf(event.nomineeId), '이/가')} 지목됐다.`
        : event.tiedIds.length > 0
          ? `${event.tiedIds.map(nameOf).join(', ')} 동점. 아무도 지목되지 않았다.`
          : '표가 모이지 않아 아무도 지목되지 않았다.';
      return `${ballots.join(', ')}. ${result}`;
    }
    case 'judged': {
      const side = (guilty: boolean) =>
        event.judgements
          .filter((judgement) => judgement.guilty === guilty)
          .map(({ playerId, line }) => `${nameOf(playerId)}${line ? `(${quote(line)})` : ''}`)
          .join(', ') || '없음';
      return `${nameOf(event.nomineeId)} 처형 찬성: ${side(true)} / 반대: ${side(false)}. ${event.executed ? '처형됐다.' : '살아남았다.'}`;
    }
    case 'died':
      return `${nameOf(event.playerId)}의 정체는 ${josa(ROLE_NAMES[event.role], '이었다/였다')}. 숨기던 비밀: ${describeCard(event.secret, nameOf)}`;
    case 'nightfall':
      return event.locked ? '밤이 됐다. 모두 방문을 걸어 잠갔다. 오늘 밤에는 아무도 해칠 수 없다.' : '밤이 됐다.';
    case 'whisper':
      if (!event.text) return `${josa(nameOf(event.playerId), '이/가')} 말없이 ${josa(nameOf(event.targetId), '을/를')} 가리켰다.`;
      return `${nameOf(event.playerId)}의 ${event.to.length > 1 ? '귓속말' : '혼잣말'}(${josa(nameOf(event.targetId), '을/를')} 노린다): ${quote(event.text)}`;
    case 'moved':
      return `${josa(nameOf(event.playerId), '이/가')} ${whomOf(event, nameOf)} ${event.action === 'check' ? '조사했다' : '지켰다'}.`;
    case 'ended':
      return `${TEAM_NAMES[event.winner]} 편이 이겼다.`;
  }
}

/** 이름을 비운 사람을 AI에게 이르는 이름. 화면에서처럼 '나'라고 하면 "내가 카드를 뒤집었다"를 제 이야기로 읽는다 */
export const NAMELESS = '이름 모를 손님';

/** 성을 뺀 이름. 오복자 → 복자. 성이 두 글자일지도 모르는 긴 이름은 그대로 둔다 */
export function given(name: string): string {
  return name.length === 3 ? name.slice(1) : name;
}

/** "하늘에 맹세코", "하늘이 두 쪽 나도"의 하늘은 서하늘이 아니다 */
const OATH = /^(에서|에 (맹세|대고)|이 ?(두 ?쪽|무너)|을 우러)/;

/**
 * 글에서 이 이름을 부른 자리들. 성을 뺀 이름도 알아듣는다.
 * '나'처럼 한 글자인 이름은 "나 씨"라고 불러야 이름으로 친다. "나는 안 갔어"의 '나'는 그 사람이 아니다
 */
export function calledAt(text: string, name: string): number[] {
  const word = given(name);
  const spots: number[] = [];
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + word.length)) spots.push(at);
  if (word.length > 1) return spots.filter((at) => !OATH.test(text.slice(at + word.length)));
  return spots.filter((at) => /^[\s,"'(]?$/.test(text.charAt(at - 1)) && /^ ?(?:씨|님)/.test(text.slice(at + 1)));
}

/** 그 자리에서 말을 듣는 사람들 */
type Listeners = readonly { id: PlayerId; name: string; alive: boolean }[];

/**
 * 맨 앞에서 불러 세운 사람. "세라 씨, 만석 씨는 어때요?", "세라 씨 만석 씨 믿어요?", "세라 씨는 왜 만석 씨를 의심해요?"
 * 누가 나에게 물은 참이면(asked) "세라 씨는 좀 수상하지 않아요?"처럼 이름부터 대는 대답이 많다.
 * 그때는 "세라 씨,"라고 불러야 그 사람에게 하는 말로 친다
 */
export function hailedIn(text: string, meId: PlayerId, players: Listeners, asked = false): PlayerId | null {
  const hailed = players.find(({ id, name, alive }) => {
    if (id === meId || !alive) return false;
    const [first] = calledAt(text, name);
    if (first === undefined || first > 3) return false;
    const rest = text.slice(first + given(name).length);
    if (asked) return /^ ?[씨님],/.test(rest);
    const beside = players.some((other) => calledAt(rest, other.name).some((at) => /^ ?[씨님]? \S?$/.test(rest.slice(0, at))));
    return beside || /^ ?[씨님]?(,|[은는] [^.!?]*\?\s*$)/.test(rest);
  });
  return hailed?.id ?? null;
}

/** 누구에게 한 말인지 글에서 짐작한다. 맨 앞에서 부르거나 물은 사람이 있으면 그 사람, 없으면 가장 뒤에 부른 이름이다 */
export function guessAddressee(text: string, meId: PlayerId, players: Listeners): PlayerId | null {
  let found: { id: PlayerId; at: number } | null = null;
  for (const { id, name, alive } of players) {
    const last = id === meId || !alive ? undefined : calledAt(text, name).at(-1);
    if (last !== undefined && (!found || last > found.at)) found = { id, at: last };
  }
  return hailedIn(text, meId, players) ?? found?.id ?? null;
}
