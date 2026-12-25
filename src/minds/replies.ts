// AI가 돌려준 값을 게임이 쓰는 답으로 바꾼다. 조금 어긋난 것은 고쳐 쓰고, 못 쓸 것은 던진다.

import { cleanText, MAX_LINE } from '../core/game.ts';
import { calledAt, guessAddressee, NAMELESS } from '../core/narrate.ts';
import {
  EMOTIONS,
  type Answer,
  type Emotion,
  type GameView,
  type Inner,
  type PlayerId,
  type Request,
  type Utterance,
  type ViewPlayer,
} from '../core/types.ts';
import { LlmError } from '../llm/llm.ts';

type Raw = Record<string, unknown>;
type Named = Pick<ViewPlayer, 'id' | 'name'>;

const MAX_ASIDE = 200;

function bad(message: string): LlmError {
  return new LlmError('bad_reply', message);
}

function asText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? cleanText(value, maxLength) : '';
}

/** 이름을 비운 사람을 부르는 말. '손님들'이나 '손님 한도윤'은 아니다 */
const GUEST = /^(?:(?:[그이저]|저기|이름.{0,6}) )?손님$/;

/** "강두칠 씨", "두칠"처럼 적어도 알아듣는다. 둘 이상에 걸리면 모르는 것으로 친다 */
export function resolveName(raw: unknown, players: readonly Named[]): PlayerId | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return null;
  const only = (matches: readonly Named[]) => (matches.length === 1 ? matches[0]!.id : null);
  return (
    only(players.filter((player) => player.name === text)) ??
    only(players.filter((player) => text.includes(player.name))) ??
    only(players.filter((player) => calledAt(text, player.name).length > 0)) ??
    only(players.filter((player) => player.name === NAMELESS && GUEST.test(text)))
  );
}

/** 이름표, 바깥 따옴표, 괄호 지문이 말에 섞여 오면 떼어 낸다 */
function splitSpeech(raw: string, myName: string): { text: string; gesture: string } {
  let text = raw.trim();
  if (text.startsWith(`${myName}:`)) text = text.slice(myName.length + 1).trim();
  const staged = /^[(（]([^()（）]{1,40})[)）]\s*/.exec(text);
  if (staged) text = text.slice(staged[0].length);
  const quoted = /^["“「]([^"“”「」]*)["”」]$/.exec(text);
  if (quoted) text = quoted[1]!;
  return { text: text.trim(), gesture: staged?.[1]?.trim() ?? '' };
}

/** 이름 대신 "모두에게"라고 적거나 비워 두면 모두에게 한 말이다. 그 밖에 모르는 이름이면 말 속에서 짐작한다 */
const TO_ALL = /^(모두|다들|전체|null|없음|$)/;

function readUtterance(raw: Raw, view: GameView, meId: PlayerId, anyone: boolean): Utterance {
  const me = view.players.find((player) => player.id === meId);
  const { text, gesture } = splitSpeech(asText(raw.text, MAX_LINE), me?.name ?? '');
  if (!text) throw bad('할 말이 비어 있다');
  const listeners = view.players.filter((player) => player.id !== meId && (anyone || player.alive));
  const to = typeof raw.to === 'string' ? raw.to.trim() : '';
  return {
    text,
    gesture: asText(raw.gesture, 40).replace(/^[(（]|[)）.]$/g, '') || gesture,
    emotion: EMOTIONS.includes(raw.emotion as Emotion) ? (raw.emotion as Emotion) : 'calm',
    toId: resolveName(to, listeners) ?? (TO_ALL.test(to) ? null : guessAddressee(text, meId, view.players)),
    confess: raw.confess === true,
  };
}

function readSuspicion(raw: unknown, view: GameView, meId: PlayerId): Inner['suspicion'] {
  if (!Array.isArray(raw)) return {};
  const others = view.players.filter((player) => player.id !== meId && player.alive);
  const result: Inner['suspicion'] = {};
  for (const item of raw as Raw[]) {
    const id = resolveName(item?.name, others);
    const level = Number(item?.level);
    if (id && Number.isFinite(level)) result[id] = Math.round(Math.min(100, Math.max(0, level)));
  }
  return result;
}

const NO_LIE = /^(-|n\/?a|null|none|없음|없다|(거짓(말)?(은|이)?|해당) ?없(음|다|어요|습니다))\.?$/i;

function readInner(raw: Raw, view: GameView, meId: PlayerId): Inner {
  const lie = asText(raw.lie, MAX_ASIDE);
  return {
    aside: asText(raw.aside, MAX_ASIDE).replace(/^["“(]([^"“”()]*)["”)]$/, '$1'),
    lie: lie && !NO_LIE.test(lie) ? lie : null,
    suspicion: readSuspicion(raw.suspicion, view, meId),
  };
}

export function readReply(request: Request, view: GameView, value: unknown): Answer {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw bad('JSON 객체가 아니다');
  const raw = value as Raw;
  const { playerId } = request;
  const inner = readInner(raw, view, playerId);
  const choose = (options: readonly PlayerId[]): PlayerId => {
    const id = resolveName(
      raw.target,
      view.players.filter((player) => options.includes(player.id)),
    );
    if (!id) throw bad(`고를 수 없는 사람: ${String(raw.target)}`);
    return id;
  };

  switch (request.kind) {
    case 'speak':
    case 'defend':
      return { kind: request.kind, playerId, utterance: readUtterance(raw, view, playerId, false), inner };
    case 'epilogue':
      return { kind: 'epilogue', playerId, utterance: readUtterance(raw, view, playerId, true) };
    case 'nominate': {
      const abstain = raw.target === null || (typeof raw.target === 'string' && /^(null|기권)?$/.test(raw.target.trim()));
      const targetId = abstain ? null : choose(request.options);
      return { kind: 'nominate', playerId, targetId, line: asText(raw.line, 80), inner };
    }
    case 'judge':
      if (typeof raw.guilty !== 'boolean') throw bad('찬반이 없다');
      return { kind: 'judge', playerId, guilty: raw.guilty, line: asText(raw.line, 80), inner };
    case 'kill':
      return { kind: 'kill', playerId, targetId: choose(request.options), text: asText(raw.text, MAX_LINE), inner };
    case 'check':
    case 'protect':
      return { kind: request.kind, playerId, targetId: choose(request.options), inner };
  }
}
