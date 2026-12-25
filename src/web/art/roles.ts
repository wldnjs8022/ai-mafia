// 역할 카드 네 장과 패의 뒷면. 60px로 줄어도 집, 중절모, 손전등, 왕진 가방으로 갈린다.

import type { Role } from '../../core/types.ts';
import { C, L, at, dot, fill, flake, line, pine, plum, rect, svgCard } from './pen.ts';
import { lodge } from './scenery.ts';

const SNOW = [[52, 40], [26, 128], [178, 26], [54, 146], [188, 150], [100, 18]] as const;
const FLAKES = [[56, 30], [180, 34], [188, 142], [20, 150], [150, 16]] as const;
const STEPS = [[132, 222, 0.6], [118, 234, 0.75], [130, 250, 0.9], [108, 268, 1.1], [124, 292, 1.3]] as const;

/** 구두 바닥 하나 */
const SOLE =
  fill('M-11,2 C-15,-14 -10,-27 0,-27 C10,-27 15,-14 11,2Z', C.ink, false) +
  fill('M-9,9 H9 C10,20 7,25 0,25 C-7,25 -10,20 -9,9Z', C.ink, false);

const DRAW: Record<Role, () => string> = {
  /* 달도 해도 붉은 저녁, 불 켜진 산장 */
  citizen: () =>
    rect(C.paper) +
    dot(116, 92, 66, C.red) +
    `<path d="M0,214 C50,168 150,166 200,206 V320 H0Z" fill="${C.ink}"/>` +
    `<path d="M0,250 C60,214 140,236 200,248 V320 H0Z" fill="${C.snow}"/>` +
    lodge(108, 206, 1.62, C.violet) +
    pine(26, 220, 0.86) +
    pine(186, 226, 0.7) +
    line('M108,234 C98,256 116,276 100,308', 6) +
    SNOW.map(([x, y]) => dot(x, y, 4.5, C.snow)).join(''),
  /* 달을 등지고 산장을 떠나온 중절모 */
  mafia: () =>
    rect(C.red) +
    dot(108, 112, 78, C.paper) +
    `<path d="M0,246 C40,196 150,184 200,222 V320 H0Z" fill="${C.ink}"/>` +
    lodge(168, 212, 0.62) +
    `<path d="M40,240 C40,176 58,160 84,152 L98,140 L112,152 C140,160 156,180 154,240Z" fill="${C.ink}"/>` +
    `<path d="M70,112 H126 V136 C126,152 112,162 98,162 C84,162 70,152 70,136Z" fill="${C.ink}"/>` +
    `<path d="M44,112 C58,104 66,104 68,98 C70,74 76,62 88,62 C94,62 96,67 100,67 C104,67 108,61 114,63 ` +
      `C124,66 127,80 129,98 C131,104 140,104 152,110 C132,124 64,126 44,112Z" fill="${C.ink}"/>` +
    line('M70,98 C88,105 110,105 127,98', 8, C.red) +
    `<path d="M76,128 L94,134 C88,142 78,140 76,128Z" fill="${C.yellow}"/>` +
    `<path d="M120,128 L102,134 C108,142 118,140 120,128Z" fill="${C.yellow}"/>` +
    line('M62,176 L98,214 L134,176', 5, C.paper) +
    FLAKES.map(([x, y]) => flake(x, y)).join('') +
    STEPS.map(([x, y, s]) => at(x, y + 12, 8, s, `<ellipse rx="5" ry="8" fill="${C.paper}"/>`)).join(''),
  /* 어둠을 가르는 손전등에 발자국이 걸렸다 */
  police: () =>
    rect(C.ink) +
    `<path d="M0,262 C60,236 140,236 200,262 V320 H0Z" fill="${C.paper}"/>` +
    `<path d="M154,166 L106,191 L39,134 L146,79Z" fill="${C.yellow}"/>` +
    dot(82, 86, 64, C.yellow) +
    at(
      152,
      222,
      -27,
      1.45,
      `<rect x="-12" y="-14" width="24" height="60" rx="4" fill="${C.red}" ${L}/>` +
        `<path d="M-19,-34 H19 L12,-12 H-12Z" fill="${C.violet}" ${L}/>` +
        line('M0,2 V12', 6),
    ) +
    [[70, 106, -14], [104, 74, -6]]
      .map(([x, y, r]) => at(x!, y!, r!, 1, SOLE))
      .join('') +
    [[180, 40], [180, 124], [30, 196], [74, 218]].map(([x, y]) => flake(x!, y!)).join(''),
  /* 눈 속에 핀 매화와 왕진 가방 */
  doctor: () =>
    rect(C.violet) +
    line('M172,-6 C132,34 150,70 108,104 M140,58 C160,66 176,62 190,74', 9) +
    plum(116, 50, 1.35, 0, C.red) +
    plum(168, 26, 1, 40, C.red) +
    plum(178, 84, 0.9, 16, C.red) +
    `<path d="M0,222 C60,196 140,196 200,222 V320 H0Z" fill="${C.paper}"/>` +
    line('M74,150 C74,112 126,112 126,150', 18) +
    line('M74,150 C74,112 126,112 126,150', 8, C.yellow) +
    fill('M46,148 H154 C164,148 170,156 172,166 L180,232 C181,242 176,248 168,248 H32 C24,248 19,242 20,232 ' +
      'L28,166 C30,156 36,148 46,148Z', C.yellow) +
    line('M28,170 H172', 5) +
    `<rect x="88" y="160" width="24" height="18" rx="3" fill="${C.paper}" ${L}/>` +
    fill('M92,188 H108 V202 H122 V218 H108 V232 H92 V218 H78 V202 H92Z', C.red) +
    [[54, 60], [60, 118], [22, 136], [186, 142]].map(([x, y]) => flake(x!, y!)).join(''),
};

export const roleArt = (role: Role): string => svgCard(DRAW[role]());

const BACK_SNOW = [[44, 62], [156, 58], [32, 108], [170, 112], [78, 44], [122, 48], [40, 176], [162, 172]] as const;

// 죽은 사람의 카드로도 쓴다. y 210 아래에는 흰 글씨가 얹히므로 비워 둔다
export const CARD_BACK: string = svgCard(
  rect(C.red) +
    `<rect x="13" y="13" width="174" height="282" rx="6" fill="none" stroke="${C.deep}" stroke-width="5"/>` +
    dot(100, 128, 60, C.deep) +
    `<path d="M30,196 C52,152 122,132 172,184 V206 H30Z" fill="${C.red}"/>` +
    at(108, 160, 0, 0.95, `<path d="M-31,6 V-24 L-41,-16 L0,-54 L16,-39 V-52 H26 V-30 L41,-16 L31,-24 V6Z" ` +
      `fill="${C.red}"/><path d="M-8,-22 H8 V-2 H-8Z" fill="${C.deep}"/>`) +
    BACK_SNOW.map(([x, y]) => dot(x, y, 4, C.deep)).join(''),
);
