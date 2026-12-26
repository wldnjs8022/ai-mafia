import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calledAt, guessAddressee, hailedIn, nameIn, narrate } from '../src/core/narrate.ts';
import { HUMAN_ID } from '../src/core/types.ts';
import { viewFor } from '../src/core/view.ts';
import { advanceTo, eventsOf, newGame } from './helpers.ts';

describe('글에서 부른 이름', () => {
  const { players } = newGame({ humanName: '지원' });
  const toWhom = (text: string) => guessAddressee(text, HUMAN_ID, players);

  it('맨 앞에서 부르거나 물은 사람에게 한 말로 보고, 그런 사람이 없으면 마지막에 부른 사람에게 한 말로 본다', () => {
    for (const text of [
      '세라 씨, 만석 씨는 어때요?',
      '세라 씨 만석 씨 믿어요?',
      '세라 씨 백만석 씨 수상하지 않아요?',
      '세라 씨는 왜 만석 씨를 의심해요?',
      '윤세라 씨, 저는 만석 씨 못 믿겠어요',
    ]) {
      assert.equal(toWhom(text), 'sera', text);
    }
    for (const text of [
      '세라 씨 말대로 만석 씨가 수상해요',
      '세라 씨 말고 만석 씨가 수상해요',
      '세라 씨가 봤다는데 만석 씨 서재에서 뭐 하셨어요?',
      '세라 씨랑 만석 씨는 한편 같아요',
    ]) {
      assert.equal(toWhom(text), 'manseok', text);
    }
    assert.equal(toWhom('다들 간밤에 뭐 하셨어요?'), null);
  });

  it('첫머리에서 불러 세운 사람만 가려낸다. 글 가운데 나온 이름은 그 사람 이야기일 뿐이다', () => {
    const hailed = (text: string) => hailedIn(text, HUMAN_ID, players);
    for (const text of ['만석 씨, 왜 자꾸 숫자 얘기만 해요?', '백만석 씨는 어디 계셨어요?', '아 만석 씨 세라 씨 믿어요?']) {
      assert.equal(hailed(text), 'manseok', text);
    }
    for (const text of ['만석 씨가 수상해요', '저는 만석 씨 못 믿겠어요', '세라 말대로 만석 씨, 좀 이상해요', '방에 있었어요']) {
      assert.equal(hailed(text), null, text);
    }
  });

  it('누가 나에게 물은 참이면, 이름부터 나와도 쉼표로 부르지 않는 한 물은 사람에게 하는 대답이다', () => {
    const hailed = (text: string) => hailedIn(text, HUMAN_ID, players, true);
    for (const text of ['만석 씨, 정말 경찰이에요?', '아 백만석 씨, 그 말 진짜예요?']) assert.equal(hailed(text), 'manseok', text);
    for (const text of ['백만석 씨는 좀 수상하지 않아요?', '만석 씨는 왜 그랬을까요?', '백만석, 서하늘이요.', '만석 씨 세라 씨요']) {
      assert.equal(hailed(text), null, text);
    }
  });

  it('하늘에 맹세한다는 말은 서하늘을 부른 것이 아니다', () => {
    for (const text of ['하늘에 맹세코 제가 안 그랬어요', '하늘이 두 쪽 나도 저는 아니에요', '하늘에서 눈이 오네요']) {
      assert.deepEqual(calledAt(text, '서하늘'), [], text);
      assert.equal(toWhom(text), null, text);
    }
    for (const text of ['하늘 씨 어디 있었어요?', '하늘이 어제 봤어요', '서하늘 씨!']) assert.equal(toWhom(text), 'haneul', text);
  });
});

describe('밤의 기록 한 줄', () => {
  it('들어 줄 동료가 있으면 귓속말, 없으면 혼잣말이라고 적는다', () => {
    for (const [ai, word] of [[5, '혼잣말'], [6, '귓속말']] as const) {
      const state = advanceTo(advanceTo(newGame({ ai }), 'night'), 'discussion');
      const nameOf = nameIn(viewFor(state, { as: 'director' }));
      const [whisper] = eventsOf(state, 'whisper');
      assert.match(narrate(whisper!, nameOf), new RegExp(`의 ${word}\\(`));
    }
  });
});
