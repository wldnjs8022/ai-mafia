// 밤 화면이 쓰는 글과, 오늘 밤 누가 무엇을 했는지 찾는 일.

import { useEffect, useState } from 'react';
import { josa, ROLE_NAMES } from '../../content/words.ts';
import { nameIn, narrate } from '../../core/narrate.ts';
import { isLockedNight } from '../../core/rules.ts';
import type { EventOf, GameView, PlayerId, Role } from '../../core/types.ts';
import type { Snapshot } from '../session.ts';

export type Errand = EventOf<'whisper'> | EventOf<'moved'>;
/** 밤에 할 일이 있는 역할 */
export type Worker = Exclude<Role, 'citizen'>;

const QUESTIONS: Record<Worker, string> = {
  mafia: '오늘 밤, 누구의 방을 찾아갈까요?',
  police: '오늘 밤, 누구를 조사할까요?',
  doctor: '오늘 밤, 누구를 지킬까요?',
};

/** 모두 방문을 잠근 밤의 마피아는 열쇠를 훔치고 다음에 찾아갈 사람만 정해 둔다 */
export function questionFor(role: Worker, view: GameView): string {
  return role === 'mafia' && isLockedNight(view) ? '열쇠가 생기면 누구부터 찾아갈까요?' : QUESTIONS[role];
}

/** 화면을 읽어 주는 프로그램에 알릴 밤의 일과 아침의 첫 소식. 그 밖의 낮에는 종이가 알리므로 비운다 */
export function nightCall({ scene, view, ask, now, seeAll }: Snapshot): string {
  if (now?.type === 'opening') return '첫날 아침. 산장 주인이 숨진 채 발견됐다.';
  if (scene === 'day' && now?.type === 'morning') {
    const what = now.locked ? '여벌 열쇠 꾸러미가 사라졌다' : now.victimId ? `밤사이 ${josa(nameIn(view)(now.victimId), '이/가')} 숨졌다` : '아무도 죽지 않았다';
    return `${now.day}일째 아침. ${what}.`;
  }
  if (scene !== 'night') return '';
  if (seeAll && (now?.type === 'whisper' || now?.type === 'moved')) return narrate(now, nameIn(view));
  const role = view.players.find((player) => player.id === view.meId)?.role;
  const question = ask && role && role !== 'citizen' ? ` ${questionFor(role, view)}` : '';
  return `${view.day}일째 밤.${question}`;
}

export function errandsTonight(view: GameView): Errand[] {
  return view.log.filter(
    (event): event is Errand => event.day === view.day && (event.type === 'whisper' || event.type === 'moved'),
  );
}

/** 의사가 어젯밤 지킨 사람. 이틀 연달아 지킬 수는 없다 */
export function guardedLastNight(view: GameView): PlayerId | null {
  const last = view.log.findLast(
    (event) => event.type === 'moved' && event.action === 'protect' && event.day === view.day - 1,
  );
  return last?.type === 'moved' ? last.targetId : null;
}

/** 이미 조사한 사람과 그 결과 */
export function checkedSoFar(view: GameView): Map<PlayerId, boolean> {
  return new Map(view.log.flatMap((event) => (event.type === 'checked' ? [[event.targetId, event.mafia]] : [])));
}

/** 밤을 맞기 전에 알아 둘 일 한 줄. 방문을 잠근 밤이면 그것부터, 아니면 오늘 낮에 있었던 일 */
export function recapOf(view: GameView): string | null {
  if (isLockedNight(view)) return '모두 방문을 걸어 잠갔다. 오늘 밤에는 아무도 해칠 수 없다.';
  const nameOf = nameIn(view);
  const today = view.log.filter((event) => event.day === view.day);
  const died = today.findLast((event) => event.type === 'died');
  if (died?.type === 'died' && died.cause === 'executed') {
    return `오늘 낮, ${josa(nameOf(died.playerId), '을/를')} 처형했다. 정체는 ${josa(ROLE_NAMES[died.role], '이었다/였다')}.`;
  }
  const judged = today.findLast((event) => event.type === 'judged');
  if (judged?.type === 'judged') {
    return `오늘 낮, ${josa(nameOf(judged.nomineeId), '이/가')} 처형될 뻔했지만 살아남았다.`;
  }
  return today.some((event) => event.type === 'nominated') ? '오늘 낮에는 아무도 처형하지 못했다.' : null;
}

// 장소도 사람도 짚지 않는다. 짚으면 아침에 나올 흔적의 단서로 읽힌다
const MURMURS = [
  '눈은 그칠 생각이 없다.',
  '누군가 숨을 죽이고 문고리를 돌린다.',
  '마룻장이 한 번 울고, 다시 조용해졌다.',
  '불이 켜졌다가 금세 꺼졌다.',
  '바람 소리인지 발소리인지 알 수 없다.',
  '모두 잠든 척을 참 잘한다.',
  '시계가 세 시를 친다. 아무도 세지 않았다.',
  '문이 닫히는 소리가 유난히 조심스럽다.',
  '이불 속에서 누군가 눈을 뜨고 있다.',
  '새 눈이 발자국을 천천히 지운다.',
  '코 고는 소리가 뚝 그쳤다.',
  '아침까지는 아직 멀었다.',
] as const;

const MURMUR_MS = 6000;

/** 천천히 바뀌는 밤의 글. AI가 오래 고르는 동안에도 밤이 흐르는 것처럼 보이게 한다 */
export function useMurmur(day: number, paused: boolean): string {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setTurn((now) => now + 1), MURMUR_MS);
    return () => clearInterval(id);
  }, [paused]);
  return MURMURS[((day - 1) * 5 + turn) % MURMURS.length]!;
}
