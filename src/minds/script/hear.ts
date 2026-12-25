// 남의 말을 알아듣는다. 대본에서 나온 말은 대본을 거꾸로 맞춰 정확히, 사람이나 AI의 말은 낱말로 어림한다.
//
// 거짓말 대목은 겉으로 드러난 뜻으로만 듣는다(saw_fake는 saw로). 대신 말버릇이 샌 것만 표시해 둔다.
// 듣는 사람이 대목 이름으로 거짓말을 알아채면 안 되기 때문이다.

import { callOf, SCRIPTS } from '../../content/lines/index.ts';
import { SPEAK_MOVES, type CharacterScript, type SpeakMove } from '../../content/lines/moves.ts';
import { josa, PLACE_NAMES, type Particle } from '../../content/words.ts';
import { claimIn } from '../../core/claims.ts';
import { cleanText, MAX_LINE } from '../../core/game.ts';
import { calledAt, given } from '../../core/narrate.ts';
import type { EventOf, PlaceId, PlayerId, ViewPlayer } from '../../core/types.ts';

/** 이름은 달라도 겉으로 하는 이야기가 같은 대목. 거짓말과, 한 번 한 이야기를 이어 가는 말이 그렇다 */
const SOUNDS_LIKE = {
  trace_mine: 'shrug',
  saw_fake: 'saw',
  deny_seen_lie: 'deny_seen',
  answer_lie: 'answer',
  alibi_lie: 'alibi',
  police_fake: 'police_hit',
  police_more_hit: 'police_hit',
  police_more_clear: 'police_clear',
  police_more_fake: 'police_hit',
  plead_lie: 'plead',
  plead_police_more: 'plead_police',
} as const satisfies Partial<Record<SpeakMove, string>>;

type OtherName = keyof typeof SOUNDS_LIKE;

export type Gist =
  | Exclude<SpeakMove, OtherName>
  /** 그 흔적은 모르는 일이라고 한다 */
  | 'shrug'
  | 'ask_where'
  | 'ask_secret'
  | 'ask_role'
  | 'ask_who'
  | 'ask_saw'
  | 'ask_why'
  /** 지난 투표나 찬반의 까닭을 묻는다 */
  | 'ask_vote'
  /** 알아듣지 못한 말. 맞장구나 재촉일 때가 많다 */
  | 'unclear';

export interface Meaning {
  gist: Gist;
  /** 이야기의 주인공 */
  aboutId: PlayerId | null;
  otherId: PlayerId | null;
  place: PlaceId | null;
  /** 거짓말할 때의 버릇이 새어 나왔다. 눈썰미 있는 사람만 알아챈다 */
  tell: boolean;
  /** 대본에서 나온 말이면 어느 대목의 몇 번째 대사인지. 이것은 말한 본인만 쓰고, 남은 대본에서 나온 말인지만 본다 */
  line: { move: SpeakMove; index: number } | null;
}

/** 바로 앞에서 이 사람에게 건넨 말 */
type Prompt = Pick<Meaning, 'gist' | 'aboutId' | 'place'>;

type Person = Pick<ViewPlayer, 'id' | 'name'>;

const PLACES = Object.entries(PLACE_NAMES) as [PlaceId, string][];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ── 대본 거꾸로 맞추기 ─────────────────────────────────────

interface Pattern {
  move: SpeakMove;
  index: number;
  /** 자리표 앞의 글. 맞춰 볼 것도 없는 대사를 빨리 거른다 */
  head: string;
  test: RegExp;
  slots: { slot: string; words: Map<string, string> }[];
}

function patternsOf(script: CharacterScript, people: readonly Person[]): Pattern[] {
  const calls = people.map((one) => ({ id: one.id, call: callOf(script, one) }));
  return (Object.keys(script.speak) as SpeakMove[]).flatMap((move) =>
    script.speak[move].map((line, index) => {
      const slots: Pattern['slots'] = [];
      const template = cleanText(line.text, MAX_LINE);
      const source = template.split(/(\{\w+(?::[^}]+)?\})/).map((part) => {
        const [, slot, particle] = /^\{(\w+)(?::([^}]+))?\}$/.exec(part) ?? [];
        if (!slot) return escape(part);
        const words = new Map<string, string>();
        const add = (word: string, id: string) => {
          const spoken = cleanText(particle ? josa(word, particle as Particle) : word, MAX_LINE);
          if (!words.has(spoken)) words.set(spoken, id);
        };
        if (slot === 'place') for (const [id, name] of PLACES) add(name, id);
        else for (const { id, call } of calls) add(call, id);
        slots.push({ slot, words });
        return `(${[...words.keys()].map(escape).join('|')})`;
      });
      return { move, index, head: template.split('{')[0]!, test: new RegExp(`^${source.join('')}$`), slots };
    }),
  );
}

// 같은 사람들이 앉은 판에서는 다시 만들 까닭이 없다. 계산을 아낄 뿐 기억은 아니다
const patternCache = new Map<string, Pattern[]>();

function cachedPatterns(speaker: Person, script: CharacterScript, people: readonly Person[]): Pattern[] {
  const key = [speaker.id, ...people.map((one) => `${one.id}=${one.name}`)].join('|');
  let patterns = patternCache.get(key);
  if (!patterns) {
    if (patternCache.size > 200) patternCache.clear();
    patterns = patternsOf(script, people);
    patternCache.set(key, patterns);
  }
  return patterns;
}

function recall(speaker: Person, text: string, toId: PlayerId | null, people: readonly Person[]): Meaning | null {
  const script = SCRIPTS[speaker.id];
  if (!script) return null;
  for (const { move, index, head, test, slots } of cachedPatterns(speaker, script, people)) {
    if (!text.startsWith(head)) continue;
    const match = test.exec(text);
    if (!match) continue;
    const found: Partial<Record<string, string>> = {};
    slots.forEach(({ slot, words }, i) => {
      found[slot] ??= words.get(match[i + 1]!);
    });
    return {
      gist: move in SOUNDS_LIKE ? SOUNDS_LIKE[move as OtherName] : (move as Exclude<SpeakMove, OtherName>),
      aboutId: found.target ?? toId,
      otherId: found.other ?? null,
      place: (found.place as PlaceId | undefined) ?? null,
      tell: SPEAK_MOVES[move].lie,
      line: { move, index },
    };
  }
  return null;
}

// ── 낱말로 어림하기 ───────────────────────────────────────

/** 이름 말고 흔히 부르는 말 */
const NICKNAMES: Record<PlayerId, string[]> = {
  bokja: ['국밥'],
  duchil: ['기사님', '기사 양반', '택시'],
  sera: ['배우'],
  doyun: ['수학', '강사'],
  manseok: ['딜러', '중고차'],
  haneul: ['타로'],
  changsik: ['교장'],
  eunsu: ['작가'],
};

const PLACE_WORDS: [PlaceId, RegExp][] = [
  ['kitchen', /부엌|주방/],
  ['cellar', /창고|지하/],
  ['library', /서재/],
  ['yard', /마당/],
  ['boiler', /보일러/],
  ['bath', /욕실|화장실/],
  ['attic', /다락/],
  ['porch', /현관/],
  ['corridor', /복도/],
];

/** 이 사람을 부른 자리들. 이름이 아니라 하는 일로 부른 것도 친다 */
function spotsOf(text: string, one: Person): { at: number; end: number }[] {
  const names = calledAt(text, one.name).map((at) => ({ at, end: at + given(one.name).length }));
  const nicknames = (NICKNAMES[one.id] ?? []).map((word) => ({ at: text.indexOf(word), end: text.indexOf(word) + word.length }));
  return [...names, ...nicknames.filter((spot) => spot.at >= 0)];
}

function mentioned(text: string, people: readonly Person[]): PlayerId[] {
  return people
    .map((one) => ({ id: one.id, at: Math.min(Infinity, ...spotsOf(text, one).map((spot) => spot.at)) }))
    .filter((one) => one.at < Infinity)
    .sort((a, b) => a.at - b.at)
    .map((one) => one.id);
}

// "마피아냐", "그랬습니까"는 묻는 말이고 "마피아 아냐", "그건 아니죠", "아니라니까", "무서우니까"는 아니다. 묻는 '니까' 앞에는 ㅂ 받침이 온다
const QUESTION = /\?|((?<!(^|\s)아)[냐니]|(?<!니)까요?|[습입합닙십겁뭡답랍갑압납봅옵웁됩듭줍립집씁]니까|나요|(?<![안이은도] )가요|(?<!아니)(죠|지|지요)|디야)\s*[.!~…]*$|어디|누구|누가|뭐|뭘|무엇|무슨|왜|언제|어떻/;
/** "저 아니거든요?"처럼 묻는 말이 아닌데 따지느라 붙인 물음표 */
const RETORT = /((?:거든|[라다]니까|[는은인닌한]데)요?)\?/g;
/** "누군지 알아요", "누군가 거짓말을 해요"의 누군. "제가 누군지"는 남을 묻는 말이 아니다 */
const WHO = /(?<![내제]가\s?)누군/g;
const MYSELF = '(?:내가|제가|나는|저는|난|전|나|저(?! ?(?:사람|분|양반|손님))|[나저](?:를|만|한테)|본인이|본인은)';
/** "저는 경찰이 아니에요", "제가 경찰이라면"처럼 아니라는 말이거나 지어 본 말 */
const UNCLAIMED = /(경찰|의사)(이|가|은|는)?\s*아[니닌닙님냐녀녜]|(경찰|의사)(이라면|라면|이면|이었으면|였으면|이었다면|였다면|\s*(같|처럼))/;
const NOT = /아[니닌닙님냐녀녜]|않|안 |못 |적(이|은|도)? ?없/;
/** 무엇이 아닌지는 빼고 아니라고만 하는 말. 의심받은 사람이 가장 먼저 하는 말이다 */
const DENYING = /아니(에요|예요|요|야|유|라[고구]|라니까|거든)|아뇨|아닌데|아[닙님냐녀녜]|안 그랬|안 했|억울|결백|오해|잘못 ?(봤|보|본|짚|아)|시민(이에요|입니다|이야|인데|이라[고구]|이라?니까)|(믿어|살려) ?(주|줘)/;
const ACCUSING = /마피아|범인|수상|의심|거짓말|죽였|죽인|죽일|해쳤|[못안] 믿|이상해|이상하|찔리|가짜|사칭|행세|인 ?척/;
/** 누구를 처형하자는 말. 누구인지 없으면 그냥 투표하자는 소리다. "사진 찍을래요", "크리스마스 잘 보내세요"는 아니다 */
const VOTING = /투표|처형|(?<!일|(사진|영상|방송|밤|시간|잘)\S*\s*)(찍|보내|보낼|보냅)/;
/**
 * 의심하는 낱말을 쓰면서 그렇지 않다고 하는 말. "마피아일 리 없어요", "범인 같지는 않아요", "제가 죽인 게 아니에요", "의심 안 해요".
 * "마피아 아닌가 싶어요", "마피아인 거 아니에요", "수상해요, 대답을 안 해요"는 거꾸로 모는 말이다
 */
const CLEARING = new RegExp(
  [
    '(마피아|범인|거짓말|수상|의심|죽|투표|가짜( (경찰|의사))?|사칭|행세|척)[^\\s.,!?]*\\s*((같|보|생각|절대|진짜|정말)[^\\s.,!?]*\\s*)?(아([니닙님냐녀녜]|닌(?!가)|닐(?!까| ?리| ?수[가는]? ?없))|않|안 (?!그[래렇]))',
    '(마피아|범인|거짓말|수상|의심|척)\\S* (것|거) 같[지진]\\S* ?않',
    '(마피아|범인)이?라기',
    '(마피아|범인|거짓말|수상|의심|죽)\\S* (건|게|말은|(사람|분)[이은]?) 아([니닙냐녜]|닐(?!까))',
    '(의심하는|가짜인|사칭한|행세한|척한) 거 아[니닙냐]',
    '(마피아|범인)\\S* (아무 )?(상관|관계|느낌|냄새)\\S* ?없',
    '안 (죽|해쳤|의심|수상|이상|찍|보내|보낼)',
    '수상한 (데|점|구석|거|것|게|건|줄)\\S*( 하나도| 전혀| 별로| 잘)? ?(없|모르)',
    '의심하(고 싶지|기) ?(않|싫)',
    '일 리',
  ].join('|'),
);
/** "세라 씨는 아닌 것 같아요", "범인은 세라 씨가 아니에요" */
const NOT_THEM = /[씨님생](는|은|도|이|가)? ((진짜|정말|절대|왠지)로? ?)?아(니[에야라고]|[닙냐녜]|닌 (것|거|듯)|닐 ?(것|거|걸|듯|텐))/;
/** 조사해 보니 마피아가 아니었다는 말. "저 경찰이에요. 세라 씨는 아니에요". "세라 씨가 아니라 제가 경찰이에요"는 다르다 */
const CLEARED =
  /시민|결백|무죄|깨끗|(마피아|범인)(가|는|이|은)?\s*아[니닌닐닙님냐녀녜]|(마피아|범인)[은는] [^.,!?]*아(니(에|었|야)|닙|녜)|([씨님생][는은도]?|(조사|알아|확인)\S*( [봤보]\S*)?) 아(니(에|었|고|야)|닙|녜)/;
/** "세라 씨는 경찰이 아니에요", "경찰 아니잖아요" */
const NOT_ROLE = /(경찰|의사|시민)(이|가|은|는)?\s*아[니닌닙님냐녀녜]/;
const ABOUT_ME = new RegExp(`(?:^|\\s)${MYSELF}(?:\\s|$)`);
/** "저를 어떻게 생각해요?". "저는 모르겠는데 어떻게 생각해요?"는 제 이야기가 아니다 */
const HOW_AM_I = new RegExp(`(?:^|\\s)${MYSELF}\\s+(?:어때|어떻게 (?:생각|봐|보))`);
/** "제가 마피아로 보여요?", "저 믿으세요?", "저 찍을 거예요?"는 모두 제 결백을 두고 하는 말이다 */
const AM_I_SUSPECTED = /마피아|범인|의심|수상|이상[해하]|믿|해쳤|죽|그랬|했다고|투표|찍|보내|보낼/;
/** 묻지 않아도 그렇다. "제가 마피아면 벌써 숨었죠", "저를 보내면 후회할 거예요", "저를 의심하시네요" */
const IF_IT_WERE_ME = /(마피아|범인|보내|찍으|죽이|죽으|뽑으|처형하)\S*면|[나저](를|만)? 의심|[나저](를|만) 이상|[내제]가 (좀 )?(수상해|거짓말[했한])/;
/** "세라 씨, 저는"의 세라는 부른 사람이지 이야기의 주인공이 아니다 */
const CALLS_THEN_ME = new RegExp(`^.{0,8}[씨님반생아야][,.!~…]*\\s+${MYSELF}\\s`);
/** 간밤에 방을 나서지 않았다는 말 */
const STAYED = /방에(서|만)?.{0,8}(있었|잤|자고|누워)|(^|\s)(잤|자고 있었)|안 나갔|나간 적\S* ?없|나가지 않/;
/** 거기에 가지 않았다는 말. "갔는데 까닭은 말 못 해요"는 갔다는 말이다 */
const NEVER_WENT = /(안|못) (갔|간|들|나갔|다녀|있었)|적\S* ?없|[가있]지 않|갔겠|(거|게|것이|건|저|나|제가|내가|본인이) 아[니닌닙님냐녀녜]/;
/** 주어가 빠졌어도 듣는 사람 이야기인 말. "계셨잖아요", "갔다던데요", "간 이유를 대세요" */
const YOU_WENT = /셨|계|잖|사람|(갔|었)다[고는던면며]|간 (이유|까닭|분)|(거|것) (다 )?(알|압)/;

/** "제가 마피아예요". 농담이든 자백이든 듣는 사람을 두고 한 말은 아니다 */
const GUILTY = new RegExp(`(?:^|\\s)${MYSELF} (?:(?:바로|사실|진짜) )?(?:마피아|범인)(?:이에요|예요|에요|입니다|이야|야|임)`);
/** 누가 경찰이나 의사인지 찾는 말. "경찰은 나와 주세요", "의사가 누구예요?", "경찰은 누구 조사했어요?" */
const SEEKS_ROLE =
  /(경찰|의사)\S*( \S+)? (나와|나오|밝혀|밝히|누(구|굴)\S* (조사|지켰|살렸)|누구(예|에|세|신|야|죠|지|냐|니|일|인|입|\?|$))|누가 (진짜 )?(경찰|의사)(이에|예|야|이야|일|인|이?죠|이?지|입|\?|$)/;
/** 무엇을 한 사람더러 나서라고 하는 말. "서재 다녀온 사람 자수하시죠", "초 켠 분만 손!" */
const COME_OUT = /(사람|분)\S*( \S+){0,2} (자수|나오(세|시|라|죠)|나와 ?(주|라|요|봐)|말(해|합|씀해|씀하)|손(!| ?들| 좀|$))/;
/** 그곳에 간 사람을 찾는 말. "부엌에 간 사람 있어요?", "서재에 있었던 분?" */
const WHOEVER = /누구|누가| (사람|분)(\S* (있|없)\S*)?[?!.~]*$/;
/** 비밀 이야기 가운데 제 비밀을 두고 하는 말. "저도 숨기는 게 있어요", "비밀은 말 못 해요", "카드는 나중에 깔게요" */
const MY_SECRET =
  /(^|\s)([내제]가?|[나저][는도]?|난|전) ((아직|사실|진짜|정말) )?(비밀|숨기|숨긴|카드|켕기)|(못 [해하합]|없[어습]|싫|[깔줄을할]게|비밀(이에|예|입|이야|이라))[^?]*$/;
/** 사람을 고르라는 물음. "누구 말 믿어요?", "누가 제일 수상해요?" */
const PICK_ONE = /누(구|굴|가)\S*( \S+)? (믿|의심|수상|거짓|이상|마피아|범인|투표)/;
/** 단서와 상관없는 딴소리나 인사 */
const SMALL_TALK = /눈\S*( \S+){0,2} (오|온|와|그치|그쳐|쌓)|춥|추워|추운|배 ?고프|라면|(?<!국)밥|커피|케이크|졸[려리]|피곤|심심|무서|무섭|안녕|반가|반갑|부탁드|ㅋㅋ|ㅎㅎ|하하|화투|산장|크리스마스/;

/** "세라 씨 말고 만석 씨가", "저보다 만석 씨가"의 앞사람은 이야기의 주인공이 아니다. "의심하지 말고"는 다르다 */
const SET_ASIDE = /(^|[,.!?~…]\s*)[^,.!?~…]{1,12}(?<!지 ?)(말고|보다)[는도]?,? /;
/** 이름 바로 뒤가 이러면 본 것이나 들은 것을 전한 사람이다. "세라 씨가 부엌에 있는 걸 봤어요"의 세라는 들킨 사람이다 */
const TOLD_US = /^ ?[씨님]?([이가은는도] ((?! (걸|거|것|모습))[^.?!])*봤(다(?!니까)|대|단|답)| (말|이야기|얘기)(대로|처럼|로는?|[을를]? ?(듣|들)))/;
/** "두칠 씨가 만석 씨 의심하는 게 수상해요"에서 수상한 사람은 두칠 씨다 */
const BLAMING = /(의심|투표|몰|찍|보내)\S* (게|거|건|것|걸|이유|까닭)/;
/** 투표를 어디로 모을지 정하는 말. "그럼 만석 씨로 가죠", "저 말고 만석 씨 보세요" */
const STEERING = /[씨님생](으로|로) (가|하|합|해|할|정)|말고.*[씨님생]\S*( 좀| 쪽)? (보[세시자죠]|봐|봅)/;
/** 밤에 무슨 소리를 들었느냐는 물음 */
const HEARD_NOISE = /소리.{0,8}들(은|으|었|리)|뭐.{0,4}들(은|으|었|리)/;
/** 의심하는 까닭이 아니라 간밤에 나온 까닭을 묻는 말. "왜 나와 있었어요?", "거기 왜 갔는데요?", "왜 안 자고 있었어요?" */
const WHY_OUT = /왜.{0,10}(나와 ?(있|계)|나갔|나가(셨|신)|돌아다|[안못] ?(자|주무)|깨어)|(거기\S* 왜|왜 거기).{0,4}(있|계|갔|가[셨신])/;
/** 듣는 사람도 밤에 나왔다고 짚는 말. "그쪽도 나왔다는 거잖아요", "당신도 밤에 나갔잖아요" */
const YOU_TOO = /(당신|그쪽|본인|너|[씨님생])(도|은|는).{0,10}(나왔|나와 ?(있|계)|나갔|나가(셨|신)|돌아다).*(잖|네|[거건]데)/;
/** 부른 사람이 있어도 저를 두고 묻는 말. "만석 씨, 왜 저를 의심하세요?", "저 왜 찍었어요?" */
const WHY_ME = new RegExp(`(?:왜 ${MYSELF}(?:\\s|$)|(?:^|\\s)${MYSELF} 왜)`);
/** 까닭을 묻는 말이 아니라 감싸는 말. "만석 씨 의심할 이유 없어요" */
const NO_REASON = /(의심|수상|투표|찍|보내|보낼)\S* (이유|까닭|근거)\S*( 하나도| 전혀)? ?없(어|습|죠|다|네|는데|잖|거든)/;
/** 누가 수상하냐는 물음에 대답을 미루는 말 */
const DONT_KNOW = /모르|몰라|모릅|글쎄|아직|생각 ?중|딱히|없(어|습|는)/;
/** 듣는 사람을 몰아세우는 대목 */
const PRESSING: readonly Gist[] = ['saw', 'caught_admit', 'caught_deny', 'suspect', 'join', 'vote_odd', 'strike_back', 'doubt'];

/** "안갔어요", "의심안해요"처럼 붙여 쓴 안과 못. 아래 규칙은 모두 띄어 쓴 말을 본다 */
const GLUED = /(?<=^|[\s,.!?~…말]|의심|투표)([안못])(?=[가갔하한할했해들보봤믿찍죽]|간(?!힘)|나[가갔]|다녀|있었|그[랬치쳐]|의심|이상|수상)/g;

/** 사람이나 AI가 자유롭게 한 말을 가장 가까운 대목으로 듣는다 */
export function guess(
  spoken: string,
  speakerId: PlayerId,
  toId: PlayerId | null,
  people: readonly Person[],
  asked?: Prompt,
): Meaning {
  const text = spoken
    .replace(GLUED, ' $1 ')
    .replace(/ {2,}/g, ' ')
    .trim()
    .replace(RETORT, '$1.')
    .replace(WHO, '누구인')
    .replace(/(?<=\s)가 ?본 적/, '간 적')
    .replace(SET_ASIDE, '$1');
  const others = people.filter((one) => one.id !== speakerId);
  const named = mentioned(text, others);
  // "세라 씨가 봤다는데", "세라 씨 말대로"의 세라는 말을 전한 사람이지 이야기의 주인공이 아니다
  const subjects = mentioned(text, others.filter((one) => !spotsOf(text, one).every(({ end }) => TOLD_US.test(text.slice(end)))));
  const names = subjects.length > 0 || (toId && !named.includes(toId)) ? subjects : named;
  const thirdId = names.find((id) => id !== toId) ?? null;
  const aboutId = thirdId ?? toId ?? null;
  const places = PLACE_WORDS.map(([id, word]) => ({ id, at: text.search(word) })).filter((one) => one.at >= 0);
  // "카드는 보일러실인데 현관에서 봤어요"처럼 여러 곳을 말했으면 봤다는 말 바로 앞이 본 곳이다
  const seenAt = places.filter((one) => one.at < text.search(/봤|목격/)).sort((a, b) => b.at - a.at)[0];
  const place = (seenAt ?? places[0])?.id ?? null;
  // "마피아일 리 없죠"는 묻는 말이 아니다
  const asks = QUESTION.test(text) && !/일 리(가|는)? ?없/.test(text);
  const unnamed = (names.length === 0 || (!thirdId && CALLS_THEN_ME.test(text))) && !/너(?!무)|네가|당신|그쪽/.test(text);
  const onlyMe = unnamed && ABOUT_ME.test(text);
  // 이름이 둘 나오면 어느 쪽이 아니라는 말인지 모른다
  const notThem = names.length === 1 && NOT_THEM.test(text);
  const mean = (gist: Gist, about: PlayerId | null = aboutId): Meaning => ({
    gist,
    aboutId: about,
    otherId: null,
    place,
    tell: false,
    line: null,
  });

  const claimed = claimIn(text);
  if (claimed === 'police') {
    // "시민 여러분"은 조사한 결과가 아니라 부르는 말이다
    const told = text.replace(/시민(들|분들| ?여러분| ?편)\S*/g, '');
    // 결과를 둘 말했으면 마피아라고 짚은 쪽이 소식이다. "마피아는 아직 못 찾았어요"는 짚은 말이 아니다
    const hitAt = told.search(/(마피아|범인)(?![은는을를]\s|[가이]?\s?(아[니닌닐닙님냐녀녜]|누)|일 리)/);
    const hitId = hitAt < 0 ? undefined : mentioned(told.slice(0, hitAt), others).at(-1);
    // "범인은 만석 씨입니다", "범인은 세라 씨가 아니라 만석 씨예요"는 짚은 사람이 뒤에 온다
    const culprit = /(?:마피아|범인)[은는] (?:[^.,!?]*아니[라고] )?([^.,!?]*)/.exec(told)?.[1] ?? '';
    const caughtId = hitId ?? (NOT.test(culprit) ? undefined : mentioned(culprit, others)[0]);
    if (caughtId) return mean('police_hit', caughtId);
    const clear = CLEARED.test(told);
    const verdict = clear || /마피아|범인/.test(told) ? aboutId : null;
    if (!verdict) return mean('plead_police', null);
    return mean(clear ? 'police_clear' : 'police_hit', verdict);
  }
  if (claimed === 'doctor') return mean('plead_doctor', null);
  if (UNCLAIMED.test(text) && ABOUT_ME.test(text)) return mean('answer', null);

  if (/흔적|자국/.test(text)) {
    const mine = ABOUT_ME.test(text) || /(내|제) (거|것|게|흔적|자국)/.test(text);
    const denied = !asks && !thirdId && (/모르|몰라|모릅/.test(text) || (mine && NOT.test(text)));
    return denied ? mean('shrug', speakerId) : mean('trace_ask', toId);
  }
  if (PICK_ONE.test(text)) return mean('ask_who', thirdId);
  if (place && WHOEVER.test(text) && !/봤|본 /.test(text)) return mean('trace_ask', toId);
  if (SEEKS_ROLE.test(text)) return mean('ask_role');
  if (!toId && !thirdId && COME_OUT.test(text) && !/마피아|범인|본 /.test(text)) {
    return mean(!place && /나갔|나간|돌아다|방에/.test(text) ? 'ask_where' : 'trace_ask');
  }
  // "저를 부엌에서 봤다고요?"는 봤다는 말이 아니라 그 말을 되묻는 말이다
  if (onlyMe && asks && /봤다[고는]/.test(text)) return mean('ask_why', speakerId);
  if (/봤|봐서|본 (거|것|게|적|사람|분)|목격/.test(text)) {
    if (place && !/(누구|누가|뭐|뭘).{0,6}(봤|본)|본 (사람|분)\S*( \S+)?\?/.test(text)) return mean('saw');
    if (asks || /있으면|있는 (분|사람)/.test(text)) return mean('ask_saw');
    // 어디서인지 빠졌어도 밤에 누구를 봤다는 말이다
    if (names.length > 0 && /밤|새벽|어제|나가|돌아다/.test(text) && !/[못안] 봤|없/.test(text)) return mean('saw');
  }
  if (HEARD_NOISE.test(text) && (asks || /(사람|분)/.test(text))) return mean('ask_saw');
  if (place && /있었|갔|가셨|간 |다녀|계셨|계시|나오|하셨|했/.test(text)) {
    // 주어를 뺀 말은 묻는 말이 아니면 제 이야기다
    const dropped = unnamed && !asks && /있었|갔|간 |다녀/.test(text) && !YOU_WENT.test(text);
    if (!onlyMe && !dropped) return mean('saw');
    return mean(NEVER_WENT.test(text) ? 'deny_seen' : 'admit_seen', speakerId);
  }
  if (!thirdId && STAYED.test(text) && !/\?|셨|면서|왜/.test(text)) return mean('alibi', speakerId);
  if (/정체|역할/.test(text) || (/경찰|의사|시민/.test(text) && asks && !/누가|누구|왜/.test(text))) return mean('ask_role');
  if (/비밀|숨기|숨긴|숨겨|카드|켕기/.test(text) && !/왜/.test(text)) {
    return MY_SECRET.test(text) ? mean('keep_secret', speakerId) : mean('ask_secret');
  }
  const atNight = /간밤|어젯밤|어제 ?밤|밤에|밤새|새벽/.test(text) && asks && !/누가|누구|왜/.test(text);
  if (!onlyMe && (WHY_OUT.test(text) || YOU_TOO.test(text))) return mean('ask_where');
  if (atNight || /어디|알리바이|(어제|그때|거기서?) ?(뭐|뭘) ?(했|하)|(뭐|뭘) ?하(고 ?(있었|계셨)|셨)|방에.{0,8}있었\S*( 거 \S+)?\?|(나갔|나가|돌아다).*(\?|죠|지|냐|니)/.test(text)) {
    return mean('ask_where');
  }
  if (/누가|누구|누굴|(의심|수상)\S*\s*([가되]는\s*)?(사람|분)(?!(은|이)? ?아[니닌닙])|한 ?(명|사람)만 ?[꼽골고찍말짚]/.test(text)) {
    return mean('ask_who', thirdId);
  }
  if (unnamed && HOW_AM_I.test(text)) return mean('ask_who', speakerId);
  // "만석 씨가 마피아라고 생각해요"는 묻는 말이 아니다
  if (thirdId && toId && (/어때|어떻/.test(text) || (/생각/.test(text) && (asks || !/[라다]고는? 생각/.test(text))))) return mean('ask_who', thirdId);
  if (NO_REASON.test(text) && !text.includes('왜')) return names.length > 0 ? mean('shield') : mean('answer', null);
  const whyMe = onlyMe || (!thirdId && WHY_ME.test(text));
  if (/왜|이유|까닭|어째서/.test(text) && /찬성|반대|투표|처형|찍[었으은]|표[를 ]|보냈/.test(text)) return mean('ask_vote', whyMe ? speakerId : thirdId);
  if (/왜|이유|까닭|근거|증거\S* ?(있|대|뭐)|어째서/.test(text)) return mean('ask_why', whyMe ? speakerId : aboutId);
  if (asks && /어떻게 (생각|봐|보)|생각(해|하|은|이)/.test(text)) return mean('ask_who', thirdId);
  if (thirdId && STEERING.test(spoken)) return mean('suspect', names.at(-1));
  if (/(의심|투표|찍|보내|처형|몰)\S*(지 ?(마|말|맙)|면 안)/.test(text)) return thirdId ? mean('shield') : mean('answer', null);
  if (onlyMe && (asks ? AM_I_SUSPECTED : IF_IT_WERE_ME).test(text)) return mean('answer', null);
  if (onlyMe && GUILTY.test(text)) return mean('suspect', speakerId);
  if (ACCUSING.test(text) || (VOTING.test(text) && !unnamed)) {
    // "만석 씨 찍은 사람들이 수상해요"는 만석 씨를, "다들 수상해요"는 듣는 사람을 모는 말이 아니다
    if (/(찍은|뽑은|던진|투표한) (사람|분)/.test(text) || (!thirdId && /다들|모두|전부/.test(text))) return mean('suspect', null);
    // "수상하지 않아요?"는 아니라는 말이 아니라 맞장구를 바라는 말이다
    if (asks) return thirdId ? mean('ask_who', thirdId) : mean('suspect');
    const upToWord = (part: string) => part.slice(0, Math.min(...[ACCUSING, VOTING].map((word) => part.search(word)).filter((at) => at >= 0)));
    if (!CLEARING.test(text) && !notThem) {
      // 이름이 여럿이면 의심하는 낱말 바로 앞사람 이야기다. "도윤 씨는 시민 같고 만석 씨가 마피아 같아요"
      const called = mentioned(upToWord(text), others);
      // 본 것을 전한 사람은 거짓말한다고 할 때만 주인공이다. "세라 씨가 봤다는 건 거짓말이에요"
      const accused = called.findLast((id) => names.includes(id)) ?? (/거짓말|[못안] 믿/.test(text) ? called.at(-1) : null);
      return mean('suspect', (!BLAMING.test(text) && accused) || aboutId);
    }
    const parts = text.split(/[.,!?~…]+\s*|(?<=(?:아니|[았었였했])고) /);
    // "세라 씨, 저는 마피아 아니에요"는 제 이야기고, "저는 세라 씨가 마피아 아닌 것 같아요"는 세라 씨 이야기다
    const cleared = parts.find((part) => CLEARING.test(part)) ?? text;
    const before = upToWord(cleared);
    const lastName = Math.max(0, ...others.flatMap((one) => spotsOf(before, one).map((spot) => spot.at)));
    const aboutMe = !notThem && ABOUT_ME.test(before.slice(lastName));
    if (!aboutMe && aboutId && (thirdId || /씨|(?<!아)님|너|네가/.test(text))) return mean('shield');
    // "저 마피아 아니에요. 만석 씨가 마피아예요"는 제 결백보다 짚은 사람이 소식이다
    const charge = parts.find((part) => ACCUSING.test(part) && !CLEARING.test(part) && !ABOUT_ME.test(part) && mentioned(part, others).length > 0);
    return charge && charge.length < text.length ? guess(charge, speakerId, toId, people) : mean('answer', null);
  }
  // 남의 정체가 아니라고 하면 속였다고 따지는 말이다. 주어가 없으면 제 이야기지만 "아니잖아요"는 듣는 사람 이야기다
  if (NOT_ROLE.test(text) && (!unnamed || text.includes('잖'))) return mean('suspect');
  // 어디서 봤다는 말에 "맞아요", "아니에요"라고만 해도 거기 갔는지를 대답한 것이다
  if (asked?.gist === 'saw' && asked.aboutId === speakerId && !asks && !thirdId) {
    const denied = NEVER_WENT.test(text) || /^(저 |전 )?(안 |아뇨|아[니닌닙님냐녀녜])/.test(text);
    if (denied || /있었|갔|맞|^네|나갔|다녀/.test(text)) return { ...mean(denied ? 'deny_seen' : 'admit_seen', speakerId), place: asked.place };
  }
  if (!thirdId && !notThem && !/\?\s*$/.test(text) && DENYING.test(text)) return mean('answer', null);
  // "만석 씨 아니에요?"는 만석 씨가 마피아 아니냐는 말이다
  if (/[씨님생](는|은|도|이|가)? 아([니닌닙녜]\S*|닐까\S*|냐)[?.!~]*$/.test(text) && !thirdId && names[0] && /\?|까요?[.!~]*$/.test(text)) return mean('suspect');
  if (asks && /믿|편이[에야]|말[이도]? ?(맞|옳)|진짜일까|사실일까|정말일까|[씨님생](는|은|도|이|가)? 아[니닌닐닙냐녜]/.test(text)) {
    return mean('ask_who', thirdId);
  }
  if (notThem || (names.length > 0 && /믿어|믿습|믿을게|믿음이 가|편이[에야]|말[이도]? ?(맞|옳)|(경찰|의사) 맞|진짜 (경찰|의사)/.test(text))) return mean('shield');
  // 짧은 대답은 앞에서 무엇을 물었는지 알아야 뜻이 산다. "복자 씨요", "글쎄요", "거기 간 적 없어요", "추워서 그래요"
  if ((asked?.gist === 'nudge' || asked?.gist === 'ask_who') && !asks) {
    // "세라 씨는 아닌 것 같고 만석 씨요"의 세라는 짚은 사람이 아니다
    const left = mentioned(text.replace(new RegExp(`\\S+ ?${NOT_THEM.source}`, 'g'), ''), people);
    if (names[0]) return mean('suspect', names.find((id) => left.includes(id)) ?? names[0]);
    if (DONT_KNOW.test(text)) return mean('shrug', speakerId);
  }
  // "제가요?", "그러는 두칠 씨는요?"처럼 되물어도 의심받은 사람의 대꾸다
  if (asked?.aboutId === speakerId && PRESSING.includes(asked.gist)) return mean('answer', null);
  return mean(SMALL_TALK.test(text) ? 'idle' : 'unclear', null);
}

/** 한 말의 뜻. 대본에 있는 말이면 정확히, 아니면 어림으로 */
export function understand(event: EventOf<'said'>, people: readonly Person[], asked?: Prompt): Meaning {
  const speaker = people.find((one) => one.id === event.playerId) ?? { id: event.playerId, name: '' };
  return (
    recall(speaker, event.text, event.toId, people.filter((one) => one.id !== speaker.id)) ??
    guess(event.text, event.playerId, event.toId, people, asked)
  );
}
