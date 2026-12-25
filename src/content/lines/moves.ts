// AI 없이 하는 연습 모드의 대본이 지켜야 할 약속.
//
// 규칙으로 움직이는 머리(minds/script-mind.ts)가 상황에 맞는 대목(move)을 고르고,
// 인물마다 다른 대사(content/lines/<인물>.ts)에서 하나를 뽑아 말한다.
//
// 자리표
//   {target}  말을 거는 상대나 이야기의 주인공. 그 인물이 부르는 호칭(calls)으로 바뀐다
//   {other}   이야기에 나오는 또 한 사람. 마찬가지로 호칭으로 바뀐다
//   {place}   장소 이름. 부엌, 지하 창고, 서재, 뒷마당, 보일러실, 욕실, 다락방, 현관, 2층 복도
//   조사는 {target:이/가}처럼 붙인다. 쓸 수 있는 조사는 words.ts의 Particle

import type { Emotion, PlayerId } from '../../core/types.ts';

/** 대목마다 적힌 자리표만 쓸 수 있다. "거짓말"이라고 적힌 대목에는 거짓말 버릇이 새어 나온다 */
export const SPEAK_MOVES = {
  // ── 하루를 여는 말 ──
  open_first: { least: 2, slots: [], lie: false, when: '첫날 아침. 산장 주인이 숨진 채 발견됐고 길이 끊겼다' },
  open_death: { least: 3, slots: ['target'], lie: false, when: '밤사이 {target}이 숨진 아침. {target}은 이미 죽었으니 말을 걸지 않는다' },
  open_saved: { least: 2, slots: [], lie: false, when: '누군가 습격당했지만 의사가 살려서 아무도 죽지 않은 아침' },
  open_keys: { least: 2, slots: [], lie: false, when: '모두 방문을 잠가 아무도 죽지 않은 아침. 그런데 여벌 열쇠 꾸러미가 사라져 오늘 밤부터는 문을 잠가도 소용없다' },
  open_brink: { least: 2, slots: [], lie: false, when: '오늘 틀리면 끝장일 수도 있는 날. 사람이 몇 남지 않았다' },

  // ── 단서를 건드리는 말 ──
  trace_ask: { least: 3, slots: ['place'], lie: false, when: '오늘 아침 {place}에서 나온 흔적이 누구 짓인지 모두에게 묻는다. 흔적이 무엇이었는지는 말하지 않는다' },
  trace_mine: { least: 3, slots: ['place'], lie: true, when: '{place}의 흔적은 사실 내 비밀이 남긴 것인데 모르는 일이라고 잡아뗀다' },
  saw: { least: 3, slots: ['target', 'place'], lie: false, when: '간밤에 {place} 쪽에서 {target}을 봤다고 본인 앞에서 밝힌다. 사실이다' },
  saw_fake: { least: 2, slots: ['target', 'place'], lie: true, when: '마피아가 간밤에 {place} 쪽에서 {target}을 봤다고 지어낸다' },
  vote_odd: { least: 3, slots: ['target', 'other'], lie: false, when: '{target}이 전에 {other}에게 던진 표가 마음에 걸린다고 {target}에게 따진다. {other}는 죽었을 수도 있다' },
  suspect: { least: 5, slots: ['target'], lie: false, when: '뚜렷한 증거는 없지만 {target}이 수상하다고 본인에게 찌른다. 이 인물다운 눈으로 본 까닭이 하나 들어간다' },
  join: { least: 3, slots: ['target'], lie: false, when: '{target}을 의심하는 말이 이미 나왔고 거기에 힘을 보탠다' },
  shield: { least: 3, slots: ['target'], lie: false, when: '몰리고 있는 {target}을 감싼다' },
  trust: { least: 3, slots: ['target'], lie: false, when: '아무도 몰지 않는 {target}을 두고 아직은 걸리는 데가 없다고 한다. {target}이 제 이야기를 했거나 누가 {target}을 어떻게 보느냐고 물은 참이라, 어느 쪽에나 어울려야 한다' },
  idle: { least: 4, slots: [], lie: false, when: '단서와 상관없는 딴소리. 눈, 추위, 산장, 도착한 날 화투판. 웃기거나 쓸쓸하다' },
  nudge: { least: 2, slots: ['target'], lie: false, when: '오늘 아직 한마디도 하지 않은 {target}에게 누가 의심스러운지 묻는다' },

  // ── 대답하는 말 ──
  deny_seen: { least: 2, slots: ['place'], lie: false, when: '{place}에서 봤다는 말을 들었는데 정말 간 적이 없다. 억울하다' },
  deny_seen_lie: { least: 2, slots: ['place'], lie: true, when: '{place}에 갔으면서 간 적 없다고 한다' },
  admit_seen: { least: 2, slots: ['place'], lie: false, when: '{place}에 간 것은 맞다고 인정하고, 까닭은 말하지 못하겠다고 한다' },
  caught_admit: { least: 2, slots: ['target', 'place'], lie: false, when: '{place} 쪽에서 {target}을 봤다고 했더니 {target}이 거기 간 것은 맞다고 했다. 까닭을 댔을 수도, 대지 않았을 수도 있다. 누가 봤다고 하기 전에 먼저 말하지 않은 것이 걸린다고 {target}에게 말한다' },
  caught_deny: { least: 2, slots: ['target', 'place'], lie: false, when: '{place} 쪽에서 {target}을 봤다고 했더니 {target}이 그런 적 없다고 한다. 잘못 본 것이 아니라고 {target}에게 한 번 더 말한다' },
  answer: { least: 4, slots: [], lie: false, when: '의심이나 질문을 받고 받아친다. 어떤 말을 들었는지 모르니 어디에나 어울려야 한다. 결백하다' },
  answer_lie: { least: 4, slots: [], lie: true, when: '마피아가 의심을 받고 결백한 척 받아친다. 자기는 아무도 해치지 않았다는 거짓말이 들어간다. 어디에나 어울려야 한다' },
  strike_back: { least: 3, slots: ['target'], lie: false, when: '자기를 의심한 {target}에게 되받아친다' },
  alibi: { least: 2, slots: [], lie: false, when: '간밤에 어디 있었냐는 물음. 정말 방에만 있었다' },
  alibi_lie: { least: 2, slots: [], lie: true, when: '간밤에 나갔으면서 방에만 있었다고 한다' },
  keep_secret: { least: 2, slots: [], lie: false, when: '숨기는 게 뭐냐는 물음. 숨기는 것이 있다는 건 부정하지 않고, 말하지 않는다' },
  voted_wrong: { least: 2, slots: ['target'], lie: false, when: '지금은 죽은 {target}에게 왜 표를 주거나 찬성했느냐는 물음. {target}은 처형됐거나 밤에 당했고, 죽고 나서 마피아가 아니었던 것이 드러났다. 그때는 그렇게 보였다고 한다. {target}은 이미 죽었으니 말을 걸지 않는다' },
  voted_right: { least: 2, slots: ['target'], lie: false, when: '처형된 {target}에게 왜 표를 주거나 찬성했느냐는 물음. {target}은 정말 마피아였다. 그때 그렇게 보였고 맞았다고 한다. {target}은 이미 죽었으니 말을 걸지 않는다' },
  keep_role: { least: 2, slots: [], lie: false, when: '정체가 뭐냐는 물음. 아직은 말해 주지 않겠다고 한다' },

  // ── 카드와 정체 ──
  flip: { least: 2, slots: [], lie: false, when: '비밀 카드를 뒤집어 모두에게 보여 주며 하는 말. 내용은 카드에 적혀 있으니 말하지 않는다. 창피하다' },
  see_flip: { least: 3, slots: ['target'], lie: false, when: '방금 {target}이 뒤집은 비밀 카드를 보고 하는 말. 내용은 무엇일지 모르니 말하지 않는다' },
  police_hit: { least: 2, slots: ['target'], lie: false, when: '내가 경찰이고 {target}은 마피아라고 밝힌다. 진짜다' },
  police_clear: { least: 2, slots: ['target'], lie: false, when: '내가 경찰이고 {target}은 마피아가 아니라고 밝힌다. 진짜다' },
  police_fake: { least: 2, slots: ['target'], lie: true, when: '마피아가 경찰 행세를 하며 {target}이 마피아라고 몰아간다' },
  police_more_hit: { least: 2, slots: ['target'], lie: false, when: '경찰이라고 이미 밝힌 뒤, 더 알아보니 {target}이 마피아였다고 한다. 진짜다. 정체를 처음 밝히는 것처럼 말하지 않는다' },
  police_more_clear: { least: 2, slots: ['target'], lie: false, when: '경찰이라고 이미 밝힌 뒤, 더 알아보니 {target}은 마피아가 아니었다고 한다. 진짜다' },
  police_more_fake: { least: 2, slots: ['target'], lie: true, when: '마피아가 경찰 행세를 이어 가며 이번에는 {target}이 마피아라고 몰아간다' },
  police_counter: { least: 2, slots: ['target'], lie: false, when: '{target}이 경찰이라고 했지만 거짓말이고, 진짜 경찰은 나라고 한다. 이미 밝혔을 수도, 처음 밝히는 것일 수도 있다' },
  believe: { least: 2, slots: ['target'], lie: false, when: '경찰이라고 밝힌 {target}의 말을 믿는다' },
  doubt: { least: 2, slots: ['target'], lie: false, when: '경찰이라고 밝힌 {target}의 말을 못 믿겠다고 한다' },

  // ── 마지막 변론. 두세 문장까지 된다 ──
  plead: { least: 3, slots: [], lie: false, when: '처형 후보가 된 결백한 사람의 마지막 변론' },
  plead_lie: { least: 2, slots: [], lie: true, when: '처형 후보가 된 마피아가 결백하다고 우긴다' },
  plead_flip: { least: 2, slots: [], lie: false, when: '마지막 변론에서 비밀 카드를 뒤집어 밤에 나간 까닭을 증명한다. 내용은 말하지 않는다' },
  plead_police: { least: 2, slots: [], lie: false, when: '처형 후보가 된 진짜 경찰이 정체를 밝힌다' },
  plead_police_more: { least: 2, slots: [], lie: false, when: '이미 경찰이라고 밝히고 알아낸 것도 다 알려 준 진짜 경찰이 그래도 처형 후보가 되었거나, 정말 경찰이냐는 말을 들었다' },
  plead_doctor: { least: 2, slots: [], lie: false, when: '처형 후보가 된 진짜 의사가 정체를 밝힌다' },
} as const satisfies Record<string, Brief>;

/** 표를 던지며 하는 말. 스무 자 안쪽이고 자리표를 쓰지 않는다 */
export const BALLOT_MOVES = {
  vote: { least: 5, when: '처형 후보로 누군가를 고르며' },
  abstain: { least: 2, when: '아무도 고르지 못하고 기권하며' },
  guilty: { least: 4, when: '처형에 찬성하며' },
  spare: { least: 4, when: '처형에 반대하며' },
} as const;

/** 밤의 일. check와 protect는 소리 내어 말하지 않으므로 속마음만 있다 */
export const NIGHT_MOVES = {
  whisper: { least: 3, when: '동료 마피아에게 오늘은 {target}을 없애자고 귓속말한다. {target}은 이 자리에 없다' },
  whisper_agree: { least: 2, when: '{target}을 없애자는 동료의 말에 그러자고 한다' },
  whisper_alone: { least: 2, when: '혼자 움직이는 마피아가 {target}의 방문 앞에서 혼잣말한다. 처음부터 혼자였을 수도 있다' },
  whisper_keys: { least: 2, when: '모두 방문을 잠근 첫날 밤. 오늘은 여벌 열쇠만 훔치고, 열쇠가 생기면 {target}부터 찾아가자고 동료에게 귓속말한다' },
  whisper_keys_agree: { least: 1, when: '모두 방문을 잠근 첫날 밤. {target}부터 찾아가자는 동료의 말에 그러자고 한다' },
  whisper_keys_alone: { least: 1, when: '모두 방문을 잠근 첫날 밤. 혼자 남은 마피아가 열쇠를 쥐고 {target}을 떠올리며 혼잣말한다' },
  check: { least: 2, when: '경찰이 {target}의 뒤를 캐러 나서며' },
  protect: { least: 2, when: '의사가 {target}의 방 앞을 지키러 나서며' },
  protect_self: { least: 1, when: '의사가 오늘은 자기 방문을 걸어 잠그며' },
} as const;

/** 모두 끝나고 난롯가에 둘러앉아 하는 말. 자리표를 쓰지 않는다 */
export const EPILOGUE_MOVES = {
  won_town: { least: 2, when: '시민 편이 이겼고 나는 시민 편이었다' },
  lost_town: { least: 2, when: '시민 편이었는데 마피아에게 졌다' },
  won_mafia: { least: 2, when: '마피아였고 이겼다. 속여 넘긴 것을 즐기거나 미안해한다' },
  lost_mafia: { least: 2, when: '마피아였고 들켜서 졌다' },
} as const;

/** 마피아가 남들처럼 말하면서 속으로 하는 생각. 어느 말에나 어울려야 한다. 자리표를 쓰지 않는다 */
export const MAFIA_ASIDES = {
  stir: { least: 8, when: '애먼 사람에게 의심을 돌리며' },
  pretend: { least: 4, when: '걱정하는 손님인 척하며' },
  cover: { least: 2, when: '동료를 티 나지 않게 감싸며' },
  cut: { least: 2, when: '살아남으려고 동료를 버리며' },
} as const;

interface Brief {
  /** 적어도 이만큼은 다르게 써 둔다 */
  least: number;
  slots: readonly ('target' | 'other' | 'place')[];
  lie: boolean;
  when: string;
}

export type SpeakMove = keyof typeof SPEAK_MOVES;
export type BallotMove = keyof typeof BALLOT_MOVES;
export type NightMove = keyof typeof NIGHT_MOVES;
export type EpilogueMove = keyof typeof EPILOGUE_MOVES;
export type MafiaMood = keyof typeof MAFIA_ASIDES;

export interface SpokenLine {
  /** 입 밖으로 하는 말. 한두 문장, 90자 안쪽 */
  text: string;
  /** 관객에게만 들리는 속마음 한 문장. 시민 편의 속마음으로 쓴다. 거짓말 대목이면 거짓말하는 사람의 속마음 */
  aside: string;
  /** "팔짱을 끼며"처럼 열두 자 안쪽. 없으면 빈 문자열 */
  gesture: string;
  emotion: Emotion;
}

export interface BallotLine {
  line: string;
  aside: string;
}

export interface NightLine {
  /** 귓속말이나 혼잣말. check, protect, protect_self에서는 빈 문자열 */
  text: string;
  aside: string;
}

export type FiresideLine = Omit<SpokenLine, 'aside'>;

export interface CharacterScript {
  /** 다른 일곱 인물을 부르는 말. 서로 달라야 누구 이야기인지 알 수 있다 */
  calls: Record<PlayerId, string>;
  /** 사람 손님을 부르는 말. {name}이 그 사람 이름으로 바뀐다 */
  guest: string;
  /** 이름을 비운 사람을 부르는 말 */
  stranger: string;
  speak: Record<SpeakMove, SpokenLine[]>;
  ballots: Record<BallotMove, BallotLine[]>;
  night: Record<NightMove, NightLine[]>;
  epilogue: Record<EpilogueMove, FiresideLine[]>;
  mafiaAsides: Record<MafiaMood, string[]>;
}
