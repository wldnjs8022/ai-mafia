// 토론에서 다음에 누가 말할지 정한다.

import { castMember } from '../content/index.ts';
import { calledAt } from './narrate.ts';
import { chance, pickWeighted } from './rng.ts';
import { living, TUNING } from './rules.ts';
import type { Cue, EventOf, GameState, PlayerId, PlayerState } from './types.ts';

type Turn = EventOf<'said'> | EventOf<'silent'> | EventOf<'confessed'>;

/** 오늘 토론에서 지나간 차례. 말, 침묵, 말없이 뒤집은 카드다. 변론과 소감은 뺀다 */
export function turnsToday({ log, day }: Pick<GameState, 'log' | 'day'>): Turn[] {
  return log.filter(
    (event): event is Turn =>
      event.day === day &&
      (event.type === 'said' || event.type === 'silent' || (event.type === 'confessed' && event.wordless)) &&
      event.kind === 'talk',
  );
}

/** 둘이서만 너무 오래 주고받고 있으면 그 두 사람 */
function hoggersOf(turns: readonly Turn[]): PlayerId[] {
  const recent = turns.slice(-TUNING.maxVolley).map((turn) => turn.playerId);
  const pair = [...new Set(recent)];
  return recent.length === TUNING.maxVolley && pair.length <= 2 ? pair : [];
}

/** 이 사람에게 한 말 가운데 아직 대답하지 못한 것 */
export function unansweredBy(id: PlayerId, turns: readonly Turn[]): EventOf<'said'>[] {
  const since = turns.findLastIndex((turn) => turn.playerId === id);
  return turns.slice(since + 1).filter((turn): turn is EventOf<'said'> => turn.type === 'said' && turn.toId === id);
}

/** 오늘 아침 혼자만 알게 된 것이 있는 사람은 입이 근질거린다 */
function hasNews(state: GameState, id: PlayerId): boolean {
  return state.log.some(
    (event) =>
      event.day === state.day &&
      ((event.type === 'sighting' && event.witnessId === id) ||
        (event.type === 'checked' && event.playerId === id)),
  );
}

/** 오늘 아직 입을 열지 못한 사람. 사람은 원할 때 끼어들 수 있으니 세지 않는다 */
export function stillQuiet(state: GameState): PlayerState[] {
  const spoken = new Set(turnsToday(state).map((turn) => turn.playerId));
  return living(state).filter((player) => !player.human && !spoken.has(player.id));
}

/**
 * 사람이 방금 한 말이나 말없이 뒤집은 카드. 어렵게 입을 연 것이니 남은 말이 없어도 누군가는 반드시 받는다.
 * 모른 척한 것은 대꾸를 바라지 않는다
 */
function openedByHuman(state: GameState): Exclude<Turn, EventOf<'silent'>> | null {
  const last = turnsToday(state).at(-1);
  if (!last || last.type === 'silent') return null;
  return living(state).some((player) => player.id === last.playerId && player.human) ? last : null;
}

/**
 * 토론을 닫는 말을 건네받은 사람. 둘이서만 오래 주고받던 사이여도 그 대답까지는 듣는다.
 * 대답이 또 다른 물음이어도 거기서 끝낸다. 그러지 않으면 투표가 오지 않는다
 */
function owesLastWord(state: GameState): PlayerState | null {
  const last = turnsToday(state).at(-1);
  if (last?.type !== 'said' || state.talk.cue?.why === 'reply') return null;
  return living(state).find((player) => player.id === last.toId) ?? null;
}

/** 다음에 말할 사람. 정해 둔 만큼 다 말했고 더 들을 대답도 없으면 null */
export function pickCue(state: GameState): Cue | null {
  const turns = turnsToday(state);
  const last = turns.at(-1);
  const left = state.talk.limit - state.talk.said;
  const everyone = living(state);
  const opened = openedByHuman(state);
  const called = opened?.type === 'said' ? everyone.find((player) => player.id === opened.toId) : undefined;
  const answering = called ?? (left > 0 ? null : owesLastWord(state));
  if (last && answering) return { playerId: answering.id, why: 'reply', fromId: last.playerId };
  if (left <= 0 && !opened) return null;
  const timesSpoken = (id: PlayerId) => turns.filter((turn) => turn.playerId === id).length;

  // 하루가 끝나기 전에 모두 한 번은 말하게 한다. 남은 차례가 빠듯하면 둘의 말싸움보다 이것이 먼저다
  const quiet = stillQuiet(state);
  const mustHear = quiet.length > 0 && quiet.length >= left;
  const hoggers = hoggersOf(turns);

  const askedId = last?.type === 'said' ? last.toId : null;
  const asked = everyone.find((player) => player.id === askedId && player.id !== last?.playerId);
  if (last && asked?.human) {
    // 사람만 계속 붙잡고 늘어지지 않는다
    const askedJustNow = turns.slice(-3, -1).some((turn) => turn.playerId === asked.id);
    if (!askedJustNow) return { playerId: asked.id, why: 'reply', fromId: last.playerId };
  } else if (last && asked && !hoggers.includes(asked.id) && (!mustHear || quiet.includes(asked))) {
    // 여러 번 말한 사람일수록 다른 사람에게 자리를 내준다. 다만 하루의 마지막 말은 대답이 가져간다
    const eager = TUNING.replyChance * TUNING.replyFade ** Math.max(0, timesSpoken(asked.id) - 1);
    if (left <= 1 || chance(state, eager)) return { playerId: asked.id, why: 'reply', fromId: last.playerId };
  }

  // 사람은 부르지 않는다. 말하고 싶으면 언제든 끼어들 수 있다
  const bots = everyone.filter((player) => !player.human);
  const others = bots.filter((player) => player.id !== last?.playerId);
  const outsiders = others.filter((player) => !hoggers.includes(player.id));
  const candidates = mustHear ? quiet : ([outsiders, others, bots].find((some) => some.length > 0) ?? []);
  if (candidates.length === 0) return null;

  // 모두에게 한 말이라도 그 안에서 이름이 나온 사람이 나서야 말이 이어진다
  const named = candidates.filter((player) => opened?.type === 'said' && calledAt(opened.text, player.name).length > 0);

  const chosen = pickWeighted(state, named.length > 0 ? named : candidates, (player) => {
    const talkative = castMember(player.id)?.talkative ?? 1;
    const news = hasNews(state, player.id) ? TUNING.news : 1;
    const awaited = unansweredBy(player.id, turns).length > 0 ? TUNING.awaited : 1;
    return (talkative * news * awaited) / (1 + 1.5 * timesSpoken(player.id));
  });

  // 사람이 누구를 짚어 한 말은 앞에서 그 사람에게 갔다. 여기까지 온 것은 모두에게 한 말이다
  if (opened?.type === 'said') return { playerId: chosen.id, why: 'reply', fromId: opened.playerId };
  const why = turns.length === 0 ? 'open' : timesSpoken(chosen.id) > 0 ? 'turn' : 'quiet';
  return { playerId: chosen.id, why, fromId: null };
}
