import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAST } from '../src/content/index.ts';
import { fillLine, SCRIPTS } from '../src/content/lines/index.ts';
import {
  BALLOT_MOVES,
  EPILOGUE_MOVES,
  MAFIA_ASIDES,
  NIGHT_MOVES,
  SPEAK_MOVES,
  type SpeakMove,
} from '../src/content/lines/moves.ts';

const letters = (text: string) => [...text].length;

/** 이 자리표가 빠지면 무슨 말인지 알 수 없게 된다 */
const MUST: Partial<Record<SpeakMove, string[]>> = {
  open_death: ['target'],
  trace_ask: ['place'],
  trace_mine: ['place'],
  saw: ['place'],
  saw_fake: ['place'],
  vote_odd: ['other'],
  join: ['target'],
  shield: ['target'],
  trust: ['target'],
  deny_seen: ['place'],
  deny_seen_lie: ['place'],
  admit_seen: ['place'],
  police_hit: ['target'],
  police_clear: ['target'],
  police_fake: ['target'],
  police_more_hit: ['target'],
  police_more_clear: ['target'],
  police_more_fake: ['target'],
  police_counter: ['target'],
  believe: ['target'],
  doubt: ['target'],
};

const SLOT = /\{(\w+)(?::([^}]+))?\}/g;
const slotsIn = (text: string) => [...text.matchAll(SLOT)].map((match) => match[1]!);

for (const member of CAST) {
  describe(`연습 모드 대본: ${member.name}`, () => {
    const script = SCRIPTS[member.id]!;
    const others = CAST.filter((one) => one.id !== member.id);

    it('남을 부르는 말이 모두 있고 서로 다르다', () => {
      assert.deepEqual(Object.keys(script.calls).sort(), others.map((one) => one.id).sort());
      const calls = Object.values(script.calls);
      assert.ok(calls.every((call) => call.trim().length > 0));
      assert.equal(new Set(calls).size, calls.length, '호칭이 겹친다');
      assert.match(script.guest, /\{name\}/);
    });

    it('대목마다 대사가 넉넉하다', () => {
      const groups = [
        [SPEAK_MOVES, script.speak],
        [BALLOT_MOVES, script.ballots],
        [NIGHT_MOVES, script.night],
        [EPILOGUE_MOVES, script.epilogue],
        [MAFIA_ASIDES, script.mafiaAsides],
      ] as const;
      for (const [moves, lines] of groups) {
        for (const [move, { least }] of Object.entries(moves)) {
          const written = (lines as Record<string, unknown[]>)[move] ?? [];
          assert.ok(written.length >= least, `${move}: ${written.length}개뿐이다. ${least}개는 있어야 한다`);
        }
      }
    });

    it('자리표는 정해진 것만 쓰고, 채우면 남는 것이 없다', () => {
      const guest = { id: 'me', name: '지원' };
      for (const [move, brief] of Object.entries(SPEAK_MOVES)) {
        for (const { text, aside, gesture } of script.speak[move as SpeakMove]) {
          for (const slot of [...slotsIn(text), ...slotsIn(aside)]) {
            assert.ok((brief.slots as readonly string[]).includes(slot), `${move}: {${slot}}은 쓸 수 없다: ${text}`);
          }
          for (const slot of MUST[move as SpeakMove] ?? []) {
            assert.ok(slotsIn(text).includes(slot), `${move}: {${slot}}이 있어야 한다: ${text}`);
          }
          assert.doesNotMatch(gesture, /[{}]/);
          for (const target of [...others, guest]) {
            const slots = { target, other: others[0]!, place: 'attic' as const };
            for (const filled of [fillLine(text, script, slots), fillLine(aside, script, slots)]) {
              assert.doesNotMatch(filled, /[{}]|undefined/, `${move}: ${filled}`);
            }
          }
        }
      }
      for (const [move, lines] of Object.entries(script.night)) {
        for (const line of lines) {
          for (const slot of [...slotsIn(line.text), ...slotsIn(line.aside)]) assert.equal(slot, 'target', move);
          fillLine(line.text + line.aside, script, { target: guest });
          if (move.startsWith('whisper')) assert.ok(line.text, `${move}: 귓속말이 비었다`);
          else assert.equal(line.text, '', `${move}: 소리 내어 말하지 않는다`);
        }
      }
      const plain = [
        ...Object.values(script.ballots).flatMap((lines) => lines.flatMap((one) => [one.line, one.aside])),
        ...Object.values(script.epilogue).flatMap((lines) => lines.map((one) => one.text)),
        ...Object.values(script.mafiaAsides).flat(),
      ];
      for (const text of plain) assert.doesNotMatch(text, /[{}]/, text);
    });

    it('읽기 좋은 길이다', () => {
      for (const [move, lines] of Object.entries(script.speak)) {
        const limit = move.startsWith('plead') ? 180 : 115;
        for (const { text, aside, gesture } of lines) {
          assert.ok(letters(text) >= 4 && letters(text) <= limit, `${move} ${letters(text)}자: ${text}`);
          assert.ok(letters(aside) >= 4 && letters(aside) <= 80, `${move} 속마음 ${letters(aside)}자: ${aside}`);
          assert.ok(letters(gesture) <= 14, `${move} 몸짓: ${gesture}`);
        }
      }
      for (const { line, aside } of Object.values(script.ballots).flat()) {
        assert.ok(letters(line) > 0 && letters(line) <= 24, `표: ${line}`);
        assert.ok(letters(aside) <= 80, aside);
      }
      for (const { text } of Object.values(script.epilogue).flat()) assert.ok(letters(text) <= 140, text);
    });

    it('혼자 움직이는 마피아의 말은 동료를 잃은 것처럼 들리지 않는다', () => {
      // 다섯이 하는 판의 마피아는 처음부터 혼자다
      for (const { text, aside } of script.night.whisper_alone) {
        assert.doesNotMatch(`${text} ${aside}`, /혼자 남|이제 나눠|둘일 때|옆자리가|와 주던|동료/);
      }
    });

    it('도착한 날 저녁의 일을 어제 일이라고 하지 않는다', () => {
      // 1일째 아침에서 보아도 그저께다
      const lines = Object.values(script.speak).flat();
      for (const { text, aside } of lines) assert.doesNotMatch(`${text} ${aside}`, /(어제|어젯밤|엊저녁)[^.!?]*화투/);
    });

    it('같은 말을 두 번 적지 않았고 임시 대사가 남지 않았다', () => {
      const said = Object.values(script.speak).flatMap((lines) => lines.map((one) => one.text));
      const asides = [
        ...Object.values(script.speak).flatMap((lines) => lines.map((one) => one.aside)),
        ...Object.values(script.ballots).flatMap((lines) => lines.map((one) => one.aside)),
        ...Object.values(script.mafiaAsides).flat(),
      ];
      for (const list of [said, asides]) {
        assert.deepEqual(list.filter((text, i) => list.indexOf(text) !== i), []);
        assert.deepEqual(list.filter((text) => text.includes('임시')), []);
      }
    });
  });
}
