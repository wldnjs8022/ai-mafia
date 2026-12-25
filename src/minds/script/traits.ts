// 인물마다 다른 성향. cast.ts의 style과 bonds를 숫자로 옮긴 것이다.

import type { PlayerId } from '../../core/types.ts';

/** 모두 0~1. 보통은 0.5 */
export interface Traits {
  /** 의심받으면 되받아친다 */
  fight: number;
  /** 몰리는 사람을 감싼다 */
  warm: number;
  /** 혼자 본 것을 빨리 꺼낸다 */
  open: number;
  /** 간 곳을 인정하고 카드를 뒤집는다 */
  frank: number;
  /** 마피아일 때 경찰 행세나 가짜 목격담을 꾸민다 */
  sly: number;
  /** 분위기에 얹혀 간다 */
  herd: number;
  /** 거짓말 버릇을 알아챈다 */
  keen: number;
  /** 딴소리를 한다 */
  chatty: number;
}

const PLAIN: Traits = { fight: 0.5, warm: 0.5, open: 0.5, frank: 0.5, sly: 0.5, herd: 0.5, keen: 0.5, chatty: 0.5 };

const TRAITS: Record<PlayerId, Traits> = {
  bokja: { fight: 0.5, warm: 0.8, open: 0.35, frank: 0.5, sly: 0.4, herd: 0.3, keen: 0.6, chatty: 0.5 },
  duchil: { fight: 0.7, warm: 0.6, open: 0.8, frank: 0.6, sly: 0.3, herd: 0.2, keen: 0.7, chatty: 0.2 },
  sera: { fight: 0.4, warm: 0.7, open: 0.7, frank: 0.8, sly: 0.5, herd: 0.5, keen: 0.5, chatty: 0.7 },
  doyun: { fight: 0.6, warm: 0.3, open: 0.6, frank: 0.3, sly: 0.4, herd: 0.3, keen: 0.4, chatty: 0.2 },
  manseok: { fight: 0.4, warm: 0.4, open: 0.4, frank: 0.3, sly: 0.9, herd: 0.9, keen: 0.5, chatty: 0.7 },
  haneul: { fight: 0.3, warm: 0.8, open: 0.5, frank: 0.6, sly: 0.4, herd: 0.1, keen: 0.8, chatty: 0.8 },
  changsik: { fight: 0.7, warm: 0.4, open: 0.7, frank: 0.4, sly: 0.3, herd: 0.5, keen: 0.2, chatty: 0.6 },
  eunsu: { fight: 0.5, warm: 0.3, open: 0.5, frank: 0.4, sly: 0.7, herd: 0.1, keen: 0.5, chatty: 0.3 },
};

/** 미운 사람은 +, 정 가는 사람은 -. 근거 하나만 나와도 뒤집힐 만큼 작다 */
const LEANINGS: Record<PlayerId, Record<PlayerId, number>> = {
  bokja: { duchil: -0.2, sera: -0.2, doyun: -0.1, manseok: 0.2, haneul: 0, changsik: 0, eunsu: 0.1 },
  duchil: { bokja: -0.2, sera: 0, doyun: 0.1, manseok: 0.3, haneul: -0.2, changsik: 0, eunsu: 0.2 },
  sera: { bokja: -0.2, duchil: -0.2, doyun: 0, manseok: 0.2, haneul: 0.1, changsik: -0.2, eunsu: 0.1 },
  doyun: { bokja: 0, duchil: 0.1, sera: -0.2, manseok: 0.2, haneul: 0.1, changsik: 0.1, eunsu: -0.2 },
  manseok: { bokja: 0.1, duchil: 0.2, sera: -0.2, doyun: 0.1, haneul: 0, changsik: -0.1, eunsu: 0.1 },
  haneul: { bokja: -0.2, duchil: -0.2, sera: -0.2, doyun: 0, manseok: -0.1, changsik: 0, eunsu: 0 },
  changsik: { bokja: 0.1, duchil: 0.1, sera: -0.1, doyun: 0.2, manseok: 0, haneul: -0.1, eunsu: 0.1 },
  eunsu: { bokja: 0.1, duchil: 0.2, sera: 0, doyun: 0, manseok: -0.2, haneul: 0, changsik: -0.1 },
};

export function traitsOf(id: PlayerId): Traits {
  return TRAITS[id] ?? PLAIN;
}

export function leaning(id: PlayerId, about: PlayerId): number {
  return LEANINGS[id]?.[about] ?? 0;
}
