// 게임 전체가 함께 쓰는 약속. 여기에는 타입과 상수만 둔다.

/** AI는 등장인물 id('bokja' …), 사람은 언제나 HUMAN_ID */
export type PlayerId = string;
export const HUMAN_ID: PlayerId = 'me';

export type Role = 'mafia' | 'police' | 'doctor' | 'citizen';
export type Team = 'mafia' | 'town';

export const EMOTIONS = ['calm', 'smug', 'angry', 'nervous', 'sad', 'surprised'] as const;
export type Emotion = (typeof EMOTIONS)[number];

export type PlaceId =
  | 'kitchen'
  | 'cellar'
  | 'library'
  | 'yard'
  | 'boiler'
  | 'bath'
  | 'attic'
  | 'porch'
  | 'corridor';

// ── 등장인물과 비밀 (content/) ─────────────────────────────

export interface CastMember {
  id: PlayerId;
  name: string;
  age: number;
  job: string;
  /** 인물 카드에 보이는 한 줄. 모두가 안다 */
  tagline: string;
  /** 성격. 본인 AI에게만 준다 */
  nature: string;
  /** 말투 설명. 본인 AI에게만 준다 */
  voice: string;
  /** 말투 예시. 그대로 베끼지 말라고 일러둔다 */
  samples: string[];
  /** 토론하고 추리하는 방식 */
  style: string;
  /** 거짓말할 때 새어 나오는 버릇. 눈썰미 있는 사람은 알아챈다 */
  tell: string;
  /** 다른 인물을 보는 눈. 키는 인물 id */
  bonds: Record<PlayerId, string>;
  /** 말수. 1이 보통, 0.7~1.4 */
  talkative: number;
}

export interface SecretCard {
  id: string;
  /** 카드가 뒤집혔을 때 모두가 보는 한 줄. {other}는 이름으로 바뀐다 */
  title: string;
  /** 카드 주인에게 주는 자세한 설명. 2인칭 */
  truth: string;
  /** 왜 숨기고 싶은지. 2인칭 */
  stake: string;
  /** 밤에 몰래 가는 곳 */
  place: PlaceId;
  /** 다녀간 다음 날 아침 모두가 알게 되는 자취. 누구 짓인지는 드러나지 않는다 */
  trace: string;
  /** 다른 투숙객 한 명이 얽힌 비밀인지. 그렇다면 {other}를 쓴다 */
  needsOther: boolean;
}

/** 누군가에게 나눠 준 비밀 카드 */
export interface Secret {
  cardId: string;
  otherId: PlayerId | null;
}

// ── 상태 ─────────────────────────────────────────────

/** 결정을 기다리는 지점들. 아침과 처형은 사건으로만 남고 따로 멈추지 않는다 */
export type Phase =
  | 'discussion'
  | 'nomination'
  | 'defense'
  | 'verdict'
  | 'night'
  | 'epilogue'
  | 'over';

export type TalkLength = 'short' | 'normal' | 'long';

export interface GameConfig {
  seed: string;
  /** 자리에 앉는 AI 등장인물 5~6명의 id */
  cast: PlayerId[];
  /** 함께 하면 이름, 구경만 하면 null */
  humanName: string | null;
  talk: TalkLength;
  /** 시험할 때만 쓴다. 사람이 받을 역할을 정해 둔다 */
  humanRole?: Role;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  human: boolean;
  role: Role;
  secret: Secret;
  /** 스스로 비밀 카드를 뒤집었는지 */
  confessed: boolean;
  alive: boolean;
  death: { day: number; cause: DeathCause } | null;
}

export type DeathCause = 'executed' | 'murdered';

/** 왜 지금 이 사람 차례인지 */
export type CueReason =
  /** 하루의 첫마디 */
  | 'open'
  /** 방금 누가 이 사람에게 말을 걸었거나, 사람이 모두에게 한 말을 이 사람이 나서서 받는다 */
  | 'reply'
  /** 오늘 아직 한마디도 안 했다 */
  | 'quiet'
  /** 그냥 차례가 돌아왔다 */
  | 'turn';

export interface Cue {
  playerId: PlayerId;
  why: CueReason;
  /** why가 reply일 때 받을 말을 한 사람 */
  fromId: PlayerId | null;
}

export interface NightState {
  /** 이 밤에 말할 마피아 순서. 마지막 사람이 정한다 */
  mafiaOrder: PlayerId[];
  whispers: { playerId: PlayerId; targetId: PlayerId }[];
  checkId: PlayerId | null;
  protectId: PlayerId | null;
}

export interface GameState {
  version: 1;
  config: GameConfig;
  /** 난수 상태. 같은 씨앗과 같은 결정이면 같은 게임이 된다 */
  rng: number;
  day: number;
  phase: Phase;
  players: PlayerState[];
  /** 일어난 모든 일. 뒤에만 덧붙는다 */
  log: GameEvent[];
  talk: { said: number; limit: number; cue: Cue | null };
  nomineeId: PlayerId | null;
  night: NightState | null;
  /** 의사가 어젯밤 지킨 사람. 이틀 연속은 안 된다 */
  lastProtectedId: PlayerId | null;
  winner: Team | null;
}

// ── 사건 ─────────────────────────────────────────────

/** 겉으로 드러나지 않는 것. 본인과 전지적 시점에서만 보인다 */
export interface Inner {
  /** 관객에게만 들리는 속마음 대사 */
  aside: string;
  /** 말에 거짓이 섞였으면 실제로는 어떤지. 거짓이 없으면 null */
  lie: string | null;
  /** 남들을 얼마나 의심하는지. 0(믿는다)~100(확신한다) */
  suspicion: Record<PlayerId, number>;
}

export interface Ballot {
  playerId: PlayerId;
  /** 기권이면 null */
  targetId: PlayerId | null;
  /** 표와 함께 던진 짧은 말 */
  line: string;
  inner?: Inner;
}

export interface Judgement {
  playerId: PlayerId;
  guilty: boolean;
  line: string;
  inner?: Inner;
}

interface EventBase {
  /** log에서의 자리. 0부터 */
  seq: number;
  day: number;
  /** 누가 아는 일인지. 전지적 시점은 언제나 다 본다 */
  to: 'all' | PlayerId[];
}

export type SaidKind = 'talk' | 'defense' | 'epilogue';
/** 낮에 입을 열 수 있는 두 때 */
export type DaytimeKind = Exclude<SaidKind, 'epilogue'>;

/** 밤에 방을 나간 까닭. steal은 방문을 모두 잠근 밤에 마피아가 여벌 열쇠를 훔친 것 */
export type WalkReason = 'kill' | 'steal' | 'check' | 'protect' | 'secret';

export type EventBody =
  /** 산장 주인이 죽은 첫 아침. 역할이 몇 명씩인지는 모두가 안다 */
  | { type: 'opening'; counts: Record<Role, number> }
  /** 역할과 비밀을 받았다 (본인만) */
  | { type: 'dealt'; playerId: PlayerId; role: Role; secret: Secret; partnerIds: PlayerId[] }
  /**
   * 둘째 날부터의 아침. victimId가 null이면 의사가 막아 냈거나(attackedId는 전지적 시점만)
   * 방문을 모두 잠근 밤이었다
   */
  | { type: 'morning'; victimId: PlayerId | null; attackedId?: PlayerId; locked: boolean }
  /** 오늘 아무도 처형하지 못하면 밤사이 마피아가 이길 수 있는 아침 */
  | { type: 'brink' }
  /** 모두에게 알려진 흔적. leftById는 전지적 시점만 */
  | { type: 'trace'; place: PlaceId; text: string; leftById?: PlayerId }
  /** 밤에 방을 나갔다 (본인만). 누가 봤는지는 본인도 모른다 */
  | { type: 'walked'; playerId: PlayerId; place: PlaceId; why: WalkReason; leftTrace: boolean }
  /** 밤에 누군가를 봤다 (본 사람만). why는 전지적 시점만 */
  | {
      type: 'sighting';
      witnessId: PlayerId;
      seenId: PlayerId;
      place: PlaceId;
      why?: WalkReason;
    }
  /** 경찰이 알아낸 것 (경찰만) */
  | { type: 'checked'; playerId: PlayerId; targetId: PlayerId; mafia: boolean }
  | {
      type: 'said';
      kind: SaidKind;
      playerId: PlayerId;
      text: string;
      /** 짧은 몸짓 지문. 없으면 빈 문자열 */
      gesture: string;
      emotion: Emotion;
      toId: PlayerId | null;
      /** AI가 답하지 못해 대본이 대신한 말인지 */
      standIn: boolean;
      inner?: Inner;
    }
  /** 대답할 차례에 입을 다물었다 */
  | { type: 'silent'; kind: DaytimeKind; playerId: PlayerId }
  /** 비밀 카드를 스스로 뒤집었다. wordless면 말없이 카드만 뒤집은 것이라 이것이 한 차례다 */
  | { type: 'confessed'; kind: DaytimeKind; playerId: PlayerId; secret: Secret; wordless: boolean }
  | { type: 'nominated'; ballots: Ballot[]; nomineeId: PlayerId | null; tiedIds: PlayerId[] }
  | { type: 'judged'; nomineeId: PlayerId; judgements: Judgement[]; executed: boolean }
  | { type: 'died'; playerId: PlayerId; cause: DeathCause; role: Role; secret: Secret }
  /** locked면 방문을 모두 잠가 아무도 죽지 않는 밤이다 */
  | { type: 'nightfall'; locked: boolean }
  /** 마피아끼리의 귓속말 (마피아만) */
  | { type: 'whisper'; playerId: PlayerId; text: string; targetId: PlayerId; final: boolean; inner?: Inner }
  /** 경찰이나 의사가 움직였다 (본인만) */
  | { type: 'moved'; playerId: PlayerId; action: 'check' | 'protect'; targetId: PlayerId; inner?: Inner }
  | { type: 'ended'; winner: Team };

export type GameEvent = EventBase & EventBody;
export type EventType = EventBody['type'];
export type EventOf<T extends EventType> = EventBase & Extract<EventBody, { type: T }>;

// ── 결정 ─────────────────────────────────────────────

/** 지금 필요한 결정. 한꺼번에 여럿이면 동시에 받아도 된다 */
export type Request =
  | { kind: 'speak'; playerId: PlayerId; cue: Cue }
  | { kind: 'nominate'; playerId: PlayerId; options: PlayerId[] }
  | { kind: 'defend'; playerId: PlayerId }
  | { kind: 'judge'; playerId: PlayerId; nomineeId: PlayerId }
  | { kind: 'kill'; playerId: PlayerId; options: PlayerId[]; final: boolean }
  | { kind: 'check'; playerId: PlayerId; options: PlayerId[] }
  | { kind: 'protect'; playerId: PlayerId; options: PlayerId[] }
  | { kind: 'epilogue'; playerId: PlayerId };

/** 입 밖으로 꺼낸 것 */
export interface Utterance {
  /** 빈 문자열이면 대답하지 않은 것으로 친다 */
  text: string;
  gesture: string;
  emotion: Emotion;
  toId: PlayerId | null;
  /** 말하면서 비밀 카드를 뒤집는지 */
  confess: boolean;
}

export type Answer =
  | {
      kind: 'speak' | 'defend' | 'epilogue';
      playerId: PlayerId;
      utterance: Utterance;
      inner?: Inner;
      standIn?: boolean;
    }
  | { kind: 'nominate'; playerId: PlayerId; targetId: PlayerId | null; line: string; inner?: Inner; standIn?: boolean }
  | { kind: 'judge'; playerId: PlayerId; guilty: boolean; line: string; inner?: Inner; standIn?: boolean }
  | { kind: 'kill'; playerId: PlayerId; targetId: PlayerId; text: string; inner?: Inner; standIn?: boolean }
  | { kind: 'check' | 'protect'; playerId: PlayerId; targetId: PlayerId; inner?: Inner; standIn?: boolean };

// ── 보이는 것 ─────────────────────────────────────────

export type Viewer =
  /** 자리에 앉은 한 사람의 눈 */
  | { as: 'player'; id: PlayerId }
  /** 아무것도 모르는 관객 */
  | { as: 'audience' }
  /** 속마음까지 다 보는 전지적 시점 */
  | { as: 'director' };

export interface ViewPlayer {
  id: PlayerId;
  name: string;
  human: boolean;
  alive: boolean;
  death: PlayerState['death'];
  confessed: boolean;
  /** 볼 수 없으면 null */
  role: Role | null;
  /** 볼 수 없으면 null */
  secret: Secret | null;
}

/** viewer가 알아도 되는 것만 담는다. AI에게도 화면에도 이것만 준다 */
export interface GameView {
  /** 자리에 앉은 사람의 눈일 때만 */
  meId: PlayerId | null;
  day: number;
  phase: Phase;
  counts: Record<Role, number>;
  players: ViewPlayer[];
  log: GameEvent[];
  talk: { said: number; limit: number; cue: Cue | null };
  nomineeId: PlayerId | null;
  winner: Team | null;
  /** 지금 비밀 카드를 뒤집을 수 있는지. 자리에 앉은 사람의 눈일 때만 true가 된다 */
  canConfess: boolean;
}
