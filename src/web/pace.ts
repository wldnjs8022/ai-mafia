// 한 장면을 얼마나 오래 보여 줄지. 읽을 글이 길수록 오래 머문다.

import type { Ballot, GameEvent, Inner, Judgement } from '../core/types.ts';

export type Speed = 'slow' | 'normal' | 'fast';

const SPEED: Record<Speed, number> = { slow: 1.4, normal: 1, fast: 0.6 };

/** 자막을 읽는 속도에 가깝게, 한 글자에 드는 시간(밀리초) */
const PER_LETTER = 75;

const reading = (text: string) => [...text].length * PER_LETTER;

interface Reader {
  seeAll: boolean;
  /** 정체를 처음 밝힌 말인지. 다들 숨을 죽일 만한 순간이다 */
  claim: boolean;
}

function base(event: GameEvent, { seeAll, claim }: Reader): number {
  /** 속마음까지 보는 사람은 읽을 글이 더 있다 */
  const between = (inner: Inner | undefined) =>
    seeAll && inner ? reading(inner.aside + (inner.lie ?? '')) * 0.8 : 0;
  switch (event.type) {
    case 'opening':
      return 6500;
    case 'morning':
      return event.locked ? 6000 : 3200;
    case 'brink':
      return 3600;
    case 'trace':
      return 1500 + reading(event.text);
    case 'walked':
    case 'sighting':
    case 'checked':
      return 4200;
    case 'said':
      return 1300 + reading(event.text) + between(event.inner) + (claim ? 2200 : 0);
    case 'silent':
      return 1800;
    case 'confessed':
      return 6000;
    case 'nominated':
      return 3200;
    case 'judged':
      return 4200;
    case 'died':
      return 7600;
    case 'nightfall':
      return event.locked ? 4000 : 2400;
    case 'whisper':
      return 1500 + reading(event.text) + between(event.inner);
    case 'moved':
      return 2200 + between(event.inner);
    case 'ended':
      return 2600;
    case 'dealt':
      return 0;
  }
}

export function dwell(event: GameEvent, reader: Reader, speed: Speed): number {
  return Math.round(base(event, reader) * SPEED[speed]);
}

/** 방금 뒤집은 표를 보고 다음 표로 넘어가기까지. 앞의 몇 장은 화면에 남으므로 다 읽을 만큼 붙들지는 않는다 */
export function perBallot(vote: Ballot | Judgement | null, seeAll: boolean, speed: Speed): number {
  const words = vote ? vote.line + (seeAll ? (vote.inner?.aside ?? '') : '') : '';
  return Math.round((500 + reading(words) * 0.5) * SPEED[speed]);
}
