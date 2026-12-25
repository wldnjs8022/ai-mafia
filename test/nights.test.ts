import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { josa, PLACE_NAMES } from '../src/content/words.ts';
import { nameIn } from '../src/core/narrate.ts';
import type { GameConfig, GameEvent, GameState } from '../src/core/types.ts';
import { deedsOf, nightsOf, outingLines, type NightRecord } from '../src/web/result/nights.ts';
import { advanceTo, eventsOf, idOf, newGame, plainAnswer, randomChooser } from './helpers.ts';

const TABLES: (Partial<GameConfig> & { ai: number })[] = [
  { ai: 5 },
  { ai: 6 },
  { ai: 5, humanName: '지원' },
  { ai: 6, humanName: '지원' },
];

/** 끝까지 둔 무작위 판들. 다섯, 여섯, 일곱이 하는 판이 고루 섞여 있다 */
const games: GameState[] = Array.from({ length: 200 }, (_, i) => {
  const seed = `nights-${i}`;
  return advanceTo(newGame({ seed, ...TABLES[i % TABLES.length] }), 'over', randomChooser(seed));
});

const seqs = (events: readonly (GameEvent | null)[]) => events.flatMap((event) => event?.seq ?? []);

describe('밤의 기록', () => {
  it('밤에 일어난 일은 하나도 빠지거나 겹치지 않고 제 밤에 놓인다', () => {
    for (const { config, log } of games) {
      const nights = nightsOf(log);
      let day = 0;
      const byNight: number[][] = [[]];
      for (const event of log) {
        if (event.type === 'nightfall') byNight[(day += 1)] = [];
        if (['whisper', 'moved', 'morning', 'walked'].includes(event.type)) byNight[day]!.push(event.seq);
      }
      assert.deepEqual(
        nights.map((night) => night.day),
        byNight.map((_, index) => index),
        config.seed,
      );
      nights.forEach(({ whispers, protect, check, morning, outings }, index) => {
        const kept = seqs([...whispers, protect, check, morning, ...outings.map(({ walk }) => walk)]);
        assert.deepEqual(kept.sort((a, b) => a - b), byNight[index], `${config.seed} ${index}번째 밤`);
      });
    }
  });

  it('누가 누구를 봤는지는 그 외출에 붙는다', () => {
    let seen = 0;
    for (const state of games) {
      const told = nightsOf(state.log).flatMap(({ outings }) =>
        outings.flatMap(({ walk, seenBy }) => (seenBy ? [[seenBy, walk.playerId, walk.place, walk.why]] : [])),
      );
      const sightings = eventsOf(state, 'sighting').map((one) => [one.witnessId, one.seenId, one.place, one.why]);
      assert.deepEqual(told, sightings, state.config.seed);
      seen += told.length;
    }
    assert.ok(seen > 200);
  });

  it('숨진 밤, 의사가 막은 밤, 모두 문을 잠근 밤, 판이 끝난 밤이 기록과 맞는다', () => {
    const met = { died: 0, saved: 0, locked: 0, last: 0 };
    for (const state of games) {
      const [first, ...nights] = nightsOf(state.log) as [NightRecord, ...NightRecord[]];
      assert.equal(first.morning, null);
      assert.ok(first.outings.some(({ walk }) => walk.why === 'kill'), '주인을 해친 사람은 밖에 나갔다');

      for (const { day, whispers, protect, morning, outings } of nights) {
        const decided = whispers.at(-1)!;
        assert.ok(decided.final && morning);
        if (morning.locked) {
          met.locked += 1;
          assert.equal(protect, null);
          assert.equal(outings.find(({ walk }) => walk.why === 'steal')?.walk.playerId, decided.playerId);
        } else if (morning.victimId) {
          met.died += 1;
          assert.equal(morning.victimId, decided.targetId);
          assert.notEqual(protect?.targetId, decided.targetId);
        } else {
          met.saved += 1;
          assert.equal(morning.attackedId, decided.targetId);
          assert.equal(protect?.targetId, decided.targetId);
        }

        const ended = eventsOf(state, 'ended').some((event) => event.day === day + 1 && event.seq === morning.seq + 2);
        if (ended) {
          met.last += 1;
          assert.deepEqual(outings, []);
        }
      }
    }
    for (const [kind, count] of Object.entries(met)) assert.ok(count > 5, `${kind}: ${count}`);
  });

  it('자기를 지킨 의사는 지키러 나간 사람으로 적히지 않는다', () => {
    const start = newGame({ ai: 5, seed: 'home' });
    const doctor = idOf(start, 'doctor');
    const night = advanceTo(start, 'night');
    const target = night.players.find((player) => player.role === 'citizen')!.id;
    const morning = advanceTo(night, 'discussion', (request) => {
      if (request.kind === 'protect') return { kind: 'protect', playerId: doctor, targetId: doctor };
      return request.kind === 'kill' ? { ...plainAnswer(request), kind: 'kill', targetId: target, text: '' } : undefined;
    });
    const { protect, outings } = nightsOf(morning.log)[1]!;
    assert.equal(protect?.targetId, doctor);
    assert.ok(outings.every(({ walk }) => walk.why !== 'protect'));
  });

  it('경찰이 듣지 못하고 죽은 밤에도 조사받은 사람의 정체를 적는다', () => {
    const met = { heard: 0, died: 0, ended: 0 };
    for (const state of games) {
      for (const night of nightsOf(state.log)) {
        const { day, check, checkedMafia, morning } = night;
        if (!check) {
          assert.equal(checkedMafia, null);
          continue;
        }
        const suspect = state.players.find(({ id }) => id === check.targetId)!;
        assert.equal(checkedMafia, suspect.role === 'mafia');

        const died = morning!.victimId === check.playerId;
        const heard = eventsOf(state, 'checked').some((event) => event.day === day + 1);
        met[heard ? 'heard' : died ? 'died' : 'ended'] += 1;
        const deed = new Map(deedsOf(night, nameIn(state))).get('police')!;
        const truth = `마피아${suspect.role === 'mafia' ? '였다' : '가 아니었다'}.`;
        assert.ok(deed.endsWith(died ? `숨졌다. ${josa(suspect.name, '은/는')} ${truth}` : `조사했다. ${truth}`), deed);
      }
    }
    for (const [kind, count] of Object.entries(met)) assert.ok(count > 5, `${kind}: ${count}`);
  });

  it('같은 곳에 또 나간 사람과 잠을 설치다 본 사람을 가려 적는다', () => {
    const met = { sameSpot: 0, elsewhere: 0, asleep: 0, awake: 0 };
    for (const state of games) {
      const nameOf = nameIn(state);
      for (const night of nightsOf(state.log)) {
        const walks = night.outings.map(({ walk }) => walk);
        outingLines(night, nameOf).forEach((line, index) => {
          const { walk, seenBy } = night.outings[index]!;
          const before = walks.slice(0, index).find((one) => one.playerId === walk.playerId);
          const sameSpot = before?.place === walk.place;
          assert.equal(line.includes('한 번 더 나와 '), before !== undefined, line);
          assert.ok(line.includes(`${sameSpot ? '처음과 같은 곳' : PLACE_NAMES[walk.place]}에 있었다.`), line);
          if (before) met[sameSpot ? 'sameSpot' : 'elsewhere'] += 1;

          const asleep = seenBy !== null && !walks.some((one) => one.playerId === seenBy);
          assert.equal(line.includes('잠을 설치던 '), asleep, line);
          assert.equal(line.endsWith('봤다.'), seenBy !== null, line);
          if (seenBy) met[asleep ? 'asleep' : 'awake'] += 1;
        });
      }
    }
    for (const [kind, count] of Object.entries(met)) assert.ok(count > 5, `${kind}: ${count}`);
  });
});
