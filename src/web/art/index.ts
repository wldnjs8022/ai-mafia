// 화면이 쓰는 그림. 모두 SVG 글자로 돌려주고 parts/Card.tsx의 <Art>가 그린다.

import { HUMAN_ID, type Emotion, type PlayerId } from '../../core/types.ts';
import { bokja } from './people/bokja.ts';
import { changsik } from './people/changsik.ts';
import { doyun } from './people/doyun.ts';
import { duchil } from './people/duchil.ts';
import { eunsu } from './people/eunsu.ts';
import { guest } from './people/guest.ts';
import { haneul } from './people/haneul.ts';
import { manseok } from './people/manseok.ts';
import { sera } from './people/sera.ts';
import { svgCard } from './pen.ts';

export { KEYS_ART } from './keys.ts';
export { placeArt } from './places.ts';
export { CARD_BACK, roleArt } from './roles.ts';
export { ridgeArt, snowArt } from './scenery.ts';

const PEOPLE: Record<PlayerId, (emotion: Emotion) => string> = {
  bokja,
  changsik,
  doyun,
  duchil,
  eunsu,
  haneul,
  manseok,
  sera,
  [HUMAN_ID]: guest,
};

/** 얼굴만 크게 보이는 창 */
const HEAD = '38 60 132 148';

/** 인물 카드. crop이 head면 얼굴만 자른다. 사람 손님은 등을 보이고 앉아 있다 */
export function portrait(id: PlayerId, emotion: Emotion = 'calm', crop: 'card' | 'head' = 'card'): string {
  return svgCard((PEOPLE[id] ?? guest)(emotion), crop === 'head' ? HEAD : undefined);
}
