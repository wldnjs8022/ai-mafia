// 토론과 변론에서 무슨 말을 할지 고른다. 할 만한 말을 무게와 함께 늘어놓고 가장 무거운 것을 꺼낸다.

import type { SpeakMove } from '../../content/lines/moves.ts';
import { josa, PLACE_NAMES } from '../../content/words.ts';
import { random } from '../../core/rng.ts';
import type { Cue, PlaceId, PlayerId } from '../../core/types.ts';
import {
  accusersOf,
  blames,
  policeClaimants,
  policeLeft,
  saysPolice,
  sideToday,
  STANCES,
  wasAt,
  type Heard,
  type Notes,
} from './notes.ts';
import { readRoom } from './suspect.ts';
import { speakOne, type Plan, type Spoken } from './voice.ts';

interface Mood {
  notes: Notes;
  /** 내 눈에 비친 의심. 마피아라면 의심하는 척할 때 쓸 만한 사람 */
  doubts: Map<PlayerId, number>;
  /** 아무것도 모를 때의 의심. 이보다 높으면 수상하다 */
  base: number;
}

export function talk(notes: Notes, cue: Cue): Spoken | null {
  const mood: Mood = {
    notes,
    doubts: readRoom(notes, true),
    base: notes.mafiaLeft / Math.max(1, notes.others.length),
  };
  const asked = cue.why === 'reply' ? notes.today.findLast((one) => one.byId === cue.fromId) : undefined;
  const owed = asked ?? unanswered(notes);
  const urgency = owed ? urgencyOf(notes, owed, owed === asked) : 0;
  // 모두에게 한 말에 제 결백부터 대면 저만 콕 집어 물은 줄 아는 것이다
  const pointed = owed?.toId !== null || owed.aboutId === notes.me.id;
  const answers = (owed ? replies(mood, owed) : [])
    .filter((plan) => pointed || !SELF_DEFENSE.has(plan.move))
    .map((plan) => ({ ...plan, weight: plan.weight * urgency }));
  const free = asked && answers.length > 0 ? [] : openings(notes);
  // 편을 들어 준 사람을 바로 찌르지는 않는다
  const kindId = asked && STANCES[asked.gist] ? asked.byId : null;
  const gentle = (plans: Plan[]) => plans.filter((plan) => kindId === null || plan.targetId !== kindId || plan.mood !== 'stir');
  return speakOne(notes, [...byWeight(notes, gentle([...answers, ...free, ...turns(mood)])), ...gentle(lastResorts(mood))]);
}

/** 대답을 얼마나 서둘러야 하는지. 사람이나 AI가 직접 물은 것에는 다른 할 말이 있어도 먼저 답한다 */
function urgencyOf(notes: Notes, owed: Heard, asked: boolean): number {
  if (asked) return owed.line ? 3 : 9;
  // 남이 먼저 끼어들어 대답이 밀렸어도 물음을 흘려듣지는 않는다
  const waiting = owed.line === null && owed.toId === notes.me.id && notes.today.slice(-5).includes(owed);
  if (waiting) return 6;
  // 한참 지난 말에 뒤늦게 대꾸하면 이야기가 끊긴다
  return notes.today.slice(-3).includes(owed) ? 1 : 0.2;
}

function byWeight(notes: Notes, plans: readonly Plan[]): Plan[] {
  return plans
    .filter((plan) => plan.weight > 0)
    .map((plan) => ({ plan, score: plan.weight * (0.6 + 0.8 * random(notes.dice)) }))
    .sort((a, b) => b.score - a.score)
    .map(({ plan }) => plan);
}

/** 아직 대꾸하지 않은 말. 나를 몰았거나, 모두에게 던진 물음이다 */
function unanswered(notes: Notes): Heard | undefined {
  const mine = notes.today.findLast((one) => one.byId === notes.me.id)?.seq ?? -1;
  const since = notes.today.filter((one) => one.seq > mine);
  const direct = since.findLast(
    (one) => one.toId === notes.me.id && one.line === null && one.gist !== 'idle' && one.gist !== 'unclear',
  );
  if (direct) return direct;
  const aboutMe = since.findLast(
    (one) => blames(one, notes.me.id) || (one.gist === 'police_clear' && one.aboutId === notes.me.id),
  );
  if (aboutMe) return aboutMe;
  return since.slice(-2).findLast((one) => one.toId === null && one.line === null && one.gist.startsWith('ask_'));
}

// ── 사실은 어떤지 ─────────────────────────────────────────

const isMafia = (notes: Notes) => notes.role === 'mafia';

/** 결백하다고 받아치는 대목. 마피아가 하면 거짓말이다 */
const denial = (notes: Notes) => (isMafia(notes) ? 'answer_lie' : 'answer');

function truthOf(notes: Notes, move: SpeakMove, plan: { targetId?: PlayerId; place?: PlaceId }): string | undefined {
  const place = plan.place ? PLACE_NAMES[plan.place] : '';
  const target = plan.targetId ? notes.person(plan.targetId).name : '';
  switch (move) {
    case 'trace_mine':
      return `${place}의 흔적은 본인이 남긴 것이다.`;
    case 'saw_fake':
      return `간밤에 ${place} 쪽에서 ${josa(target, '을/를')} 본 적이 없다.`;
    case 'deny_seen_lie':
      return `간밤에 ${place}에 있던 사람은 본인이 맞다.`;
    case 'answer_lie':
    case 'plead_lie':
      return '본인이 마피아다.';
    case 'alibi_lie': {
      const places = [...new Set(walkedLastNight(notes).map((walk) => PLACE_NAMES[walk.place]))];
      return `간밤에 방을 나와 ${places.join(', ')}에 있었다.`;
    }
    case 'police_fake':
    case 'police_more_fake':
      return `본인은 경찰이 아니라 마피아다. ${josa(target, '을/를')} 조사한 적도 없다.`;
    default:
      return undefined;
  }
}

function say(notes: Notes, move: SpeakMove, weight: number, rest: Omit<Plan, 'move' | 'weight' | 'lie'> = {}): Plan {
  const lie = truthOf(notes, move, rest);
  // 동료와 티격태격하는 척할 때는 애먼 사람을 모는 속마음이 맞지 않는다
  const mood = rest.mood === 'stir' && notes.partnerIds.includes(rest.targetId ?? '') ? 'pretend' : rest.mood;
  return { move, weight, ...rest, ...(mood && { mood }), ...(lie && { lie }) };
}

const walkedLastNight = (notes: Notes) => notes.walks.filter((walk) => walk.day === notes.day);

/** 간밤의 외출 가운데 뒤집은 카드로 이미 드러난 것. 이제 와서 잡아떼면 앞뒤가 안 맞는다 */
const shownWalks = (notes: Notes) =>
  notes.me.confessed ? walkedLastNight(notes).filter((walk) => walk.why === 'secret') : [];

/** 이미 경찰이라고 나섰는지. 나선 뒤에는 처음 밝히는 것처럼 말하지 않는다 */
const cameOut = (notes: Notes) => policeClaimants(notes).includes(notes.me.id);

const iSaid = (notes: Notes, ...gists: Heard['gist'][]) =>
  notes.today.some((one) => one.byId === notes.me.id && gists.includes(one.gist));

const SELF_DEFENSE: ReadonlySet<SpeakMove> = new Set<SpeakMove>(['answer', 'answer_lie', 'strike_back']);

/** 나에게 했거나, 대본에 없는 말로 모두에게 했다. 사람이 모두에게 한 말은 누군가 나서서 받는다 */
const isForMe = (notes: Notes, one: Heard) => one.toId === notes.me.id || (one.toId === null && one.line === null);

/**
 * 남들도 의심하는 사람을 모는 대목. 방금 그 사람이 나에게 말했거나 누가 나에게 그 사람을 감쌌으면
 * "저도요" 하는 말이 거기에 맞장구치는 소리로 들린다
 */
function pileOn(notes: Notes, id: PlayerId): SpeakMove {
  const last = notes.today.at(-1);
  const echoes = last && isForMe(notes, last) && (last.byId === id || (last.gist === 'shield' && last.aboutId === id));
  return echoes ? 'suspect' : 'join';
}

// ── 대답 ─────────────────────────────────────────────

function replies(mood: Mood, heard: Heard): Plan[] {
  const { notes } = mood;
  const { byId: fromId, aboutId } = heard;
  const me = notes.me.id;
  const otherId = aboutId === me ? null : aboutId;
  const answer = denial(notes);
  // 그 사람을 어떻게 보는지. 방금 카드를 뒤집었거나 경찰이라고 했으면 그 이야기부터 하고, 오늘 이미 몰아세웠으면 까닭을
  // 댄다. 이미 죽은 사람이면 내가 표를 준 적이 있을 때만 그 일을 돌아보고, 내가 몰던 동료를 두고는 할 말이 없다.
  // 그렇다고 남의 이야기에 제 결백을 늘어놓지는 않는다
  const stanceOn = (id: PlayerId) => {
    const fresh = reactions(mood).filter((plan) => plan.targetId === id);
    return [fresh, opinion(mood, id, fromId), because(notes, id)].find((plans) => plans.length > 0) ?? [];
  };
  // 내가 이미 몰던 사람을 남이 또 몰면 대본끼리는 그냥 넘긴다. 사람이 한 말이면 나도 까닭을 보탠다
  const seconded = (id: PlayerId) => (heard.line ? opinion(mood, id, fromId) : stanceOn(id));
  // 대본끼리 주고받은 대답은 거기서 끝낸다. 사람이 제 이야기를 했거나 누구를 감쌌으면 답한다
  const confided = (id: PlayerId = fromId) => (heard.line === null && isForMe(notes, heard) ? stanceOn(id) : []);
  // 대본끼리는 딴소리를 누구 앞으로 하지 않는다. 사람이 건넨 말에는 그 결에 맞춰 답한다
  const smallTalk = isForMe(notes, heard) ? [say(notes, 'idle', 8, { toId: fromId })] : [];

  switch (heard.gist) {
    case 'saw':
      if (aboutId !== me) return otherId ? seconded(otherId) : traceAsked(mood, heard);
      return heard.place ? placed(mood, fromId, heard.place) : deflect(mood, heard);
    case 'suspect':
    case 'join':
    case 'vote_odd':
      // "이 중에 마피아가 있어요"는 나를 모는 말이 아니라 누구 같으냐는 말이다
      if (!aboutId) return pointing(mood);
      return otherId ? seconded(otherId) : deflect(mood, heard);
    case 'strike_back':
      // 서로 삿대질만 이어지지 않게 한 번 받고 놓는다
      return [say(notes, answer, 2, { toId: fromId })];
    case 'doubt':
      return [...reveal(mood, 6), ...deflect(mood, heard).filter((plan) => !cameOut(notes) || plan.move !== answer), ...standing(notes, fromId)];
    case 'police_hit':
    case 'police_counter':
      return aboutId === me ? exposedBy(mood, fromId) : [];
    case 'police_clear':
      if (aboutId !== me || notes.role === 'police') return [];
      // 경찰이 아예 없거나 이미 죽어 드러났으면 그 말은 거짓이다
      if (policeLeft(notes) === 0) return [say(notes, 'doubt', reacted(notes, fromId) ? 0 : 5, { targetId: fromId, toId: fromId })];
      return [say(notes, 'believe', believed(notes, me, fromId) ? 0 : 5, { targetId: fromId })];
    case 'trace_ask':
      return [...(heard.toId === null ? sightingPlans(mood, 9) : []), ...traceAsked(mood, heard)];
    case 'alibi': {
      // 방에 있었다는 사람을 내가 봤다
      const untold = sightingPlans(mood, 10).filter((plan) => plan.targetId === fromId);
      return untold.length > 0 ? untold : [...caught(notes, heard), ...confided()];
    }
    case 'deny_seen':
    case 'admit_seen':
      return [...caught(notes, heard), ...confided()];
    case 'plead_doctor':
    case 'answer':
    case 'shrug':
    case 'keep_secret':
      return confided();
    case 'shield': {
      if (otherId) return confided(otherId);
      // 나를 믿는다는 사람은 나도 좋게 말해 준다. 미덥지 않아도 바로 찌르지는 않고 딴소리로 넘긴다
      const kind = confided().filter((plan) => STANCES[plan.move]);
      return kind.length > 0 ? kind : smallTalk;
    }
    case 'ask_where': {
      if (!otherId) return whereabouts(mood, fromId);
      const saw = sightingPlans(mood, 9).filter((plan) => plan.targetId === otherId);
      return saw.length > 0 ? saw : stanceOn(otherId);
    }
    case 'ask_saw': {
      const saw = sightingPlans(mood, 9);
      if (saw.length > 0) return saw;
      return whereabouts(mood, fromId);
    }
    case 'ask_secret':
      if (otherId) return stanceOn(otherId);
      if (notes.me.confessed) return [say(notes, answer, 4, { toId: fromId })];
      return [say(notes, 'keep_secret', 6, { toId: fromId }), ...flipPlans(mood, 1.2)];
    case 'ask_role':
      if (otherId) return stanceOn(otherId);
      if (cameOut(notes)) return [...reveal(mood, 8), ...standing(notes, fromId)];
      // 변론에서 의사라고 밝힌 사람이 이제 와서 숨기지 않는다
      if (notes.heard.some((one) => one.byId === me && one.gist === 'plead_doctor')) return [say(notes, 'plead_doctor', 7, { toId: fromId })];
      return [say(notes, 'keep_role', 7, { toId: fromId }), ...reveal(mood, 3)];
    case 'nudge':
    case 'ask_who':
      return otherId ? stanceOn(otherId) : pointing(mood);
    case 'ask_why': {
      // 모두에게 물은 까닭은 내가 몬 사람 이야기가 아닐 수 있다. 이름이 없으면 하던 이야기를 이어 간다
      if (heard.toId === null) return otherId ? stanceOn(otherId) : [];
      // 누구 이야기인지 말하지 않았으면 내가 오늘 마지막으로 입에 올린 사람 이야기다
      const last = notes.today.findLast((one) => one.byId === me && (blames(one) || one.gist in STANCES));
      const about = otherId ?? last?.aboutId;
      const why = because(notes, about ?? fromId);
      if (why.length > 0) return why;
      return about ? stanceOn(about) : [say(notes, answer, 6, { toId: fromId })];
    }
    case 'ask_vote': {
      // 누구 표인지 말하지 않았으면 마지막으로 재판에 오른 사람 이야기다
      const about = otherId ?? notes.trials.at(-1)?.nomineeId;
      if (!about) return [];
      const why = because(notes, about);
      return why.length > 0 ? why : stanceOn(about);
    }
    case 'idle':
      return smallTalk;
    case 'unclear':
      // 모두에게 한 맞장구나 재촉에는 하던 이야기를 이어 간다
      return heard.toId === me ? smallTalk : [];
    default:
      return [];
  }
}

/** 누가 수상하냐는 물음 */
function pointing(mood: Mood): Plan[] {
  return [
    ...reactions(mood),
    ...sightingPlans(mood, 6),
    ...accusations(mood).map((plan) => ({ ...plan, weight: 3 + plan.weight })),
  ];
}

/** 이미 경찰이라고 나선 사람에게 정말이냐고 물었을 때. 결백하다고 하면 경찰이 아니라는 말로 들린다 */
function standing(notes: Notes, toId: PlayerId): Plan[] {
  if (!cameOut(notes)) return [];
  if (notes.checks.size > 0) return [say(notes, 'plead_police_more', 2, { toId })];
  return [say(notes, 'strike_back', 2, { targetId: toId, toId, mood: 'stir' })];
}

/** 의심받았을 때 */
function deflect({ notes }: Mood, heard: Heard): Plan[] {
  const fromId = heard.byId;
  const mine = notes.today.filter((one) => one.byId === notes.me.id);
  const struck = mine.some((one) => one.gist === 'strike_back' && one.aboutId === fromId);
  const pressed = accusersOf(notes, notes.me.id).size;
  return [
    say(notes, denial(notes), 4, { toId: fromId }),
    say(notes, 'strike_back', struck ? 0 : 1 + notes.traits.fight * 5, {
      targetId: fromId,
      toId: fromId,
      mood: 'stir',
    }),
    ...flipPlans({ notes }, 1.7),
    ...(pressed >= 2 ? reveal({ notes }, 12) : []),
  ];
}

/** 어디서 봤다는 말을 들었을 때 */
function placed(mood: Mood, fromId: PlayerId, place: PlaceId): Plan[] {
  const { notes } = mood;
  const { frank, fight } = notes.traits;
  const rest = { place, toId: fromId };
  const answer = say(notes, denial(notes), 3, { toId: fromId });
  if (shownWalks(notes).some((walk) => walk.place === place)) return [answer];
  const back = say(notes, 'strike_back', 1 + fight * 2, { targetId: fromId, toId: fromId, mood: 'stir' });
  if (!wasAt(notes, place)) {
    return iSaid(notes, 'deny_seen') ? [answer, back] : [say(notes, 'deny_seen', 9, rest)];
  }
  // 한번 잡아뗐으면 끝까지 잡아떼고, 인정했으면 더 말하지 않는다
  if (iSaid(notes, 'admit_seen')) return [...flipPlans(mood, 1.5), say(notes, 'keep_secret', 4, { toId: fromId })];
  if (iSaid(notes, 'deny_seen', 'alibi')) {
    return [...flipPlans(mood, 1.5), say(notes, 'deny_seen_lie', 5, rest), answer];
  }
  return [
    say(notes, 'admit_seen', 2 + frank * 5, rest),
    say(notes, 'deny_seen_lie', (isMafia(notes) ? 4 : 2) + (1 - frank) * 4, rest),
    ...flipPlans(mood, 1),
  ];
}

/** 간밤에 어디 있었냐는 물음 */
function whereabouts(mood: Mood, fromId: PlayerId): Plan[] {
  const { notes } = mood;
  if (walkedLastNight(notes).length === 0) return [say(notes, 'alibi', 8, { toId: fromId })];
  if (shownWalks(notes).length > 0) return [say(notes, denial(notes), 8, { toId: fromId })];
  if (iSaid(notes, 'admit_seen')) return [say(notes, 'keep_secret', 6, { toId: fromId }), ...flipPlans(mood, 1)];
  return [say(notes, 'alibi_lie', 8, { toId: fromId }), ...flipPlans(mood, 0.6)];
}

function traceAsked(mood: Mood, heard: Heard): Plan[] {
  const { notes } = mood;
  const toId = heard.byId;
  const walks = walkedLastNight(notes);
  const place = heard.place ?? notes.traces.findLast((trace) => trace.day === notes.day)?.place;
  const answer = say(notes, denial(notes), 8, { toId });
  const mine = walks.find((walk) => walk.leftTrace);
  if (mine && (!place || mine.place === place)) {
    if (notes.me.confessed) return [answer];
    return [say(notes, 'trace_mine', 8, { place: mine.place, toId }), ...flipPlans(mood, 1)];
  }
  // 누가 나를 봤다는 말이 아니니 봤다는 말에 하듯 펄쩍 뛰지 않는다
  if (place && !wasAt(notes, place)) return walks.length === 0 ? [say(notes, 'alibi', 8, { toId })] : [answer];
  return deflect(mood, heard);
}

/** 경찰이라는 사람이 나를 마피아라고 하거나, 내 말이 가짜라고 했을 때 */
function exposedBy(mood: Mood, fromId: PlayerId): Plan[] {
  const { notes } = mood;
  const toThem = { targetId: fromId, toId: fromId };
  if (notes.role === 'police') return [say(notes, 'police_counter', 60, toThem)];
  const doubt = say(notes, 'doubt', reacted(notes, fromId) ? 0 : 6, { ...toThem, mood: 'stir' });
  if (!isMafia(notes)) {
    return [
      doubt,
      say(notes, 'answer', 4, { toId: fromId }),
      say(notes, 'strike_back', 2 + notes.traits.fight * 3, toThem),
      ...flipPlans(mood, 0.8),
    ];
  }
  const fake = canPosePolice(notes) && !hitBefore(notes, fromId) ? 3 + notes.traits.sly * 7 : 0;
  return [say(notes, cameOut(notes) ? 'police_more_fake' : 'police_fake', fake, toThem), doubt, say(notes, 'answer_lie', 5, { toId: fromId })];
}

/** 누구를 어떻게 보느냐는 물음 */
function opinion(mood: Mood, id: PlayerId, askerId: PlayerId): Plan[] {
  const { notes, doubts, base } = mood;
  const { alive } = notes.person(id);
  if (!alive || id === notes.me.id) return [];
  const partner = notes.partnerIds.includes(id);
  const kind = { targetId: id, mood: partner ? 'cover' : 'pretend' } as const;
  const inclined = partner ? notes.hunch('동료', notes.day) < 0.6 : (doubts.get(id) ?? 0) < base;
  // 누가 물었다고 오늘 한 말을 그 자리에서 뒤집지 않는다
  const trusted = sideToday(notes, id) ?? inclined;
  const joined = notes.today.some((one) => one.byId === notes.me.id && blames(one, id));
  const others = [...accusersOf(notes, id)].some((one) => one !== notes.me.id);
  // 아무도 몰지 않는 사람을 감싸면 없는 일을 있었다고 하는 셈이다
  if (trusted) return [others ? say(notes, 'shield', 5, kind) : say(notes, 'trust', 5, { ...kind, toId: askerId })];
  if (joined) return [];
  const rest = { targetId: id, toId: id, mood: partner ? 'cut' : 'stir' } as const;
  return [say(notes, others ? pileOn(notes, id) : 'suspect', 5, rest)];
}

/** 이 사람을 몰았던 까닭. 몬 적이 없거나, 오늘은 편을 들었거나, 살아 있는 동료면 댈 것이 없다 */
function because(notes: Notes, id: PlayerId): Plan[] {
  const me = notes.me.id;
  const { alive, role } = notes.person(id);
  const voted =
    notes.ballots.some((one) => one.votes.some((vote) => vote.byId === me && vote.forId === id)) ||
    notes.trials.some((one) => one.nomineeId === id && one.guilty.includes(me));
  // 이미 죽은 사람이면 그때 왜 그랬는지를 돌아본다
  if (!alive) return voted ? [say(notes, role === 'mafia' ? 'voted_right' : 'voted_wrong', 8, { targetId: id })] : [];
  const blamed = voted || notes.heard.some((one) => one.byId === me && blames(one, id));
  if (!blamed || sideToday(notes, id) || notes.partnerIds.includes(id)) return [];
  const rest = { targetId: id, toId: id, mood: 'stir' } as const;
  const odd = oddVotes(notes, id)[0];
  return [
    ...(odd ? [say(notes, 'vote_odd', 7, { ...rest, otherId: odd })] : []),
    say(notes, 'suspect', 6, rest),
  ];
}

/**
 * 내가 봤다고 한 사람이 거기 갔다거나 안 갔다고 대답했을 때. 다른 곳에 있었다는 말도 안 갔다는 말이다.
 * 지어낸 목격담이면 붙들지 않고 말을 돌린다. 말버릇 없이 거짓말을 거듭하게 되기 때문이다
 */
function caught(notes: Notes, heard: Heard): Plan[] {
  const saw = notes.today.find((one) => one.byId === notes.me.id && one.gist === 'saw' && one.aboutId === heard.byId);
  if (heard.line || !saw?.place || iSaid(notes, 'caught_admit', 'caught_deny')) return [];
  if (!notes.sightings.some((one) => one.day === notes.day && one.seenId === heard.byId && one.place === saw.place)) return [];
  const admitted = heard.gist === 'admit_seen' && (heard.place ?? saw.place) === saw.place;
  return [
    say(notes, admitted ? 'caught_admit' : 'caught_deny', 20, {
      targetId: heard.byId,
      place: saw.place,
      toId: heard.byId,
      mood: 'stir',
    }),
  ];
}

// ── 카드와 정체 ─────────────────────────────────────────

/** 카드를 뒤집을 만한지. 몰릴수록, 카드가 간밤의 일을 설명해 줄수록 */
function flipPlans({ notes }: Pick<Mood, 'notes'>, weight: number): Plan[] {
  if (!notes.view.canConfess || notes.me.confessed || notes.role === 'police') return [];
  const seen = notes.today.filter((one) => one.gist === 'saw' && one.aboutId === notes.me.id && one.place);
  const own = notes.walks.filter((walk) => walk.why === 'secret').map((walk) => walk.place);
  const explained = seen.some((one) => own.includes(one.place!));
  // 카드에 없는 곳에서 목격됐으면 뒤집는 순간 더 몰린다
  if (seen.length > 0 && !explained) return [];
  const pressed = accusersOf(notes, notes.me.id).size;
  if (isMafia(notes) && !explained && pressed < 2) return [];
  const value = notes.traits.frank * ((explained ? 5 : 0) + Math.min(3, pressed) * 2.4);
  return [say(notes, 'flip', value * weight * (isMafia(notes) ? 0.7 : 1))];
}

/** 경찰이 알아낸 것을 꺼낸다 */
function reveal({ notes }: Pick<Mood, 'notes'>, weight: number): Plan[] {
  if (notes.role !== 'police') return [];
  const told = (id: PlayerId) =>
    notes.heard.some((one) => one.byId === notes.me.id && one.aboutId === id && saysPolice(one));
  const known = [...notes.checks].filter(([id]) => notes.person(id).alive && !told(id));
  const [hit, clear] = cameOut(notes)
    ? (['police_more_hit', 'police_more_clear'] as const)
    : (['police_hit', 'police_clear'] as const);
  return known.map(([id, mafia]) =>
    mafia
      ? say(notes, hit, weight * 2, { targetId: id, toId: id })
      : say(notes, clear, weight * (accusersOf(notes, id).size > 0 ? 1 : 0.6), { targetId: id }),
  );
}

const hitBefore = (notes: Notes, id: PlayerId) =>
  notes.heard.some((one) => one.byId === notes.me.id && one.gist === 'police_hit' && one.aboutId === id);

/** 경찰 행세가 바로 들통나지 않을 판인지 */
function canPosePolice(notes: Notes): boolean {
  if (policeLeft(notes) === 0) return false;
  return !policeClaimants(notes).some((id) => notes.partnerIds.includes(id));
}

const reacted = (notes: Notes, id: PlayerId) =>
  notes.heard.some(
    (one) => one.byId === notes.me.id && one.aboutId === id && (one.gist === 'believe' || one.gist === 'doubt'),
  );

const believed = (notes: Notes, byId: PlayerId, id: PlayerId) =>
  notes.heard.some((one) => one.byId === byId && one.gist === 'believe' && one.aboutId === id);

function policeTurns(mood: Mood): Plan[] {
  const { notes } = mood;
  if (notes.role !== 'police') return [];
  const rival = policeClaimants(notes).find(
    (id) =>
      id !== notes.me.id &&
      notes.person(id).alive &&
      !notes.heard.some((one) => one.byId === notes.me.id && one.gist === 'police_counter' && one.aboutId === id),
  );
  if (rival) return [say(notes, 'police_counter', 50, { targetId: rival, toId: rival })];

  const lastWords = notes.turnsLeft <= notes.others.length;
  const foundMafia = [...notes.checks].some(([id, mafia]) => mafia && notes.person(id).alive);
  // 이미 나섰으면 새로 알아낸 것은 바로 말한다
  if (cameOut(notes)) return reveal(mood, 20);
  if (notes.brink) return reveal(mood, 25);
  const ready = notes.hunch('폭로', notes.day) < 0.85;
  if (foundMafia && ready) return reveal(mood, lastWords ? 25 : 5);
  const cornered = [...notes.checks].some(
    ([id, mafia]) => !mafia && notes.person(id).alive && accusersOf(notes, id).size >= 2,
  );
  return cornered ? reveal(mood, 5) : [];
}

function mafiaTurns(mood: Mood): Plan[] {
  const { notes, doubts } = mood;
  if (!isMafia(notes)) return [];
  const plans: Plan[] = [];
  const { sly } = notes.traits;
  const prey = notes.others
    .filter((one) => !notes.partnerIds.includes(one.id))
    .sort((a, b) => (doubts.get(b.id) ?? 0) - (doubts.get(a.id) ?? 0));

  const claimants = policeClaimants(notes);
  const mine = cameOut(notes);
  const bold = mine || (notes.day >= 2 && claimants.length === 0 && notes.hunch('행세', notes.day) < sly * 0.35);
  if (bold && canPosePolice(notes) && !iSaid(notes, 'police_hit')) {
    const cleared = new Set(notes.heard.filter((one) => one.gist === 'police_clear').map((one) => one.aboutId));
    const victim = prey.find((one) => !hitBefore(notes, one.id) && !cleared.has(one.id));
    if (victim) plans.push(say(notes, mine ? 'police_more_fake' : 'police_fake', mine ? 8 : 6, { targetId: victim.id, toId: victim.id }));
  }

  // 목격담은 하루에 하나면 된다. 둘이 되면 서로 견주게 된다
  const anySaw = notes.today.some((one) => one.gist === 'saw');
  const mySaw = notes.heard.some((one) => one.byId === notes.me.id && one.gist === 'saw');
  const reallySaw = notes.sightings.find((one) => one.day === notes.day)?.seenId;
  if (!anySaw && !mySaw && !reallySaw && notes.hunch('목격담', notes.day) < 0.15 + sly * 0.35) {
    const atHome = new Set(notes.today.filter((one) => one.gist === 'alibi').map((one) => one.byId));
    const victim = prey.find((one) => !atHome.has(one.id) && lurk(notes, one.id));
    const place = victim && lurk(notes, victim.id);
    if (victim && place) plans.push(say(notes, 'saw_fake', 4, { targetId: victim.id, place, toId: victim.id }));
  }

  for (const partnerId of notes.partnerIds) {
    const accusers = accusersOf(notes, partnerId);
    const hit = notes.today.some((one) => one.gist === 'police_hit' && one.aboutId === partnerId);
    if (hit || accusers.size >= 2) {
      if (!accusers.has(notes.me.id)) {
        plans.push(say(notes, pileOn(notes, partnerId), hit ? 4 : 1.5, { targetId: partnerId, toId: partnerId, mood: 'cut' }));
      }
    } else if (accusers.size === 1 && !shielded(notes, partnerId)) {
      plans.push(say(notes, 'shield', 1.5, { targetId: partnerId, mood: 'cover' }));
    }
  }
  return plans;
}

/** 이 사람이 있었다고 둘러대도 이상하지 않을 곳 */
function lurk(notes: Notes, id: PlayerId): PlaceId | null {
  const card = notes.cardPlace(id);
  if (card) return null;
  const known = new Set(notes.view.players.map((player) => notes.cardPlace(player.id)));
  const trace = notes.traces.find((one) => one.day === notes.day)?.place;
  if (trace && !known.has(trace) && !wasAt(notes, trace)) return trace;
  return wasAt(notes, 'corridor') ? null : 'corridor';
}

const shielded = (notes: Notes, id: PlayerId) => notes.today.some((one) => one.gist === 'shield' && one.aboutId === id);

// ── 내 차례 ───────────────────────────────────────────

function turns(mood: Mood): Plan[] {
  const { notes } = mood;
  return [
    ...policeTurns(mood),
    ...mafiaTurns(mood),
    ...reactions(mood),
    ...tracePlans(notes),
    ...sightingPlans(mood, sightingUrge(notes)),
    ...accusations(mood),
    ...shields(mood),
    ...nudges(notes),
    ...smallTalk(notes),
  ];
}

function openings(notes: Notes): Plan[] {
  const opened = notes.today.map((one) => one.gist).filter((gist) => gist.startsWith('open_'));
  if (notes.today.length > 2 || opened.length > 1) return [];
  const weight = opened.length === 0 ? 80 : 0;
  if (notes.day === 1) return [say(notes, 'open_first', weight)];
  const morning = notes.view.log.findLast((event) => event.type === 'morning');
  const { victimId, locked } = morning?.type === 'morning' ? morning : { victimId: null, locked: false };
  const first = victimId
    ? say(notes, 'open_death', weight, { targetId: victimId })
    : say(notes, locked ? 'open_keys' : 'open_saved', weight);
  // 끝이 가까운 아침에는 다른 사람이 그 이야기를 이어받는다
  const gone = notes.view.players.filter((one) => !one.alive).length;
  const closing = notes.brink && gone >= 2 && !opened.includes('open_brink');
  return closing ? [first, say(notes, 'open_brink', opened.length === 0 ? 40 : 6)] : [first];
}

/** 방금 뒤집힌 카드와 경찰이라는 말에 */
function reactions(mood: Mood): Plan[] {
  const { notes, doubts, base } = mood;
  const plans: Plan[] = [];
  const mafia = isMafia(notes);

  const flip = notes.flips.findLast((one) => one.day === notes.day && one.playerId !== notes.me.id);
  if (flip) {
    const since = notes.today.filter((one) => one.seq > flip.seq);
    const seen = since.filter((one) => one.gist === 'see_flip');
    if (since.length <= 2 && seen.length < 2 && !seen.some((one) => one.byId === notes.me.id)) {
      plans.push(say(notes, 'see_flip', seen.length === 0 ? 30 : 6, { targetId: flip.playerId }));
    }
  }

  for (const id of policeClaimants(notes)) {
    if (id === notes.me.id || !notes.person(id).alive || notes.role === 'police' || reacted(notes, id)) continue;
    // 어제 변론에서 경찰이라고 밝히고 살아남았으면 오늘 그 이야기부터 나온다
    const claim = notes.heard.findLast(
      (one) =>
        one.byId === id && saysPolice(one) && one.day >= notes.day - (one.defense ? 1 : 0),
    );
    if (!claim || claim.aboutId === notes.me.id) continue;
    const said = notes.today.filter((one) => one.aboutId === id);
    const partner = notes.partnerIds.includes(id);
    const trusts = mafia
      ? !cameOut(notes) && !notes.partnerIds.includes(claim.aboutId ?? '') && notes.hunch('맞장구', id) < (partner ? 0.85 : 0.5)
      : (doubts.get(id) ?? 0) < base;
    const move = trusts ? 'believe' : 'doubt';
    if (said.filter((one) => one.gist === move).length >= 2) continue;
    const tone = partner ? (trusts ? 'cover' : 'cut') : trusts ? 'pretend' : 'stir';
    plans.push(say(notes, move, 14, { targetId: id, toId: trusts ? null : id, mood: tone }));
  }
  return plans;
}

function tracePlans(notes: Notes): Plan[] {
  const trace = notes.traces.find((one) => one.day === notes.day);
  if (!trace) return [];
  const asked = notes.today.findLast((one) => one.gist === 'trace_ask');
  if (walkedLastNight(notes).some((walk) => walk.leftTrace)) {
    if (!asked || notes.me.confessed || iSaid(notes, 'shrug')) return [];
    const fresh = notes.today.at(-1) === asked;
    return [say(notes, 'trace_mine', fresh ? 9 : 2, { place: trace.place })];
  }
  const shown = notes.view.players.filter((one) => one.confessed && one.alive);
  const explained = shown.some((one) => notes.cardPlace(one.id) === trace.place);
  // 누가 거기 있었는지 오늘 이미 말이 나왔으면 처음처럼 묻지 않는다
  const named = notes.today.some((one) => one.place === trace.place && (one.gist === 'saw' || one.gist === 'admit_seen'));
  if (asked || explained || named) return [];
  return [say(notes, 'trace_ask', notes.today.length <= 4 ? 6 : 2.5, { place: trace.place })];
}

function sightingUrge(notes: Notes): number {
  const late = notes.turnsLeft <= notes.others.length ? 5 : 0;
  return (notes.today.length === 0 ? 0 : notes.traits.open * 7) + late;
}

/** 간밤에 내가 본 것. "간밤에"라고 말하므로 그날 아침에 안 것만 꺼낸다 */
function sightingPlans(mood: Mood, weight: number): Plan[] {
  const { notes, doubts, base } = mood;
  return notes.sightings.flatMap(({ day, place, seenId }) => {
    if (day !== notes.day || !notes.person(seenId).alive || notes.partnerIds.includes(seenId)) return [];
    if (notes.today.some((one) => one.byId === notes.me.id && one.gist === 'saw')) return [];
    const doubt = doubts.get(seenId) ?? 0;
    // 결백한 줄 아는 사람을 괜히 세우지 않는다
    const onDuty = place === 'corridor' && policeClaimants(notes).includes(seenId);
    const worth = doubt < base * 0.4 || (onDuty && doubt < base) ? 0.05 : notes.cardPlace(seenId) === place ? 0.2 : 1;
    return [say(notes, 'saw', weight * worth, { targetId: seenId, place, toId: seenId, mood: 'stir' })];
  });
}

/** 이 사람이 던진 표 가운데 이제 와서 이상해 보이는 것. 표를 받은 죽은 시민을 돌려준다 */
function oddVotes(notes: Notes, id: PlayerId): PlayerId[] {
  return notes.ballots.flatMap(({ votes }) => {
    const forId = votes.find((vote) => vote.byId === id)?.forId;
    if (!forId || forId === notes.me.id) return [];
    const { alive, role } = notes.person(forId);
    if (alive || role === 'mafia' || role === null) return [];
    if (votes.some((vote) => vote.byId === notes.me.id && vote.forId === forId)) return [];
    const said = notes.heard.some((one) => one.gist === 'vote_odd' && one.aboutId === id && one.otherId === forId);
    return said ? [] : [forId];
  });
}

function accusations(mood: Mood): Plan[] {
  const { notes, doubts, base } = mood;
  const suspects = notes.others
    .filter((one) => !notes.partnerIds.includes(one.id))
    .map((one) => ({ id: one.id, doubt: doubts.get(one.id) ?? 0 }))
    .sort((a, b) => b.doubt - a.doubt)
    .slice(0, 3);
  // 하루에 여러 사람을 번갈아 찌르면 아무도 의심하지 않는 것과 같다. 마피아를 찾아낸 경찰은 그 사람만 본다
  const poked = new Set(notes.today.filter((one) => one.byId === notes.me.id && blames(one)).map((one) => one.aboutId));
  const found = [...poked].some((id) => id !== null && notes.checks.get(id));
  const focus = 0.5 ** poked.size * (found ? 0.3 : 1);
  return suspects.flatMap(({ id, doubt }, rank) => {
    if (doubt < base * 0.75 && rank > 0) return [];
    const accusers = accusersOf(notes, id);
    if (accusers.has(notes.me.id)) return [];
    const weight = (focus * (2 + 12 * Math.max(0, doubt - base))) / (1 + rank * 0.8);
    const rest = { targetId: id, toId: id, mood: 'stir' } as const;
    const plans: Plan[] = [];
    const odd = oddVotes(notes, id)[0];
    if (odd) plans.push(say(notes, 'vote_odd', weight * 1.8, { ...rest, otherId: odd }));
    if (accusers.size === 0) plans.push(say(notes, 'suspect', weight, rest));
    else if (notes.today.filter((one) => one.gist === 'join' && one.aboutId === id).length < 2) {
      const fresh = notes.today.slice(-2).some((one) => blames(one, id));
      plans.push(say(notes, pileOn(notes, id), weight * (0.7 + notes.traits.herd * 0.8) * (fresh ? 1.5 : 1), rest));
    }
    return plans;
  });
}

function shields(mood: Mood): Plan[] {
  const { notes, doubts, base } = mood;
  return notes.others.flatMap(({ id }) => {
    if (notes.partnerIds.includes(id) || shielded(notes, id)) return [];
    const accusers = accusersOf(notes, id);
    if (accusers.size === 0 || accusers.has(notes.me.id)) return [];
    const doubt = doubts.get(id) ?? 0;
    if (doubt > base) return [];
    const fresh = notes.today.slice(-2).some((one) => blames(one, id));
    if (accusers.size < 2 && !fresh) return [];
    const crowd = accusers.size >= 2 ? 9 : 3;
    return [say(notes, 'shield', notes.traits.warm * crowd * (doubt < base * 0.4 ? 1.5 : 1), { targetId: id })];
  });
}

/** 오늘 아직 말도 없고 아무도 부르지 않은 사람에게 말을 건다. 사람은 끼어들 때를 놓치기 쉬우니 먼저 챙긴다 */
function nudges(notes: Notes): Plan[] {
  if (notes.today.length < 3 || notes.today.at(-1)?.gist === 'nudge') return [];
  const noticed = new Set(notes.today.flatMap((one) => [one.byId, one.toId]));
  return notes.others
    .filter((one) => !noticed.has(one.id))
    .map((one) => say(notes, 'nudge', one.human ? 7 : 0.8, { targetId: one.id, toId: one.id }));
}

function smallTalk(notes: Notes): Plan[] {
  const idles = notes.today.filter((one) => one.gist === 'idle');
  if (notes.today.length < 2 || idles.length >= 2 || iSaid(notes, 'idle')) return [];
  // 누가 누구에게 말을 건 바로 뒤에 딴소리로 끊지 않는다
  const last = notes.today.at(-1);
  if (last?.gist === 'idle' || last?.toId) return [];
  return [say(notes, 'idle', (notes.brink ? 0.8 : 2) * notes.traits.chatty)];
}

/** 할 만한 말이 다 떨어졌을 때 */
function lastResorts({ notes, doubts }: Mood): Plan[] {
  const suspects = notes.others
    .filter((one) => !notes.partnerIds.includes(one.id))
    .sort((a, b) => (doubts.get(b.id) ?? 0) - (doubts.get(a.id) ?? 0));
  return [
    say(notes, 'idle', 1),
    ...suspects.map((one) => say(notes, 'suspect', 1, { targetId: one.id, toId: one.id, mood: 'stir' })),
    say(notes, denial(notes), 1),
  ];
}

// ── 마지막 변론 ─────────────────────────────────────────

export function plead(notes: Notes): Spoken | null {
  const mafia = isMafia(notes);
  const plain = say(notes, mafia ? 'plead_lie' : 'plead', 1);
  if (notes.role === 'police') {
    if (!cameOut(notes)) return speakOne(notes, [say(notes, 'plead_police', 1), plain]);
    // 첫날에 나선 경찰은 아직 알아낸 것이 없다. 다 알려 주었다고 할 수 없다
    const known = notes.checks.size > 0 ? [say(notes, 'plead_police_more', 1)] : [];
    return speakOne(notes, [...reveal({ notes }, 1), ...known, plain]);
  }
  if (notes.role === 'doctor') return speakOne(notes, [say(notes, 'plead_doctor', 1), plain]);

  // plead_flip은 "이래서 밤에 나갔다"는 말이다. 정말 비밀 때문에 나간 적이 있어야 하고, 카드에 없는 곳에서 목격됐으면 소용없다
  const own = notes.walks.filter((walk) => walk.why === 'secret').map((walk) => walk.place);
  const seen = notes.heard.filter((one) => one.gist === 'saw' && one.aboutId === notes.me.id && one.place);
  const elsewhere = seen.some((one) => !own.includes(one.place!));
  const useful = notes.view.canConfess && own.length > 0 && !(mafia && elsewhere);
  const urge = 0.35 + notes.traits.frank * 0.4 + (seen.length > 0 ? 0.3 : 0);
  const flips = useful && notes.hunch('마지막 카드', notes.day) < urge;
  return speakOne(notes, [...(flips ? [say(notes, 'plead_flip', 1)] : []), plain]);
}
