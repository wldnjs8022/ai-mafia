// 누가 얼마나 수상한지 셈한다. 근거마다 무게(로그 승산)를 더하고, 남은 마피아의 수에 맞춰 확률로 바꾼다.

import type { PlaceId, PlayerId } from '../../core/types.ts';
import { accusersOf, blames, policeClaimants, policeLeft, saysPolice, wasAt, type Heard, type Notes } from './notes.ts';
import { leaning, traitsOf } from './traits.ts';

/** 이보다 크면 의심이 아니라 아는 것이다 */
const SURE = 20;

const WEIGHT = {
  /** 밤에 나온 것을 봤는데 왜 나왔는지 모른다 */
  seen: 0.5,
  /** 카드에 적힌 곳이 아닌 데서 봤다. 2층 복도는 경찰과 의사도 지난다 */
  seenElsewhere: 6,
  seenInCorridor: 1.1,
  /** 카드에 적힌 곳에서 봤다 */
  seenAtCard: 0.1,
  caughtDenying: 0.8,
  admitted: -0.5,
  flipped: -0.8,
  /** 처형된 사람이 마피아였다 */
  votedMafia: -0.25,
  condemnedMafia: -0.15,
  sparedMafia: 0.3,
  /** 처형된 사람이 시민이었다 */
  votedTown: 0.2,
  condemnedTown: 0.1,
  sparedTown: -0.2,
  /** 간밤에 죽은 사람이 의심하던 사람 */
  accusedByVictim: 0.2,
  shieldedMafia: 0.35,
  accusedMafia: -0.25,
  shieldedByMafia: 0.35,
  accusedByMafia: -0.25,
  accusedNow: 0.4,
  shieldedNow: -0.3,
  accusedMe: 0.5,
  silent: 0.15,
  tell: 0.4,
} as const;

const chanceOf = (score: number) => 1 / (1 + Math.exp(-score));

/** 확률의 합이 남은 마피아의 수가 되도록 모두를 똑같이 올리거나 내린다 */
function settle(scores: Map<PlayerId, number>, mafia: number): Map<PlayerId, number> {
  let low = -SURE;
  let high = SURE;
  const open = [...scores.values()].filter((score) => Math.abs(score) < SURE);
  const known = [...scores.values()].filter((score) => score >= SURE).length;
  const target = Math.min(open.length, Math.max(0, mafia - known));
  for (let i = 0; i < 24; i += 1) {
    const shift = (low + high) / 2;
    const sum = open.reduce((total, score) => total + chanceOf(score + shift), 0);
    if (sum < target) low = shift;
    else high = shift;
  }
  return new Map(
    [...scores].map(([id, score]) => [id, Math.abs(score) < SURE ? chanceOf(score + low) : score > 0 ? 1 : 0]),
  );
}

/**
 * 살아 있는 사람마다 마피아일 확률. 마피아의 눈으로 불러도 아는 것은 쓰지 않고 모두가 아는 것만 본다.
 * eye가 false면 내 치우침과 나만 아는 것을 빼고 방 안의 분위기만 본다. 이때는 나도 들어간다
 */
export function readRoom(notes: Notes, eye: boolean): Map<PlayerId, number> {
  const watched = eye ? notes.others : [...notes.others, notes.me];
  const facts = new Map(watched.map((player) => [player.id, evidence(notes, player.id, eye)]));
  const first = settle(facts, notes.mafiaLeft);

  // 누가 한 말인지에 따라 말의 무게가 다르다. 그래서 한 번 셈한 믿음으로 다시 셈한다
  const trust = (id: PlayerId) => (id === notes.me.id && eye ? 1 : 1 - (first.get(id) ?? 0.5));
  const scores = new Map(
    [...facts].map(([id, score]) => {
      if (Math.abs(score) >= SURE) return [id, score];
      let sum = score;
      for (const accuserId of accusersOf(notes, id)) {
        if (accuserId !== notes.me.id || !eye) sum += WEIGHT.accusedNow * trust(accuserId);
      }
      const shields = notes.today.filter((one) => one.gist === 'shield' && one.aboutId === id && one.byId !== id);
      for (const shieldId of new Set(shields.map((one) => one.byId))) sum += WEIGHT.shieldedNow * trust(shieldId);
      return [id, sum + claims(notes, id, eye, trust)];
    }),
  );
  return settle(scores, notes.mafiaLeft);
}

/** 이 사람이 이 장소에서 목격됐다는 것의 무게 */
function sightingWeight(notes: Notes, id: PlayerId, place: PlaceId): number {
  const card = notes.cardPlace(id);
  if (!card) return WEIGHT.seen;
  if (card === place) return WEIGHT.seenAtCard;
  return place === 'corridor' ? WEIGHT.seenInCorridor : WEIGHT.seenElsewhere;
}

function evidence(notes: Notes, id: PlayerId, eye: boolean): number {
  const townEye = eye && notes.role !== 'mafia';
  let score = 0;

  if (eye) {
    score += leaning(notes.me.id, id);
    score += (notes.hunch('첫인상', id) - 0.5) * 1.9 + (notes.hunch('오늘', notes.day, id) - 0.5) * 0.9;
  }
  if (townEye) {
    const checked = notes.checks.get(id);
    if (checked !== undefined) return checked ? SURE : -SURE;
    for (const { seenId, place, day } of notes.sightings) {
      if (seenId !== id) continue;
      score += sightingWeight(notes, id, place);
      const words = notes.heard.filter((one) => one.byId === id && one.day === day);
      if (words.some((one) => one.gist === 'alibi' || (one.gist === 'deny_seen' && one.place === place))) {
        score += WEIGHT.caughtDenying;
      }
      if (words.some((one) => one.gist === 'admit_seen' && one.place === place)) score += WEIGHT.admitted;
    }
  }

  // 밤에 누굴 봤다는 말
  const seenBefore = new Set<string>();
  for (const one of notes.heard) {
    if (one.gist !== 'saw' || !one.aboutId || !one.place) continue;
    const key = `${one.byId}:${one.aboutId}:${one.day}`;
    if (seenBefore.has(key)) continue;
    seenBefore.add(key);
    const witness = notes.person(one.byId);
    if (one.aboutId === id && !(eye && witness.id === notes.me.id)) {
      const credit = witness.alive || !witness.role ? 0.6 : witness.role === 'mafia' ? 0 : 1;
      score += Math.min(SURE - 1, sightingWeight(notes, id, one.place) * credit);
      const words = notes.heard.filter((word) => word.byId === id && word.day === one.day);
      if (words.some((word) => word.gist === 'admit_seen')) score += WEIGHT.admitted;
    }
    if (one.byId === id) {
      if (townEye && one.aboutId === notes.me.id) score += wasAt(notes, one.place, one.day) ? -0.4 : 5;
      else {
        const card = notes.cardPlace(one.aboutId);
        const seen = notes.person(one.aboutId);
        if (card === one.place) score -= 0.5;
        else if (card && !seen.alive && seen.role === 'citizen') score += 5;
        else if (card && one.place !== 'corridor') score += 0.8;
      }
    }
  }

  if (notes.flips.some((flip) => flip.playerId === id)) {
    const place = notes.cardPlace(id);
    score += WEIGHT.flipped - (notes.traces.some((trace) => trace.place === place) ? 0.3 : 0);
  }
  // 변론에서 막 꺼내 보인 것은 그 자리에서 마음을 흔든다
  if (notes.view.phase === 'verdict' && notes.view.nomineeId === id) {
    if (notes.flips.some((flip) => flip.playerId === id && flip.day === notes.day)) score -= 0.4;
  }

  score += record(notes, id);
  score += notes.silences.filter((one) => one === id).length * WEIGHT.silent;
  if (eye) {
    const { keen } = traitsOf(notes.me.id);
    const slips = notes.heard.filter((one) => one.byId === id && one.tell);
    const noticed = slips.filter((one) => notes.hunch('버릇', one.seq) < keen * 0.25);
    score += Math.min(2, noticed.length) * WEIGHT.tell;
    if (notes.today.some((one) => one.byId === id && blames(one, notes.me.id))) score += WEIGHT.accusedMe;
  }
  return score;
}

/** 표와 편들기. 죽어서 정체가 드러난 사람에 비추어 본다 */
function record(notes: Notes, id: PlayerId): number {
  let score = 0;
  for (const player of notes.view.players) {
    if (player.alive || !player.role) continue;
    const mafia = player.role === 'mafia';
    if (player.death?.cause === 'executed') {
      const trial = notes.trials.find((one) => one.nomineeId === player.id && one.day === player.death?.day);
      const voted = notes.ballots.some(
        (one) => one.day === trial?.day && one.votes.some((vote) => vote.byId === id && vote.forId === player.id),
      );
      if (voted) score += mafia ? WEIGHT.votedMafia : WEIGHT.votedTown;
      if (trial?.guilty.includes(id)) score += mafia ? WEIGHT.condemnedMafia : WEIGHT.condemnedTown;
      if (trial?.spared.includes(id)) score += mafia ? WEIGHT.sparedMafia : WEIGHT.sparedTown;
    }
    const about = (byId: PlayerId, aboutId: PlayerId, gist: 'blame' | 'shield') =>
      notes.heard.some(
        (one) =>
          one.byId === byId && one.aboutId === aboutId && (gist === 'shield' ? one.gist === 'shield' : blames(one)),
      );
    if (mafia) {
      if (about(id, player.id, 'shield')) score += WEIGHT.shieldedMafia;
      if (about(id, player.id, 'blame')) score += WEIGHT.accusedMafia;
      if (about(player.id, id, 'shield')) score += WEIGHT.shieldedByMafia;
      if (about(player.id, id, 'blame')) score += WEIGHT.accusedByMafia;
    } else if (player.death?.cause === 'murdered' && player.death.day === notes.day && about(player.id, id, 'blame')) {
      score += WEIGHT.accusedByVictim;
    }
  }
  return score;
}

/** 경찰이나 의사라는 말. 서로 부딪히거나 죽은 사람의 정체와 어긋나면 거짓이다 */
function claims(notes: Notes, id: PlayerId, eye: boolean, trust: (id: PlayerId) => number): number {
  const claimants = policeClaimants(notes);
  const living = claimants.filter((one) => notes.person(one).alive);
  const townEye = eye && notes.role !== 'mafia';
  const canBePolice = policeLeft(notes) > 0 && !(townEye && notes.role === 'police');
  const exposed = (byId: PlayerId) =>
    notes.heard.some((one) => {
      if (one.byId !== byId || !one.aboutId || (one.gist !== 'police_hit' && one.gist !== 'police_clear')) return false;
      if (townEye && one.aboutId === notes.me.id) return one.gist === 'police_hit';
      const { alive, role } = notes.person(one.aboutId);
      return !alive && role !== null && (role === 'mafia') !== (one.gist === 'police_hit');
    });
  const proven = (byId: PlayerId) =>
    notes.heard.some((one) => {
      if (one.byId !== byId || one.gist !== 'police_hit' || !one.aboutId) return false;
      const { alive, role } = notes.person(one.aboutId);
      return !alive && role === 'mafia';
    });

  let score = 0;
  if (living.includes(id)) {
    if (!canBePolice || exposed(id)) score += 8;
    else if (proven(id)) score -= 4;
    else if (living.length === 1) score -= 1.6;
    else score += living[0] === id ? 1 : 1.3;
  }
  for (const one of notes.heard) {
    if (!saysPolice(one) || one.aboutId !== id || one.byId === id) continue;
    const teller = notes.person(one.byId);
    if (eye && notes.role === 'mafia' && teller.id === notes.me.id) continue;
    const honest = !teller.alive && teller.role === 'police';
    if (!honest && (!teller.alive || !canBePolice || exposed(teller.id))) continue;
    const credit = honest ? 3 : living.length > 1 ? 0.6 : Math.max(0.4, trust(teller.id));
    if (one.gist === 'police_hit') score += 3 * credit;
    if (one.gist === 'police_clear') score -= 2.4 * credit;
  }
  // 내가 결백한 것은 내가 안다. 그것을 맞힌 사람은 정말 조사했을 것이다
  const clearedMe = (one: Heard) => one.byId === id && one.gist === 'police_clear' && one.aboutId === notes.me.id;
  if (townEye && notes.heard.some(clearedMe)) score -= 1;

  if (notes.heard.some((one) => one.byId === id && one.gist === 'plead_doctor')) {
    const doctors = notes.view.players.filter((player) => !player.alive && player.role === 'doctor').length;
    const possible = notes.view.counts.doctor - doctors > 0 && !(townEye && notes.role === 'doctor');
    score += possible ? -1.6 : 8;
  }
  return score;
}

// ── 마피아의 눈 ──────────────────────────────────────────

/** 마피아에게 이 사람이 얼마나 위험한지. 0~1 */
export function dangers(notes: Notes): Map<PlayerId, number> {
  const room = readRoom(notes, false);
  const claimants = policeClaimants(notes);
  return new Map(
    notes.others.map(({ id }) => {
      if (notes.partnerIds.includes(id)) return [id, 0.05];
      let danger = 0.12 + notes.hunch('위험', id) * 0.15 + (0.5 - (room.get(id) ?? 0.5)) * 0.3;
      if (claimants.includes(id) && policeLeft(notes) > 0) danger += 0.5;
      if (notes.heard.some((one) => one.byId === id && one.gist === 'plead_doctor')) danger += 0.3;
      const against = (target: PlayerId) => notes.heard.filter((one) => one.byId === id && blames(one, target)).length;
      danger += Math.min(0.35, against(notes.me.id) * 0.16);
      for (const partnerId of notes.partnerIds) danger += Math.min(0.2, against(partnerId) * 0.1);
      const votes = notes.ballots.flatMap((one) => one.votes);
      if (votes.some((vote) => vote.byId === id && vote.forId === notes.me.id)) danger += 0.12;
      return [id, Math.min(0.97, Math.max(0.03, danger))];
    }),
  );
}

/** 화면과 뒷이야기에 남기는 0~100 */
export function toLevels(chances: ReadonlyMap<PlayerId, number>): Record<PlayerId, number> {
  return Object.fromEntries([...chances].map(([id, chance]) => [id, Math.round(chance * 100)]));
}
