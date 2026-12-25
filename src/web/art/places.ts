// 비밀 카드의 그림. 밤에 몰래 가는 곳이다. 아침에 흔적을 알릴 때도 같은 그림을 쓴다.
// 한 곳에 비밀이 여럿 걸리므로 무슨 짓을 했는지는 그리지 않고, 누가 다녀간 티만 낸다.
// 아래 3분의 1에는 글 종이가 덮이고 왼쪽 위에는 이름 띠가 걸리니, 중요한 것은 그 사이에 그린다.

import type { PlaceId } from '../../core/types.ts';
import { C, L, at, dot, fill, flake, line, pine, rect, svgCard } from './pen.ts';

const SKIN = '#FFDDBF';

const flakes = (spots: readonly (readonly [number, number])[], r = 4) => spots.map(([x, y]) => flake(x, y, r)).join('');

/** 먹 테두리를 두른 굵은 관 */
const pipe = (d: string, w: number, col: string) => line(d, w + 9, C.ink) + line(d, w, col);

/** 신발 자국 한 줄. 멀어질수록 작아지게 크기를 함께 받는다 */
const steps = (spots: readonly (readonly [number, number, number, number])[], col: string) =>
  spots
    .map(([x, y, r, s]) => at(x, y, r, s, `<ellipse cy="-4" rx="5.5" ry="8" fill="${col}"/>` + dot(0, 11, 4.5, col)))
    .join('');

/** 문이나 커튼 끝을 쥔 네 손가락. 몸은 그 뒤에 숨었다 */
const fingers = (x: number, y: number): string =>
  [0, 11, 22, 33]
    .map((d) => `<rect x="${x}" y="${y + d}" width="18" height="11" rx="5.5" fill="${SKIN}" ${L}/>`)
    .join('');

/* 부엌. 불도 안 켜고 냉장고를 연 사람이 문 뒤에 숨었다 */
const kitchen = (): string =>
  rect(C.ink) +
  line('M48,22 H200', 5, C.paper) +
  line('M70,22 V50', 5, C.violet) +
  dot(70, 60, 13, C.violet) +
  line('M112,22 V40', 6, C.red) +
  dot(112, 56, 19, C.red) +
  dot(112, 56, 11, C.deep) +
  line('M156,22 V44 M148,44 V66 M156,44 V66 M164,44 V66 M148,46 H164', 4, C.violet) +
  `<rect y="226" width="200" height="94" fill="${C.violet}"/>` +
  fill('M50,228 H134 L194,320 H-4Z', C.yellow, false) +
  `<rect x="44" y="88" width="92" height="144" rx="6" fill="${C.paper}" ${L}/>` +
  `<rect x="53" y="120" width="76" height="103" fill="${C.yellow}" ${L}/>` +
  line('M44,111 H136', 5) +
  line('M58,95 V103', 5) +
  line('M53,154 H129 M53,189 H129', 5) +
  fill('M62,154 V136 L69,128 L76,136 V154Z', C.paper) +
  `<rect x="90" y="134" width="17" height="20" rx="3" fill="${C.red}" ${L}/>` +
  fill('M64,174 H94 C94,184 88,189 79,189 C70,189 64,184 64,174Z', C.violet) +
  fill('M108,189 V174 L111,168 V162 H119 V168 L122,174 V189Z', C.red) +
  `<rect x="62" y="205" width="32" height="18" rx="3" fill="${C.paper}" ${L}/>` +
  line('M58,204 H98', 5, C.ink) +
  fill('M136,112 L172,98 V252 L136,230Z', C.paper) +
  fingers(163, 136);

const BRICKS = Array.from({ length: 12 }, (_, i) => {
  const y = i * 27 - 4;
  const shift = i % 2 ? 0 : 28;
  return `M0,${y} H200 ` + [0, 56, 112, 168].map((x) => `M${x + shift},${y} v27`).join(' ');
}).join(' ');

const barrel = (x: number, y: number, r: number): string =>
  at(
    x,
    y,
    r,
    1,
    dot(0, 0, 32, C.yellow, true) +
      line('M-11,-22 V22 M11,-22 V22', 4) +
      `<circle r="26" fill="none" stroke="${C.ink}" stroke-width="4"/>` +
      dot(0, 12, 5, C.ink),
  );

/* 지하 창고. 벽돌 굴 속 술통 위에 누가 촛불을 두고 갔다 */
const cellar = (): string =>
  rect(C.deep) +
  line(BRICKS, 4) +
  fill('M34,240 V116 A80,80 0 0 1 194,116 V240Z', C.red) +
  fill('M48,240 V116 A66,66 0 0 1 180,116 V240Z', C.ink) +
  line('M114,36 V50 M55,63 L66,71 M173,63 L162,71 M34,118 H48 M180,118 H194 M34,170 H48 M180,170 H194', 5) +
  dot(114, 82, 27, C.violet) +
  barrel(80, 200, -14) +
  barrel(148, 200, 10) +
  barrel(114, 141, 4) +
  `<rect x="106" y="86" width="16" height="24" fill="${C.paper}" ${L}/>` +
  fill('M114,60 C124,72 122,82 114,82 C106,82 104,72 114,60Z', C.yellow) +
  `<rect y="234" width="200" height="86" fill="${C.ink}"/>` +
  line('M0,234 H200', 5, C.red) +
  steps([[150, 256, 20, 0.9], [122, 270, 14, 1], [148, 290, 14, 1.1]], C.deep);

/** 작은 물건에 쓰는 가는 먹선 */
const THIN = `stroke="${C.ink}" stroke-width="4"`;

type Book = readonly [width: number, height: number, color: string];

/** 책 한 줄. 색이 빈 칸은 책이 빠진 자리다 */
const books = (x0: number, floor: number, row: readonly Book[]): string => {
  let x = x0;
  return row
    .map(([w, h, col]) => {
      const left = x;
      x += w;
      if (!col) return '';
      const mark = col === C.paper ? C.red : C.yellow;
      return (
        `<rect x="${left}" y="${floor - h}" width="${w}" height="${h}" fill="${col}" ${THIN}/>` +
        line(`M${left + 6},${floor - h + 13} h${w - 12} M${left + 6},${floor - 12} h${w - 12}`, 4, mark)
      );
    })
    .join('');
};

/* 서재. 책이 빠진 틈으로 누가 내다본다 */
const library = (): string =>
  rect(C.ink) +
  books(-6, 74, [
    [24, 56, C.violet], [24, 62, C.red], [26, 52, C.paper], [22, 60, C.red], [28, 54, C.violet],
    [20, 62, C.red], [24, 50, C.paper], [22, 60, C.red], [26, 56, C.violet],
  ]) +
  books(-8, 154, [
    [28, 62, C.red], [26, 54, C.paper], [34, 64, C.red], [62, 0, ''],
    [26, 60, C.violet], [22, 64, C.red], [28, 54, C.red],
  ]) +
  books(-4, 234, [
    [24, 60, C.red], [28, 56, C.violet], [24, 62, C.red],
    [22, 52, C.paper], [28, 62, C.red], [24, 56, C.violet],
  ]) +
  at(160, 234, 14, 1, books(0, 0, [[23, 58, C.paper]])) +
  books(-8, 312, [
    [26, 58, C.violet], [26, 62, C.red], [24, 54, C.red], [28, 60, C.paper],
    [24, 62, C.red], [26, 54, C.violet], [24, 62, C.red], [30, 58, C.red],
  ]) +
  [79, 159, 239].map((y) => `<rect x="-4" y="${y - 5}" width="208" height="12" fill="${C.yellow}" ${L}/>`).join('') +
  [95, 125]
    .map((x) => `<ellipse cx="${x}" cy="124" rx="13" ry="15" fill="${C.paper}"/>` + dot(x + 5, 126, 6.5, C.ink))
    .join('') +
  line('M84,105 L103,111 M136,105 L117,111', 5, C.paper);

/** 눈 모자를 쓴 장독 */
const jar = (x: number, y: number, s: number): string =>
  at(
    x,
    y,
    0,
    s,
    fill('M-25,-78 H25 C46,-62 44,-22 24,0 H-24 C-44,-22 -46,-62 -25,-78Z', C.ink) +
      line('M-27,-54 C-32,-40 -28,-24 -22,-14', 5, C.paper) +
      line('M-14,-50 q7,8 14,0 t14,0 t10,-1', 4, C.yellow) +
      fill('M-36,-76 C-40,-94 -18,-104 0,-104 C20,-104 40,-94 36,-76 C28,-68 20,-80 10,-74 ' +
        'C2,-68 -8,-80 -18,-73 C-26,-68 -32,-70 -36,-76Z', C.paper),
  );

/* 뒷마당. 장독대 옆에 삽이 꽂혀 있고 발자국이 담을 돌아 나간다 */
const yard = (): string =>
  rect(C.snow) +
  fill('M150,22 A30,30 0 1 0 176,66 A26,26 0 0 1 150,22Z', C.yellow) +
  [6, 40, 74, 108, 142, 176, 210]
    .map((x) => fill(`M${x - 10},170 V112 L${x},100 L${x + 10},112 V170Z`, C.violet))
    .join('') +
  line('M-6,128 H206', 12) +
  line('M-6,125 H206', 5, C.paper) +
  fill('M-10,176 C40,150 150,148 210,170 V320 H-10Z', C.paper) +
  jar(126, 178, 0.72) +
  jar(74, 208, 1) +
  at(168, 208, 9, 1, pipe('M0,-6 V-92 M-13,-92 H13', 4, C.red) + fill('M-17,-26 H17 V10 H-17Z', C.red)) +
  fill('M136,230 V212 C140,198 154,198 164,202 C178,194 196,198 214,208 V230Z', C.paper, false) +
  line('M136,212 C142,198 154,198 164,202 C178,194 194,198 206,208', 5) +
  fill('M30,222 V208 C40,196 50,204 60,202 C76,196 92,198 116,208 V222Z', C.paper, false) +
  line('M34,207 C42,197 50,204 60,202 C76,196 94,198 112,207', 5) +
  steps([
    [122, 212, 22, 0.7], [108, 230, 16, 0.85], [130, 246, 14, 0.95],
    [108, 268, 8, 1.05], [130, 290, 6, 1.15],
  ], C.violet) +
  flakes([[60, 30], [92, 58], [186, 22], [182, 88], [20, 74], [108, 88]], 5);

/* 보일러실. 뜨거운 통 뒤로 발자국이 숨는다 */
const boiler = (): string =>
  rect(C.yellow) +
  pipe('M110,84 V34 H210', 15, C.violet) +
  pipe('M-10,136 H60', 13, C.violet) +
  pipe('M160,170 H186 V240', 13, C.violet) +
  line('M154,20 V48', 9) +
  line('M154,34 V62', 6) +
  dot(154, 66, 14, C.red, true) +
  line('M154,55 V77 M143,66 H165', 4) +
  `<rect x="-6" y="222" width="212" height="104" fill="${C.ink}"/>` +
  line('M72,216 V230 M148,216 V230', 14) +
  fill('M54,112 C54,64 166,64 166,112 V218 H54Z', C.red) +
  line('M54,150 H166', 5) +
  line('M66,112 C67,98 74,92 84,88', 5, C.paper) +
  [64, 156].map((x) => dot(x, 161, 3, C.ink) + dot(x, 207, 3, C.ink)).join('') +
  dot(112, 116, 23, C.paper, true) +
  line('M97,116 h4 M112,101 v4 M123,116 h4', 4) +
  line('M112,118 L122,106', 5, C.red) +
  dot(112, 118, 4, C.ink) +
  `<rect x="80" y="160" width="64" height="48" rx="10" fill="${C.ink}"/>` +
  fill('M92,202 C88,188 98,184 98,172 C106,176 107,182 108,186 C112,180 111,174 116,168 ' +
    'C126,178 134,188 130,202Z', C.yellow, false) +
  fill('M104,202 C102,194 110,192 111,185 C118,191 121,196 118,202Z', C.red, false) +
  [[182, 144, 8], [176, 128, 11], [188, 116, 8]].map(([x, y, r]) => dot(x!, y!, r!, C.paper)).join('') +
  steps([[48, 238, 30, 0.85], [32, 256, 20, 0.95], [56, 272, 14, 1.05], [38, 294, 10, 1.15]], C.yellow);

/* 욕실. 물은 틀어져 있고 커튼 뒤에 누가 있다 */
const bath = (): string =>
  rect(C.paper) +
  line([34, 70, 106, 142, 178].map((v) => `M0,${v} H200`).join(' ') +
    [20, 56, 92, 128, 164].map((v) => `M${v},0 V214`).join(' '), 4, C.snow) +
  `<rect y="214" width="200" height="106" fill="${C.ink}"/>` +
  line('M58,166 V58 C58,38 90,38 90,54', 13) +
  line('M58,166 V58 C58,38 90,38 90,54', 4, C.yellow) +
  fill('M72,72 C74,54 106,54 108,72Z', C.yellow) +
  line('M76,84 L70,108 M90,84 V112 M104,84 L109,106 M74,122 L70,142 M90,126 V146 M110,120 L113,140', 5, C.violet) +
  line('M46,22 H204', 11) +
  fill('M130,30 H206 V200 C196,194 190,206 178,199 C168,192 160,206 150,199 C142,194 136,200 126,196 ' +
    'C132,150 128,90 130,30Z', C.violet) +
  line('M150,34 C148,90 154,150 150,196 M178,34 C176,90 182,150 178,196', 4) +
  [138, 164, 190].map((x) => dot(x, 24, 6, C.yellow, true)).join('') +
  line('M46,232 L40,246 M154,232 L160,246', 11, C.yellow) +
  fill('M22,170 H178 C178,214 164,236 140,236 H60 C36,236 22,214 22,170Z', C.red) +
  line('M38,186 C40,204 46,214 56,220', 5, C.paper) +
  `<rect x="12" y="158" width="176" height="17" rx="8.5" fill="${C.paper}" ${L}/>` +
  [[100, 154, 9], [114, 148, 12], [84, 152, 7]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.paper}" ${THIN}/>`)
    .join('') +
  fingers(120, 92) +
  steps([[96, 258, 16, 0.95], [120, 272, 12, 1.05], [98, 294, 8, 1.15]], C.violet);

/* 다락방. 담요를 뒤집어쓴 사람이 손전등을 비춘다 */
const attic = (): string =>
  rect(C.violet) +
  `<path d="M-20,214 L104,34 L228,214Z" fill="${C.ink}"/>` +
  `<path d="M-20,214 L104,34 L228,214" fill="none" stroke="${C.paper}" stroke-width="13" stroke-linejoin="round"/>` +
  dot(104, 104, 21, C.yellow) +
  line('M104,83 V125 M83,104 H125', 5) +
  `<path d="M134,180 L180,150 V211 H172Z" fill="${C.yellow}"/>` +
  `<path d="M52,214 C50,176 72,158 94,158 C118,158 136,178 134,214Z" fill="${C.red}"/>` +
  dot(94, 156, 25, C.red) +
  dot(98, 159, 16.5, SKIN) +
  line('M94,158 h3 M105,158 h3 M98,167 h6', 4) +
  at(122, 186, -8, 1.2, fill('M-16,-6 H4 V6 H-16Z', C.paper) + fill('M4,-6 L14,-12 V12 L4,6Z', C.violet)) +
  flakes([[24, 40], [176, 36], [60, 58], [18, 104], [190, 96], [150, 62]]) +
  `<rect y="211" width="200" height="109" fill="${C.yellow}"/>` +
  line('M0,211 H200 M0,244 H200 M0,276 H200 M70,211 V244 M140,244 V276 M50,276 V308', 4);

const shoe = (x: number, y: number, r: number, col: string): string =>
  at(x, y, r, 1, fill('M-16,10 V-18 H2 V-8 C10,-6 20,-4 20,10Z', col, false) + line('M-16,10 H20', 5, C.paper));

/* 현관. 열린 문으로 눈이 들이치고 발자국이 밖으로 나 있다 */
const porch = (): string =>
  rect(C.red) +
  `<rect y="216" width="200" height="104" fill="${C.ink}"/>` +
  `<rect x="42" y="34" width="100" height="184" fill="${C.paper}" ${L}/>` +
  `<rect x="56" y="48" width="72" height="170" fill="${C.violet}" ${L}/>` +
  dot(104, 78, 15, C.paper) +
  fill('M58,166 C76,152 104,154 126,164 V216 H58Z', C.paper, false) +
  pine(76, 146, 0.42) +
  steps([[104, 166, 8, 0.45], [94, 178, 10, 0.6], [106, 192, 8, 0.75], [92, 206, 8, 0.9]], C.violet) +
  line('M56,48 H128 V218 M56,48 V218', 5) +
  fill('M142,36 L186,18 V246 L142,218Z', C.yellow) +
  line('M152,48 L176,39 V108 L152,110Z M152,128 L176,128 V214 L152,204Z', 4) +
  `<g fill="none"><ellipse cx="164" cy="80" rx="12" ry="19" stroke="${C.ink}" stroke-width="13"/>` +
  `<ellipse cx="164" cy="80" rx="12" ry="19" stroke="${C.paper}" stroke-width="4" stroke-dasharray="3 9"/></g>` +
  fill('M164,102 L152,96 V114Z M164,102 L175,93 V112Z', C.red) +
  dot(150, 144, 5, C.ink) +
  fill('M28,232 C44,214 60,222 74,216 C96,208 112,220 130,216 C146,214 150,228 162,234Z', C.paper, false) +
  shoe(52, 264, -4, C.yellow) +
  shoe(92, 268, 3, C.yellow) +
  shoe(150, 272, 8, C.violet) +
  flakes([[72, 66], [118, 112], [70, 108], [98, 126], [28, 140], [24, 186], [20, 118]]);

/* 2층 복도. 끝에 누가 서 있고 그림자가 여기까지 온다 */
const corridor = (): string => {
  // 모든 선이 (112,118)로 모인다. k는 그 점에서 떨어진 정도
  const door = (near: number, far: number) => {
    const [a, b] = [Math.abs(near - 112) / 30, Math.abs(far - 112) / 30];
    const knob = far + (near - far) * 0.24;
    const k = Math.abs(knob - 112) / 30;
    return (
      fill(`M${near},${118 - 23 * a} L${far},${118 - 23 * b} V${118 + 32 * b} L${near},${118 + 32 * a}Z`, C.paper) +
      dot(knob, 118 + 7 * k, 1.6 + k * 0.9, C.ink)
    );
  };
  return (
    rect(C.violet) +
    fill('M-7,-41 L82,78 H142 L231,-41Z', C.ink) +
    fill('M-7,245 L82,150 H142 L231,245 V320 H-7Z', C.ink) +
    fill('M96,150 H128 L220,320 H4Z', C.red, false) +
    `<rect x="82" y="78" width="60" height="72" fill="${C.yellow}" ${L}/>` +
    fill('M105,150 H119 L142,232 H126 V240 H98 V232 H82Z', C.ink, false) +
    `<ellipse cx="112" cy="254" rx="24" ry="20" fill="${C.ink}"/>` +
    fill('M98,150 C98,116 104,109 112,109 C120,109 126,116 126,150Z', C.ink, false) +
    dot(112, 101, 10, C.ink) +
    door(38, 4) +
    door(68, 52) +
    door(156, 172) +
    door(186, 220) +
    line('M112,-4 V28', 4, C.paper) +
    fill('M98,42 L106,26 H118 L126,42Z', C.yellow)
  );
};

const DRAW: Record<PlaceId, () => string> = { kitchen, cellar, library, yard, boiler, bath, attic, porch, corridor };

export const placeArt = (place: PlaceId): string => svgCard(DRAW[place]());
