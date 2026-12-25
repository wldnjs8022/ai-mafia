import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { awardsOf, liesIn } from '../src/core/awards.ts';
import type { EventBody, GameState, Inner, PlayerId, Viewer } from '../src/core/types.ts';
import { rewind, viewFor } from '../src/core/view.ts';
import { advanceTo, eventsOf, idOf, mark, newGame, randomChooser, step } from './helpers.ts';

/** viewer가 보면 안 되는 것이 시야에 섞여 있으면 그 이유를 돌려준다 */
function leaks(state: GameState, viewer: Viewer): string[] {
  const view = viewFor(state, viewer);
  const text = JSON.stringify(view);
  const meId = viewer.as === 'player' ? viewer.id : null;
  const me = state.players.find((one) => one.id === meId);
  const found: string[] = [];

  for (const player of state.players) {
    if (player.id === meId) continue;
    if (text.includes(`<<속마음:${player.id}>>`)) found.push(`${player.id}의 속마음`);
    const partner = me?.role === 'mafia' && player.role === 'mafia';
    const shown = view.players.find((one) => one.id === player.id);
    if (player.alive && !partner && shown?.role !== null) found.push(`${player.id}의 역할`);
    if (player.alive && !player.confessed && text.includes(`"${player.secret.cardId}"`)) found.push(`${player.id}의 비밀`);
  }
  for (const event of view.log) {
    if (event.to !== 'all' && !(meId && event.to.includes(meId))) found.push(`남의 사건 ${event.type}`);
    if ('leftById' in event || 'attackedId' in event) found.push(`${event.type}의 속사정`);
    if (event.type === 'sighting' && event.why) found.push('목격당한 사람이 나온 까닭');
  }
  return found;
}

describe('볼 수 있는 것', () => {
  it('게임이 끝나기 전에는 누구에게도 남의 비밀이 새지 않는다', () => {
    let looked = 0;
    for (let i = 0; i < 250; i += 1) {
      let state = newGame({ seed: `leak-${i}`, humanName: i % 2 ? '지원' : null });
      const choose = randomChooser(`leak-${i}`);
      while (state.winner === null) {
        const viewers: Viewer[] = [
          { as: 'audience' },
          ...state.players.map((one): Viewer => ({ as: 'player', id: one.id })),
        ];
        for (const viewer of viewers) {
          assert.deepEqual(leaks(state, viewer), [], `leak-${i} ${JSON.stringify(viewer)}`);
          looked += 1;
        }
        // 귓속말에는 일부러 표식을 넣지 않는다. 마피아끼리는 들어야 한다
        state = step(state, (request, current) => {
          const answer = choose(request, current);
          return answer?.kind === 'kill' ? { ...answer, text: '저 사람' } : answer;
        });
      }
    }
    assert.ok(looked > 10_000);
  });

  it('마피아는 동료의 역할과 귓속말을 알지만 속마음과 비밀은 모른다', () => {
    const choose = randomChooser('partners');
    // 첫날은 조용히 넘겨 아무도 죽거나 털어놓지 않게 한다
    const state = step(advanceTo(newGame({ seed: 'partners' }), 'night'), choose);
    const [first, second] = state.players.filter((one) => one.role === 'mafia');
    assert.ok(first && second);
    const whisperer = eventsOf(state, 'whisper')[0]!.playerId;
    const listener = whisperer === first.id ? second : first;
    const view = viewFor(state, { as: 'player', id: listener.id });
    const partner = view.players.find((one) => one.id === whisperer);
    assert.equal(partner?.role, 'mafia');
    assert.equal(partner?.secret, null);
    const heard = view.log.find((event) => event.type === 'whisper');
    assert.ok(heard?.type === 'whisper' && heard.text.length > 0 && heard.inner === undefined);
  });

  it('본인은 자기 속마음을 기억한다', () => {
    let state = newGame({ seed: 'memory' });
    state = step(state, randomChooser('memory'));
    const spoken = state.log.find((event) => event.type === 'said' || event.type === 'silent');
    assert.ok(spoken);
    if (spoken.type === 'said') {
      const mine = viewFor(state, { as: 'player', id: spoken.playerId }).log.find((event) => event.seq === spoken.seq);
      assert.ok(mine?.type === 'said' && mine.inner?.aside === mark(spoken.playerId));
    }
  });

  it('전지적 시점은 다 보고, 끝나면 관객도 다 본다. 단 속마음은 전지적 시점만', () => {
    let state = newGame({ seed: 'director' });
    const choose = randomChooser('director');
    while (state.phase !== 'over') state = step(state, choose);
    assert.deepEqual(viewFor(state, { as: 'director' }).log, state.log);
    const audience = viewFor(state, { as: 'audience' });
    assert.equal(audience.log.length, state.log.length);
    assert.ok(audience.players.every((one) => one.role && one.secret));
    assert.ok(audience.log.every((event) => !('inner' in event) || event.inner === undefined));
    const cast = audience.log.flatMap((event): { inner?: Inner }[] =>
      event.type === 'nominated' ? event.ballots : event.type === 'judged' ? event.judgements : [],
    );
    assert.ok(cast.length > 0 && cast.every((one) => one.inner === undefined), '표와 찬반에 붙은 속마음');
  });
});

describe('되돌려 보기', () => {
  it('아직 보여 주지 않은 죽음, 고백, 승패는 드러나지 않는다', () => {
    let state = newGame({ seed: 'rewind', humanName: '지원' });
    const choose = randomChooser('rewind');
    const snapshots = new Map<number, GameState>();
    while (state.phase !== 'over') {
      snapshots.set(state.log.length, state);
      state = step(state, choose);
    }
    for (const [count, then] of snapshots) {
      const back = rewind(state, count);
      assert.deepEqual(back.log, then.log);
      assert.deepEqual(back.players, then.players);
      assert.equal(back.winner, then.winner);
      assert.equal(back.day, then.day);
      assert.equal(back.nomineeId, then.nomineeId);
    }
    assert.ok(snapshots.size > 20);
  });

  it('숨진 채 발견된 사람은 산 사람으로 세지 않지만, 정체는 다음 장면에서야 드러난다', () => {
    const choose = randomChooser('found');
    let state = newGame({ seed: 'found', ai: 5 });
    while (!eventsOf(state, 'morning').some((event) => event.victimId)) state = step(state, choose);
    const morning = eventsOf(state, 'morning').find((event) => event.victimId)!;
    const victimAt = (count: number) =>
      viewFor(rewind(state, count), { as: 'audience' }).players.find((one) => one.id === morning.victimId)!;
    assert.deepEqual([victimAt(morning.seq).alive, victimAt(morning.seq).role], [true, null]);
    assert.deepEqual([victimAt(morning.seq + 1).alive, victimAt(morning.seq + 1).role], [false, null]);
    assert.ok(victimAt(morning.seq + 2).role);
  });
});

describe('끝난 뒤', () => {
  it('거짓말, 희생양, 눈썰미를 가려낸다', () => {
    const state = newGame({ seed: 'awards', ai: 5 });
    const mafia = idOf(state, 'mafia');
    const [liar, victim, sharp] = [idOf(state, 'citizen', 0), idOf(state, 'citizen', 1), idOf(state, 'citizen', 2)];
    const inner = (lie: string | null, suspicion: Inner['suspicion'] = {}): Inner => ({ aside: '음', lie, suspicion });
    const said = (playerId: PlayerId, more: Inner): EventBody => ({
      type: 'said',
      kind: 'talk',
      playerId,
      text: '…',
      gesture: '',
      emotion: 'calm',
      toId: null,
      standIn: false,
      inner: more,
    });
    const vote = (playerId: PlayerId, targetId: PlayerId | null) => ({ playerId, targetId, line: '' });
    const bodies: EventBody[] = [
      said(mafia, inner('거짓 하나', { [victim]: 90 })),
      said(liar, inner('거짓 하나', { [mafia]: 20, [victim]: 60 })),
      said(liar, inner('거짓 둘')),
      said(victim, inner(null, { [mafia]: 50, [liar]: 40 })),
      said(sharp, inner(null, { [mafia]: 10, [victim]: 90 })),
      // 나중에 한 말의 의심이 앞의 것을 갈음한다
      said(sharp, inner(null, { [mafia]: 80, [liar]: 10, [victim]: 30 })),
      // 표는 마피아가 가장 많이 받았지만 억울한 사람은 아니다
      { type: 'nominated', ballots: [vote(liar, mafia), vote(victim, mafia), vote(sharp, mafia)], nomineeId: mafia, tiedIds: [] },
      { type: 'nominated', ballots: [vote(mafia, victim), vote(liar, victim), vote(sharp, liar), vote(victim, null)], nomineeId: victim, tiedIds: [] },
    ];
    state.log = bodies.map((body, seq) => ({ seq, day: 1, to: 'all', ...body }));
    state.players.find((one) => one.id === liar)!.confessed = true;
    state.players.find((one) => one.id === mafia)!.alive = false;

    assert.deepEqual(awardsOf(state), {
      liar: { ids: [liar], score: 2 },
      scapegoat: { ids: [victim], score: 2 },
      sleuth: { ids: [sharp], score: 60 },
      keepers: state.players.map((one) => one.id).filter((id) => id !== liar && id !== mafia),
    });
    assert.deepEqual(liesIn(state.log).map((lie) => lie.truth), ['거짓 하나', '거짓 하나', '거짓 둘']);

    // 으뜸이 둘이면 먼저 나온 한 사람만 적지 않는다
    const tied = { ...state, log: [...state.log, { seq: bodies.length, day: 1, to: 'all' as const, ...said(mafia, inner('거짓 둘')) }] };
    assert.deepEqual(awardsOf(tied).liar, { ids: [mafia, liar], score: 2 });
  });
});
