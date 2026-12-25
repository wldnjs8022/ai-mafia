// 스스로 경찰이나 의사라고 밝힌 말을 알아본다. 대본의 말도, AI의 말도, 사람의 말도 같은 잣대로 듣는다.
//
// 놓치는 것보다 잘못 알아듣는 것이 나쁘다. 그래서 '나'와 '경찰'이 바로 붙어 있고, 말끝이 그렇다고 맺는 것만 친다.
// 묻거나, 지어 보거나, 아니라고 하거나, 남을 두고 하는 말은 끝이 다르다.

import type { GameEvent, PlayerId, Role } from './types.ts';

export type ClaimedRole = Extract<Role, 'police' | 'doctor'>;

export interface Claim {
  seq: number;
  day: number;
  playerId: PlayerId;
  role: ClaimedRole;
}

const PAUSE = '[\\s,.…~]*';
const START = '(?:^|[\\s,.!?…~(])';
const SELF =
  '(?:(?:내가|제가|나는|저는|나도|저도|나야말로|저야말로|난|전|나|저|이 몸이|이 몸은)(?:요\\??)?|(?:제|내) (?:정체는|역할은))';
const ANY_ROLE = '(?:경찰|의사|시민|마피아)';
/** '나'와 '경찰' 사이에 끼는 말. "저 마피아 아니에요, 경찰이에요"도 여기 든다 */
const REALLY = `(?:(?:진짜로?|정말|사실은?|실은|분명히?|바로|그|원래|유일한|하나뿐인|이 산장의|${ANY_ROLE}[이가은는]? ?아니(?:라|고요?|에요|야))${PAUSE})*`;

/** 여기서 말이 맺힌다. 글자가 더 붙거나, 되묻거나, 따옴표가 닫히면 아니다 */
const STOP = '(?![가-힣"\'”’]|[\\s.…~!]*\\?)';
/** "경찰이다 싶으면", "경찰이고 뭐고", "경찰이라 치고", "경찰이에요, 하면"처럼 뒤집는 말이 따라오지 않는다 */
const NOT_UNDONE = `(?!,? *(?:라고|하면|아니(?:에요|야|[고다]))| +(?:싶|않|뭐[고니]|하[고는더]|해도|치[고면]|쳐도|이러[면고]|${ANY_ROLE}이?[고다니](?![가-힣])))`;
/** 그렇다고 맺는 끝. 여기 없는 끝(이면, 이라니, 인지, 인 줄, 이라는 사람)은 지어 보거나 남을 두고 하는 말이다 */
const ENDS = [
  '이?(?:[에예][요유여]|야|여|유|요|다|니|며|죠|지만|지|고|[고구][요유]|라서요?|[여어]서|라[고구][요유]|구먼유?|올시다)',
  '이?라(?! +(?:그[러런래]|생각|믿|봐|봅))',
  '임|이오|입니다만?|로서|인 이야기',
  '(?:이었|였)(?:어요?|습니다)',
  ' ?맞(?:아요?|습니다|고요?)',
  '이?(?:란|라는) 말(?:이에요|이야|입니다)',
].join('|');
/** 물음표가 붙어도 우기는 끝 */
const INSISTS = [
  '이?(?:거든|니까|니께|라니까|라니께)|인데|인디|(?:이었|였)(?:는데|거든)| ?맞(?:는데|는디|거든|다니까|다니께)',
  '이?라고 (?:아까도? )?(?:말?했|말씀드렸)(?:잖|는데|죠)',
].join('|');
/** "나 경찰.", "내가 경찰이라고!" */
const BARE = '(?:이?라고)? *(?:[.!](?![.!?])|[.…~!]*$)';
const IS = `(?:(?:${ENDS})${STOP}${NOT_UNDONE}|${INSISTS}|${BARE})`;
/** '본인'은 남을 가리킬 때가 더 많다. 격식을 갖춰 맺은 말만 제 이야기로 듣는다 */
const IS_FORMALLY = `(?:이며|이고|입니다|로서|인 것입니다|임을 밝(?:힙|히는 바입)니다)${STOP}`;

function tests(role: string): RegExp[] {
  return [
    `${START}${SELF}${PAUSE}${REALLY}${role}(?: 역할)?${IS}`,
    `${START}본인[은이도]${PAUSE}${REALLY}${role}${IS_FORMALLY}`,
    // "경찰은 저예요", "의사, 나야". '나이'와 '나라'는 다른 낱말이다
    `${START}${role}[은는이가]?\\??${PAUSE}(?:바로 |그[게거] )?(?:접니다|(?:저|나(?!이|라 ))${IS}|본인${IS_FORMALLY})`,
    `${START}${role}(?:인 (?:제가|내가|[저나][는도를])|로서 말씀드)`,
    `^(?:네|예|맞아요|그래|사실은?|실은)?${PAUSE}${role}(?:이?(?:에요|예요|야)|입니다)${STOP}(?=[.!~,…]|$)`,
  ].map((source) => new RegExp(source));
}

/** "제가 어젯밤에 두칠 씨를 조사했는데 마피아예요." 방을 뒤졌다는 말이나 남이 조사했다는 말은 아니다 */
const INVESTIGATED = new RegExp(
  `${START}(?:제가|내가|저는|나는|본인[은이]) (?:(?!경찰|방[을 ]|서재|부엌|창고|마당|보일러|욕실|다락|현관|복도|흔적|가 |님이 |람이 |[.!?…]).){0,25}` +
    `조사(?:(?:한|해 ?본) (?:결과|사람|바)|해 ?보니|(?:했|해 ?봤)(?:는데|는디|더니|거든|고|습니다|어요?${STOP}))(?=.*마피아)`,
);

const POLICE = [...tests('경찰'), INVESTIGATED];
const DOCTOR = tests('의사');

/** "만약에 제가 경찰이고 두칠 씨가 마피아면"은 처음부터 지어 본 말이다 */
const SUPPOSED = /만약[^.!?]*/g;

/** 이 말로 스스로 밝힌 역할. 밝힌 것이 없으면 null */
export function claimIn(text: string): ClaimedRole | null {
  const meant = text.replace(SUPPOSED, '');
  const says = (patterns: readonly RegExp[]) => patterns.some((pattern) => pattern.test(meant));
  if (says(POLICE)) return 'police';
  if (says(DOCTOR)) return 'doctor';
  return null;
}

/** 누가 언제 무엇이라고 밝혔는지. 같은 말을 되풀이한 것은 처음 한 번만 친다 */
export function claimsIn(log: readonly GameEvent[]): Claim[] {
  const claims: Claim[] = [];
  for (const event of log) {
    if (event.type !== 'said' || event.kind === 'epilogue') continue;
    const role = claimIn(event.text);
    if (!role || claims.some((one) => one.playerId === event.playerId && one.role === role)) continue;
    claims.push({ seq: event.seq, day: event.day, playerId: event.playerId, role });
  }
  return claims;
}

/** 이 말에서 정체를 처음 밝혔으면 그 역할 */
export function claimAt(log: readonly GameEvent[], seq: number): ClaimedRole | null {
  return claimsIn(log).find((one) => one.seq === seq)?.role ?? null;
}
