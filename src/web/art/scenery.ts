// 풍경. 산장, 산등성이, 눈.

import { C, at, dot, line } from './pen.ts';

/** 산장. 창 하나에 불이 켜져 있다 */
export const lodge = (x: number, y: number, s: number, wall: string = C.ink): string =>
  at(
    x,
    y,
    0,
    s,
    `<path d="M15,-34 V-62 H26 V-26Z M-34,0 V-26 L0,-54 L34,-26 V0Z" fill="${wall}"/>` +
      `<path d="M-43,-20 L0,-57 L43,-20" fill="none" stroke="${C.paper}" stroke-width="9" ` +
      'stroke-linejoin="round" stroke-linecap="round"/>' +
      `<rect x="-9" y="-24" width="18" height="24" fill="${C.yellow}"/>` +
      `<path d="M0,-24 V0 M-9,-13 H9" stroke="${wall}" stroke-width="3"/>`,
  );

const REEDS = [
  [180, 142],
  [330, 116],
  [452, 90],
  [560, 68],
  [1396, 66],
  [1500, 88],
  [1640, 114],
  [1810, 142],
] as const;

/** 검은 산등성이와 산장. 가로로 아주 넓고(2000×170) 아래쪽 땅과 이어 붙인다 */
export const ridgeArt = (): string =>
  '<svg viewBox="0 0 2000 170" preserveAspectRatio="none" focusable="false">' +
  `<path d="M0,171 C420,120 640,34 960,30 C1300,26 1560,112 2000,171Z" fill="${C.ink}"/>` +
  REEDS.map(([x, y], i) =>
    line(
      `M${x},${y + 12} q-4,-30 ${-16 - (i % 3) * 5},-46 M${x + 6},${y + 12} q2,-34 ${10 + (i % 2) * 8},-58 ` +
        `M${x + 12},${y + 12} q8,-22 24,-34`,
      5,
    ),
  ).join('') +
  lodge(1180, 46, 0.82) +
  '</svg>';

/** 하늘 가득 내리는 눈. <g> 두 겹이 서로 다른 빠르기로 떨어지게 CSS에서 움직인다 */
export const snowArt = (): string => {
  const layer = (k: number) =>
    `<g>${Array.from({ length: 34 }, (_, i) => {
      const x = (i * 397 + k * 90) % 1400;
      const y = (i * 211 + k * 57) % 800;
      const r = 3 + k * 2.5 + (i % 3);
      return dot(x, y, r, C.paper) + dot(x, y - 800, r, C.paper);
    }).join('')}</g>`;
  const view = 'viewBox="0 0 1400 800" preserveAspectRatio="xMidYMin slice"';
  return `<svg ${view} focusable="false">${layer(0)}${layer(1)}</svg>`;
};
