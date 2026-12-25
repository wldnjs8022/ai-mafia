// 사라진 여벌 열쇠. 모두 방문을 잠근 밤이 지나고 아침에 놓인다.

import { C, L, at, dot, fill, line, rect, svgCard } from './pen.ts';

/** 고리에 걸린 머리가 (0,0), 이가 난 끝이 아래에 있다 */
const key = (col: string): string =>
  line('M0,14 V66 M0,52 H13 M0,66 H15', 15) +
  line('M0,14 V66 M0,52 H13 M0,66 H15', 5, col) +
  `<circle r="15" fill="${col}" ${L}/>` +
  dot(0, 0, 5, C.ink);

/* 검은 장갑이 못에 걸린 꾸러미를 벗겨 간다 */
export const KEYS_ART: string = svgCard(
  rect(C.yellow) +
    `<path d="M0,236 H200 V320 H0Z" fill="${C.red}"/>` +
    line('M-4,236 H204') +
    dot(112, 118, 74, C.paper) +
    `<rect x="88" y="34" width="48" height="26" rx="5" fill="${C.violet}" ${L}/>` +
    line('M112,48 V70', 7) +
    dot(112, 47, 6, C.paper, true) +
    `<g fill="none"><circle cx="112" cy="104" r="30" stroke="${C.ink}" stroke-width="15"/>` +
    `<circle cx="112" cy="104" r="30" stroke="${C.yellow}" stroke-width="5"/></g>` +
    at(94, 130, 22, 1, key(C.red)) +
    at(118, 136, -4, 1, key(C.yellow)) +
    fill(
      'M206,78 L168,84 C150,86 138,92 132,102 C128,110 134,118 142,116 L152,114 ' +
        'C146,122 148,132 158,132 C156,142 164,148 174,146 L206,144Z',
      C.ink,
    ) +
    line('M152,114 L166,110 M158,132 L172,127', 3.5, C.paper) +
    line('M186,80 V146', 6, C.red),
);
