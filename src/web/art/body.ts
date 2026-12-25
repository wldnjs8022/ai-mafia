// 사람을 그리는 부품. 몸통과 손, 그리고 감정에 따라 움직이는 눈썹·눈·입.

import type { Emotion } from '../../core/types.ts';
import { C, L, at, dot, fill, line } from './pen.ts';

/** 소수점이 길게 늘어지면 글자 수만 먹는다 */
const n = (v: number): number => Math.round(v * 10) / 10;

// ── 몸 ───────────────────────────────────────────────

const FINGERS = [
  [-13, -25],
  [-4, -31],
  [6, -30],
  [15, -23],
] as const;

export const hand = (x: number, y: number, r: number, skin: string, s = 1): string => {
  const stroke = (w: number, color: string) =>
    line(`${FINGERS.map(([a, b]) => `M${n(a * 0.4)},-4 L${a},${b}`).join(' ')} M-8,4 L-22,-6`, w, color);
  return at(x, y, r, s, stroke(14, C.ink) + dot(0, 0, 18, C.ink) + stroke(6.5, skin) + dot(0, 0, 13.5, skin));
};

/** 화면 왼쪽에 오는 손. 엄지가 몸 쪽을 본다 */
export const leftHand = (x: number, y: number, r: number, skin: string, s = 1): string =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(-1 1)">${hand(0, 0, 0, skin, s)}</g>`;

/** 주먹. 막대를 쥔 손은 -90쯤 돌려 쓴다 */
export const fist = (x: number, y: number, r: number, skin: string, s = 1): string =>
  at(
    x,
    y,
    r,
    s,
    `<rect x="-17" y="-15" width="34" height="30" rx="12" fill="${skin}" ${L}/>` +
      line('M-6,-13 V-3 M4,-13 V-3 M-14,4 Q-3,-1 5,5', 3.2),
  );

/** 집게손가락을 세운 손 */
export const point = (x: number, y: number, r: number, skin: string, s = 1): string =>
  at(
    x,
    y,
    r,
    s,
    line('M-8,-8 V-36', 15, C.ink) +
      `<rect x="-17" y="-15" width="34" height="30" rx="12" fill="${skin}" ${L}/>` +
      line('M-8,-4 V-36', 6.5, skin) +
      line('M4,-13 V-3 M-13,6 Q-2,0 6,6', 3.2),
  );

export const arm = (d: string, f: string, w = 34): string => line(d, w, C.ink) + line(d, w - 9.5, f);

export const torso = (w: number, y: number, f: string): string =>
  fill(
    `M${104 - w},330 C${104 - w},${y + 34} ${104 - w * 0.72},${y + 10} 80,${y} L128,${y} C${104 + w * 0.72},${y + 10} ${104 + w},${y + 34} ${104 + w},330 Z`,
    f,
  );

export const neck = (skin: string, y = 178, h = 42, w = 15): string =>
  fill(`M${104 - w},${y} V${y + h} Q104,${y + h + 12} ${104 + w},${y + h} V${y} Z`, skin);

export const sweat = (x: number, y: number): string =>
  `<path d="M${x},${y} q-9,15 0,19 q9,-4 0,-19Z" fill="#fff" stroke="${C.ink}" stroke-width="3.5" stroke-linejoin="round"/>`;

/** 고개. 목을 축으로 돌고, 감정이 셀수록 많이 움직인다 */
const LEAN: Record<Emotion, readonly [turn: number, dx: number, dy: number]> = {
  calm: [0, 0, 0],
  smug: [-5, 4, -2],
  angry: [0, 0, 3],
  nervous: [3, -2, 4],
  sad: [8, -6, 6],
  surprised: [-2, 1, -4],
};

export const head = (e: Emotion, inner: string): string => {
  const [turn, dx, dy] = LEAN[e];
  return `<g transform="translate(${dx} ${dy}) rotate(${turn} 104 200)">${inner}</g>`;
};

/** 사람 전체. 얼굴만 자른 창에서 이목구비가 가운데 오도록 조금 올려 앉힌다 */
export const seat = (...parts: string[]): string => `<g transform="translate(0 -10)">${parts.join('')}</g>`;

/** 어깨가 오르내리는 높이 */
const SHRUG: Record<Emotion, number> = { calm: 0, smug: 0, angry: -5, nervous: -9, sad: 10, surprised: -6 };

export const shrug = (e: Emotion, inner: string): string => `<g transform="translate(0 ${SHRUG[e]})">${inner}</g>`;

// ── 얼굴 ──────────────────────────────────────────────

/** 인물마다 다른 이목구비. 크기와 두께만 다르고 움직임은 FEEL이 정한다 */
export interface Face {
  x: number;
  y: number;
  /** 두 눈 사이의 절반 */
  dx: number;
  rx: number;
  ry: number;
  pr: number;
  skin: string;
  blush: string;
  /** 눈과 눈썹 사이 */
  gap: number;
  brow: number;
  bw: number;
  browColor?: string;
  my: number;
  mw: number;
  /** 언제나 이만큼 감긴 눈 */
  lid?: number;
  lash?: boolean;
  goldTooth?: boolean;
  /** 이 감정에서는 눈이 웃는 반달이 된다 */
  smile?: readonly Emotion[];
  /** 우쭐할 때 왼쪽 눈을 찡긋한다 */
  wink?: boolean;
  /** 발끈해도 눈을 부라리지 않는다 */
  mild?: boolean;
  /** 초조할 때 이를 보이는 대신 입술이 구불거린다 */
  wavy?: boolean;
}

interface Feel {
  /** 눈썹 안쪽과 바깥쪽 끝의 높이 */
  in: number;
  out: number;
  arch: number;
  ry: number;
  pr: number;
  lidIn: number;
  lidOut: number;
  look: number;
  lift?: number;
  down?: number;
}

const FEEL: Record<Emotion, Feel> = {
  calm: { in: 0, out: 2, arch: 5, ry: 1, pr: 1, lidIn: 0, lidOut: 0, look: 0 },
  smug: { in: 2, out: 0, arch: 5, ry: 1, pr: 1, lidIn: 0.42, lidOut: 0.42, look: 4, lift: 9 },
  angry: { in: 8, out: -8, arch: 0, ry: 1.05, pr: 0.85, lidIn: 0.5, lidOut: 0.02, look: 0 },
  nervous: { in: -9, out: 4, arch: 3, ry: 1.12, pr: 0.62, lidIn: 0, lidOut: 0, look: 5 },
  sad: { in: -9, out: 7, arch: 1, ry: 1, pr: 0.95, lidIn: 0.05, lidOut: 0.5, look: 0, down: 3 },
  surprised: { in: -11, out: -8, arch: 8, ry: 1.25, pr: 0.6, lidIn: 0, lidOut: 0, look: 0 },
};

const MILD: Feel = { in: 5, out: -5, arch: 2, ry: 1, pr: 0.95, lidIn: 0.24, lidOut: 0, look: 0 };

const trim = (svg: string): string => svg.replace(/-?\d+\.\d\d+/g, (v) => String(n(Number(v))));

export const eyes = (c: Face, e: Emotion): string => trim(drawEyes(c, e));
export const mouth = (c: Face, e: Emotion): string => trim(drawMouth(c, e));

function drawEyes(c: Face, e: Emotion): string {
  const f = e === 'angry' && c.mild ? MILD : FEEL[e];
  const out: string[] = [];
  for (const s of [-1, 1]) {
    const x = c.x + s * c.dx;
    const { y, rx } = c;
    const ry = c.ry * f.ry;
    if (c.smile?.includes(e) || (c.wink && e === 'smug' && s === -1)) {
      out.push(line(`M${x - rx - 2},${y + 4} Q${x},${y - ry * 1.15} ${x + rx + 2},${y + 4}`, 5.5));
    } else {
      out.push(`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" stroke="${C.ink}" stroke-width="4"/>`);
      const px = x + f.look * (rx / 11);
      const py = y + (f.down ?? 0) + 1;
      const pr = c.pr * f.pr;
      out.push(dot(px, py, pr, C.ink) + dot(px - pr * 0.35, py - pr * 0.4, pr * 0.32, '#fff'));
      const lidIn = Math.max(f.lidIn, c.lid ?? 0);
      const lidOut = Math.max(f.lidOut, c.lid ?? 0);
      if (lidIn || lidOut) {
        const m = 3.5;
        const yi = y - ry + 2 * ry * lidIn;
        const yo = y - ry + 2 * ry * lidOut;
        const xi = x - s * (rx + m);
        const xo = x + s * (rx + m);
        out.push(
          `<path d="M${xi},${y - ry - m} L${xo},${y - ry - m} L${xo},${yo} L${xi},${yi}Z" fill="${c.skin}"/>` +
            line(`M${xi + s},${yi} L${xo - s},${yo}`, 5),
        );
      }
      if (c.lash) {
        out.push(line(`M${x + s * (rx - 1)},${y - ry * 0.7} l${s * 8},-6 M${x + s * (rx + 1)},${y - ry * 0.2} l${s * 8},-2`, 4));
      }
    }
    const by = y - c.gap - (s === 1 ? (f.lift ?? 0) : 0);
    const xi = x - s * c.brow * 0.5;
    const xo = x + s * c.brow * 0.62;
    out.push(
      line(`M${xi},${by + f.in} Q${x},${by + (f.in + f.out) / 2 - f.arch} ${xo},${by + f.out}`, c.bw, c.browColor ?? C.ink),
    );
  }
  return out.join('');
}

function drawMouth(c: Face, e: Emotion): string {
  const { x, my: y, mw: w } = c;
  const tooth = c.goldTooth ? `<rect x="${x + w * 0.18}" y="${y - 5}" width="8" height="8" fill="${C.yellow}"/>` : '';
  switch (e) {
    case 'smug':
      return c.goldTooth
        ? fill(
            `M${x - w},${y - 5} Q${x},${y + 3} ${x + w},${y - 9} Q${x + w * 0.7},${y + 17} ${x},${y + 16} Q${x - w * 0.75},${y + 14} ${x - w},${y - 5}Z`,
            '#fff',
          ) +
            tooth +
            line(`M${x - w * 0.9},${y - 4} Q${x},${y + 4} ${x + w},${y - 9}`)
        : line(`M${x - w * 0.7},${y + 2} Q${x + w * 0.3},${y + 8} ${x + w},${y - 7}`);
    case 'angry':
      if (c.mild) {
        const open = w * 0.62;
        return (
          fill(`M${x - open},${y + 12} Q${x},${y - 24} ${x + open},${y + 12} Q${x},${y + 18} ${x - open},${y + 12}Z`, '#6B0F0C') +
          dot(x, y + 9, w * 0.28, C.red)
        );
      }
      return (
        fill(
          `M${x - w},${y - 7} Q${x},${y - 13} ${x + w},${y - 7} Q${x + w * 0.95},${y + 20} ${x},${y + 20} Q${x - w * 0.95},${y + 20} ${x - w},${y - 7}Z`,
          '#6B0F0C',
        ) +
        `<path d="M${x - w * 0.76},${y - 7} Q${x},${y - 11} ${x + w * 0.76},${y - 7} L${x + w * 0.7},${y - 1} Q${x},${y - 3} ${x - w * 0.7},${y - 1}Z" fill="#fff"/>` +
        `<path d="M${x - w * 0.5},${y + 14} Q${x},${y + 4} ${x + w * 0.5},${y + 14} Q${x},${y + 20} ${x - w * 0.5},${y + 14}Z" fill="${C.red}"/>`
      );
    case 'nervous':
      if (c.wavy) return line(`M${x - w},${y + 3} q${w / 4},-9 ${w / 2},0 t${w / 2},0 t${w / 2},0 t${w / 2},0`);
      return (
        fill(
          `M${x - w},${y - 4} Q${x},${y - 8} ${x + w},${y - 4} L${x + w - 3},${y + 9} Q${x},${y + 6} ${x - w + 3},${y + 9}Z`,
          '#fff',
        ) +
        line(`M${x - w * 0.4},${y - 5} V${y + 7} M${x + w * 0.08},${y - 6} V${y + 6} M${x + w * 0.5},${y - 5} V${y + 7}`, 2.5) +
        tooth
      );
    case 'sad':
      return line(`M${x - w * 0.7},${y + 8} Q${x},${y - 7} ${x + w * 0.7},${y + 8}`);
    case 'surprised':
      return `<ellipse cx="${x}" cy="${y + 4}" rx="${w * 0.45}" ry="${w * 0.62}" fill="#6B0F0C" ${L}/>`;
    case 'calm':
      return line(`M${x - w * 0.8},${y - 2} Q${x},${y + 9} ${x + w * 0.8},${y - 2}`);
  }
}

export const cheeks = (c: Face, dx: number, dy: number, r = 8): string =>
  dot(c.x - dx, c.y + dy, r, c.blush) + dot(c.x + dx, c.y + dy, r, c.blush);

/** 뺨에 흐르는 눈물. 한 줄이면 화면 오른쪽 눈에서만 흐른다 */
export const tears = (c: Face, both = true): string =>
  [-1, 1]
    .filter((s) => both || s === 1)
    .map((s) => at(c.x + s * (c.dx + 5), c.y + c.ry + 4, 0, 1, sweat(0, 0)))
    .join('');
