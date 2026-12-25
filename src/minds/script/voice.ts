// 고른 대목을 그 인물의 대사로 바꾼다. 새 대사가 남아 있는 동안에는 했던 대사를 되풀이하지 않는다.

import { fillLine, SCRIPTS, type Slots } from '../../content/lines/index.ts';
import {
  SPEAK_MOVES,
  type BallotLine,
  type BallotMove,
  type CharacterScript,
  type EpilogueMove,
  type FiresideLine,
  type MafiaMood,
  type NightLine,
  type NightMove,
  type SpeakMove,
} from '../../content/lines/moves.ts';
import { shuffle } from '../../core/rng.ts';
import type { Emotion, Inner, PlaceId, PlayerId } from '../../core/types.ts';
import type { Notes } from './notes.ts';

/** 무엇을 말할지 정한 것 */
export interface Plan {
  move: SpeakMove;
  weight: number;
  targetId?: PlayerId;
  otherId?: PlayerId;
  place?: PlaceId;
  /** 그 말을 듣는 사람. 비우면 모두에게 */
  toId?: PlayerId | null;
  /** 마피아일 때의 속마음 */
  mood?: MafiaMood;
  /** 거짓 대목이면 사실은 어떤지 */
  lie?: string;
}

export interface Spoken {
  plan: Plan;
  text: string;
  gesture: string;
  emotion: Emotion;
  aside: string;
}

function scriptOf(notes: Notes): CharacterScript | undefined {
  return SCRIPTS[notes.me.id];
}

/** 내가 남긴 속마음. 오래된 것부터 */
function pastAsides(notes: Notes): string[] {
  const mine = (items: readonly { playerId: PlayerId; inner?: Inner }[]) =>
    items.flatMap((item) => (item.playerId === notes.me.id && item.inner ? [item.inner.aside] : []));
  return notes.view.log.flatMap((event) => {
    if (event.type === 'nominated') return mine(event.ballots);
    if (event.type === 'judged') return mine(event.judgements);
    if (event.type === 'said' || event.type === 'whisper' || event.type === 'moved') return mine([event]);
    return [];
  });
}

/** 마피아의 속마음. 다 썼으면 어느 말에나 어울리는 '손님인 척'에서 빌리고, 그것도 다 썼으면 가장 오래전에 한 것을 다시 쓴다 */
export function mafiaAside(notes: Notes, mood: MafiaMood): string {
  const script = scriptOf(notes);
  if (!script) return '';
  const past = pastAsides(notes);
  // 가장 오래전에 한 것부터. 한 번도 안 한 것이 맨 앞이다
  const ranked = (of: MafiaMood) => shuffle(notes.dice, script.mafiaAsides[of]).sort((a, b) => past.lastIndexOf(a) - past.lastIndexOf(b));
  const [first = '', spare = ''] = [ranked(mood)[0], ranked('pretend')[0]];
  return past.includes(first) && !past.includes(spare) ? spare : first;
}

function slotsOf(notes: Notes, plan: Pick<Plan, 'targetId' | 'otherId' | 'place'>): Slots {
  return {
    ...(plan.targetId && { target: notes.person(plan.targetId) }),
    ...(plan.otherId && { other: notes.person(plan.otherId) }),
    ...(plan.place && { place: plan.place }),
  };
}

/** 밤에 나간 일을 두고 하는 말의 속마음은 창피한 비밀 이야기다. 비밀 때문에 나간 것이 아니면 맞지 않는다 */
function onDuty(notes: Notes, { move, place }: Plan): boolean {
  if (move !== 'deny_seen_lie' && move !== 'admit_seen' && move !== 'alibi_lie') return false;
  const walks = notes.walks.filter((walk) => walk.day === notes.day && (!place || walk.place === place));
  return walks.length > 0 && !walks.some((walk) => walk.why === 'secret');
}

/** 마피아인 줄 알아낸 경찰이 자신 없어 하는 속마음도 맞지 않는다 */
const HUNCHES: readonly SpeakMove[] = ['suspect', 'join', 'vote_odd'];
const unfit = (notes: Notes, plan: Plan) =>
  onDuty(notes, plan) || (HUNCHES.includes(plan.move) && notes.checks.get(plan.targetId ?? '') === true);

function render(notes: Notes, script: CharacterScript, plan: Plan, again: boolean): Spoken | null {
  const used = new Set(
    notes.heard.flatMap((one) =>
      one.byId === notes.me.id && one.line?.move === plan.move ? [one.line.index] : [],
    ),
  );
  const slots = slotsOf(notes, plan);
  const order = shuffle(notes.dice, [...script.speak[plan.move].entries()]);
  for (const [index, line] of order) {
    if (used.has(index) && !again) continue;
    try {
      const honest = !SPEAK_MOVES[plan.move].lie;
      const text = fillLine(line.text, script, slots);
      const acting = notes.role === 'mafia' && (honest || onDuty(notes, plan));
      const aside = acting ? mafiaAside(notes, plan.mood ?? 'pretend') : unfit(notes, plan) ? '' : fillLine(line.aside, script, slots);
      return { plan, text, gesture: line.gesture, emotion: line.emotion, aside };
    } catch {
      // 자리표를 못 채우는 대사다. 다음 것을 본다
    }
  }
  return null;
}

/** 무거운 것부터 말이 되는 것을 찾는다. 새 대사가 하나도 없으면 했던 말이라도 한다 */
export function speakOne(notes: Notes, plans: readonly Plan[]): Spoken | null {
  const script = scriptOf(notes);
  if (!script) return null;
  for (const again of [false, true]) {
    for (const plan of plans) {
      const spoken = render(notes, script, plan, again);
      if (spoken) return spoken;
    }
  }
  return null;
}

/** 표에 붙이는 말. 아직 안 한 것부터 */
export function ballotLine(notes: Notes, move: BallotMove): BallotLine {
  const cast = notes.view.log.flatMap((event): { playerId: PlayerId; line: string }[] =>
    event.type === 'nominated' ? event.ballots : event.type === 'judged' ? event.judgements : [],
  );
  const past = new Set(cast.filter((one) => one.playerId === notes.me.id).map((one) => one.line));
  const lines = shuffle(notes.dice, scriptOf(notes)?.ballots[move] ?? []);
  return lines.find((one) => !past.has(one.line)) ?? lines[0] ?? { line: '', aside: '' };
}

export function nightLine(notes: Notes, move: NightMove, targetId: PlayerId): NightLine {
  const script = scriptOf(notes);
  const past = new Set(pastAsides(notes));
  const lines = shuffle(notes.dice, script?.night[move] ?? []).flatMap((line) => {
    try {
      const slots = slotsOf(notes, { targetId });
      return [{ text: fillLine(line.text, script!, slots), aside: fillLine(line.aside, script!, slots) }];
    } catch {
      return [];
    }
  });
  return lines.find((one) => !past.has(one.aside)) ?? lines[0] ?? { text: '', aside: '' };
}

export function firesideLine(notes: Notes, move: EpilogueMove): FiresideLine | null {
  return shuffle(notes.dice, scriptOf(notes)?.epilogue[move] ?? [])[0] ?? null;
}
