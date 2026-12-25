import { CAST } from '../src/content/index.ts';
import { applyAnswers, createGame, pendingRequests } from '../src/core/game.ts';
import { chance, pick, seedToNumber, type HasRng } from '../src/core/rng.ts';
import {
  EMOTIONS,
  type Answer,
  type EventOf,
  type EventType,
  type GameConfig,
  type GameState,
  type PlayerId,
  type Request,
  type Role,
  type Utterance,
} from '../src/core/types.ts';

export const castIds = CAST.map((member) => member.id);

export function newGame(options: Partial<GameConfig> & { seed?: string; ai?: number } = {}): GameState {
  const { ai = 6, ...config } = options;
  return createGame({
    seed: 'test',
    cast: castIds.slice(0, ai),
    humanName: null,
    talk: 'normal',
    ...config,
  });
}

export function say(text: string, more: Partial<Utterance> = {}): Utterance {
  return { text, gesture: '', emotion: 'calm', toId: null, confess: false, ...more };
}

export function idOf(state: GameState, role: Role, nth = 0): PlayerId {
  const player = state.players.filter((one) => one.role === role)[nth];
  if (!player) throw new Error(`${role} ${nth}번이 없다`);
  return player.id;
}

export function eventsOf<T extends EventType>(state: GameState, type: T): EventOf<T>[] {
  return state.log.filter((event): event is EventOf<T> => event.type === type);
}

/** 테스트가 정하지 않은 결정에 쓰는 무난한 답. 아무도 의심하지 않고 첫 번째를 고른다 */
export function plainAnswer(request: Request): Answer {
  const { playerId } = request;
  switch (request.kind) {
    case 'speak':
    case 'defend':
    case 'epilogue':
      return { kind: request.kind, playerId, utterance: say('음.') };
    case 'nominate':
      return { kind: 'nominate', playerId, targetId: null, line: '' };
    case 'judge':
      return { kind: 'judge', playerId, guilty: false, line: '' };
    case 'kill':
      return { kind: 'kill', playerId, targetId: request.options[0]!, text: '쉿.' };
    case 'check':
    case 'protect':
      return { kind: request.kind, playerId, targetId: request.options[0]! };
  }
}

export type Choose = (request: Request, state: GameState) => Answer | undefined;

/** 한 걸음 나아간다. choose가 답하지 않은 것은 무난하게 채운다 */
export function step(state: GameState, choose: Choose = () => undefined): GameState {
  if (state.log.length > 2000) throw new Error('판이 끝나지 않는다');
  return applyAnswers(
    state,
    pendingRequests(state).map((request) => choose(request, state) ?? plainAnswer(request)),
  );
}

export function advanceTo(state: GameState, phase: GameState['phase'], choose?: Choose): GameState {
  for (let i = 0; i < 500; i += 1) {
    if (state.phase === phase) return state;
    if (state.phase === 'over') break;
    state = step(state, choose);
  }
  throw new Error(`${phase}에 이르지 못했다 (지금 ${state.phase})`);
}

/** 사람마다 다른 표식을 속마음에 심어 둔다. 남의 시야에서 이 표식이 보이면 새는 것이다 */
export const mark = (id: PlayerId) => `<<속마음:${id}>>`;

export function randomChooser(seed: string): Choose {
  const rng: HasRng = { rng: seedToNumber(`chooser:${seed}`) };
  return (request, state) => {
    const { playerId } = request;
    const everyone = state.players.map((player) => player.id);
    const inner = {
      aside: mark(playerId),
      lie: chance(rng, 0.3) ? mark(playerId) : null,
      suspicion: Object.fromEntries(everyone.map((id) => [id, Math.floor(rng.rng & 63)])),
    };
    switch (request.kind) {
      case 'speak':
      case 'defend':
      case 'epilogue':
        return {
          kind: request.kind,
          playerId,
          utterance: {
            text: chance(rng, 0.07) ? '' : `말 ${playerId}`,
            gesture: chance(rng, 0.3) ? '고개를 저으며' : '',
            emotion: pick(rng, EMOTIONS),
            toId: chance(rng, 0.6) ? pick(rng, everyone) : null,
            confess: chance(rng, 0.05),
          },
          inner,
        };
      case 'nominate':
        return {
          kind: 'nominate',
          playerId,
          targetId: chance(rng, 0.15) ? null : pick(rng, request.options),
          line: '',
          inner,
        };
      case 'judge':
        return { kind: 'judge', playerId, guilty: chance(rng, 0.55), line: '', inner };
      case 'kill':
        return { kind: 'kill', playerId, targetId: pick(rng, request.options), text: `귓속말 ${mark(playerId)}`, inner };
      case 'check':
      case 'protect':
        return { kind: request.kind, playerId, targetId: pick(rng, request.options), inner };
    }
  };
}
