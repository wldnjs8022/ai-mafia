import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { SECRETS } from '../src/content/index.ts';
import { josa } from '../src/content/words.ts';
import { interject, pendingRequests } from '../src/core/game.ts';
import {
  HUMAN_ID,
  type Answer,
  type EventBody,
  type GameEvent,
  type GameState,
  type GameView,
  type PlayerId,
  type Request,
  type Role,
} from '../src/core/types.ts';
import { rewind, viewFor } from '../src/core/view.ts';
import type { Mind } from '../src/minds/mind.ts';
import { noticeFor } from '../src/web/day/notice.ts';
import { keyOf, lastSaid, sceneFrom, type Look } from '../src/web/day/scene.ts';
import { nightCall } from '../src/web/night/tonight.ts';
import { claimsBy } from '../src/web/parts/claims.ts';
import { clueFrom, quietNights } from '../src/web/parts/clues.ts';
import { myStory, toMe } from '../src/web/parts/my-story.ts';
import { sayingsBy } from '../src/web/parts/sayings.ts';
import { votesBy } from '../src/web/parts/votes.ts';
import { Session, type Snapshot } from '../src/web/session.ts';
import { advanceTo, eventsOf, newGame, plainAnswer, randomChooser, say } from './helpers.ts';

type Choose = (request: Request) => Answer | undefined;

function sessionOf(state: GameState, choose: Choose = () => undefined, seen: number = state.log.length): Session {
  const mind: Mind = { decide: async (request) => choose(request) ?? plainAnswer(request) };
  return new Session({
    state,
    seen,
    seeAll: false,
    speed: 'normal',
    scripted: false,
    mindOf: () => mind,
    standIn: mind,
  });
}

/** 내 몫까지 답하며 done이 될 때까지 굴리고, 그동안 화면에 나간 스냅숏을 모두 모은다 */
async function watch(state: GameState, choose: Choose, done: (snap: Snapshot) => boolean): Promise<Snapshot[]> {
  const session = sessionOf(state, choose);
  const seen: Snapshot[] = [];
  session.subscribe(() => seen.push(session.snapshot()));
  void session.start();
  for (let i = 0; !done(session.snapshot()); i += 1) {
    if (i > 4000) throw new Error('기다리던 장면이 오지 않았다');
    const { ask } = session.snapshot();
    const mine = ask && choose(ask);
    if (ask?.kind === 'speak' || ask?.kind === 'defend') session.keepSilent();
    if (ask?.kind === 'nominate') session.nominate(mine?.kind === 'nominate' ? mine.targetId : null);
    if (ask?.kind === 'judge') session.judge(mine?.kind === 'judge' && mine.guilty);
    mock.timers.tick(500);
    for (let turn = 0; turn < 6; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  }
  session.stop();
  return seen;
}

/** 모두 이 사람을 지목하고, 밤에는 나를 건드리지 않는다 */
const against =
  (targetId: PlayerId, guilty: boolean): Choose =>
  (request) => {
    const { playerId } = request;
    if (request.kind === 'nominate') return { kind: 'nominate', playerId, targetId: playerId === targetId ? null : targetId, line: '' };
    if (request.kind === 'judge') return { kind: 'judge', playerId, guilty, line: '' };
    if (request.kind === 'kill') return { kind: 'kill', playerId, targetId: request.options.find((id) => id !== HUMAN_ID)!, text: '쉿.' };
    return undefined;
  };

/** 내가 할 일이 없어서 안내가 적히는 낮의 장면들 */
const idle = (seen: Snapshot[]) =>
  seen.filter((snap) => snap.scene === 'day' && !snap.ask && !snap.canSpeak && snap.view.players.some((one) => one.id === HUMAN_ID && one.alive));

describe('할 일이 없는 동안 내 자리에 적히는 안내', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'] }));
  afterEach(() => mock.timers.reset());

  it('표를 다 열기 전에는 내가 지목됐는지도, 처형되는지도 미리 말하지 않는다', async () => {
    const state = advanceTo(newGame({ humanName: '지원' }), 'nomination');
    const seen = await watch(state, against(HUMAN_ID, false), (snap) => snap.scene === 'night');
    const counting = seen.filter((snap) => snap.counting);
    assert.deepEqual([...new Set(counting.map((snap) => snap.now?.type))], ['nominated', 'judged']);
    for (const snap of counting) assert.equal(noticeFor(snap, HUMAN_ID).heading, '표를 여는 중이에요');
    assert.ok(idle(seen).some((snap) => noticeFor(snap, HUMAN_ID).heading === '내가 지목됐어요'));
  });

  it('처형이 끝나면 끝났다고 하고, 아침에 드러난 죽음은 처형이라고 하지 않는다', async () => {
    const state = advanceTo(newGame({ humanName: '지원', humanRole: 'citizen' }), 'nomination');
    const target = state.players.find((one) => one.role === 'citizen' && !one.human)!.id;
    const seen = await watch(state, against(target, true), (snap) => snap.scene === 'result');
    const deaths = idle(seen).filter((snap) => snap.now?.type === 'died');
    const headings = (cause: 'executed' | 'murdered') =>
      new Set(
        deaths.flatMap((snap) => (snap.now?.type === 'died' && snap.now.cause === cause ? [noticeFor(snap, HUMAN_ID).heading] : [])),
      );
    assert.deepEqual([...headings('executed')], ['처형이 끝났어요']);
    // 살아서 이 안내를 보는 아침은 마피아가 이겨 게임이 끝나는 아침뿐이다. 다시 말할 차례는 오지 않는다
    assert.deepEqual([...headings('murdered')], ['지금은 듣는 때예요']);
    for (const snap of deaths) assert.doesNotMatch(noticeFor(snap, HUMAN_ID).text, /말할 수/);
  });
});

describe('지난 말 다시 보기', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'] }));
  afterEach(() => mock.timers.reset());

  /** 이 장면이 무대에 있을 때 첫 사람의 말을 다시 보기 시작한다 */
  const lookIn = (snap: Snapshot): Look => ({
    during: keyOf(sceneFrom(snap, null)),
    playerId: first!.id,
    seq: lastSaid(snap.view, first!.id)!.seq,
  });
  const replays = (snap: Snapshot, look: Look) => {
    const scene = sceneFrom(snap, look);
    return scene.kind === 'event' && scene.replay && scene.event.seq === look.seq;
  };

  it('마지막 사건은 그대로여도, 투표가 열릴 때와 표를 다 열어 결과가 나올 때 걷힌다', async () => {
    const counted = (snap: Snapshot) => snap.now?.type === 'nominated' && !snap.counting;
    const seen = await watch(newGame({ humanName: '지원' }), () => undefined, counted);
    for (const changed of [seen.findIndex((snap) => snap.phase === 'nomination'), seen.findIndex(counted)]) {
      const [before, after] = [seen[changed - 1]!, seen[changed]!];
      const look = lookIn(before);
      assert.equal(after.now?.seq, before.now?.seq);
      assert.ok(replays(before, look));
      assert.ok(!replays(after, look));
    }
  });

  it('앞 투표에서 보던 말은, 누가 한마디 더 해서 투표가 또 열려도 되살아나지 않는다', () => {
    const voting = advanceTo(newGame({ humanName: '지원' }), 'nomination');
    const again = advanceTo(interject(voting, HUMAN_ID, say('잠깐만요.')), 'nomination');
    const look = lookIn(sessionOf(voting).snapshot());
    assert.ok(replays(sessionOf(voting).snapshot(), look));
    assert.equal(sceneFrom(sessionOf(again).snapshot(), look).kind, 'choosing');
  });
});

/** 내가 앉은 판의 시야에 이 일들만 적어 넣는다 */
function viewWith(...events: (EventBody & { day: number })[]): GameView {
  const view = viewFor(newGame({ humanName: '지원' }), { as: 'player', id: HUMAN_ID });
  return { ...view, log: events.map((event, seq): GameEvent => ({ to: 'all', ...event, seq })) };
}
const [first, second] = newGame({ humanName: '지원' }).players;
const said = (day: number, playerId: PlayerId, text: string, more: object = {}): EventBody & { day: number } => ({
  type: 'said',
  kind: 'talk',
  playerId,
  text,
  gesture: '',
  emotion: 'calm',
  toId: null,
  standIn: false,
  day,
  ...more,
});

describe('수첩', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'] }));
  afterEach(() => mock.timers.reset());

  it('스스로 밝힌 정체는 처음 밝힌 날과 함께 한 번씩만 적는다', () => {
    const view = viewWith(
      said(1, first!.id, '밤새 잘 잤어요.'),
      said(2, first!.id, '저 경찰이에요.'),
      said(2, second!.id, '두 분 다 수상해요.'),
      said(3, first!.id, '제가 경찰이라고 했잖아요.'),
      said(3, first!.id, '사실은 제가 의사예요.'),
    );
    assert.deepEqual(claimsBy(view, first!.id), ['경찰이라고 스스로 밝혔다(2일째)', '의사라고 스스로 밝혔다(3일째)']);
    assert.deepEqual(claimsBy(view, second!.id), []);
  });

  it('한 사람이 한 말을 날마다 나누어 누구에게 했는지와 함께 적고, 속마음은 넣지 않는다', () => {
    const view = viewWith(
      said(1, first!.id, '문이 열려 있었어요.', { inner: { aside: '내가 열었다', lie: '문은 내가 열었다', suspicion: {} } }),
      said(1, second!.id, '저는 못 봤어요.'),
      said(1, first!.id, '지원 씨는요?', { toId: HUMAN_ID }),
      said(1, first!.id, '저는 아니에요.', { kind: 'defense' }),
      said(2, first!.id, '어제 어디 계셨어요?', { toId: second!.id }),
    );
    assert.deepEqual(sayingsBy(view, first!.id), [
      {
        day: 1,
        sayings: [
          { seq: 0, to: '모두에게', text: '문이 열려 있었어요.' },
          { seq: 2, to: '나에게', text: '지원 씨는요?' },
          { seq: 3, to: '마지막 변론', text: '저는 아니에요.' },
        ],
      },
      { day: 2, sayings: [{ seq: 4, to: `${second!.name}에게`, text: '어제 어디 계셨어요?' }] },
    ]);
  });

  it('여는 중인 표는 다 열릴 때까지 적지 않고, 다 열리면 바로 적는다', async () => {
    const state = advanceTo(newGame({ humanName: '지원' }), 'nomination');
    const seen = await watch(state, against(first!.id, false), (snap) => snap.phase === 'night');
    const pages = (snap: Snapshot) => snap.view.players.flatMap((player) => votesBy(snap, player.id)).join('\n');
    const opening = (type: 'nominated' | 'judged') => seen.filter((snap) => snap.counting && snap.now?.type === type);
    assert.ok(opening('nominated').length > 0 && opening('judged').length > 0);
    for (const snap of opening('nominated')) assert.equal(pages(snap), '');
    for (const snap of opening('judged')) assert.doesNotMatch(pages(snap), /처형/);
    const opened = seen.find((snap) => !snap.counting && snap.now?.type === 'nominated')!;
    assert.match(pages(opened), new RegExp(`1일째 ${first!.name} 지목`));
    assert.match(pages(seen.at(-1)!), new RegExp(`1일째 ${first!.name} 지목, ${first!.name} 처형 반대`));
  });
});

describe('내가 읽는 내 비밀 이야기', () => {
  const stories = SECRETS.flatMap(({ truth, stake }) => [truth, stake]);

  it('어느 카드에도 너라고 부르는 말이 남지 않는다', () => {
    for (const text of stories) assert.doesNotMatch(toMe(text), /(?<![가-힣])[너네]/, text);
  });

  it('너라고 부르는 말만 바뀌고 다른 낱말은 그대로다', () => {
    const changed = new Set<string>();
    for (const text of stories) {
      const after = toMe(text).split(' ');
      text.split(' ').forEach((word, i, words) => {
        if (word === after[i]) return;
        // '네 명'이 '내 명'이 되지 않는지 볼 수 있게, '네'는 뒤에 오는 말까지 적는다
        changed.add(word === '네' ? `네 ${words[i + 1]}` : word);
      });
    }
    const you = ['너는', '너도', '너를', '너만', '너라는', '너에게', '너에게만', '네가'];
    const your = ['네 것은', '네 글씨가', '네 배에서', '네 지갑에는'];
    assert.deepEqual([...changed].sort(), [...you, ...your].sort());
    assert.equal(toMe('네가 너에게만 준 네 것은 너도 안다'), '내가 나에게만 준 내 것은 나도 안다');
    const others = '너무 추워서 건너편 네모난 창 너머로 그네와 동네를 보았다';
    assert.equal(toMe(others), others);
  });

  it('카드에 적힌 다른 사람의 이름은 건드리지 않는다', () => {
    const { truth } = myStory({ cardId: 'borrowed-wallet', otherId: 'x' }, () => '너만');
    assert.match(truth, /^나는 도착한 날 현관에서 너만의 지갑을 주웠다/);
  });
});

describe('지난밤의 발걸음', () => {
  const textOf = (event: EventBody) => {
    const view = viewWith({ ...event, day: 2 });
    return clueFrom(view.log[0]!, view)!.text;
  };
  const walked = (why: 'kill' | 'secret', leftTrace: boolean) =>
    textOf({ type: 'walked', playerId: HUMAN_ID, place: 'attic', why, leftTrace });

  it('의사가 막아 아무도 죽지 않았을 수 있으므로 해쳤다고 적지 않는다', () => {
    assert.match(walked('kill', false), /^사람을 해치러 나갔다가 /);
    const seen = textOf({ type: 'sighting', witnessId: first!.id, seenId: second!.id, place: 'attic', why: 'kill' });
    assert.match(seen, /사람을 해치러 나온 길이었다\.$/);
  });

  it('흔적은 아직 나오기 전이라, 남겼다고만 하고 나왔다고는 하지 않는다', () => {
    assert.match(walked('secret', true), /흔적을 남겼다/);
    assert.doesNotMatch(walked('secret', true), /나온 흔적/);
    assert.doesNotMatch(walked('secret', false), /흔적/);
  });

  it('본 사람이 그날 나갔으면 오가다, 나가지 않았으면 잠을 설치다 봤다고 적는다', () => {
    const walk = (playerId: PlayerId, day: number): EventBody & { day: number } => ({
      type: 'walked',
      day,
      playerId,
      place: 'attic',
      why: 'secret',
      leftTrace: false,
    });
    const seenAfter = (...walks: ReturnType<typeof walk>[]) => {
      const view = viewWith(...walks, { type: 'sighting', day: 2, witnessId: HUMAN_ID, seenId: first!.id, place: 'boiler' });
      return clueFrom(view.log.at(-1)!, view)!.text;
    };
    const whom = josa(first!.name, '을/를');
    assert.equal(seenAfter(), `잠을 설치다 새벽에 보일러실 쪽에서 ${whom} 봤다.`);
    assert.equal(seenAfter(walk(HUMAN_ID, 2)), `새벽에 오가다 보일러실 쪽에서 ${whom} 봤다.`);
    // 어제 나갔던 것이나 본 사람이 아닌 남이 나간 것은 상관없다
    assert.match(seenAfter(walk(HUMAN_ID, 1), walk(first!.id, 2)), /^잠을 설치다 /);
  });

  it('간밤에 내가 나갔는지는 아침이 되면 바로 알고, 밤이 끝나기 전에 미리 드러나지는 않는다', () => {
    let out = 0;
    for (let i = 0; i < 40; i += 1) {
      const start = newGame({ seed: `outing-${i}`, humanName: '지원', humanRole: 'citizen' });
      const state = advanceTo(advanceTo(start, 'night', against(HUMAN_ID, false)), 'discussion', against(HUMAN_ID, false));
      const walks = eventsOf(state, 'walked').filter((walk) => walk.playerId === HUMAN_ID);
      const at = (type: 'nightfall' | 'morning') =>
        sessionOf(state, undefined, eventsOf(state, type)[0]!.seq + 1).snapshot().outings;
      assert.deepEqual(at('nightfall'), walks.filter((walk) => walk.day === 1));
      assert.deepEqual(at('morning'), walks);
      out += walks.filter((walk) => walk.day === 2).length;
    }
    assert.ok(out > 10, `${out}`);
  });

  it('나가지 않은 밤은 나가지 않았다고 수첩에 적는다. 나간 밤, 일하러 간 밤, 죽은 뒤의 밤에는 적지 않는다', () => {
    const met = { home: 0, out: 0, worked: 0, gone: 0 };
    for (let i = 0; i < 80; i += 1) {
      const state = advanceTo(newGame({ seed: `home-${i}`, humanName: '지원' }), 'over', randomChooser(`home-${i}`));
      const view = viewFor(rewind(state, eventsOf(state, 'ended')[0]!.seq), { as: 'player', id: HUMAN_ID });
      const outings = eventsOf(state, 'walked').filter((walk) => walk.playerId === HUMAN_ID);
      const quiet = quietNights(view, outings).filter(({ heading }) => heading === '지난밤의 나');
      const death = eventsOf(state, 'died').find((event) => event.playerId === HUMAN_ID);
      for (const { day } of [...eventsOf(state, 'opening'), ...eventsOf(state, 'morning')]) {
        const gone = death && (day > death.day || (day === death.day && death.cause === 'murdered'));
        const busy = view.log.some(
          (event) =>
            (event.type === 'moved' || event.type === 'whisper') &&
            event.day === day - 1 &&
            event.playerId === HUMAN_ID &&
            event.targetId !== HUMAN_ID,
        );
        const kind = gone ? 'gone' : outings.some((walk) => walk.day === day) ? 'out' : busy ? 'worked' : 'home';
        met[kind] += 1;
        assert.equal(quiet.filter((clue) => clue.day === day).length, kind === 'home' ? 1 : 0, `${i} ${day}일째 ${kind}`);
      }
    }
    for (const [kind, count] of Object.entries(met)) assert.ok(count > 5, `${kind}: ${count}`);
  });

  it('주인을 해친 것이 동료면 마피아인 나에게만 알려 준다', () => {
    const met = { me: 0, partner: 0 };
    for (let i = 0; i < 40; i += 1) {
      for (const humanRole of ['mafia', 'citizen'] as const) {
        const state = newGame({ seed: `partner-${i}`, humanName: '지원', humanRole });
        const outings = eventsOf(state, 'walked').filter((walk) => walk.playerId === HUMAN_ID);
        const told = quietNights(viewFor(state, { as: 'player', id: HUMAN_ID }), outings).filter(
          ({ heading }) => heading === '지난밤의 동료',
        );
        const killer = eventsOf(state, 'walked').find((walk) => walk.why === 'kill')!.playerId;
        if (humanRole === 'citizen' || killer === HUMAN_ID) {
          assert.deepEqual(told, []);
          met.me += Number(humanRole === 'mafia');
          continue;
        }
        const name = state.players.find((player) => player.id === killer)!.name;
        assert.equal(told[0]?.text, `산장 주인을 해친 사람은 ${josa(name, '이었다/였다')}.`);
        met.partner += 1;
      }
    }
    assert.ok(met.me > 5 && met.partner > 5, JSON.stringify(met));
  });

  it('목격담이 막 드러난 때에도, 볼 수 있는 사람이면 누구에게나 맞는 까닭이 적힌다', () => {
    const ways = new Set<boolean>();
    for (let i = 0; i < 40; i += 1) {
      const state = newGame({ seed: `awake-${i}` });
      for (const sighting of eventsOf(state, 'sighting')) {
        const wentOut = eventsOf(state, 'walked').some((walk) => walk.playerId === sighting.witnessId);
        ways.add(wentOut);
        const shown = rewind(state, sighting.seq + 1);
        for (const view of [viewFor(shown, { as: 'player', id: sighting.witnessId }), viewFor(shown, { as: 'director' })]) {
          assert.equal(clueFrom(view.log.at(-1)!, view)!.text.startsWith('새벽에 오가다 '), wentOut, state.config.seed);
        }
      }
    }
    assert.equal(ways.size, 2);
  });
});

describe('화면을 읽어 주는 프로그램에 알리는 밤', () => {
  /** 밤이 되고 내 차례가 온 화면 */
  const night = (humanRole: Role, ai: number): Snapshot => {
    const state = advanceTo(newGame({ humanName: '지원', humanRole, ai }), 'night');
    const ask = pendingRequests(state).find((request) => request.playerId === HUMAN_ID) ?? null;
    return { ...sessionOf(state).snapshot(), ask };
  };

  it('낮에는 비워 둔다', () => {
    assert.equal(nightCall(sessionOf(newGame({ humanName: '지원' })).snapshot()), '');
  });

  it('몇째 밤인지 알리고, 내가 고를 차례면 무엇을 고르는지도 알린다', () => {
    assert.equal(nightCall(night('citizen', 6)), '1일째 밤.');
    assert.equal(nightCall({ ...night('police', 6), ask: null }), '1일째 밤.');
    assert.equal(nightCall(night('police', 6)), '1일째 밤. 오늘 밤, 누구를 조사할까요?');
    assert.equal(nightCall(night('doctor', 6)), '1일째 밤. 오늘 밤, 누구를 지킬까요?');
  });

  it('마피아에게는 누구를 찾아갈지 묻되, 모두 방문을 잠근 밤에는 해칠 사람을 고르라고 하지 않는다', () => {
    const call = (ai: number) => {
      const snap = night('mafia', ai);
      const partnerFirst = snap.ask ?? { kind: 'kill', playerId: HUMAN_ID, options: [], final: true };
      return nightCall({ ...snap, ask: partnerFirst });
    };
    assert.equal(call(6), '1일째 밤. 오늘 밤, 누구의 방을 찾아갈까요?');
    assert.equal(call(5), '1일째 밤. 열쇠가 생기면 누구부터 찾아갈까요?');
  });

  it('다 알고 보는 사람에게는 누가 무엇을 했는지 알리고, 모르는 채 보는 사람에게는 알리지 않는다', () => {
    const state = advanceTo(newGame({ seed: 'watch' }), 'night');
    const doctor = state.players.find((one) => one.role === 'doctor')!;
    const snap = { ...sessionOf(state).snapshot(), scene: 'night' as const };
    const now = { seq: 999, day: 1, to: [], type: 'moved', playerId: doctor.id, action: 'protect', targetId: doctor.id } as GameEvent;
    assert.equal(nightCall({ ...snap, now, seeAll: true }), `${josa(doctor.name, '이/가')} 자신을 지켰다.`);
    assert.equal(nightCall({ ...snap, now, seeAll: false }), '1일째 밤.');
  });

  it('아침에는 밤사이 있었던 일을 먼저 알린다', () => {
    const { view, ...snap } = sessionOf(newGame({ humanName: '지원' })).snapshot();
    const morning = (victimId: PlayerId | null, locked = false): string =>
      nightCall({ ...snap, view, scene: 'day', now: { seq: 0, day: 2, to: 'all', type: 'morning', victimId, locked } });
    const victim = view.players[0]!;
    assert.equal(morning(victim.id), `2일째 아침. 밤사이 ${josa(victim.name, '이/가')} 숨졌다.`);
    assert.equal(morning(null), '2일째 아침. 아무도 죽지 않았다.');
    assert.equal(morning(null, true), '2일째 아침. 여벌 열쇠 꾸러미가 사라졌다.');
  });
});
