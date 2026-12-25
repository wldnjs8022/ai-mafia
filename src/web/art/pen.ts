// 그림을 그리는 붓. 패는 모두 200×308이고, 빛은 왼쪽 위에서 온다.
// 한 화면에 같은 그림이 여러 장 놓이므로 id가 필요한 clipPath와 gradient는 쓰지 않는다.

export const C = {
  ink: '#17120F',
  paper: '#FBFAF5',
  red: '#D6201A',
  deep: '#A81410',
  yellow: '#F7C325',
  violet: '#4744B4',
  snow: '#DCDCE6',
} as const;
/** 먹선 */
export const L = `stroke="${C.ink}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
export const line = (d: string, w = 5, col: string = C.ink) =>
  `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const fill = (d: string, f: string, s = true) =>
  `<path d="${d}" fill="${f}" ${s ? L : ''}/>`;
export const dot = (x: number, y: number, r: number, f: string, s = false) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${s ? L : ''}/>`;
export const rect = (f: string) => `<rect width="200" height="308" fill="${f}"/>`;
/** 옮기고, 돌리고, 키운다 */
export const at = (x: number, y: number, r: number, s: number, inner: string) =>
  `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${inner}</g>`;

// ── 자연물: 화투의 꽃과 나무를 새로 단순하게 ──────────────────

const petals = (n: number, rx: number, ry: number, off: number, f: string) =>
  `<g fill="${f}" stroke="${C.ink}" stroke-width="3">${Array.from({ length: n }, (_, i) => `<ellipse cx="0" cy="${-off}" rx="${rx}" ry="${ry}" transform="rotate(${i * 360 / n})"/>`).join('')}</g>`;
export const mum = (x: number, y: number, s: number) =>
  at(x, y, 0, s, petals(12, 5.5, 14, 17, C.yellow) + dot(0, 0, 8, C.red));
export const plum = (x: number, y: number, s: number, r = 0, f: string = C.paper) =>
  at(x, y, r, s, petals(5, 10, 11, 12, f) + dot(0, 0, 5, C.yellow));
export const maple = (x: number, y: number, s: number, r: number, f: string = C.red) =>
  at(x, y, r, s, `<path d="M0,-34 L6,-22 L10,-24 L9,-9 L20,-19 L22,-13 L33,-14 L28,-4 L32,0 L15,10 L17,16 L3,14 L3,34 H-3 L-3,14 L-17,16 L-15,10 L-32,0 L-28,-4 L-33,-14 L-22,-13 L-20,-19 L-9,-9 L-10,-24 L-6,-22Z" fill="${f}" stroke="${C.ink}" stroke-width="3" stroke-linejoin="round"/>`);
const PINE_TUFTS = [
  [0, 0, 34],
  [-34, 17, 28],
  [33, 19, 28],
  [0, 34, 38],
] as const;
const needles = (a: number, b: number, r: number) =>
  `<g fill="none" stroke="${C.paper}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${[-.6,-.2,.2,.6].map(k => `<path d="M${a},${b-3} L${(a+k*r).toFixed(1)},${(b-r*.55).toFixed(1)}"/>`).join('')}</g>`;
export const pine = (x: number, y: number, s: number) =>
  at(x, y, 0, s, PINE_TUFTS.map(([a, b, r]) => `<path d="M${a-r},${b} A${r},${r*.8} 0 0 1 ${a+r},${b} Z" fill="${C.ink}"/>` + needles(a, b, r)).join(''));
export const flake = (x: number, y: number, r = 4) => dot(x, y, r, C.paper);

// ── 기운: 감정이 배경에 번지는 모양 ─────────────────────────

const ring = (x: number, y: number, r: number, turn: number) =>
  `${Math.round(x + r * Math.cos(turn))},${Math.round(y + r * Math.sin(turn))}`;
/** 터지는 해. 화가 났을 때 */
export const burst = (x: number, y: number, r: number, f: string) =>
  `<path d="M${Array.from({ length: 36 }, (_, i) =>
    ring(x, y, i % 2 ? r * 0.8 : r, (i * Math.PI) / 18),
  ).join(' L')}Z" fill="${f}"/>`;
/** 바깥에서 가운데로 꽂히는 살. 놀랐을 때 */
export const rays = (x: number, y: number, r: number, f: string) =>
  `<path d="${Array.from({ length: 18 }, (_, i) => {
    const turn = ((i + 0.5) * 2 * Math.PI) / 18;
    return `M${ring(x, y, i % 2 ? r : r * 1.12, turn)} L${ring(x, y, 260, turn - 0.06)} L${ring(x, y, 260, turn + 0.06)}Z`;
  }).join('')}" fill="${f}"/>`;
/** 위에서 흘러내리는 먹. 슬플 때 */
export const drip = (f: string) =>
  `<path d="M0,0 H200 V96 a9,9 0 0 1 -18,0 V60 a8,8 0 0 0 -16,0 V74 a9,9 0 0 1 -18,0 V44 a10,10 0 0 0 -20,0 V52 ` +
  `a9,9 0 0 1 -18,0 V40 a10,10 0 0 0 -20,0 V58 a10,10 0 0 1 -20,0 V48 a8,8 0 0 0 -16,0 V112 ` +
  `a10,10 0 0 1 -20,0 V84 a8,8 0 0 0 -16,0 V150 a9,9 0 0 1 -18,0Z" fill="${f}"/>`;
/** 떨리는 금. 초조할 때 */
export const shiver = (x: number, y: number, col: string = C.ink) =>
  line(`M${x},${y} q7,8 0,16 t0,16 t0,16`, 4.5, col);
/** 반짝. 우쭐할 때 */
export const glint = (x: number, y: number, s: number, f: string) =>
  at(
    x, y, 0, s,
    `<path d="M0,-18 Q3,-3 16,0 Q3,3 0,18 Q-3,3 -16,0 Q-3,-3 0,-18Z" fill="${f}" ` +
      `stroke="${C.ink}" stroke-width="3.5" stroke-linejoin="round"/>`,
  );

/** 패 한 장짜리 그림으로 감싼다 */
export const svgCard = (inner: string, viewBox = '0 0 200 308') =>
  `<svg viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice" focusable="false">${inner}</svg>`;
