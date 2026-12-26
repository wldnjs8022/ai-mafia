// 그림은 이름으로 부른다. 이름이 가리키는 파일이 정말 있는지, 인형이 무대 밖으로 나가지 않는지 본다.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CAST } from '../src/content/index.ts';
import { HUMAN_ID, type PlayerId } from '../src/core/types.ts';
import { boardArt, dealArt } from '../src/web/art/names.ts';
import {
  arrange,
  CARDS,
  isPacked,
  isWide,
  lampLift,
  reachOf,
  SHAPE,
  sinkOf,
  tagHeight,
  type Room,
  type Spot,
} from '../src/web/day/arrange.ts';

const everyone = [HUMAN_ID, ...CAST.map((member) => member.id)];
const missing = (names: readonly string[]) =>
  names.filter((name) => !existsSync(new URL(`../src/web/art/img/${name}.webp`, import.meta.url)));

test('누가 나오든 한 판에 쓰는 그림이 다 있다', () => {
  assert.deepEqual(missing([...dealArt(false), ...dealArt(true)]), []);
  assert.deepEqual(missing(boardArt(everyone, [], false)), []);
  assert.deepEqual(missing(boardArt(everyone, [], true)), []);
});

const table: PlayerId[] = [HUMAN_ID, ...CAST.slice(0, 6).map((member) => member.id)];
const rooms: Room[] = [
  { w: 1380, h: 560, small: false, wide: true },
  { w: 1040, h: 380, small: false, wide: true },
  { w: 860, h: 330, small: false, wide: true },
  { w: 822, h: 250, small: true, wide: true },
  { w: 540, h: 620, small: true, wide: false },
  { w: 362, h: 480, small: true, wide: false },
  { w: 368, h: 295, small: true, wide: false },
  { w: 368, h: 255, small: true, wide: true },
  { w: 332, h: 170, small: true, wide: true },
  { w: 378, h: 110, small: true, wide: true },
];

/** 다섯에서 일곱까지, 내가 있을 때와 구경할 때, 첫째와 나와 맨 끝 사람이 저마다 앞에 나설 때, 등불을 받을 때와 아닐 때 */
function* troupes() {
  for (const size of [5, 6, 7]) {
    for (const meId of [HUMAN_ID, null]) {
      const ids = meId ? table.slice(0, size) : CAST.slice(0, size).map((member) => member.id);
      const same = { ids, meId, cards: meId !== null };
      yield { ...same, leadId: null, blocking: 'idle' as const, lit: false };
      yield { ...same, leadId: null, blocking: 'line-up' as const, lit: false };
      for (const leadId of [ids[0]!, ids[1]!, ids.at(-1)!]) {
        for (const lit of [false, true]) yield { ...same, leadId, blocking: 'talk' as const, lit };
      }
    }
  }
}

test('무대가 어떤 모양이든 모두 그 안에 선다', () => {
  for (const room of rooms) {
    for (const troupe of troupes()) {
      const spots = arrange(room, troupe);
      assert.equal(spots.size, troupe.ids.length);
      for (const [id, { x, y, h }] of spots) {
        const where = `${room.w}x${room.h} ${troupe.ids.length}명 ${troupe.blocking} ${troupe.leadId} ${id}`;
        // 옷자락은 조금 나가도 되지만 얼굴이 있는 가운데는 안에 있어야 한다
        assert.ok(x - h * SHAPE * 0.25 >= -1 && x + h * SHAPE * 0.25 <= room.w + 1, `${where}: 옆으로 나갔다`);
        assert.ok(y + h <= room.h * 1.08, `${where}: 머리가 잘린다`);
      }
    }
  }
});

test('투표할 때 옆 사람과 누르는 자리가 겹치지 않는다', () => {
  for (const room of rooms) {
    for (const troupe of troupes()) {
      if (troupe.blocking !== 'line-up') continue;
      const spots = [...arrange(room, troupe).values()];
      for (const spot of spots) {
        const reach = reachOf(spot, spots);
        assert.ok(reach >= 40, `${room.w}x${room.h}: 누르기에 너무 좁다 ${Math.round(reach)}`);
        for (const other of spots) {
          if (other === spot || Math.abs(other.y - spot.y) > spot.h * 0.4) continue;
          const gap = Math.abs(other.x - spot.x) - (reach + reachOf(other, spots)) / 2;
          assert.ok(gap >= -0.01, `${room.w}x${room.h}: ${Math.round(-gap)}px 겹친다`);
        }
      }
    }
  }
});

test('가로로 든 전화기에서는 맨 끝 사람도 내 카드를 비켜선다', () => {
  const room = { w: 822, h: 250, small: true, wide: true };
  for (const troupe of troupes()) {
    const row = [...arrange(room, troupe).values()].filter((spot) => spot.z < 5);
    const last = Math.max(...row.map((spot) => spot.x));
    if (troupe.cards) assert.ok(last <= room.w - CARDS - 20, `${troupe.blocking} ${Math.round(last)}`);
  }
});

test('무대가 비켜서는 폭은 CSS가 내 카드에 준 자리와 같다', () => {
  const css = readFileSync(new URL('../src/web/day/hand.css', import.meta.url), 'utf8');
  const phone = css.slice(css.indexOf('대사판의 오른쪽 어깨에 걸터앉은 작은 카드'));
  const size = (name: string) => Number(new RegExp(`\\b${name}: (\\d+)px`).exec(phone)![1]);
  assert.equal(size('right') + size('width'), CARDS);
});

test('앞에 나선 사람이 난간을 가리면 이름표는 그 머리 위로 올라온다', () => {
  const spot: Spot = { x: 100, y: 300, h: 140, z: 1, flip: false };
  assert.equal(tagHeight(310, spot, { x: 300, top: 350, half: 90 }), 310);
  assert.equal(tagHeight(310, spot, { x: 150, top: 350, half: 90 }), 370);
  assert.equal(tagHeight(310, spot, { x: 150, top: 200, half: 90 }), 310);
  assert.equal(tagHeight(310, spot, { x: 150, top: 350, half: 90 }, 12), 362);
});

test('등불은 비추는 사람의 머리 위까지만 감아올리고, 다 걷지는 않는다', () => {
  const spot = (h: number): Spot => ({ x: 100, y: 0, h, z: 2, flip: false });
  const wide = { w: 1380, h: 560, small: false, wide: true };
  assert.equal(lampLift(wide, null), 0);
  assert.equal(lampLift(wide, spot(200)), 0);
  assert.equal(Math.round(lampLift(wide, spot(500))), 52);
  assert.equal(lampLift(wide, spot(600)), 96);
  assert.equal(lampLift({ w: 362, h: 200, small: true, wide: true }, spot(250)), 20);
});

test('기록을 펼쳐 무대가 좁아져도 소파가 뒷사람들의 얼굴을 덮지 않는다', () => {
  // 무대의 폭과 높이, 가구 그림의 폭. 노트북과 태블릿에서 잰 것이다
  for (const [w, h, set] of [
    [642, 393, 984],
    [729, 445, 1124],
    [811, 370, 1240],
    [950, 571, 1384],
    [1332, 685, 1853],
  ] as const) {
    const room = { w, h, set, small: false, wide: true };
    // 등받이의 윗선은 그림 아래에서 폭의 0.198배 높이에 있다
    const back = set * 0.198 - sinkOf(room);
    for (const { ids, meId, cards } of [
      { ids: table, meId: HUMAN_ID, cards: true },
      { ids: table.slice(1), meId: null, cards: false },
    ]) {
      const spots = arrange(room, { ids, meId, cards, leadId: table[1]!, blocking: 'talk' });
      for (const spot of spots.values()) {
        if (spot.z < 5) assert.ok(spot.y + spot.h * 0.5 > back, `${w}x${h}`);
      }
    }
  }
});

test('말이 길고 짧은 것과 상관없이, 창의 크기와 속마음을 보는지만으로 난간과 소파를 고른다', () => {
  // 바닥의 폭, 방의 높이, 전화기인지, 속마음을 보는지
  assert.equal(isWide(1400, 838, false, false), true);
  assert.equal(isWide(984, 1304, false, false), false);
  assert.equal(isWide(508, 635, true, false), false);
  assert.equal(isWide(368, 773, true, true), false);
  // 주소 줄이 있는 전화기는 속마음까지 적으면 난간에 세울 높이가 안 나온다
  assert.equal(isWide(368, 593, true, false), false);
  assert.equal(isWide(368, 593, true, true), true);
  // 아주 작은 전화기와 자판이 올라온 전화기
  assert.equal(isWide(353, 489, true, false), true);
  assert.equal(isWide(368, 330, true, false), true);
  // 노트북에서 반으로 나눈 창과 세워 든 태블릿
  assert.equal(isWide(746, 659, true, false), true);
  assert.equal(isWide(746, 953, true, false), false);
});

test('이름표를 걸 폭이 안 되는 작은 전화기에서만 이름을 작게 적고, 말이 길어져도 그대로 둔다', () => {
  const talk = { ids: table, leadId: table[1]!, meId: HUMAN_ID, cards: true, blocking: 'talk' as const };
  const watching = { ...talk, ids: table.slice(1), meId: null, cards: false };
  assert.equal(isPacked({ w: 822, h: 250, small: true, wide: true }, talk), false);
  assert.equal(isPacked({ w: 1380, h: 560, small: false, wide: true }, talk), false);
  assert.equal(isPacked({ w: 353, h: 120, small: true, wide: true }, { ...talk, blocking: 'line-up' }), false);
  for (const h of [90, 120, 250]) {
    assert.equal(isPacked({ w: 353, h, small: true, wide: true }, talk), true);
    assert.equal(isPacked({ w: 353, h, small: true, wide: true }, watching), true);
    // 내 카드가 걸터앉지 않았고 넷만 서면 큰 이름표가 들어간다
    assert.equal(isPacked({ w: 560, h, small: true, wide: true }, { ...watching, ids: table.slice(1, 6) }), false);
  }
});
