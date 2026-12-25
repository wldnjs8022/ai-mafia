import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { josa, type Particle } from '../src/content/words.ts';

describe('조사', () => {
  const joins = (cases: [string, Particle, string][]) => {
    for (const [word, particle, joined] of cases) assert.equal(josa(word, particle), joined);
  };

  it('마지막 소리에 받침이 있는지 보고 붙인다', () => {
    joins([
      ['윤세라', '이/가', '윤세라가'],
      ['문창식', '이/가', '문창식이'],
      ['고은수', '은/는', '고은수는'],
      ['한도윤', '을/를', '한도윤을'],
      ['백만석', '으로/로', '백만석으로'],
      ['오복자', '으로/로', '오복자로'],
      ['서하늘', '으로/로', '서하늘로'],
    ]);
  });

  it('한글이 아닌 이름은 읽는 소리로 어림한다', () => {
    joins([
      ['Kim', '을/를', 'Kim을'],
      ['Lee', '을/를', 'Lee를'],
      ['7', '이/가', '7이'],
      ['7', '으로/로', '7로'],
      ['2', '이/가', '2가'],
    ]);
  });

  it("이름을 비운 사람은 '나가'가 아니라 '내가'다", () => {
    joins([
      ['나', '이/가', '내가'],
      ['나', '은/는', '나는'],
      ['나', '을/를', '나를'],
      ['유나', '이/가', '유나가'],
    ]);
  });
});
