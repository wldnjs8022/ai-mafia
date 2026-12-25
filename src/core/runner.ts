// 상태 기계를 실제로 굴린다. AI에게 묻고, 사람에게 묻고, 화면이 다 보여 줄 때까지 기다린다.
//
// 한 장면을 보여 주는 동안 다음 결정을 미리 받아 둔다. 그래서 거의 끊기지 않고,
// 보는 사람이 멈추면 한 걸음만 앞서 있다가 함께 멈춘다.

import type { Mind } from '../minds/mind.ts';
import { applyAnswers, canInterject, interject, pendingRequests, skipEpilogue, skipToVote } from './game.ts';
import { HUMAN_ID, type Answer, type GameEvent, type GameState, type PlayerId, type Request, type Utterance } from './types.ts';
import { viewFor } from './view.ts';

/** AI를 부르지 못했을 때 어떻게 할지. script는 남은 판을 대본으로 잇는다 */
export type TroubleChoice = 'retry' | 'script';

export interface RunnerPorts {
  mindOf(playerId: PlayerId): Mind;
  /** AI 대신 말해 줄 대본 */
  standIn: Mind;
  /** 새로 일어난 일을 보여 준다. 다 보여 주면 끝난다 */
  present(events: GameEvent[]): Promise<void>;
  /** 다음으로 넘어가도 될 때 끝난다. 사람이 글을 쓰는 중이거나 잠깐 멈춰 뒀으면 기다린다 */
  whenFree(): Promise<void>;
  /** 앞 장면을 다 보여 준 뒤에만 부른다. signal이 꺼지면 묻기를 거둔다 */
  askHuman(request: Request, signal: AbortSignal): Promise<Answer>;
  /** 로그인, 한도, 연결 문제. 답이 하나 어긋난 것쯤은 묻지 않고 대본이 대신한다 */
  onTrouble(error: unknown): Promise<TroubleChoice>;
  /** 상태가 바뀌었거나 기다리는 사람이 달라졌다 */
  onChange(state: GameState, waitingFor: PlayerId[]): void;
}

interface Command {
  fits(state: GameState): boolean;
  apply(state: GameState): GameState;
  /** 끼어들어 하려는 말 */
  utterance?: Utterance;
}

/** 시켰지만 장면을 다 보여 주지 않아 아직 따르지 못한 것 */
export interface Waiting {
  says: Utterance[];
  /** 투표로 넘어가기로 했는지 */
  vote: boolean;
}

/** 그 차례만 넘기면 되는 오류인지 */
function isPassing(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'refused' || code === 'bad_reply';
}

export class GameRunner {
  #state: GameState;
  readonly #ports: RunnerPorts;
  #commands: Command[] = [];
  #wake: (() => void) | null = null;
  #turn: AbortController | null = null;
  #stopped = false;
  #scripted = false;
  #trouble: Promise<TroubleChoice> | null = null;

  constructor(state: GameState, ports: RunnerPorts) {
    this.#state = state;
    this.#ports = ports;
  }

  get state(): GameState {
    return this.#state;
  }

  get waiting(): Waiting {
    return {
      says: this.#commands.flatMap(({ utterance }) => utterance ?? []),
      vote: this.#commands.some(({ apply }) => apply === skipToVote),
    };
  }

  /** 끝까지 굴린다. shown은 이미 보여 준 사건의 수. 이어 하면 저장해 둔 seen을 준다 */
  async run(shown = 0): Promise<void> {
    while (!this.#stopped) {
      const fresh = this.#state.log.slice(shown);
      shown = this.#state.log.length;

      const requests = pendingRequests(this.#state);
      const turn = new AbortController();
      this.#turn = turn;
      const presented = this.#ports.present(fresh);
      const answers = this.#collect(requests, presented, turn.signal);
      answers.catch(() => {}); // 끼어들기로 버려질 수 있다. 쓸 때는 아래에서 다시 기다린다

      await this.#orStopped(presented);
      if (this.#stopped || requests.length === 0) break;

      // 사람 혼자 답하는 차례면 멈춰 둔 동안에도 바로 따른다. 들고 있으면 뒤이어 시킨 것에 밀려 그 답이 사라진다
      const alone = requests.every(({ playerId }) => playerId === HUMAN_ID);
      const settled = alone ? answers : answers.then(() => this.#ports.whenFree());
      const ordered = await this.#orderedBefore(settled, turn.signal);
      if (this.#stopped) break;
      if (ordered) this.#obey();
      else this.#state = applyAnswers(this.#state, await answers);
    }
    this.#turn?.abort();
    if (!this.#stopped) this.#ports.onChange(this.#state, []);
  }

  /** 사람이 차례가 아닌데 끼어든다 */
  interject(playerId: PlayerId, utterance: Utterance): void {
    this.#order({
      fits: (state) => canInterject(state, playerId),
      apply: (state) => interject(state, playerId, utterance),
      utterance,
    });
  }

  skipToVote(): void {
    this.#order({ fits: (state) => state.phase === 'discussion', apply: skipToVote });
  }

  /** 투표로 넘어가기로 한 것을 아직 따르지 않았으면 무른다 */
  keepTalking(): void {
    this.#commands = this.#commands.filter(({ apply }) => apply !== skipToVote);
  }

  skipEpilogue(): void {
    this.#order({ fits: (state) => state.phase === 'epilogue', apply: skipEpilogue });
  }

  stop(): void {
    this.#stopped = true;
    this.#turn?.abort();
    this.#wake?.();
  }

  #order(command: Command): void {
    if (!command.fits(this.#state)) return;
    this.#commands.push(command);
    // 이 걸음의 답은 이제 쓰지 않는다. 장면이 끝나기를 기다렸다 거두면 곧 사라질 물음이 사람에게 스쳐 보인다
    this.#turn?.abort();
    this.#wake?.();
  }

  /** 답을 따를 때가 되기 전에 지시가 왔는지. 왔다가 무른 때에도 그 답은 이미 버렸으니 다시 물어야 한다 */
  async #orderedBefore(settled: Promise<unknown>, signal: AbortSignal): Promise<boolean> {
    let ready = false;
    const done = settled.then(() => {
      ready = true;
    });
    done.catch(() => {});
    while (!this.#stopped && !signal.aborted && !ready) await Promise.race([done, this.#nextWake()]);
    return signal.aborted;
  }

  /** 밀린 지시를 한꺼번에 따른다. 하나씩 하면 그사이의 걸음이 사람에게도 AI에게도 헛되이 묻는다 */
  #obey(): void {
    for (const command of this.#commands.splice(0)) {
      if (command.fits(this.#state)) this.#state = command.apply(this.#state);
    }
  }

  #nextWake(): Promise<void> {
    return new Promise((resolve) => {
      this.#wake = () => {
        this.#wake = null;
        resolve();
      };
    });
  }

  async #orStopped(work: Promise<void>): Promise<void> {
    let finished = false;
    const done = work.then(() => {
      finished = true;
    });
    while (!finished && !this.#stopped) await Promise.race([done, this.#nextWake()]);
  }

  async #collect(requests: readonly Request[], presented: Promise<void>, signal: AbortSignal): Promise<Answer[]> {
    const waiting = new Set(requests.map((request) => request.playerId));
    this.#ports.onChange(this.#state, [...waiting]);
    return Promise.all(
      requests.map(async (request) => {
        const answer = await this.#decide(request, presented, signal);
        waiting.delete(request.playerId);
        if (!signal.aborted) this.#ports.onChange(this.#state, [...waiting]);
        return answer;
      }),
    );
  }

  async #decide(request: Request, presented: Promise<void>, signal: AbortSignal): Promise<Answer> {
    const view = viewFor(this.#state, { as: 'player', id: request.playerId });
    const player = this.#state.players.find((one) => one.id === request.playerId);
    if (player?.human) {
      await presented;
      signal.throwIfAborted();
      return this.#ports.askHuman(request, signal);
    }

    while (!this.#scripted) {
      try {
        return await this.#ports.mindOf(request.playerId).decide(request, view, signal);
      } catch (error) {
        signal.throwIfAborted();
        // 여럿이 답하는 때에는 대본으로 잇기로 한 뒤에도 먼저 물어 둔 것이 하나씩 실패해 온다
        if (isPassing(error) || this.#scripted) break;
        if ((await this.#askTrouble(error)) === 'script') this.#scripted = true;
        signal.throwIfAborted();
      }
    }
    return { ...(await this.#ports.standIn.decide(request, view, signal)), standIn: true };
  }

  /** 여럿이 한꺼번에 실패해도 한 번만 묻는다 */
  #askTrouble(error: unknown): Promise<TroubleChoice> {
    this.#trouble ??= this.#ports.onTrouble(error).finally(() => {
      this.#trouble = null;
    });
    return this.#trouble;
  }
}
