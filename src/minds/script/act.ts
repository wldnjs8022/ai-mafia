// 표, 찬반, 밤의 일. 고른 까닭은 모두 suspect.ts의 셈에서 온다.

import type { BallotMove, MafiaMood, NightMove } from '../../content/lines/moves.ts';
import { chance, pickWeighted, random } from '../../core/rng.ts';
import { isLockedNight } from '../../core/rules.ts';
import type { PlayerId } from '../../core/types.ts';
import { accusersOf, policeClaimants, policeLeft, sideToday, type Notes } from './notes.ts';
import { dangers, readRoom } from './suspect.ts';
import { ballotLine, mafiaAside, nightLine } from './voice.ts';

interface Vote<T> {
  choice: T;
  line: string;
  aside: string;
}

const best = (notes: Notes, ids: readonly PlayerId[], valueOf: (id: PlayerId) => number): PlayerId | null => {
  const ranked = ids.map((id) => ({ id, value: valueOf(id) + random(notes.dice) * 0.001 }));
  return ranked.sort((a, b) => b.value - a.value)[0]?.id ?? null;
};

/** 마피아는 표를 던지며 시민처럼 고민하지 않는다 */
function withLine<T>(notes: Notes, move: BallotMove, choice: T, mood: MafiaMood): Vote<T> {
  const { line, aside } = ballotLine(notes, move);
  return { choice, line, aside: notes.role === 'mafia' ? mafiaAside(notes, mood) : aside };
}

export function nominate(notes: Notes, options: readonly PlayerId[]): Vote<PlayerId | null> {
  const doubts = readRoom(notes, true);
  const room = readRoom(notes, false);
  const base = notes.mafiaLeft / Math.max(1, notes.others.length);
  const { herd } = notes.traits;
  const doubt = (id: PlayerId) => doubts.get(id) ?? 0;
  const talkedAbout = (id: PlayerId) => accusersOf(notes, id).size;

  if (notes.role === 'mafia') {
    const partners = options.filter((id) => notes.partnerIds.includes(id));
    // 오늘 편든 사람에게 그날 표를 던지면 스스로 들킨다
    const strangers = options.filter((id) => !notes.partnerIds.includes(id));
    const free = strangers.filter((id) => !sideToday(notes, id));
    const prey = free.length > 0 ? free : strangers;
    // 어차피 넘어갈 동료라면 먼저 손을 들어 믿음을 산다
    const worst = best(notes, options, (id) => room.get(id) ?? 0);
    const sinking = partners.find((id) => id === worst && talkedAbout(id) >= 2);
    if (sinking && !notes.brink && notes.hunch('손절', notes.day) < 0.6) return withLine(notes, 'vote', sinking, 'cut');
    const danger = dangers(notes);
    // 표가 갈리는 마지막 날에는 남이 이미 고른 사람에게 얹는 것이 가장 싸다
    const crowd = notes.brink ? 0.4 : 0.12;
    const target = best(notes, prey, (id) => doubt(id) + talkedAbout(id) * crowd + (danger.get(id) ?? 0) * 0.15);
    return withLine(notes, 'vote', target, 'stir');
  }

  const target = best(notes, options, (id) => doubt(id) + talkedAbout(id) * (0.02 + herd * 0.05));
  const vague = !target || doubt(target) < base * 1.15;
  if (vague && !notes.brink && chance(notes.dice, 0.3 - herd * 0.2)) return withLine(notes, 'abstain', null, 'pretend');
  return withLine(notes, 'vote', target, 'stir');
}

export function judge(notes: Notes, nomineeId: PlayerId): Vote<boolean> {
  const doubts = readRoom(notes, true);
  const doubt = doubts.get(nomineeId) ?? 0;
  const base = notes.mafiaLeft / Math.max(1, notes.others.length);
  const sway = (random(notes.dice) - 0.5) * 0.12;

  if (notes.role === 'mafia') {
    if (notes.partnerIds.includes(nomineeId)) {
      const lost = (readRoom(notes, false).get(nomineeId) ?? 0) > 0.7;
      const cut = lost && !notes.brink && notes.hunch('손절', notes.day) < 0.7;
      return withLine(notes, cut ? 'guilty' : 'spare', cut, cut ? 'cut' : 'cover');
    }
    // 뻔히 결백해 보이는 사람까지 보내려 들면 표가 남는다
    const guilty = notes.brink || (!sideToday(notes, nomineeId) && (doubt > base * 0.6 || chance(notes.dice, 0.5)));
    return withLine(notes, guilty ? 'guilty' : 'spare', guilty, guilty ? 'stir' : 'pretend');
  }
  // 경찰이라는 사람이 둘이면 둘 다 수상해 보인다. 그래도 더 믿는 쪽을 먼저 보내지는 않는다
  const claimants = policeClaimants(notes).filter((id) => id !== notes.me.id && notes.person(id).alive);
  const better = claimants.includes(nomineeId) && claimants.some((id) => (doubts.get(id) ?? 0) > doubt);
  const guilty = !better && doubt + sway > base * (notes.brink ? 0.9 : 1.15);
  return withLine(notes, guilty ? 'guilty' : 'spare', guilty, 'pretend');
}

// ── 밤 ───────────────────────────────────────────────

interface NightChoice {
  targetId: PlayerId;
  text: string;
  aside: string;
}

function atNight(notes: Notes, move: NightMove, targetId: PlayerId): NightChoice {
  return { targetId, ...nightLine(notes, move, targetId) };
}

export function kill(notes: Notes, options: readonly PlayerId[]): NightChoice {
  const locked = isLockedNight(notes.view);
  const heard = notes.view.log.findLast((event) => event.type === 'whisper' && event.day === notes.day);
  const asked = heard?.type === 'whisper' && heard.playerId !== notes.me.id ? heard.targetId : null;
  if (asked && options.includes(asked) && chance(notes.dice, 0.85)) {
    return atNight(notes, locked ? 'whisper_keys_agree' : 'whisper_agree', asked);
  }

  const danger = dangers(notes);
  const room = readRoom(notes, false);
  const targetId = pickWeighted(notes.dice, options, (id) => {
    // 다들 의심하는 사람은 살려 두는 편이 낫다
    return ((danger.get(id) ?? 0.1) * (1.1 - (room.get(id) ?? 0))) ** 2.5;
  });
  if (notes.partnerIds.length > 0) return atNight(notes, locked ? 'whisper_keys' : 'whisper', targetId);
  return atNight(notes, locked ? 'whisper_keys_alone' : 'whisper_alone', targetId);
}

export function check(notes: Notes, options: readonly PlayerId[]): NightChoice {
  const doubts = readRoom(notes, true);
  const targetId = best(notes, options, (id) => {
    const doubt = doubts.get(id) ?? 0;
    // 이미 다 아는 것과 다름없으면 캐 볼 까닭이 없다
    return (doubt > 0.92 ? 0.1 : doubt) + random(notes.dice) * 0.15;
  });
  return atNight(notes, 'check', targetId ?? options[0]!);
}

export function protect(notes: Notes, options: readonly PlayerId[]): NightChoice {
  const doubts = readRoom(notes, true);
  const claimants = policeLeft(notes) > 0 ? policeClaimants(notes) : [];
  const outed = notes.heard.some((one) => one.byId === notes.me.id && one.gist === 'plead_doctor');
  const targetId = pickWeighted(notes.dice, options, (id) => {
    if (id === notes.me.id) return outed ? 1.5 : 0.15;
    const trust = 1 - (doubts.get(id) ?? 0.5);
    return trust ** 3 * (claimants.includes(id) ? 8 : 1);
  });
  return atNight(notes, targetId === notes.me.id ? 'protect_self' : 'protect', targetId);
}
