// 게임 한 판과 화면 사이. 러너가 만든 사건을 읽을 속도에 맞춰 하나씩 무대에 올리고,
// 사람의 말과 선택을 러너에게 넘긴다. 화면은 snapshot()에 있는 것만 그린다.

import { claimAt } from '../core/claims.ts';
import { canInterject } from '../core/game.ts';
import { canConfess } from '../core/rules.ts';
import { GameRunner, type TroubleChoice, type Waiting } from '../core/runner.ts';
import {
  HUMAN_ID,
  type Answer,
  type Ballot,
  type EventOf,
  type GameEvent,
  type GameState,
  type GameView,
  type Judgement,
  type Phase,
  type PlayerId,
  type Request,
  type Viewer,
} from '../core/types.ts';
import { guessAddressee } from '../core/narrate.ts';
import { turnsToday } from '../core/speaker.ts';
import { rewind, viewFor } from '../core/view.ts';
import { LlmError, type LlmTrouble } from '../llm/llm.ts';
import type { Mind } from '../minds/mind.ts';
import { dwell, perBallot, type Speed } from './pace.ts';

export type Scene = 'day' | 'night' | 'result';

export interface Trouble {
  code: LlmTrouble;
  message: string;
}

export interface Snapshot {
  /** 지금까지 무대에 올린 일만 담긴 시야. 아직 보여 주지 않은 죽음은 여기에도 없다 */
  view: GameView;
  scene: Scene;
  /** 보여 주는 장면에 맞춘 단계. 토론, 투표, 변론, 찬반 */
  phase: Phase;
  /** 지금 무대에 올라 있는 사건 */
  now: GameEvent | null;
  /** 개표 장면에서 지금까지 뒤집힌 표의 수 */
  revealed: number;
  /** 표를 여는 중인지. 마지막 표까지 읽을 틈을 준 뒤에 꺼진다. 그전에는 결과를 어디에도 적지 않는다 */
  counting: boolean;
  /** 장면이 끝났는데 아직 답을 고르는 사람들 */
  thinking: PlayerId[];
  /** 사람이 지금 답해야 하는 것. 앞 장면을 다 본 뒤에만 온다 */
  ask: Request | null;
  /** 지금 끼어들거나 대답할 수 있는지 */
  canSpeak: boolean;
  canConfess: boolean;
  /** 토론을 접고 투표로 넘어갈 수 있는지 */
  canSkipTalk: boolean;
  /** 아침 소식이 다 지나가야 따를 것. 시킨 것이 먹었다고 그동안 알려 준다 */
  queued: Waiting;
  /** 투표까지 남은 말의 수. 토론하는 장면이 아니면 null */
  talkLeft: number | null;
  /** 자리에 앉은 사람이 있는지 (구경이면 false) */
  playing: boolean;
  /** 속마음과 정체까지 보는 중인지 */
  seeAll: boolean;
  /** 속마음 보기를 켜고 끌 수 있는지. 살아서 게임 중인 사람은 못 한다 */
  canSeeAll: boolean;
  paused: boolean;
  /** 사람이 글을 쓰고 있어서 다음 말이 기다리는 중인지 */
  holding: boolean;
  speed: Speed;
  /** AI 대신 대본으로 진행 중인지 */
  scripted: boolean;
  trouble: Trouble | null;
  /** 마피아로 의심한다고 표시해 둔 사람들. 나만 본다 */
  marks: PlayerId[];
  /** 내가 밤에 나갔던 기록. 아침 이야기가 무대에 다 오르기 전이라도 본인은 안다 */
  outings: EventOf<'walked'>[];
  /** 게임이 완전히 끝났는지 (뒷이야기까지) */
  over: boolean;
}

export interface SessionOptions {
  state: GameState;
  /** 이미 무대에 올렸던 사건 수. 이어 할 때 쓴다 */
  seen?: number;
  marks?: PlayerId[];
  seeAll: boolean;
  speed: Speed;
  scripted: boolean;
  mindOf(playerId: PlayerId): Mind;
  standIn: Mind;
  /** 상태가 바뀔 때마다 부른다. 저장은 부르는 쪽이 한다 */
  onSave?(saved: { state: GameState; seen: number; seeAll: boolean; marks: PlayerId[]; scripted: boolean }): void;
}

type Pending = { request: Request; resolve: (answer: Answer) => void };
type Saved = Parameters<NonNullable<SessionOptions['onSave']>>[0];

export class Session {
  readonly #runner: GameRunner;
  readonly #options: SessionOptions;
  readonly #listeners = new Set<() => void>();
  readonly #playing: boolean;
  #snapshot: Snapshot;

  #seen: number;
  #now: GameEvent | null = null;
  #revealed = 0;
  #counting = false;
  /** 장면을 보여 주는 중인지 */
  #busy = false;
  #waitingFor: PlayerId[] = [];
  #pending: Pending | null = null;
  #trouble: { shown: Trouble; choose: (choice: TroubleChoice) => void } | null = null;
  #marks: PlayerId[];
  #seeAll: boolean;
  #speed: Speed;
  #scripted: boolean;
  #paused = false;
  #hidden = false;
  #typing = false;
  #over = false;
  #left = false;
  /** 남은 뒷이야기를 멈추지 않고 넘기는 중인지 */
  #hurrying = false;
  #timer: { left: number; startedAt: number; id: ReturnType<typeof setTimeout> | null; done: () => void } | null = null;
  #waiters: { ready: () => boolean; go: () => void }[] = [];
  #saved: Saved | null = null;

  constructor(options: SessionOptions) {
    this.#options = options;
    this.#playing = options.state.config.humanName !== null;
    this.#seen = options.seen ?? 0;
    this.#marks = options.marks ?? [];
    this.#seeAll = options.seeAll;
    this.#speed = options.speed;
    this.#scripted = options.scripted;
    this.#runner = new GameRunner(options.state, {
      mindOf: (id) => (this.#scripted ? options.standIn : options.mindOf(id)),
      standIn: options.standIn,
      present: (events) => this.#present(events),
      whenFree: () => this.#whenFree(),
      askHuman: (request, signal) => this.#askHuman(request, signal),
      onTrouble: (error) => this.#onTrouble(error),
      onChange: (_state, waitingFor) => {
        this.#waitingFor = waitingFor;
        this.#emit();
      },
    });
    this.#now = this.#lastVisible();
    this.#snapshot = this.#look();
  }

  // ── 화면이 읽는 것 ──────────────────────────────────

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  snapshot = (): Snapshot => this.#snapshot;

  /** 숨긴 것까지 다 든 진짜 판. 화면에는 끝난 판을 돌아볼 때만 내보인다 */
  get state(): GameState {
    return this.#runner.state;
  }

  // ── 화면이 시키는 것 ─────────────────────────────────

  /** 게임을 굴린다. 끝나거나 멈추면 끝난다 */
  async start(): Promise<void> {
    await this.#runner.run(this.#seen);
    if (this.#runner.state.phase === 'over') {
      this.#over = true;
      this.#emit();
    }
  }

  /** 판을 나간다. 남은 장면이 혼자 흘러가거나 새 판의 저장을 덮어쓰지 않게 여기서 다 멈춘다 */
  stop(): void {
    this.#left = true;
    this.#runner.stop();
    if (this.#timer?.id) clearTimeout(this.#timer.id);
    this.#timer = null;
    this.#listeners.clear();
  }

  /**
   * 말한다. 내 차례면 대답이 되고, 아니면 끼어든다.
   * toId를 주지 않으면 글에 나온 이름으로 짐작하고, null이면 모두에게 한 말로 둔다
   */
  say(text: string, options: { toId?: PlayerId | null; confess?: boolean } = {}): void {
    const state = this.#runner.state;
    const cue = this.#pending?.request.kind === 'speak' ? this.#pending.request.cue : null;
    const guess = () => guessAddressee(text, HUMAN_ID, state.players) ?? cue?.fromId ?? null;
    const toId = options.toId === undefined ? guess() : options.toId;
    const utterance = {
      text,
      gesture: '',
      emotion: 'calm' as const,
      toId,
      confess: options.confess ?? false,
    };
    this.#typing = false;
    if (this.#pending && (this.#pending.request.kind === 'speak' || this.#pending.request.kind === 'defend')) {
      this.#answer({ kind: this.#pending.request.kind, playerId: HUMAN_ID, utterance });
    } else {
      this.#runner.interject(HUMAN_ID, utterance);
    }
    this.#breakIn();
    this.#checkFree();
  }

  /** 말을 걸어왔지만 모른 척한다 */
  keepSilent(): void {
    this.say('');
  }

  nominate(targetId: PlayerId | null): void {
    this.#answer({ kind: 'nominate', playerId: HUMAN_ID, targetId, line: '' });
  }

  judge(guilty: boolean): void {
    this.#answer({ kind: 'judge', playerId: HUMAN_ID, guilty, line: '' });
  }

  /** 밤에 한 사람을 고른다. 마피아라면 whisper가 동료에게 들린다 */
  choose(targetId: PlayerId, whisper = ''): void {
    const kind = this.#pending?.request.kind;
    if (kind === 'kill') this.#answer({ kind, playerId: HUMAN_ID, targetId, text: whisper });
    else if (kind === 'check' || kind === 'protect') this.#answer({ kind, playerId: HUMAN_ID, targetId });
  }

  /** 지금 장면을 다 읽었으니 다음으로. 막이나 수첩에 가려 쉬는 동안에는 못 본 장면이 넘어가지 않게 한다 */
  next(): void {
    if (!this.#hidden) this.#finishWait();
  }

  skipToVote(): void {
    this.#runner.skipToVote();
    this.#breakIn();
  }

  /** 투표로 넘어가기로 한 것을 무른다. 아침 소식이 지나가는 동안에만 그럴 틈이 있다 */
  keepTalking(): void {
    this.#runner.keepTalking();
    this.#emit();
  }

  /** 답을 기다리는 중이면 그만 묻고, 이미 다 모였으면 남은 말을 멈추지 않고 넘긴다 */
  skipEpilogue(): void {
    this.#hurrying = true;
    this.#runner.skipEpilogue();
    this.#finishWait();
  }

  /** 글을 쓰는 동안에는 장면이 그대로 머물고, 다음 말이 밀고 들어오지 않는다 */
  setTyping(typing: boolean): void {
    if (this.#typing === typing) return;
    this.#typing = typing;
    this.#syncClock();
  }

  setPaused(paused: boolean): void {
    this.#paused = paused;
    this.#syncClock();
  }

  /** 다른 탭을 보거나 막이 닫혀 있는 동안에는 함께 쉰다 */
  setHidden(hidden: boolean): void {
    this.#hidden = hidden;
    this.#syncClock();
  }

  setSpeed(speed: Speed): void {
    this.#speed = speed;
    this.#emit();
  }

  setSeeAll(seeAll: boolean): void {
    if (!this.#snapshot.canSeeAll) return;
    this.#seeAll = seeAll;
    this.#emit();
  }

  toggleMark(playerId: PlayerId): void {
    this.#marks = this.#marks.includes(playerId)
      ? this.#marks.filter((id) => id !== playerId)
      : [...this.#marks, playerId];
    this.#emit();
  }

  answerTrouble(choice: TroubleChoice): void {
    const trouble = this.#trouble;
    if (!trouble) return;
    this.#trouble = null;
    if (choice === 'script') this.#scripted = true;
    this.#syncClock();
    trouble.choose(choice);
  }

  // ── 무대 ───────────────────────────────────────────

  async #present(events: readonly GameEvent[]): Promise<void> {
    this.#busy = true;
    for (const event of events) {
      this.#seen = event.seq + 1;
      const visible = this.#visible(event.seq);
      // 역할과 비밀은 카드로 따로 보여 준다
      if (!visible || visible.type === 'dealt') continue;
      // 다 보면서 구경할 때는 누가 나갔는지 하나하나 멈춰 보여 주면 아침이 너무 길다. 기록에만 남긴다
      if (visible.type === 'walked' && this.#seesAll()) continue;
      this.#now = visible;
      // 결과 화면에는 멈춤을 푸는 단추가 없다
      if (visible.type === 'ended') this.#paused = false;
      this.#revealed = 0;
      this.#counting = visible.type === 'nominated' || visible.type === 'judged';
      this.#emit();
      if (visible.type === 'nominated') await this.#countVotes(visible.ballots);
      if (visible.type === 'judged') await this.#countVotes(visible.judgements);
      const claim = claimAt(this.#runner.state.log, visible.seq) !== null;
      await this.#wait(dwell(visible, { seeAll: this.#seesAll(), claim }, this.#speed));
    }
    this.#busy = false;
    this.#emit();
  }

  async #countVotes(votes: readonly (Ballot | Judgement)[]): Promise<void> {
    await this.#wait(perBallot(null, false, this.#speed));
    for (const vote of votes) {
      this.#revealed += 1;
      this.#emit();
      await this.#wait(perBallot(vote, this.#seesAll(), this.#speed));
    }
    this.#counting = false;
    this.#emit();
  }

  #visible(seq: number): GameEvent | null {
    return this.#view(seq + 1).log.find((event) => event.seq === seq) ?? null;
  }

  #lastVisible(): GameEvent | null {
    return this.#view(this.#seen).log.findLast((event) => event.type !== 'dealt') ?? null;
  }

  // ── 시간 ───────────────────────────────────────────

  #wait(ms: number): Promise<void> {
    if (this.#hurrying) return Promise.resolve();
    return new Promise((resolve) => {
      this.#timer = { left: ms, startedAt: 0, id: null, done: resolve };
      this.#syncClock();
    });
  }

  /** 끼어들면 하던 말은 거기서 끊는다. 아침 소식은 누가 숨졌는지 못 보고 지나가지 않게 그대로 둔다 */
  #breakIn(): void {
    if (this.#busy && this.#snapshot.talkLeft === null) this.#syncClock();
    else this.#finishWait();
  }

  #finishWait(): void {
    const timer = this.#timer;
    if (!timer) return;
    if (timer.id) clearTimeout(timer.id);
    this.#timer = null;
    timer.done();
  }

  /** 멈추면 남은 시간을 재어 두고, 다시 가면 거기서부터 잇는다 */
  #syncClock(): void {
    const timer = this.#timer;
    const stopped = !this.#free;
    if (timer) {
      if (timer.id && stopped) {
        clearTimeout(timer.id);
        timer.id = null;
        timer.left -= Date.now() - timer.startedAt;
      } else if (!timer.id && !stopped) {
        timer.startedAt = Date.now();
        timer.id = setTimeout(() => this.#finishWait(), Math.max(0, timer.left));
      }
    }
    this.#checkFree();
    this.#emit();
  }

  get #free(): boolean {
    // AI가 고장 났다고 묻는 창에는 판이 멈춰 있다고 적혀 있다
    return !this.#typing && !this.#paused && !this.#hidden && !this.#trouble;
  }

  #whenFree(): Promise<void> {
    return this.#until(() => this.#free);
  }

  #until(ready: () => boolean): Promise<void> {
    if (ready()) return Promise.resolve();
    this.#emit();
    return new Promise((go) => this.#waiters.push({ ready, go }));
  }

  #checkFree(): void {
    const free = this.#waiters.filter((one) => one.ready());
    this.#waiters = this.#waiters.filter((one) => !free.includes(one));
    for (const { go } of free) go();
  }

  // ── 사람과 문제 ───────────────────────────────────────

  async #askHuman(request: Request, signal: AbortSignal): Promise<Answer> {
    // 토론의 마지막 말이 지나가는 사이에 쓰던 글을 투표 화면이 지워 버리지 않게 한다
    if (request.kind === 'nominate') await this.#until(() => !this.#typing);
    signal.throwIfAborted();
    return new Promise((resolve) => {
      this.#pending = { request, resolve };
      signal.addEventListener('abort', () => {
        if (this.#pending?.request === request) this.#withdraw();
      });
      this.#emit();
    });
  }

  #answer(answer: Answer): void {
    const pending = this.#pending;
    if (pending?.request.kind !== answer.kind) return;
    this.#withdraw();
    pending.resolve(answer);
  }

  #withdraw(): void {
    if (!this.#pending) return;
    this.#pending = null;
    this.#emit();
  }

  #onTrouble(error: unknown): Promise<TroubleChoice> {
    const shown: Trouble =
      error instanceof LlmError
        ? { code: error.code, message: error.message }
        : { code: 'unreachable', message: error instanceof Error ? error.message : String(error) };
    return new Promise((choose) => {
      this.#trouble = { shown, choose };
      this.#syncClock();
    });
  }

  // ── 시야 ───────────────────────────────────────────

  #humanAlive(): boolean {
    return rewind(this.#runner.state, this.#seen).players.some((player) => player.human && player.alive);
  }

  #seesAll(): boolean {
    return this.#seeAll && (!this.#playing || !this.#humanAlive());
  }

  #view(count: number): GameView {
    const past = rewind(this.#runner.state, count);
    const human = past.players.find((player) => player.human);
    const all = past.winner !== null || (this.#seeAll && !human?.alive);
    const viewer: Viewer = all ? { as: 'director' } : human ? { as: 'player', id: human.id } : { as: 'audience' };
    return viewFor(past, viewer);
  }

  #phase(): Phase {
    if (!this.#busy || !this.#now) return this.#runner.state.phase;
    switch (this.#now.type) {
      case 'nominated':
        return 'nomination';
      case 'judged':
        return 'verdict';
      case 'died':
        return this.#now.cause === 'executed' ? 'verdict' : 'discussion';
      case 'said':
      case 'silent':
      case 'confessed':
        return this.#now.kind === 'talk' ? 'discussion' : this.#now.kind;
      case 'nightfall':
      case 'whisper':
      case 'moved':
        return 'night';
      case 'ended':
        return 'epilogue';
      default:
        return 'discussion';
    }
  }

  #look(): Snapshot {
    const { state } = this.#runner;
    const view = this.#view(this.#seen);
    const turning = view.log.findLast((event) => ['morning', 'nightfall', 'ended'].includes(event.type));
    const scene: Scene = turning?.type === 'ended' ? 'result' : turning?.type === 'nightfall' ? 'night' : 'day';
    // 상태는 무대보다 한 걸음 앞서 있다. 밤에 내일 할 말의 수가 보이면 몇이 죽었는지도 보인다
    const said = turnsToday(view).length;
    const limit = scene === 'day' ? state.talk.limit : said;
    const now = view.log.find((event) => event.seq === this.#now?.seq) ?? null;
    const phase = this.#phase();
    // 아침에 일어난 일을 보여 주는 동안은 아직 토론이 아니다
    const talking = phase === 'discussion' && (!this.#busy || (now !== null && 'kind' in now));
    const alive = this.#playing && this.#humanAlive();
    const canSpeak =
      alive && scene === 'day' && (canInterject(state, HUMAN_ID) || this.#pending?.request.kind === 'defend');
    // 장면이 하나뿐이면 그것이 끝나는 대로 따르니 밀렸다고 할 틈이 없다
    const queued = this.#busy ? this.#runner.waiting : { says: [], vote: false };
    return {
      view: { ...view, phase, talk: { said, limit, cue: null } },
      scene,
      phase,
      now,
      revealed: this.#revealed,
      counting: this.#counting,
      thinking: this.#busy ? [] : this.#waitingFor.filter((id) => id !== HUMAN_ID),
      ask: this.#pending?.request ?? null,
      canSpeak,
      canConfess:
        canSpeak &&
        !queued.says.some(({ confess }) => confess) &&
        canConfess(state.phase === 'nomination' ? { ...state, phase: 'discussion' } : state, HUMAN_ID),
      canSkipTalk: scene === 'day' && state.phase === 'discussion',
      queued,
      talkLeft: talking ? limit - said : null,
      playing: this.#playing,
      seeAll: this.#seesAll(),
      canSeeAll: !alive && view.winner === null,
      paused: this.#paused,
      holding: this.#typing && !this.#pending,
      speed: this.#speed,
      scripted: this.#scripted,
      trouble: this.#trouble?.shown ?? null,
      marks: this.#marks,
      outings: state.log.filter(
        (event): event is EventOf<'walked'> =>
          event.type === 'walked' && event.playerId === HUMAN_ID && event.day <= view.day,
      ),
      over: this.#over,
    };
  }

  #emit(): void {
    if (this.#left) return;
    this.#snapshot = this.#look();
    this.#save();
    for (const listener of this.#listeners) listener();
  }

  /** 정말 달라진 것이 있을 때만 저장한다. 옛 판을 열어 둔 창이 보이기만 해도 새 판을 덮어쓰면 안 된다 */
  #save(): void {
    const { state } = this.#runner;
    // 보여 주는 중인 장면은 아직 다 못 본 것이라, 새로 고치면 거기서부터 다시 본다. 마지막 뒷이야기는 떠 있기만 해도 다 본 판이다
    const last = state.phase === 'over' && this.#seen === state.log.length;
    const watching = this.#busy && !last ? this.#now : null;
    const next: Saved = {
      state,
      seen: watching?.seq ?? this.#seen,
      seeAll: this.#seeAll,
      marks: this.#marks,
      scripted: this.#scripted,
    };
    const before = this.#saved;
    if (before && (Object.keys(next) as (keyof Saved)[]).every((key) => next[key] === before[key])) return;
    this.#saved = next;
    this.#options.onSave?.(next);
  }
}
