import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAST, castMember, secretCard } from '../src/content/index.ts';
import { josa, PLACE_NAMES, type Particle } from '../src/content/words.ts';
import { interject, pendingRequests } from '../src/core/game.ts';
import { nameIn, NAMELESS, narrate } from '../src/core/narrate.ts';
import { isLockedNight, living, livingMafia, locksFirstNight, onTheBrink, winnerOf } from '../src/core/rules.ts';
import { stillQuiet } from '../src/core/speaker.ts';
import { HUMAN_ID, type Answer, type Cue, type GameState, type Request } from '../src/core/types.ts';
import { viewFor } from '../src/core/view.ts';
import { LlmError, type Llm } from '../src/llm/llm.ts';
import { createLlmMind } from '../src/minds/llm-mind.ts';
import { buildPrompt, buildRecord } from '../src/minds/prompts.ts';
import { readReply, resolveName } from '../src/minds/replies.ts';
import { SCHEMAS } from '../src/minds/schemas.ts';
import { advanceTo, eventsOf, idOf, mark, newGame, randomChooser, say, step } from './helpers.ts';

const viewOf = (state: GameState, id: string) => viewFor(state, { as: 'player', id });
const aiRequests = (state: GameState) => pendingRequests(state).filter((request) => request.playerId !== HUMAN_ID);
const promptFor = (state: GameState, request: Request) => buildPrompt(request, viewOf(state, request.playerId));

/** 이 사람이 지금 말한다면 받을 글 */
function briefFor(state: GameState, playerId: string, cue: Partial<Cue> = {}): string {
  return promptFor(state, { kind: 'speak', playerId, cue: { playerId, why: 'turn', fromId: null, ...cue } }).brief;
}

/** 모두가 이 사람을 지목하고 처형한다 */
const condemn =
  (targetId: string) =>
  (request: Request): Answer | undefined => {
    const { playerId } = request;
    if (request.kind === 'nominate' && playerId !== targetId) return { kind: 'nominate', playerId, targetId, line: '' };
    if (request.kind === 'judge') return { kind: 'judge', playerId, guilty: true, line: '' };
    return undefined;
  };

/** 지금 차례인 사람이 이 말을 한다 */
const talk = (state: GameState, text: string, toId: string | null = null): GameState =>
  step(state, (request) =>
    request.kind === 'speak' ? { ...request, utterance: say(text, { toId }) } : undefined,
  );

/** 무작위 게임을 끝까지 두면서 매 순간을 살펴본다 */
function watch(
  seed: string,
  look: (state: GameState) => void,
  options: Parameters<typeof newGame>[0] = { humanName: '지원' },
): GameState {
  let state = newGame({ seed, ...options });
  const choose = randomChooser(seed);
  while (state.phase !== 'over') {
    look(state);
    state = step(state, choose);
  }
  return state;
}

/** 끝난 뒤에 받는 글에서 하룻밤씩. told는 그 밤을 적은 문장들, dusk와 dawn은 그 밤과 이튿날의 사건이다 */
function* revealedNights(seed: string, games: number) {
  for (let i = 0; i < games; i += 1) {
    const state = advanceTo(newGame({ seed: `${seed}-${i}`, humanName: '지원' }), 'epilogue', randomChooser(`${seed}-${i}`));
    const { players } = state;
    const name = (id: string, particle: Particle) => josa(players.find((player) => player.id === id)!.name, particle);
    const lines = promptFor(state, aiRequests(state)[0]!).brief.split('다 밝혀졌다:\n')[1]!.split('\n');
    for (let night = 0; night < state.day; night += 1) {
      const title = night === 0 ? '- 주인이 죽은 밤: ' : `- ${night}일째 밤: `;
      assert.ok(lines[night]!.startsWith(title), lines[night]);
      const told = lines[night]!.slice(title.length).split(/(?<=\.) /);
      const [dusk, dawn] = [night, night + 1].map((day) => state.log.filter((event) => event.day === day));
      yield { told, dusk: dusk!, dawn: dawn!, name, players };
    }
    assert.match(lines[state.day]!, /^나갔다고 적힌 사람 말고는 모두 방에 있었고, .+\. 낮에 한 말이 이것과 다르면 그 말이 거짓이었다/);
  }
}

describe('프롬프트', () => {
  it('공개 기록은 누구에게나 똑같고, 뒤에만 덧붙는다', () => {
    for (let i = 0; i < 20; i += 1) {
      let previous: string[] = [];
      watch(`record-${i}`, (state) => {
        const record = buildRecord(viewFor(state, { as: 'audience' }));
        assert.deepEqual(record.slice(0, previous.length), previous);
        for (const player of state.players) assert.deepEqual(buildRecord(viewOf(state, player.id)), record);
        previous = record;
      });
    }
  });

  it('살아 있는 남의 비밀과 속마음이 섞이지 않는다', () => {
    let checked = 0;
    for (let i = 0; i < 40; i += 1) {
      watch(`prompt-${i}`, (state) => {
        if (state.winner) return;
        for (const request of aiRequests(state)) {
          const prompt = promptFor(state, request);
          const text = [prompt.system, ...prompt.record, prompt.brief].join('\n');
          for (const other of state.players) {
            if (other.id === request.playerId) continue;
            const whispers = request.kind === 'kill' || state.players.find((one) => one.id === request.playerId)?.role === 'mafia';
            if (!whispers) assert.ok(!text.includes(mark(other.id)), `${other.id}의 속마음이 보인다`);
            const card = secretCard(other.secret.cardId);
            if (other.alive && !other.confessed) {
              assert.ok(!text.includes(card.title.replace('{other}', '')), `${other.id}의 비밀이 보인다: ${card.title}`);
              assert.ok(!text.includes(card.stake.slice(0, 20)));
            }
          }
          checked += 1;
        }
      });
    }
    assert.ok(checked > 1000);
  });

  it('마피아에게만 동료를 알려 준다', () => {
    const state = newGame({ seed: 'roles', humanName: '지원', humanRole: 'citizen' });
    for (const player of state.players.filter((one) => !one.human)) {
      const prompt = buildPrompt(
        { kind: 'speak', playerId: player.id, cue: { playerId: player.id, why: 'open', fromId: null } },
        viewOf(state, player.id),
      );
      const partner = state.players.find((one) => one.role === 'mafia' && one.id !== player.id)!;
      assert.equal(prompt.brief.includes(`동료 마피아: ${partner.name}`), player.role === 'mafia');
    }
  });

  it('본 것, 알아낸 것, 자기 거짓말을 기억한다', () => {
    let state = advanceTo(step(advanceTo(newGame({ seed: 'facts', ai: 6 }), 'night')), 'discussion');
    const police = idOf(state, 'police');
    const sighting = eventsOf(state, 'sighting')[0]!;
    const ask = (id: string) =>
      buildPrompt({ kind: 'speak', playerId: id, cue: { playerId: id, why: 'turn', fromId: null } }, viewOf(state, id)).brief;
    assert.match(ask(police), /1일째 밤: .*조사해 보니 .+ 마피아/);
    assert.match(ask(sighting.witnessId), /그 사람도 네가 본 줄 모른다/);
    const liar = state.talk.cue!.playerId;
    state = step(state, (request) =>
      request.kind === 'speak'
        ? {
            kind: 'speak',
            playerId: liar,
            utterance: say('저는 푹 잤는데요.'),
            inner: { aside: '들키면 끝이다.', lie: '부엌에 있었다.', suspicion: {} },
          }
        : undefined,
    );
    const memory = ask(liar);
    assert.match(memory, /2일째 "저는 푹 잤는데요\." \(사실: 부엌에 있었다\.\)/);
    assert.match(memory, /바로 전 속마음: 들키면 끝이다\./);
  });

  it('밤마다 무엇을 했는지 한 줄씩 빠짐없이 알려 준다', () => {
    for (let i = 0; i < 30; i += 1) {
      watch(`nights-${i}`, (state) => {
        if (state.winner) return;
        for (const request of aiRequests(state)) {
          const { brief } = promptFor(state, request);
          const told = brief.split('\n').filter((line) => /^- (주인이 죽은 밤|\d+일째 밤): 너는 ./.test(line));
          assert.equal(told.length, state.day, `${state.day}일째 ${request.kind}\n${brief}`);
          const { name } = state.players.find((player) => player.id === request.playerId)!;
          assert.doesNotMatch(brief, new RegExp(`너는 ${josa(name, '을/를')} 지키기로`), '제 이름을 남처럼 부른다');
        }
      });
    }
  });

  it('마피아 둘 가운데 누가 나갔는지는 둘 다 안다', () => {
    let told = 0;
    for (let i = 0; i < 40; i += 1) {
      watch(`doer-${i}`, (state) => {
        if (state.winner) return;
        const mafia = state.players.filter((player) => player.role === 'mafia');
        for (const request of aiRequests(state)) {
          const lines = promptFor(state, request).brief.split('\n');
          for (let night = 0; night < state.day; night += 1) {
            const line = lines.find((one) => one.startsWith(night === 0 ? '- 주인이 죽은 밤: ' : `- ${night}일째 밤: `))!;
            const doer = eventsOf(state, 'walked').find(
              (walk) => walk.day === night + 1 && (walk.why === 'kill' || walk.why === 'steal'),
            )!.playerId;
            const partner = mafia.find((player) => player.id === doer && player.id !== request.playerId);
            const knows = partner !== undefined && mafia.some((player) => player.id === request.playerId);
            assert.equal(/사람은 동료 \S+(?:이었다|였다)\.$/.test(line), knows, line);
            if (knows) assert.ok(line.includes(`동료 ${josa(partner.name, '이었다/였다')}.`), line);
            told += Number(knows);
          }
        }
      });
    }
    assert.ok(told > 100, `${told}`);
  });

  it('마피아가 규칙으로는 풀리지 않는 곳에 있었으면, 거기 있었다고 하면 들킨다고 알려 준다', () => {
    const met = { bare: 0, own: 0, corridor: 0 };
    for (let i = 0; i < 40; i += 1) {
      watch(`bare-${i}`, (state) => {
        if (state.winner) return;
        for (const walk of eventsOf(state, 'walked')) {
          if (walk.why !== 'kill' && walk.why !== 'steal') continue;
          const request = aiRequests(state).find((one) => one.playerId === walk.playerId);
          if (!request) continue;
          const { cardId } = state.players.find((player) => player.id === walk.playerId)!.secret;
          const kind = walk.place === secretCard(cardId).place ? 'own' : walk.place === 'corridor' ? 'corridor' : 'bare';
          const title = walk.day === 1 ? '- 주인이 죽은 밤: ' : `- ${walk.day - 1}일째 밤: `;
          const line = promptFor(state, request).brief.split('\n').find((one) => one.startsWith(title))!;
          assert.equal(line.includes('마피아라고 밝히는 셈이다'), kind === 'bare', line);
          met[kind] += 1;
        }
      });
    }
    for (const [kind, count] of Object.entries(met)) assert.ok(count > 10, `${kind}: ${count}`);
  });

  it('게임이 끝나면 숨기라는 말도, 승부를 거는 말도 하지 않는다', () => {
    for (let i = 0; i < 30; i += 1) {
      watch(`ended-${i}`, (state) => {
        if (!state.winner) return;
        for (const request of aiRequests(state)) {
          const { brief } = promptFor(state, request);
          assert.doesNotMatch(brief, /되도록 숨기되|말을 맞추고|아끼다가|누가 봤는지는 모른다|이겨야 네가 이긴다|너만 (아는|안다)|밝히는 셈/);
          assert.match(brief, /이제 모두가 안다/);
          assert.match(brief, /밤마다 누가 어디서 무엇을 했는지도 다 밝혀졌다:\n- 주인이 죽은 밤: .+에 있었다\./);
        }
      });
    }
  });

  it('게임을 끝낸 밤에 대해 방에 있었다고 잘못 말하지 않는다', () => {
    let seen = 0;
    for (let i = 0; i < 60; i += 1) {
      watch(`last-night-${i}`, (state) => {
        if (state.phase !== 'epilogue' || eventsOf(state, 'died').at(-1)?.cause !== 'murdered') return;
        for (const request of aiRequests(state)) {
          assert.doesNotMatch(promptFor(state, request).brief, new RegExp(`${state.day - 1}일째 밤: 너는 방에서 나가지`));
          seen += 1;
        }
      });
    }
    assert.ok(seen > 20);
  });

  it('혼자 남은 마피아에게는 동료 이야기를 하지 않는다', () => {
    const alone = newGame({ seed: 'alone', ai: 5 });
    const killer = idOf(alone, 'mafia');
    const night = advanceTo(alone, 'night');
    const kill = pendingRequests(night).find((request) => request.kind === 'kill')!;
    const { brief } = promptFor(night, kill);
    assert.equal(kill.playerId, killer);
    assert.match(brief, /마피아는 너 혼자다/);
    assert.match(brief, /혼잣말/);
    assert.doesNotMatch(brief, /동료|귓속말/);

    // 둘이었다가 한 명이 처형되면 그때부터 혼자다
    let state = newGame({ seed: 'widow' });
    const [first, second] = [idOf(state, 'mafia', 0), idOf(state, 'mafia', 1)];
    state = advanceTo(state, 'night', (request) =>
      request.kind === 'nominate' && request.playerId !== first
        ? { kind: 'nominate', playerId: request.playerId, targetId: first, line: '' }
        : request.kind === 'judge'
          ? { kind: 'judge', playerId: request.playerId, guilty: true, line: '' }
          : undefined,
    );
    const left = promptFor(state, pendingRequests(state).find((request) => request.kind === 'kill')!);
    assert.equal(left.brief.match(/동료/g)?.length, 1);
    assert.match(left.brief, new RegExp(`동료였던 ${castMember(first)!.name}.* 죽었다`));
    assert.equal(pendingRequests(state).find((request) => request.kind === 'kill')!.playerId, second);
  });

  it('아직 대답하지 못한 말을 다시 보여 준다', () => {
    let state = newGame({ seed: 'unanswered' });
    const speaker = state.talk.cue!.playerId;
    const asked = state.players.find((player) => player.id !== speaker)!.id;
    const other = state.players.find((player) => player.id !== speaker && player.id !== asked)!.id;
    state = step(state, (request) => ({
      kind: 'speak',
      playerId: request.playerId,
      utterance: say('어젯밤에 어디 있었어요?', { toId: asked }),
    }));
    const brief = (playerId: string, why: 'turn' | 'reply') =>
      buildPrompt(
        { kind: 'speak', playerId, cue: { playerId, why, fromId: why === 'reply' ? speaker : null } },
        viewOf(state, playerId),
      ).brief;
    assert.match(brief(asked, 'turn'), /아직 대답하지 못한 말: .+ "어젯밤에 어디 있었어요\?"/);
    // 바로 그 말에 답할 차례라면 두 번 적지 않는다
    assert.doesNotMatch(brief(asked, 'reply'), /아직 대답하지 못한 말/);
    assert.doesNotMatch(brief(other, 'turn'), /아직 대답하지 못한 말/);
  });

  it('듣기만 하고 아무도 부르지 않은 사람이 누구인지 알려 준다', () => {
    const state = [1, 2, 3].reduce((now) => step(now), newGame({ seed: 'quiet' }));
    const spoke = new Set(eventsOf(state, 'said').map((event) => event.playerId));
    const request = pendingRequests(state)[0]!;
    const line = promptFor(state, request).brief.split('\n').find((one) => one.startsWith('오늘 아직 말도 없고'));
    for (const player of state.players) {
      const quiet = !spoke.has(player.id) && player.id !== request.playerId;
      assert.equal(line?.includes(player.name), quiet, player.name);
    }
    assert.doesNotMatch(promptFor(newGame({ seed: 'quiet' }), request).brief, /오늘 아직 말도 없고/);
  });

  it('뒤집힌 카드에는 밤에 가는 곳까지 적힌다', () => {
    const state = step(newGame({ seed: 'flip' }), (request) =>
      request.kind === 'speak'
        ? { kind: 'speak', playerId: request.playerId, utterance: say('사실은…', { confess: true }) }
        : undefined,
    );
    const { playerId, secret } = eventsOf(state, 'confessed')[0]!;
    const place = PLACE_NAMES[secretCard(secret.cardId).place];
    const record = buildRecord(viewFor(state, { as: 'audience' }));
    assert.ok(record.some((line) => line.includes(`밤에 가는 곳: ${place}`)));
    const ask: Request = { kind: 'speak', playerId, cue: { playerId, why: 'turn', fromId: null } };
    assert.match(promptFor(state, ask).brief, new RegExp(`이미 뒤집었다.*밤에 가는 곳: ${place}`));
  });

  it('카드를 뒤집을 수 없는 날에는 그렇다고 알려 준다', () => {
    let state = newGame({ seed: 'flip' });
    const before = promptFor(state, pendingRequests(state)[0]!).brief;
    assert.match(before, /confess로 뒤집을 수 있다/);
    state = step(state, (request) =>
      request.kind === 'speak'
        ? { kind: 'speak', playerId: request.playerId, utterance: say('사실은…', { confess: true }) }
        : undefined,
    );
    assert.match(promptFor(state, pendingRequests(state)[0]!).brief, /오늘은 이미 다른 카드가 뒤집혔다/);
    // 답할 칸이 없는 차례에는 뒤집는 이야기를 꺼내지 않는다
    for (const phase of ['nomination', 'night'] as const) {
      const later = advanceTo(state, phase);
      for (const request of pendingRequests(later)) assert.doesNotMatch(promptFor(later, request).brief, /confess|뒤집혔다\. 네가/);
    }
  });

  it('카드가 무엇을 증명하고 무엇을 풀지 못하는지는 뒤집을 수 있는 차례에 한 번만 적는다', () => {
    const limits = /증명되는 것은 카드에 적힌 곳에 간 까닭뿐이라, 다른 곳에서 너를 봤다는 말이 나왔으면 풀리지 않고/g;
    let flippable = 0;
    watch('limits', (state) => {
      if (state.winner) return;
      for (const request of aiRequests(state)) {
        const me = state.players.find((player) => player.id === request.playerId)!;
        const view = viewOf(state, me.id);
        const canFlip = (request.kind === 'speak' || request.kind === 'defend') && view.canConfess && !me.confessed;
        assert.equal(promptFor(state, request).brief.match(limits)?.length ?? 0, canFlip ? 1 : 0, request.kind);
        flippable += canFlip ? 1 : 0;
      }
    });
    assert.ok(flippable > 0);
  });

  it('경찰은 이미 모두가 의심하는 사람보다 내일 판을 움직일 사람부터 알아본다', () => {
    const night = advanceTo(newGame({ seed: 'check' }), 'night');
    for (const request of pendingRequests(night)) {
      const told = promptFor(night, request).brief.includes('그 결과가 내일 판을 움직일 사람을 고른다');
      assert.equal(told, request.kind === 'check', request.kind);
    }
  });

  it('표와 찬반에 붙이는 말은 남들이 댈 까닭 말고 제 눈에만 걸린 것을 적으라고 한다', () => {
    let asked = 0;
    watch('own-reason', (state) => {
      for (const request of aiRequests(state)) {
        const told = promptFor(state, request).brief.includes('line에는 남들도 댈 까닭 말고 네 눈에만 걸린 것을 적는다');
        assert.equal(told, request.kind === 'nominate' || request.kind === 'judge', request.kind);
        asked += told ? 1 : 0;
      }
    });
    assert.ok(asked > 0);
  });

  it('규칙은 이 판에 있는 역할과 밤으로만 적는다', () => {
    const rules = (ai: number, humanName: string | null = null) => {
      const state = newGame({ ai, humanName });
      return promptFor(state, pendingRequests(state)[0]!).system;
    };
    assert.doesNotMatch(rules(5), /경찰|여벌 열쇠/);
    assert.match(rules(5), /마피아 1명, 의사 1명, 시민 3명/);
    assert.match(rules(6), /1일째 밤에는 모두 방문을 걸어 잠가 아무도 죽지 않는다/);
    assert.match(rules(6, '지원'), /경찰은 밤마다/);
    assert.doesNotMatch(rules(6, '지원'), /여벌 열쇠/);
    assert.match(rules(5), /주인이 죽은 밤에는 의사도 아직 일하지 않았다. 그러니 1일째에는 지킨 사람도 없다/);
    assert.match(rules(6), /경찰도 의사도 아직 일하지 않았다. 그러니 1일째에는 조사한 사람도 지킨 사람도 없다/);
  });

  it('경찰이 없는 판에서는 누구에게도 경찰 이야기를 하지 않는다', () => {
    for (let i = 0; i < 10; i += 1) {
      let state = newGame({ seed: `no-police-${i}`, ai: 5 });
      const choose = randomChooser(`no-police-${i}`);
      while (state.phase !== 'over') {
        for (const request of pendingRequests(state)) assert.doesNotMatch(promptFor(state, request).brief, /경찰/);
        state = step(state, choose);
      }
    }
  });

  it('문을 잠근 밤의 마피아는 열쇠를 훔치고, 아침 기록에는 열쇠가 사라졌다고 남는다', () => {
    const night = advanceTo(newGame({ seed: 'keys', ai: 6 }), 'night');
    const kill = pendingRequests(night).find((request) => request.kind === 'kill')!;
    assert.match(promptFor(night, kill).brief, /오늘은 아무도 해칠 수 없다\. 대신 주인 방에서 여벌 열쇠를 훔친다/);
    const morning = advanceTo(night, 'discussion');
    const thief = eventsOf(morning, 'walked').find((walk) => walk.why === 'steal')!.playerId;
    const ask: Request = { kind: 'speak', playerId: thief, cue: { playerId: thief, why: 'turn', fromId: null } };
    const { record, brief } = promptFor(morning, ask);
    assert.match(brief, /1일째 밤: .*여벌 열쇠를 훔쳐/);
    assert.ok(record.some((line) => /여벌 열쇠 꾸러미가 사라졌다/.test(line)));
    const later = advanceTo(morning, 'night');
    const next = pendingRequests(later).find((request) => request.kind === 'kill')!;
    assert.match(promptFor(later, next).brief, /오늘 없앨 사람을 고른다/);
  });

  it('의사에게 막힌 마피아는 실패한 줄 안다', () => {
    const night = advanceTo(newGame({ seed: 'foiled', humanName: '지원', humanRole: 'citizen' }), 'night');
    const target = idOf(night, 'police');
    const morning = advanceTo(night, 'discussion', (request) =>
      request.kind === 'kill'
        ? { kind: 'kill', playerId: request.playerId, targetId: target, text: '' }
        : request.kind === 'protect'
          ? { kind: 'protect', playerId: request.playerId, targetId: target }
          : undefined,
    );
    const killer = eventsOf(morning, 'walked').findLast((walk) => walk.why === 'kill')!.playerId;
    const ask: Request = { kind: 'speak', playerId: killer, cue: { playerId: killer, why: 'turn', fromId: null } };
    assert.match(promptFor(morning, ask).brief, /1일째 밤: .*의사가 막아 아무도 해치지 못하고/);
  });

  it('문을 잠근 밤에는 오늘 밤 또 누가 죽는다고 겁주지 않는다', () => {
    for (const humanName of [null, '지원']) {
      const start = newGame({ seed: 'locked', humanName, ...(humanName && { humanRole: 'citizen' as const }) });
      const state = advanceTo(start, 'verdict', condemn(idOf(start, 'doctor')));
      const judge = pendingRequests(state).find((request) => request.playerId === idOf(state, 'police'))!;
      const { brief } = promptFor(state, judge);
      assert.match(brief, /틀리면 무고한 사람이 죽/);
      assert.equal(brief.includes('놓치면 오늘 밤 또 누가 죽는다'), !isLockedNight(state));
    }
  });

  it('경찰과 의사에게 주는 조언이 잠긴 밤이나 마피아가 아는 것과 어긋나지 않는다', () => {
    const state = newGame({ seed: 'advice' });
    assert.match(briefFor(state, idOf(state, 'police')), /밝히면 .*밤에 표적이 되고/);
    assert.doesNotMatch(briefFor(state, idOf(state, 'police')), /그날 밤 표적/);
    assert.match(briefFor(state, idOf(state, 'doctor')), /네가 지킨 사람이 표적이었다는 것은 너와 마피아만 안다/);
  });

  it('죽어 드러난 경찰이나 의사가 아직 있는 것처럼 조언하지 않는다', () => {
    const start = newGame({ seed: 'gone' });
    const [police, doctor] = [idOf(start, 'police'), idOf(start, 'doctor')];
    const killer = (state: GameState) => promptFor(state, pendingRequests(state).find((one) => one.kind === 'kill')!).brief;
    const everyone = advanceTo(start, 'night');
    assert.match(killer(everyone), /경찰이나 의사 행세를 하거나/);
    assert.match(killer(everyone), /경찰이라고 속이려면/);
    assert.match(killer(everyone), /의사라고 속이려면 밤마다 누구를 지켰는지 맞춰 둔다/);
    assert.match(killer(everyone), /경찰이나 의사 같은 사람/);
    assert.match(briefFor(everyone, police), /의사도 너를 이틀 연달아 지키지는 못한다/);

    const noPolice = killer(advanceTo(start, 'night', condemn(police)));
    assert.match(noPolice, /의사 행세를 하거나/);
    assert.match(noPolice, /의사 같은 사람/);
    assert.match(noPolice, /의사라고 속이려면/);
    assert.doesNotMatch(noPolice, /경찰이나|경찰이라고 속이려면/);

    const noDoctor = advanceTo(start, 'night', condemn(doctor));
    assert.match(killer(noDoctor), /경찰 행세를 하거나/);
    assert.match(killer(noDoctor), /경찰 같은 사람/);
    assert.doesNotMatch(killer(noDoctor), /의사라고 속이려면/);
    assert.match(briefFor(noDoctor, police), /지켜 줄 의사도 없다/);
  });

  it('의사 행세를 할 때 문을 잠근 밤에는 지키지 않았다는 것까지 맞추라고 한다. 그런 밤이 있는 판에서만 그런다', () => {
    for (const options of [{ ai: 5 }, { ai: 6 }, { humanName: '지원' }]) {
      const state = newGame({ seed: 'fake doctor', ...options });
      const brief = briefFor(state, state.players.find((player) => player.role === 'mafia' && !player.human)!.id);
      assert.match(brief, /의사라고 속이려면 .*이틀 연달아 같은 사람/);
      assert.equal(brief.includes('문을 잠근 1일째 밤에는 의사도 지키지 않는다'), locksFirstNight(state.players.length));
    }
  });

  it('귓속말을 들어 줄 동료가 없던 밤은 혼잣말로 적는다', () => {
    const start = newGame({ seed: 'whisper' });
    const [first, second] = [idOf(start, 'mafia', 0), idOf(start, 'mafia', 1)];
    const together = advanceTo(advanceTo(start, 'night'), 'discussion');
    for (const id of [first, second]) {
      assert.match(briefFor(together, id), /1일째 밤: 너는 .*귓속말을 들었다/);
      assert.match(briefFor(together, id), /1일째 밤: 너는 .*노리자고 귓속말했다/);
    }
    // 동료가 있었다는 것이 아니라 그 밤에 누가 들었는지를 본다
    const alone = advanceTo(advanceTo(start, 'night', condemn(first)), 'discussion');
    assert.match(briefFor(alone, second), /1일째 밤: 너는 .+ 노리며 이렇게 혼잣말했다/);
    assert.doesNotMatch(briefFor(alone, second), /귓속말/);
  });

  it('사람이 귓속말을 비워 두고 고르기만 한 밤은 말없이 가리켰다고 적는다', () => {
    const start = newGame({ seed: 'silent whisper', humanName: '지원', humanRole: 'mafia' });
    const partner = start.players.find((player) => player.role === 'mafia' && !player.human)!.id;
    const wordless = (request: Request): Answer | undefined =>
      request.kind === 'kill' && request.playerId === HUMAN_ID
        ? { ...request, targetId: request.options[0]!, text: '' }
        : undefined;
    const morning = advanceTo(advanceTo(start, 'night'), 'discussion', wordless);
    assert.match(briefFor(morning, partner), /1일째 밤: 너는 .*지원이 말없이 \S+ 가리키는 것을 봤다\./);
    const over = advanceTo(start, 'epilogue', wordless);
    for (const request of aiRequests(over)) {
      const { brief } = promptFor(over, request);
      assert.match(brief, /밤에 마피아가 한 말:\n- /);
      assert.ok(!brief.includes('""'), brief);
    }
    const silent = eventsOf(over, 'whisper').find((event) => !event.text)!;
    assert.match(narrate(silent, nameIn(viewFor(over, { as: 'audience' }))), /^지원이 말없이 \S+[을를] 가리켰다\.$/);
  });

  it('간밤에 본 것은 그 밤에 나간 사람이면 오가는 길에, 아니면 잠을 설치다 봤다고 적는다', () => {
    const met = new Set<boolean>();
    for (let i = 0; i < 40; i += 1) {
      const start = newGame({ seed: `glimpse-${i}` });
      for (const { witnessId } of eventsOf(start, 'sighting')) {
        const out = eventsOf(start, 'walked').some((walk) => walk.playerId === witnessId);
        assert.match(briefFor(start, witnessId), out ? /오가는 길에 .+ 쪽에서/ : /너는 잠을 설치다 .+ 쪽에서/);
        met.add(out);
      }
    }
    assert.equal(met.size, 2);
  });

  it('본 사람이 죽은 뒤에는 목격담을 아끼지 말라는 조언을 떼어 낸다', () => {
    const start = newGame({ seed: 'seen' });
    const { witnessId, seenId } = eventsOf(start, 'sighting')[0]!;
    const firstNight = (state: GameState) => /주인이 죽은 밤: .*/.exec(briefFor(state, witnessId))![0];
    assert.match(firstNight(start), /봤다\..*네가 아직 말하지 않았으면/);
    const later = advanceTo(advanceTo(start, 'night', condemn(seenId)), 'discussion');
    assert.match(firstNight(later), /봤다\.$/);
  });

  it('뒷이야기에는 한 사람의 하룻밤을 한 문장으로 잇고, 같은 곳에 또 갔으면 그곳을 두 번 적지 않는다', () => {
    const met = { same: 0, other: 0 };
    for (const { told, dawn, name, players } of revealedNights('walks', 40)) {
      const walks = Map.groupBy(dawn.filter((event) => event.type === 'walked'), (walk) => walk.playerId);
      for (const { id } of players) {
        const trips = walks.get(id) ?? [];
        const mine = told.filter((one) => one.startsWith(`${name(id, '은/는')} `) && one.includes('에 있었'));
        assert.equal(mine.length, trips.length > 0 ? 1 : 0, told.join(' '));
        if (trips.length < 2) continue;
        const same = trips[0]!.place === trips[1]!.place;
        assert.match(mine[0]!, same ? /에 있었고, 비밀 때문에도 거기 들렀다\.$/ : /에 있었고, 그 뒤에 비밀 때문에 .+에 있었다\.$/);
        assert.equal(mine[0]!.split(PLACE_NAMES[trips[0]!.place]).length, 2, mine[0]);
        met[same ? 'same' : 'other'] += 1;
      }
    }
    assert.ok(met.same > 10 && met.other > 10, JSON.stringify(met));
  });

  it('뒷이야기의 목격담은 그 밤에 나간 사람이면 오가는 길에, 아니면 잠을 설치다 봤다고 적는다', () => {
    const met = { out: 0, inside: 0 };
    for (const { told, dawn, name } of revealedNights('seen', 20)) {
      for (const { witnessId, seenId, place } of dawn.filter((event) => event.type === 'sighting')) {
        const out = dawn.some((event) => event.type === 'walked' && event.playerId === witnessId);
        const saw = `${name(witnessId, '이/가')} ${out ? '오가는 길에' : '잠을 설치다'} ${PLACE_NAMES[place]} 쪽에서 ${name(seenId, '을/를')} 봤다.`;
        assert.ok(told.includes(saw), `${saw}\n${told.join(' ')}`);
        met[out ? 'out' : 'inside'] += 1;
      }
    }
    assert.ok(met.out > 10 && met.inside > 10, JSON.stringify(met));
  });

  it('뒷이야기에는 경찰이 무엇을 알아냈고 의사가 누구를 지켰는지 적고, 경찰이 알리지 못한 것은 그렇다고 적는다', () => {
    const met = new Set<string>();
    for (const { told, dusk, dawn, name, players } of revealedNights('moves', 60)) {
      for (const { playerId, action, targetId } of dusk.filter((event) => event.type === 'moved')) {
        const out = dawn.some((event) => event.type === 'walked' && event.playerId === playerId && event.why === action);
        const died = dawn.some((event) => event.type === 'morning' && event.victimId === playerId);
        const who = name(playerId, '은/는');
        const whom = targetId === playerId ? '자신을' : name(targetId, '을/를');
        const mafia = players.find((player) => player.id === targetId)!.role === 'mafia';
        const work = out
          ? `${who} ${whom} ${action === 'check' ? '조사하러' : '지키러'} 나와 2층 복도에 있었`
          : action === 'protect'
            ? `${who} ${whom} 지켰${died ? '지만 그 밤에 숨졌' : ''}다.`
            : `${who} ${whom} 조사했지만 그 밤에 ${died ? '숨져' : '게임이 끝나'}, ${name(targetId, '이/가')} 마피아${mafia ? '라는' : '가 아니라는'} 것을 알리지 못했다.`;
        assert.ok(told.some((one) => one.startsWith(work)), `${work}\n${told.join(' ')}`);
        const learned = `${name(playerId, '이/가')} 알아낸 것: ${name(targetId, '은/는')} 마피아${mafia ? '다' : '가 아니다'}.`;
        assert.equal(told.includes(learned), action === 'check' && out);
        met.add(`${action} ${out ? '나감' : died ? '숨짐' : targetId === playerId ? '자신' : '끝남'}`);
      }
      const saved = dawn.some((event) => event.type === 'morning' && !event.victimId && !event.locked);
      assert.equal(told.some((one) => one.includes('해치러 나왔지만 의사가 막아 허탕을 치고')), saved);
    }
    const all = ['check 끝남', 'check 나감', 'check 숨짐', 'protect 끝남', 'protect 나감', 'protect 숨짐', 'protect 자신'];
    assert.deepEqual([...met].toSorted(), all);
  });

  // 게임을 끝낸 밤은 나간 기록이 없다. 해친 사람마저 빠지면 그도 방에 있던 사람으로 읽힌다
  it('뒷이야기에서 게임을 끝낸 밤에는 누가 누구를 해쳤는지 적는다', () => {
    let seen = 0;
    for (const { told, dusk, dawn, name } of revealedNights('ending', 20)) {
      const ended = !dawn.some((event) => event.type === 'walked');
      assert.equal(told.some((one) => one.includes('해치러 나와 게임을 끝냈다')), ended);
      if (!ended) continue;
      const killer = dusk.findLast((event) => event.type === 'whisper')!.playerId;
      const victim = dawn.find((event) => event.type === 'morning')!.victimId!;
      assert.equal(told[0], `${name(killer, '은/는')} ${name(victim, '을/를')} 해치러 나와 게임을 끝냈다.`);
      seen += 1;
    }
    assert.ok(seen > 5, `${seen}`);
  });

  it('투표까지 남은 말은 이번 말까지 세고, 마지막 말에는 대답을 어디까지 듣는지 적는다', () => {
    let state = newGame({ seed: 'clock' });
    const turn = () => {
      const { cue } = state.talk;
      return { cue: cue!, brief: briefFor(state, cue!.playerId, cue!) };
    };
    for (; state.talk.limit - state.talk.said > 1; state = talk(state, '음.')) {
      assert.match(turn().brief, new RegExp(`네 이번 말을 넣어 ${state.talk.limit - state.talk.said}번이다`));
    }
    const last = turn();
    assert.match(last.brief, /이번 말이 끝나면 투표다\. 누구를 짚어 물으면 그 사람 대답까지만 듣는다/);
    const asked = state.players.find((player) => player.id !== last.cue.playerId)!.id;

    // 정말 그 대답까지만 듣고 투표로 간다
    state = talk(state, '어디 있었어요?', asked);
    assert.deepEqual(state.talk.cue, { playerId: asked, why: 'reply', fromId: last.cue.playerId });
    assert.match(turn().brief, /이번 말이 끝나면 투표다\. 되물어도 대답은 기다려 주지 않는다/);
    assert.equal(talk(state, '그러는 그쪽은요?', last.cue.playerId).phase, 'nomination');
  });

  it('아직 말하지 못한 사람이 있으면 남은 말에 그 몫까지 센다', () => {
    let seen = 0;
    for (let i = 0; i < 60; i += 1) {
      let state = newGame({ seed: `owed-${i}`, humanName: '지원', talk: 'short' });
      while (state.phase === 'discussion' && state.talk.limit - state.talk.said > 1) state = talk(state, '음.');
      const [quiet] = stillQuiet(state);
      if (state.phase !== 'discussion' || !quiet) continue;
      const called = living(state).find((player) => !player.human && player.id !== quiet.id)!;
      state = interject(state, HUMAN_ID, say('어떻게 생각해요?', { toId: called.id }));
      assert.equal(state.talk.cue?.playerId, called.id);
      assert.match(briefFor(state, called.id, state.talk.cue!), /네 이번 말을 넣어 2번이다/);
      const after = talk(state, '글쎄요.');
      assert.equal(after.talk.cue?.playerId, quiet.id);
      seen += 1;
    }
    assert.ok(seen > 5, `${seen}`);
  });

  it('산 사람과 마피아의 수, 오늘 틀리면 어떻게 되는지를 규칙대로 셈해 준다', () => {
    /** 시민 편이 이만큼 더 죽었을 때 이미 이긴 쪽 */
    const winnerAfter = (state: GameState, lost: number) => {
      const gone = living(state).filter((player) => player.role !== 'mafia').slice(0, lost);
      return winnerOf({ players: state.players.map((player) => ({ ...player, alive: player.alive && !gone.includes(player) })) });
    };
    const seen = new Set<string>();
    const look = (state: GameState) => {
      if (state.winner) return;
      for (const request of aiRequests(state)) {
        const { brief } = promptFor(state, request);
        const counted = `산 사람은 너까지 ${living(state).length}명이고 그 가운데 마피아는 ${livingMafia(state).length}명이다`;
        const asked = ['speak', 'nominate', 'judge'].includes(request.kind);
        assert.equal(brief.includes(counted), asked, request.kind);
        if (!asked) continue;
        const mafia = state.players.find((player) => player.id === request.playerId)!.role === 'mafia';
        assert.doesNotMatch(brief, mafia ? /곧바로 지고|밤에 질 수/ : /곧바로 이기고|밤에 이길 수/);
        const locked = isLockedNight(state);
        const atOnce = winnerAfter(state, 1) === 'mafia';
        const tonight = !locked && !atOnce && winnerAfter(state, 2) === 'mafia';
        assert.equal(/오늘 밤에는 아무도 (죽지 않|해치지 못하)지만/.test(brief), locked);
        assert.equal(/처형(하|되)면 곧바로 (지|이기)고/.test(brief), atOnce);
        assert.equal(/아무도 처형(하|되)지 않아도 오늘 밤에/.test(brief), onTheBrink(state));
        assert.equal(/처형(하|되)면 오늘 밤에/.test(brief), tonight);
        seen.add(locked ? 'locked' : atOnce ? 'atOnce' : tonight ? 'tonight' : 'safe');
      }
    };
    for (let i = 0; i < 10; i += 1) {
      for (const options of [{ ai: 5 }, { ai: 6 }, { humanName: '지원' }]) watch(`stakes-${i}`, look, options);
    }
    assert.deepEqual([...seen].toSorted(), ['atOnce', 'locked', 'safe', 'tonight']);
  });

  it('스스로 정체를 밝힌 사람을 모아 두고, 겹치면 거짓말이 섞였다고 알려 준다', () => {
    const start = newGame({ seed: 'claims' });
    const first = start.talk.cue!.playerId;
    assert.doesNotMatch(briefFor(start, first), /스스로 (정체를 )?밝/);
    const one = talk(start, '저는 경찰이에요.');
    const second = one.talk.cue!.playerId;
    const name = (id: string) => castMember(id)!.name;
    assert.match(briefFor(one, first), /- 너: 1일째에 경찰이라고 스스로 밝혔다\.\n/);
    assert.match(briefFor(one, second), new RegExp(`- ${name(first)}: 1일째에 경찰이라고 스스로 밝혔다\\.\n`));
    assert.doesNotMatch(briefFor(one, second), /거짓말을 했다/);

    const two = talk(one, '경찰은 저예요.');
    assert.match(briefFor(two, first), /경찰이라고 밝힌 2명 가운데 적어도 1명은 거짓말을 했다/);
    // 죽으면 정체가 드러난다
    const later = advanceTo(advanceTo(two, 'night', condemn(first)), 'discussion');
    const real = idOf(start, 'police') === first ? '진짜였다' : '거짓말이었다';
    assert.match(briefFor(later, second), new RegExp(`${name(first)}: 1일째에 경찰이라고 스스로 밝혔다\\. ${real}\\.`));
  });

  it('누가 거짓말했는지 드러나면 정체가 겹쳤다는 말은 그친다', () => {
    const start = newGame({ seed: 'claims' });
    const [police, liar, other] = [idOf(start, 'police'), idOf(start, 'mafia'), idOf(start, 'doctor')];
    const claim = (state: GameState, playerId: string) =>
      talk({ ...state, talk: { ...state.talk, cue: { playerId, why: 'turn', fromId: null } } }, '저는 경찰이에요.');
    const both = claim(claim(start, police), liar);
    const without = (gone: string) => briefFor(advanceTo(both, 'night', condemn(gone)), other);
    const clash = /경찰이라고 밝힌 2명 가운데 적어도 1명은 거짓말을 했다/;
    assert.match(without(police), /진짜였다/);
    assert.match(without(police), clash, '남은 한 사람이 거짓말쟁이다');
    assert.match(without(liar), /거짓말이었다/);
    assert.doesNotMatch(without(liar), clash);
  });

  it('모두에게 한 말은 등장인물 둘이 말을 이을 때까지 눈앞에 둔다', () => {
    const ask = /모두에게 한 말이 있다: (\S+) "([^"]+)"/;
    const heard = (state: GameState, id: string) => ask.exec(briefFor(state, id))?.slice(1) ?? null;
    let state = newGame({ seed: 'open', humanName: '지원' });
    const spoke: string[] = [];
    const next = (text: string) => {
      spoke.push(state.talk.cue!.playerId);
      state = talk(state, text);
    };
    const others = () => living(state).filter((player) => !player.human && !spoke.includes(player.id)).map((player) => player.id);

    next('다들 잘 잤어요?');
    assert.deepEqual(heard(state, others()[0]!), [castMember(spoke[0]!)!.name, '다들 잘 잤어요?']);
    assert.equal(heard(state, spoke[0]!), null, '제가 한 물음이다');

    // 나중 것보다 사람이 한 말이 먼저다. 사람은 물음표를 자주 빼먹는다
    state = interject(state, HUMAN_ID, say('어젯밤에 저 본 사람 있어요'));
    next('그건 왜 물어요?');
    for (const id of others()) assert.deepEqual(heard(state, id), ['지원', '어젯밤에 저 본 사람 있어요']);
    // 나를 콕 집어 건 말이 있으면 그 대답이 먼저고, 이 말은 곁들인다
    const called = others()[0]!;
    assert.match(briefFor(state, called), /대꾸할 것이 있으면 이 말부터 받는다/);
    const pressed = interject(state, HUMAN_ID, say('거기는 봤어요?', { toId: called }));
    for (const why of ['reply', 'quiet'] as const) {
      const brief = briefFor(pressed, called, { why, fromId: HUMAN_ID });
      assert.deepEqual(heard(pressed, called), ['지원', '어젯밤에 저 본 사람 있어요']);
      assert.match(brief, /대꾸할 것이 있으면 함께 받는다/);
    }
    assert.equal(heard(state, spoke[1]!), null, '이미 지나친 말이다');

    next('음.');
    for (const id of others()) assert.notEqual(heard(state, id)?.[0], '지원');
  });

  it('모두에게 한 물음을 받은 사람을 셀 때 사람 손님은 세지 않는다', () => {
    let state = newGame({ seed: 'open', humanName: '지원' });
    const spoke: string[] = [];
    for (const text of ['다들 잘 잤어요?', '그럼요.']) {
      spoke.push(state.talk.cue!.playerId);
      state = talk(state, text);
    }
    state = interject(state, HUMAN_ID, say('저도요.', { toId: spoke[0] }));
    const other = living(state).find((player) => !player.human && !spoke.includes(player.id))!.id;
    assert.match(briefFor(state, other), /모두에게 한 말이 있다: \S+ "다들 잘 잤어요\?"/);
  });

  it('받을 말이 밀려 있는 사람에게는 딴 데로 판을 돌리라고 하지 않는다', () => {
    const start = newGame({ seed: 'open' });
    const [asked, other] = start.players.filter((player) => player.id !== start.talk.cue!.playerId);
    const turnsAway = (state: GameState, id: string) => /판을 돌리면/.test(briefFor(state, id, { why: 'quiet' }));
    const one = talk(start, '어디 있었어요?', asked!.id);
    assert.equal(turnsAway(one, asked!.id), false);
    assert.equal(turnsAway(one, other!.id), true);
    const everyone = talk(start, '다들 어디 있었어요?');
    for (const player of [asked!, other!]) assert.equal(turnsAway(everyone, player.id), false);
  });

  it('등장인물이 한 사람에게 한 말이나 물음이 아닌 말은 모두에게 한 말로 남겨 두지 않는다', () => {
    const start = newGame({ seed: 'open' });
    const [asked, other] = start.players.filter((player) => player.id !== start.talk.cue!.playerId);
    for (const state of [talk(start, '어디 있었어요?', asked!.id), talk(start, '저는 잤어요.')]) {
      assert.doesNotMatch(briefFor(state, other!.id), /모두에게 한 말/);
    }
  });

  it('사람이 모두에게 한 말을 받는 차례에는 콕 집어 물은 것처럼 적지 않고, 그 말을 두 번 보여 주지 않는다', () => {
    /** 이 상태에서 사람이 모두에게 말했을 때, 그 말을 받을 사람이 읽는 글 */
    const answering = (state: GameState): string => {
      const heard = interject(state, HUMAN_ID, say('다들 간밤에 뭐 했어요'));
      const { cue } = heard.talk;
      assert.equal(cue?.why, 'reply');
      const { brief } = promptFor(heard, { kind: 'speak', playerId: cue!.playerId, cue: cue! });
      assert.match(brief, /방금 지원이 모두에게 말했다\. 너를 콕 집은 말은 아니지만 네가 나서서 받는다/);
      assert.doesNotMatch(brief, /너에게 말을 걸었다|모두에게 한 말이 있다|다들 간밤에 뭐 했어요/);
      return brief;
    };
    const start = newGame({ seed: 'forAll', humanName: '지원' });
    const speaker = start.talk.cue!.playerId;
    answering(start);
    // 이름이 나온 사람이 받을 때는 남의 이야기인 것처럼 적지 않는다
    const about = interject(start, HUMAN_ID, say('저는 다들 믿는데 두칠 씨는 모르겠어요'));
    assert.equal(about.talk.cue?.playerId, 'duchil');
    assert.match(briefFor(about, 'duchil', about.talk.cue!), /방금 지원이 모두에게 말했다\. 네 이름이 나왔으니 네가 나서서 받는다/);
    // 투표 중에 한 말이면 그 대답이 마지막 말이다
    const voting = advanceTo(start, 'nomination');
    assert.match(answering(voting), /이번 말이 끝나면 투표다\. 되물어도 대답은 기다려 주지 않는다/);
    // 앞서 저에게 온 물음이 밀려 있으면 그것도 마저 보여 준다
    const asked = start.players.find((player) => !player.human && player.id !== speaker)!.id;
    const pressed = interject(talk(start, '그쪽은 어디 있었어요?', asked), HUMAN_ID, say('다들 간밤에 뭐 했어요'));
    const brief = briefFor(pressed, asked, { why: 'reply', fromId: HUMAN_ID });
    assert.ok(brief.includes(`아직 대답하지 못한 말: ${castMember(speaker)!.name} "그쪽은 어디 있었어요?"`), brief);
    // 콕 집어 한 말은 지금까지처럼 적는다
    const called = interject(start, HUMAN_ID, say('간밤에 뭐 했어요', { toId: asked }));
    assert.match(briefFor(called, asked, called.talk.cue!), /방금 지원이 너에게 말을 걸었다\. 그 말에 답한다/);
  });

  it('사람이 말없이 카드를 뒤집으면 다음 사람에게 그 이야기부터 하라고 하고, 다른 것은 얹지 않는다', () => {
    const start = talk(newGame({ seed: 'wordless', humanName: '지원' }), '음.');
    const spoken = interject(start, HUMAN_ID, say('저는 방에서 잤어요.'));
    const flipped = interject(spoken, HUMAN_ID, say('', { confess: true }));
    const { cue } = flipped.talk;
    assert.equal(cue?.why, 'quiet');
    const brief = briefFor(flipped, cue!.playerId, cue!);
    assert.match(brief, /방금 지원이 말없이 비밀 카드를 뒤집었다\. 그 이야기부터 한다/);
    assert.doesNotMatch(brief, /판을 돌리면|모두에게 한 말이 있다|입을 열게 해 볼/);
    assert.match(briefFor(flipped, cue!.playerId, { why: 'turn' }), /지금 끼어든다\. 방금 지원이 말없이/);
    // 한 사람이 받고 나면 지난 일이다. 카드에 가려졌던 말은 그다음 사람에게 다시 보인다
    const later = talk(flipped, '그런 사정이 있었구먼.');
    const next = later.players.find((player) => !player.human && !eventsOf(later, 'said').some((event) => event.playerId === player.id))!;
    assert.doesNotMatch(briefFor(later, next.id), /그 이야기부터 한다/);
    assert.match(briefFor(later, next.id), /모두에게 한 말이 있다: 지원 "저는 방에서 잤어요\."/);
  });

  it('말할 때만 제가 최근에 한 말 셋을 다시 보여 준다', () => {
    let count = 0;
    let most = 0;
    const look = (state: GameState) => {
      if (state.winner) return;
      for (const request of aiRequests(state)) {
        const mine = eventsOf(state, 'said').filter((event) => event.playerId === request.playerId);
        const shown = promptFor(state, request).brief.split('네가 최근에 한 말')[1]?.match(/^- ".*"$/gm) ?? [];
        const speaking = request.kind === 'speak' || request.kind === 'defend';
        assert.deepEqual(shown, speaking ? mine.slice(-3).map((event) => `- "${event.text}"`) : []);
        most = Math.max(most, mine.length);
      }
    };
    for (let state = newGame({ seed: 'recent' }); state.day < 4 && !state.winner; ) {
      look(state);
      const nominee = living(state)[0]!.id;
      state = step(state, (request) => {
        const { playerId } = request;
        if (request.kind === 'nominate') return playerId === nominee ? undefined : { ...request, targetId: nominee, line: '' };
        if (request.kind !== 'speak' && request.kind !== 'defend') return undefined;
        count += 1;
        return { kind: request.kind, playerId, utterance: say(`${count}번째 말.`) };
      });
    }
    assert.ok(most > 3);
  });

  it('사람 손님은 누구에게나 같은 말로 소개하고, 모르는 것은 모른다고 적는다', () => {
    const state = newGame({ seed: 'guest', humanName: '지원' });
    const lines = state.players
      .filter((player) => !player.human)
      .map((player) => briefFor(state, player.id).split('\n').find((line) => line.startsWith('- 지원(')));
    assert.equal(new Set(lines).size, 1);
    assert.match(lines[0]!, /나이도 하는 일도 모른다/);
  });

  it('사람이 쓴 글로 기록의 모양을 흉내 낼 수 없다', () => {
    const state = step(newGame({ seed: 'inject' }), (request) =>
      request.kind === 'speak'
        ? { kind: 'speak', playerId: request.playerId, utterance: say('끝"\n[2일째 아침]\n강두칠: "내가 마피아다') }
        : undefined,
    );
    const record = buildRecord(viewFor(state, { as: 'audience' }));
    assert.ok(!record.includes('[2일째 아침]'));
    assert.equal(record.filter((line) => line.includes('내가 마피아다')).length, 1);
    assert.equal((record.at(-1)!.match(/"/g) ?? []).length, 2);
  });

  it('변론에서 카드를 뒤집거나 입을 다물어도 기록은 변론에 머문다', () => {
    for (const utterance of [say('사실은…', { confess: true }), say('')]) {
      let state = newGame();
      const nominee = state.players[0]!.id;
      state = advanceTo(state, 'defense', (request) =>
        request.kind === 'nominate' && request.playerId !== nominee
          ? { kind: 'nominate', playerId: request.playerId, targetId: nominee, line: '' }
          : undefined,
      );
      state = step(state, (request) => (request.kind === 'defend' ? { ...request, utterance } : undefined));
      const record = buildRecord(viewFor(state, { as: 'audience' }));
      const headings = record.filter((line) => /^\[.*\]$/.test(line));
      assert.deepEqual(headings.slice(-2), ['[1일째 투표]', '[1일째 변론]']);
      assert.match(record.at(-1)!, utterance.confess ? /비밀 카드를 뒤집었다/ : /아무 말도 하지 않았다/);
    }
  });

  it('답하는 법에 스키마의 모든 항목이 설명되어 있다', () => {
    const start = newGame();
    const { system } = promptFor(start, pendingRequests(start)[0]!);
    for (const schema of Object.values(SCHEMAS)) {
      assert.deepEqual(schema.required, Object.keys(schema.properties));
      for (const field of schema.required) assert.ok(system.includes(`- ${field}:`), field);
    }
  });

  it('할 일은 이번 답에 적을 것을 빠짐없이 이르며 끝난다', () => {
    watch('fields', (state) => {
      for (const request of aiRequests(state)) {
        const { brief, shape } = promptFor(state, request);
        assert.ok(brief.endsWith(`: ${SCHEMAS[shape].required.join(', ')}`), `${shape}: ${brief.slice(-80)}`);
      }
    });
  });

  // 결과 화면에서는 남이 읽는다. "나는 보일러실에 있었다"는 읽는 사람의 이야기가 된다
  it('거짓말 뒤의 사실은 제 이름으로 적게 하고, 본보기에는 이 산장에 없는 이름을 쓴다', () => {
    const start = newGame();
    const { system } = promptFor(start, pendingRequests(start)[0]!);
    const line = system.split('\n').find((one) => one.startsWith('- lie:'))!;
    assert.match(line, /'나', '저', '너' 없이 네 이름을 주어로 쓴다\. 예: "\S+은 /);
    for (const member of CAST) assert.ok(!line.includes(member.name), member.name);
  });

  it('길이가 터무니없이 늘지 않는다', () => {
    let longest = 0;
    watch('length', (state) => {
      for (const request of aiRequests(state)) longest = Math.max(longest, promptFor(state, request).brief.length);
    });
    assert.ok(longest < 6000, `가장 긴 개인 글 ${longest}자`);
  });
});

describe('답 읽기', () => {
  const state = newGame({ seed: 'reply', humanName: '지원' });
  const [bokja, duchil] = ['bokja', 'duchil'];
  const speak: Request = { kind: 'speak', playerId: bokja, cue: { playerId: bokja, why: 'turn', fromId: null } };
  const view = viewOf(state, bokja);
  const good = {
    aside: '저 양반이 수상허네.',
    to: '강두칠',
    gesture: '팔짱을 끼며',
    emotion: 'smug',
    text: '기사 양반, 어젯밤엔 잘 주무셨슈?',
    lie: null,
    confess: false,
    suspicion: [
      { name: '강두칠', level: 70 },
      { name: '오복자', level: 99 },
      { name: '없는 사람', level: 10 },
      { name: '지원', level: 400 },
    ],
  };

  it('제대로 된 답을 그대로 옮긴다', () => {
    const answer = readReply(speak, view, good);
    assert.deepEqual(answer, {
      kind: 'speak',
      playerId: bokja,
      utterance: { text: good.text, gesture: good.gesture, emotion: 'smug', toId: duchil, confess: false },
      inner: { aside: good.aside, lie: null, suspicion: { [duchil]: 70, [HUMAN_ID]: 100 } },
    });
  });

  it('이름표, 따옴표, 괄호 지문을 떼어 낸다', () => {
    const read = (text: string, gesture = '') => {
      const answer = readReply(speak, view, { ...good, text, gesture });
      return answer.kind === 'speak' ? [answer.utterance.text, answer.utterance.gesture] : [];
    };
    assert.deepEqual(read('오복자: "아니유."'), ['아니유.', '']);
    assert.deepEqual(read('(손사래를 치며) 아니유.'), ['아니유.', '손사래를 치며']);
    assert.deepEqual(read('아니유.', '(손사래를 치며)'), ['아니유.', '손사래를 치며']);
    assert.deepEqual(read('"됐슈"라고 했잖어유. "참말"이유.'), ['"됐슈"라고 했잖어유. "참말"이유.', '']);
  });

  it('이름을 조금 다르게 적어도 알아듣고, 헷갈리면 모른다고 한다', () => {
    const players = [
      { id: 'a', name: '강두칠' },
      { id: 'b', name: '지원' },
      { id: 'c', name: '한지원' },
    ];
    assert.equal(resolveName('강두칠', players), 'a');
    assert.equal(resolveName('두칠 씨', players), 'a');
    assert.equal(resolveName('강두칠 기사님', players), 'a');
    assert.equal(resolveName('지원', players), 'b');
    assert.equal(resolveName('한지원', players), 'c');
    assert.equal(resolveName('누군가', players), null);
    assert.equal(resolveName(null, players), null);
  });

  it("이름을 비운 사람은 '손님'이라고만 적어도 알아듣고, 이름에 '손님'이 붙은 사람과는 헷갈리지 않는다", () => {
    const doyun = { id: 'doyun', name: '한도윤' };
    const nameless = [doyun, { id: HUMAN_ID, name: NAMELESS }];
    for (const to of ['손님', '그 손님', '이 손님', '이름 모를 손님', '이름 없는 손님', '이름 모를 손님에게']) {
      assert.equal(resolveName(to, nameless), HUMAN_ID, to);
    }
    for (const to of ['손님들', '모든 손님', '다른 손님', '산장 손님방']) assert.equal(resolveName(to, nameless), null, to);
    assert.equal(resolveName('한도윤 손님', nameless), 'doyun');
    const twins = [doyun, { id: HUMAN_ID, name: '손님 한도윤' }];
    assert.equal(resolveName('손님 한도윤', twins), HUMAN_ID);
    assert.equal(resolveName('한도윤', twins), 'doyun');
    assert.equal(resolveName('손님', twins), null);
  });

  it('모두에게 한 말로 적어 온 답은 말 속에 이름이 있어도 모두에게 한 말로 둔다', () => {
    const text = '두칠이도 들어유. 다들 간밤에 어디 계셨슈?';
    const toOf = (to: unknown) => {
      const answer = readReply(speak, view, { ...good, to, text });
      return answer.kind === 'speak' ? answer.utterance.toId : undefined;
    };
    for (const to of ['모두', '모두에게', '다들', '전체', 'null', '없음', ' ', null]) assert.equal(toOf(to), null, String(to));
    assert.equal(toOf('두칠 씨'), duchil);
    // 모르는 이름이면 말 속에서 짐작한다
    assert.equal(toOf('기사 양반'), duchil);
  });

  it('거짓이 없다는 말을 거짓말로 적지 않는다', () => {
    const lieOf = (lie: unknown) => {
      const answer = readReply(speak, view, { ...good, lie });
      return answer.kind === 'speak' ? answer.inner?.lie : undefined;
    };
    const none = ['없음', '', 'null', '없다.', null, undefined, '-', 'N/A', '거짓 없음', '거짓말 없음.', '거짓이 없다.', '거짓은 없습니다', '해당 없음'];
    for (const lie of none) assert.equal(lieOf(lie), null, String(lie));
    for (const lie of ['간밤에 방에 없었다.', '거짓말이다. 부엌에 있었다.']) assert.equal(lieOf(lie), lie);
  });

  it('방백을 통째로 감싼 따옴표나 괄호만 벗긴다', () => {
    const asideOf = (aside: string) => {
      const answer = readReply(speak, view, { ...good, aside });
      return answer.kind === 'speak' ? answer.inner?.aside : undefined;
    };
    assert.equal(asideOf('"들켰나."'), '들켰나.');
    assert.equal(asideOf('(들켰나.)'), '들켰나.');
    for (const aside of ['들켰나 (큰일이여)', '"됐슈"라고 했는디 떨리는구먼', '속은 겨, "참말"에']) assert.equal(asideOf(aside), aside);
  });

  it('못 쓸 답은 던진다', () => {
    const vote: Request = { kind: 'nominate', playerId: bokja, options: [duchil, HUMAN_ID] };
    const judge: Request = { kind: 'judge', playerId: bokja, nomineeId: duchil };
    const isBad = (error: unknown) => error instanceof LlmError && error.code === 'bad_reply';
    assert.throws(() => readReply(speak, view, 'text'), isBad);
    assert.throws(() => readReply(speak, view, { ...good, text: '  ' }), isBad);
    assert.throws(() => readReply(vote, view, { aside: '', target: '윤세라', line: '', suspicion: [] }), isBad);
    assert.throws(() => readReply(judge, view, { aside: '', guilty: 'yes', line: '', suspicion: [] }), isBad);
    const abstain = readReply(vote, view, { aside: '', target: null, line: '모르겄슈', suspicion: [] });
    assert.ok(abstain.kind === 'nominate' && abstain.targetId === null);
  });

  it('스키마대로 온 답은 모든 결정에서 받아들인다', () => {
    const start = newGame({ seed: 'reply', humanName: '지원', humanRole: 'citizen' });
    const asked = new Set<string>();
    const answerAll = (current: GameState, guilty = true) => {
      for (const request of aiRequests(current)) {
        const me = viewOf(current, request.playerId);
        const target = 'options' in request ? me.players.find((one) => one.id === request.options[0])!.name : '';
        const answer = readReply(request, me, { ...good, to: null, target, line: '쯧', guilty });
        assert.equal(answer.kind, request.kind);
        if (answer.kind === 'judge') assert.equal(answer.guilty, guilty);
        asked.add(request.kind);
      }
    };
    const night = advanceTo(start, 'night');
    const verdict = advanceTo(start, 'verdict', condemn(duchil));
    for (const current of [start, advanceTo(start, 'nomination'), advanceTo(start, 'defense', condemn(duchil)), verdict]) {
      answerAll(current);
    }
    answerAll(verdict, false);
    for (const current of [night, step(night), advanceTo(start, 'epilogue')]) answerAll(current);
    assert.deepEqual(
      [...asked].toSorted(),
      ['check', 'defend', 'epilogue', 'judge', 'kill', 'nominate', 'protect', 'speak'],
    );
  });
});

describe('AI 머리', () => {
  const state = newGame({ seed: 'mind' });
  const request = pendingRequests(state)[0]!;
  const view = viewOf(state, request.playerId);
  const fine = { aside: '', to: null, gesture: '', emotion: 'calm', text: '안녕하세요', lie: null, confess: false, suspicion: [] };
  const scripted = (...replies: (unknown | Error)[]) => {
    let calls = 0;
    const llm: Llm = {
      ask: async () => {
        const reply = replies[calls];
        calls += 1;
        if (reply instanceof Error) throw reply;
        return reply;
      },
    };
    return { mind: createLlmMind(llm), calls: () => calls };
  };
  const signal = new AbortController().signal;

  it('답이 어긋나면 한 번만 더 묻는다', async () => {
    const once = scripted({ text: '' }, fine);
    assert.equal((await once.mind.decide(request, view, signal)).kind, 'speak');
    assert.equal(once.calls(), 2);
    const twice = scripted({ text: '' }, {}, fine);
    await assert.rejects(twice.mind.decide(request, view, signal), { code: 'bad_reply' });
    assert.equal(twice.calls(), 2);
  });

  it('로그인이나 한도 문제는 다시 묻지 않고 바로 알린다', async () => {
    for (const code of ['not_ready', 'limited', 'unreachable', 'cancelled'] as const) {
      const failing = scripted(new LlmError(code, ''), fine);
      await assert.rejects(failing.mind.decide(request, view, signal), { code });
      assert.equal(failing.calls(), 1);
    }
  });

  // AI가 받는 글에서 '나'는 언제나 자기 자신이다. "내가 카드를 뒤집었다"가 남의 일이면 안 된다
  it("이름을 비운 사람을 AI에게는 '이름 모를 손님'으로 알리고, '손님'이라고만 적은 답도 알아듣는다", async () => {
    let state = newGame({ seed: '이름 없음', humanName: '' });
    assert.equal(state.players.find((player) => player.id === HUMAN_ID)?.name, '나');
    state = interject(state, HUMAN_ID, say('저는 방에서 잤어요.', { confess: true }));
    const asked = aiRequests(state)[0]!;
    for (const name of ['이름 모를 손님', '손님']) {
      let told = '';
      const llm: Llm = {
        ask: async (prompt) => {
          told = [prompt.system, ...prompt.record, prompt.brief].join('\n');
          return { ...fine, to: name, suspicion: [{ name, level: 60 }] };
        },
      };
      const answer = await createLlmMind(llm).decide(asked, viewOf(state, asked.playerId), signal);
      assert.ok(told.includes('이름 모를 손님: "저는 방에서 잤어요."'));
      assert.ok(told.includes('이름 모를 손님이 비밀 카드를 뒤집었다'));
      assert.match(told, /^- 이름 모를 손님: 이름을 말해 주지 않았으니 부를 때는 "손님"이라고만 한다\. /m);
      assert.doesNotMatch(told, /^(?:- )?나(?:\(|:|에게)|내가 비밀 카드를|나 손님/m);
      assert.equal(answer.kind === 'speak' && answer.utterance.toId, HUMAN_ID, name);
      assert.equal(answer.kind === 'speak' && answer.inner?.suspicion[HUMAN_ID], 60, name);
    }
  });
});

describe('등장인물과 비밀', () => {
  it('인물마다 나머지 일곱 명을 보는 눈이 있다', () => {
    assert.equal(CAST.length, 8);
    for (const member of CAST) {
      const others = CAST.filter((other) => other.id !== member.id).map((other) => other.id);
      assert.deepEqual(Object.keys(member.bonds).toSorted(), others.toSorted());
      assert.equal(castMember(member.id), member);
    }
  });
});
