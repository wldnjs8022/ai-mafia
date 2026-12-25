import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAST, castMember, secretPlace, secretTitle } from '../src/content/index.ts';
import { ROLE_NAMES } from '../src/content/words.ts';
import { nameIn } from '../src/core/narrate.ts';
import type { GameEvent, GameView, PlayerId, Role } from '../src/core/types.ts';
import { viewFor } from '../src/core/view.ts';
import { eyesight, whyEnded } from '../src/web/result/finale.ts';
import { tellsOf } from '../src/web/result/tells.ts';
import { transcriptOf } from '../src/web/result/transcript.ts';
import { advanceTo, newGame, randomChooser } from './helpers.ts';

describe('왜 끝났는지', () => {
  it('어떤 판이 어떻게 끝나도 맞는 말만 적는다', () => {
    const met = new Set<string>();
    for (let i = 0; i < 240; i += 1) {
      const seed = `why-${i}`;
      const table = newGame({ seed, ai: i % 2 ? 5 : 6, humanName: i % 3 === 0 ? '지원' : null });
      const state = advanceTo(table, 'over', randomChooser(seed));
      const why = whyEnded(viewFor(state, { as: 'director' }));

      const alive = state.players.filter((player) => player.alive);
      const mafia = alive.filter((player) => player.role === 'mafia').length;
      const last = state.players.find((player) => why.includes(player.name))!;
      // 가장 늦게 죽은 사람이다. 같은 날 처형보다 새벽의 죽음이 먼저다
      const deaths = state.log.flatMap((event) => (event.type === 'died' ? event.playerId : []));
      assert.equal(last.id, deaths.at(-1), `${seed}: ${why}`);

      if (state.winner === 'town') {
        assert.equal(mafia, 0);
        assert.equal(last.role, 'mafia');
        assert.equal(last.death?.cause, 'executed');
        const only = state.players.filter((player) => player.role === 'mafia').length === 1;
        assert.match(why, only ? /^하나뿐이던 마피아 .+ 처형하자 눈이 그쳤다\.$/ : /^마지막 마피아 .+ 처형하자 눈이 그쳤다\.$/);
        met.add(only ? '하나뿐인 마피아 처형' : '마지막 마피아 처형');
      } else {
        assert.equal(mafia, alive.length - mafia);
        assert.match(why, last.death?.cause === 'executed' ? /처형하자 살아남은 마피아와/ : /^밤사이 .+ 숨지자 살아남은 마피아와/);
        met.add(last.death!.cause);
      }
    }
    assert.equal(met.size, 4, [...met].join(', '));
  });
});

const ROLES: Record<PlayerId, Role> = { me: 'citizen', bokja: 'mafia', duchil: 'mafia', sera: 'police', doyun: 'doctor' };

/** 내가 차례로 이 사람들을 고른 판. null은 기권이다. 남의 표는 언제나 마피아에게 간다 */
function voted(mine: (PlayerId | null)[], roles = ROLES): Pick<GameView, 'players' | 'log'> {
  const log = mine.map((targetId, index) => ({
    type: 'nominated',
    day: index + 1,
    ballots: [
      { playerId: 'sera', targetId: 'bokja', line: '' },
      { playerId: 'me', targetId, line: '' },
    ],
  }));
  const players = Object.entries(roles).map(([id, role]) => ({ id, role, human: id === 'me' }));
  return { players: players as GameView['players'], log: log as unknown as GameEvent[] };
}

describe('내 눈썰미', () => {
  it('의심한 사람 가운데 마피아가 몇인지 센다', () => {
    assert.deepEqual(eyesight(voted([]), ['bokja', 'sera', 'doyun']), ['마피아로 의심한 3명 가운데 1명이 진짜였다.']);
    assert.deepEqual(eyesight(voted([]), ['sera', 'doyun']), ['마피아로 의심한 2명 가운데 진짜는 없었다.']);
    assert.deepEqual(eyesight(voted([]), []), []);
  });

  it('지목 투표에서 마피아를 고른 수를 세고 기권은 뺀다', () => {
    assert.deepEqual(eyesight(voted(['bokja', null, 'sera', 'duchil']), []), [
      '지목 투표에서는 3번 가운데 2번 마피아를 골랐다.',
    ]);
    assert.deepEqual(eyesight(voted(['sera', null, 'doyun']), []), ['지목 투표에서는 마피아를 고르지 못했다.']);
    assert.deepEqual(eyesight(voted([null, null]), []), []);
  });

  it('내가 마피아였거나 구경만 했으면 투표는 적지 않는다', () => {
    assert.deepEqual(eyesight(voted(['bokja', 'sera'], { ...ROLES, me: 'mafia' }), []), []);
    const { me: _, ...others } = ROLES;
    assert.deepEqual(eyesight(voted([], others), ['bokja']), ['마피아로 의심한 1명 가운데 1명이 진짜였다.']);
  });
});

describe('거짓말 버릇', () => {
  it('이 판에 나온 등장인물의 것만 한 문장씩 나온다', () => {
    const { players } = newGame({ ai: 5, humanName: '지원' });
    const tells = tellsOf(players);
    assert.deepEqual(tells.map(({ id }) => id), players.filter((player) => !player.human).map(({ id }) => id));
    for (const { id, tell } of tellsOf(CAST)) {
      assert.ok(castMember(id)!.tell.startsWith(`거짓말할 때는 ${tell}`), id);
      assert.match(tell, /^[^.]{8,60}다\.$/, id);
    }
  });
});

describe('대본', () => {
  it('손님마다 역할과 숨기던 비밀, 밤에 가는 곳을 맨 앞에 적는다', () => {
    const state = advanceTo(newGame({ seed: 'script', humanName: '지원' }), 'over', randomChooser('script'));
    const view = viewFor(state, { as: 'director' });
    const guests = transcriptOf(view).split('[손님]\n')[1]!.split('\n\n')[0]!.split('\n');
    assert.equal(guests.length, state.players.length);
    state.players.forEach((player, index) => {
      const { name, role, secret } = player;
      assert.ok(guests[index]!.startsWith(`${name}: ${ROLE_NAMES[role]}, `), guests[index]);
      const card = `"${secretTitle(secret, nameIn(view))}" (밤에 가는 곳: ${secretPlace(secret)})`;
      assert.ok(guests[index]!.endsWith(` 비밀: ${card}`), guests[index]);
    });
  });
});
