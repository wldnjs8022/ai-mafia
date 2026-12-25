// 모두 잠든 밤에만 보이는 큰 산장과 눈 위의 발자국.
// 창에 불이 켜지는 차례는 CSS가 정하고, 실제로 누가 깨어 있는지와는 아무 상관이 없다.

import { C, line } from '../art/pen.ts';

const COAL = '#352D28';

const pane = (x: number, y: number, name: string) =>
  `<g transform="translate(${x} ${y})"><rect width="28" height="34" fill="${COAL}"/>` +
  `<rect class="glow ${name}" width="28" height="34" fill="${C.yellow}"/>` +
  `<path d="M14,0 V34 M0,17 H28" stroke="${C.ink}" stroke-width="4"/></g>`;

const roof = (d: string, w: number) => line(d, w, C.snow);

export const lodgeArt = (): string =>
  '<svg viewBox="0 0 380 270" focusable="false">' +
  `<rect x="256" y="34" width="28" height="70" fill="${C.ink}"/>` +
  line('M254,34 H286', 9, C.snow) +
  `<path d="M14,270 V184 L76,136 L140,184 V270Z" fill="${C.ink}"/>` +
  `<path d="M78,270 V136 L206,34 L334,136 V270Z" fill="${C.ink}"/>` +
  roof('M4,192 L76,136 L96,152', 12) +
  roof('M58,150 L206,32 L354,150', 14) +
  `<circle cx="206" cy="92" r="15" fill="${COAL}"/>` +
  `<circle class="glow top" cx="206" cy="92" r="15" fill="${C.yellow}"/>` +
  line('M206,77 V107 M191,92 H221', 4) +
  pane(110, 138, 'one') +
  pane(192, 138, 'two') +
  pane(274, 138, 'three') +
  pane(50, 206, 'steady') +
  pane(120, 208, 'four') +
  pane(264, 208, 'five') +
  `<path d="M188,270 V214 H224 V270Z" fill="${COAL}"/><circle cx="216" cy="244" r="2.6" fill="${C.snow}"/>` +
  '</svg>';

const STEPS = [
  [10, 18],
  [40, 34],
  [72, 32],
  [103, 50],
  [136, 49],
  [168, 69],
  [202, 70],
  [234, 92],
  [269, 95],
  [301, 119],
] as const;

export const stepsArt = (): string =>
  '<svg viewBox="0 0 320 136" focusable="false">' +
  STEPS.map(
    ([x, y], i) =>
      `<ellipse class="step" style="animation-delay:${(i * 0.55).toFixed(2)}s" cx="${x}" cy="${y}" rx="9" ry="5" ` +
      `transform="rotate(24 ${x} ${y})" fill="${C.snow}"/>`,
  ).join('') +
  '</svg>';
