// 인형을 어디에 얼마나 크게 세울지. 무대의 크기와 누가 앞에 나섰는지만으로 정해지는 셈이다.

import type { PlayerId } from '../../core/types.ts';

export interface Room {
  w: number;
  h: number;
  /** 전화기 크기의 화면인지. CSS의 899px 이하 묶음과 같은 데서 갈린다 */
  small: boolean;
  /** 옆으로 넓은 무대인지. 세로로 긴 무대에서는 뒷사람들이 2층 난간에 선다 */
  wide: boolean;
  /** 소파와 탁자 그림의 폭. 기록을 펼치면 무대는 좁아져도 가구는 기록 밑까지 이어진다. 적지 않으면 무대의 폭 */
  set?: number;
}

export interface Spot {
  /** 인형의 가운데. 무대 왼쪽 끝에서 잰다 */
  x: number;
  /** 무대 바닥에서 올라온 높이. 앞에 선 인형은 바닥 아래로 조금 내려가 대사판에 가린다 */
  y: number;
  /** 인형의 키 */
  h: number;
  /** 앞뒤 차례 */
  z: number;
  /** 왼쪽을 보게 뒤집을지. 그림은 모두 오른쪽을 본다 */
  flip: boolean;
}

export type Blocking =
  /** 한 사람(또는 증거 한 장)이 왼쪽 앞으로 나서고 나머지는 뒤에 선다 */
  | 'talk'
  /** 아무도 나서지 않는다. 모두 뒤에 고르게 선다 */
  | 'idle'
  /** 지목 투표. 등불 아래 늘어선다 */
  | 'line-up';

interface Troupe {
  /** 자리 차례 */
  ids: readonly PlayerId[];
  /** 앞으로 나선 사람. 증거가 나섰으면 null */
  leadId: PlayerId | null;
  /** 등을 보이고 앉는 사람 손님 */
  meId: PlayerId | null;
  /** 내 카드 두 장을 쥐고 있는지. 전화기에서는 카드가 무대의 오른쪽 아래에 걸터앉는다 */
  cards: boolean;
  blocking: Blocking;
  /** 등불이 앞에 나선 사람을 비추는지 */
  lit?: boolean;
}

/** 인형 그림의 가로 / 세로 */
export const SHAPE = 3 / 4;

/** 말이 보통 길이일 때 대사판과 내 자리가 차지하는 높이. 전화기에서 속마음을 볼 때는 적힌 것이 는다 */
const BELOW = { plain: 300, inner: 420 };

/** 전화기의 무대가 이보다 낮으면 난간에 선 사람들의 키가 이름표만 해져 얼굴이 가린다 */
const GALLERY = 265;

/**
 * 넓은 무대로 볼지. 지금 무대의 높이가 아니라 방 전체의 높이(whole)로 정한다. 무대의 높이는 말이 길고 짧을 때마다
 * 바뀌어서, 그것을 따르면 한마디마다 모두가 난간과 소파를 오간다
 */
export function isWide(w: number, whole: number, small: boolean, seeAll: boolean): boolean {
  // 전화기보다 넓적한 작은 창에서는 난간이 있어도 무대가 낮다
  if (small) return whole - (seeAll ? BELOW.inner : BELOW.plain) < Math.max(GALLERY, w / 1.8);
  return w > (whole - BELOW.plain) * 1.25;
}

/** 앞으로 나선 사람이나 증거가 차지하는 자리. 등불을 받을 때(lit)는 머리 위를 비워 둔다 */
export function leadSpot(room: Room, lit = false): Spot {
  const { w, h } = room;
  if (room.wide) {
    const tall = Math.min(h * (lit ? 0.94 : 1.06), w * 0.47);
    return { x: Math.max(tall * SHAPE * 0.47, w * 0.19), y: -tall * 0.045, h: tall, z: 7, flip: false };
  }
  const tall = Math.min(h * 0.74, w * 1.02);
  return { x: Math.max(tall * SHAPE * 0.46, w * 0.34), y: -tall * 0.05, h: tall, z: 7, flip: false };
}

/** 무대가 얼마나 납작한지. 0이면 보통, 1이면 아주 납작하다 */
const flatness = ({ w, h }: Room): number => Math.min(Math.max((w / h - 2.4) / 0.8, 0), 1);

/** 소파와 탁자 그림을 바닥 아래로 내리는 길이. 납작한 무대에서는 더 내려야 뒷사람들의 얼굴이 가리지 않는다 */
export const sinkOf = ({ w, h, set = w }: Room): number => set * 0.036 + Math.max(0, set * 0.198 - h * 0.47);

/** 세로로 긴 무대에서 뒷사람들이 기대선 2층 난간의 높이. 넓은 무대에는 난간이 없고 소파가 있다 */
export function railOf(room: Room, crowd: number): number {
  return room.h - Math.min((room.w / Math.max(crowd, 4)) * 2.1, room.h * 0.46) * 0.98;
}

export function arrange(room: Room, troupe: Troupe): Map<PlayerId, Spot> {
  const { ids, leadId, meId, cards, blocking, lit } = troupe;
  const spots = new Map<PlayerId, Spot>();
  const lead = leadSpot(room, lit);
  if (blocking === 'talk' && leadId) spots.set(leadId, lead);
  // 줄을 설 때는 나도 후보라 함께 선다. 그밖에는 오른쪽 앞에 등을 보이고 앉는다
  const seated = meId !== null && blocking !== 'line-up' && leadId !== meId;
  const row = ids.filter((id) => !spots.has(id) && !(seated && id === meId));
  const ahead = blocking === 'talk' ? lead : null;
  const span = sofaSpan(room, ahead, cards);
  const standing =
    blocking === 'line-up'
      ? lineUp(room, row, cards)
      : room.wide
        ? onSofa(room, row, span, ahead !== null)
        : onGallery(room, row, ahead !== null);
  standing.forEach((spot, at) => spots.set(row[at]!, spot));
  if (meId && seated) spots.set(meId, mySpot(room, row.length, span));
  return spots;
}

/** 줄이 다르다고 볼 만큼 떨어진 높이. 하나 걸러 반걸음 물러선 것은 같은 줄이다 */
const sameRow = (a: Spot, b: Spot) => Math.abs(a.y - b.y) < Math.min(a.h, b.h) * 0.4;

/** 그 사람을 누르는 자리의 폭. 인형끼리는 겹쳐 서지만 누르는 자리는 옆 사람과 겹치지 않게 사이의 한가운데까지만 */
export function reachOf(spot: Spot, all: Iterable<Spot>): number {
  let reach = spot.h * SHAPE;
  for (const other of all) {
    if (other !== spot && (other.z < 5) === (spot.z < 5) && sameRow(spot, other)) reach = Math.min(reach, Math.abs(other.x - spot.x));
  }
  return reach;
}

/** 전화기에서 내 카드 두 장이 무대의 오른쪽 아래를 가리는 폭. day/hand.css의 .my-cards */
export const CARDS = 92;

/** 한 줄로 설 때 오른쪽 끝. 가로로 든 전화기에서는 내 카드를 비켜선다. 세로로 들었으면 그만큼 내줄 폭이 없다 */
const rowEnd = ({ w, small }: Room, cards: boolean): number => w * 0.985 - (cards && small && w > 600 ? CARDS : 0);

interface Span {
  from: number;
  to: number;
}

/** 넓은 무대에서 소파 뒤에 선 사람들이 쓰는 폭 */
function sofaSpan(room: Room, lead: Spot | null, cards: boolean): Span {
  return { from: lead ? lead.x + lead.h * SHAPE * 0.37 + room.w * 0.018 : room.w * 0.03, to: rowEnd(room, cards) };
}

const clampX = (x: number, tall: number, w: number) =>
  Math.min(Math.max(x, tall * SHAPE * 0.42), w - tall * SHAPE * 0.42);

/** 소파 뒤. 하나 걸러 한 사람은 반걸음 물러선다 */
function onSofa(room: Room, row: readonly PlayerId[], { from, to }: Span, led: boolean): Spot[] {
  const { w, h } = room;
  const step = (to - from) / (row.length || 1);
  const flat = flatness(room);
  const tall = Math.min(step * 2.12, h * (0.71 - flat * 0.04));
  return row.map((_, at) => {
    const behind = at % 2 === 1;
    const x = clampX(from + step * (at + 0.5), tall, w);
    return {
      x,
      y: h * (0.17 - flat * 0.04) + (behind ? tall * 0.075 : 0),
      h: tall * (behind ? 0.95 : 1),
      z: behind ? 1 : 2,
      // 앞에 나선 사람을 바라본다. 아무도 없으면 서로 가운데를 본다
      flip: led || x > w / 2,
    };
  });
}

/** 2층 난간. 앞에 나선 사람에게 얼굴이 가리지 않게 위쪽에 나란히 선다 */
function onGallery(room: Room, row: readonly PlayerId[], led: boolean): Spot[] {
  const { w, h } = room;
  const step = w / (row.length || 1);
  const floor = railOf(room, row.length);
  const tall = h - floor;
  // 옷자락은 난간의 나무 뒤에서 끝나야 한다. 더 내려가면 그 밑으로 삐져나온다
  const dip = Math.min(tall * 0.1, 13);
  return row.map((_, at) => {
    const x = step * (at + 0.5);
    return { x, y: floor - dip, h: tall * 0.96 + dip, z: at % 2 ? 1 : 2, flip: led || x > w / 2 };
  });
}

/** 등불 아래. 전화기에서는 두 줄로 서서 얼굴과 이름이 다 보이게 한다. 자판이 올라와 두 줄이 못 서면 한 줄 */
function lineUp(room: Room, row: readonly PlayerId[], cards: boolean): Spot[] {
  const { w, h } = room;
  if (w < 700 ? w > h * 2.6 : room.wide) {
    const from = w * 0.03;
    const step = (rowEnd(room, cards) - from) / (row.length || 1);
    const tall = Math.min(step * 2.35, h * 0.9);
    return row.map((_, at) => {
      const behind = at % 2 === 1;
      const x = clampX(from + step * (at + 0.5), tall, w);
      return {
        x,
        y: -tall * 0.06 + (behind ? tall * 0.075 : 0),
        h: tall * (behind ? 0.95 : 1),
        z: behind ? 1 : 2,
        flip: x > w / 2,
      };
    });
  }
  const back = Math.ceil(row.length / 2);
  const step = w / back;
  const tall = Math.min(step * 1.9, h * 0.46);
  return row.map((_, at) => {
    const behind = at < back;
    const many = behind ? back : row.length - back;
    // 앞줄은 내 카드를 비켜선다
    const middle = behind || !cards ? w / 2 : (w - CARDS) / 2;
    const x = clampX(middle + ((behind ? at : at - back) - (many - 1) / 2) * step, tall, w);
    return {
      x,
      // 앞줄의 이름표는 대사판의 명판을 피해 바닥에서 46px 위에 있다. 키가 작으면 얼굴이 그 위로 나오게 올려 세운다
      y: behind ? tall * 0.86 : Math.max(-tall * 0.06, 62 - tall * 0.58),
      h: behind ? tall * 0.94 : tall,
      z: behind ? 1 : 2,
      flip: x > w / 2,
    };
  });
}

/** 오른쪽 앞에 등을 보이고 앉은 나 */
function mySpot(room: Room, crowd: number, { from, to }: Span): Spot {
  const { w, h } = room;
  if (!room.wide) {
    const tall = Math.min(h * 0.36, w * 0.4);
    return { x: w * 0.85, y: -tall * 0.2, h: tall, z: 5, flip: false };
  }
  const tall = Math.min(h * 0.48, w * 0.2);
  // 맨 끝 두 사람 사이에 앉는다. 그래야 누구의 이름표도 가리지 않는다
  return { x: crowd > 1 ? to - (to - from) / crowd : w * 0.88, y: -tall * 0.2, h: tall, z: 5, flip: false };
}

/** 앞에 나선 사람이나 그림이 난간을 가리는 자리 */
export interface Front {
  x: number;
  /** 이보다 아래가 가린다 */
  top: number;
  /** 가운데에서 이만큼까지 가린다. 이름표 반쪽까지 친 폭 */
  half: number;
}

/** 난간에 거는 이름표의 높이. 앞에 나선 것이 난간을 가리면 그 위로 lift만큼 띄운다 */
export const tagHeight = (rail: number, spot: Spot, front: Front, lift = 20): number =>
  Math.abs(spot.x - front.x) < front.half ? Math.max(rail, front.top + lift) : rail;

/** 이름표 하나의 폭 */
const TAG = 50;

/**
 * 소파 뒤가 비좁아 이름표를 작게 적고 더 높이 걸어야 하는지. 큰 이름표는 옆 사람 것과 덮이거나, 걸터앉은 내 카드 뒤로 들어간다.
 * 지금 무대의 높이로 재면 말이 길고 짧을 때마다 답이 바뀌므로 앞사람이 가장 클 때로 잰다
 */
export function isPacked(room: Room, troupe: Troupe): boolean {
  // 줄을 설 때는 두 줄이라 서로 부딪히지 않는다
  if (!room.small || !room.wide || troupe.blocking === 'line-up') return false;
  if (troupe.cards && room.w < 600) return true;
  const row = [...arrange({ ...room, h: room.w }, troupe).values()].filter((spot) => spot.z < 5).sort((a, b) => a.x - b.x);
  return row.some((spot, at) => at > 0 && spot.x - row[at - 1]!.x < TAG);
}

/** 등불의 아래 끝. 전화기에는 작은 등불을 단다. least는 아무리 감아올려도 남겨 두는 만큼 */
const LAMP = { bottom: 132, small: 56, least: 36 };

/** 무대가 낮으면 등불이 얼굴을 덮지 않게 줄을 감아올리는 만큼 */
export function lampLift(room: Room, lit: Spot | null): number {
  const low = room.small ? LAMP.small : LAMP.bottom;
  const headroom = lit ? room.h - lit.y - lit.h * 0.96 : low;
  return Math.min(Math.max(low - headroom, 0), low - LAMP.least);
}
