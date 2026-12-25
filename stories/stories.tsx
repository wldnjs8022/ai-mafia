// 원하는 장면으로 바로 가서 멈춰 둔 화면. 화면을 고칠 때만 쓰고 배포판에는 들어가지 않는다.
//
//   npm run dev 뒤에 /stories/index.html?scene=vote&as=play
//
//   scene  아래 SCENES의 이름. 빼면 목록이 나온다
//   as     play(기본) | director | audience
//   n      등장인물 수 5 | 6(기본)
//   role   사람의 역할 mafia | police | doctor | citizen
//   seed   다른 판을 보고 싶을 때 아무 글자
//   at     개표 장면에서 몇 표까지 뒤집을지
//   live   있으면 멈추지 않고 연습 모드로 계속 굴러간다
//   click  장면이 나온 뒤에 이 글이 적힌 단추를 누른다. 쉼표로 여러 개 (click=수첩, click=메뉴,규칙 보기)
//   keyboard  전화기의 자판이 이만큼(px) 올라온 흉내
//   trouble  AI가 이 까닭으로 답하지 못했을 때의 창 limited | not_ready | unreachable | refused | bad_reply

import '../src/web/styles/base.css';
import { createRoot } from 'react-dom/client';
import { CAST } from '../src/content/index.ts';
import { claimAt, claimsIn } from '../src/core/claims.ts';
import { applyAnswers, createGame, pendingRequests } from '../src/core/game.ts';
import { isLockedNight } from '../src/core/rules.ts';
import { viewFor } from '../src/core/view.ts';
import { HUMAN_ID, type Answer, type EventOf, type GameEvent, type GameState, type PlayerId, type Request, type Role } from '../src/core/types.ts';
import { createScriptMind } from '../src/minds/script-mind.ts';
import type { Mind } from '../src/minds/mind.ts';
import type { Connection } from '../src/llm/connections.ts';
import { LlmError, type LlmTrouble } from '../src/llm/llm.ts';
import { measureZoom } from '../src/web/parts/zoom.ts';
import { Deal } from '../src/web/screens/Deal.tsx';
import { Lobby } from '../src/web/screens/Lobby.tsx';
import { Table } from '../src/web/screens/Table.tsx';
import { Session } from '../src/web/session.ts';

const params = new URLSearchParams(location.search);
const as = params.get('as') ?? 'play';
const live = params.has('live');

type Who = 'play' | 'director' | 'audience';

interface Scene {
  about: string;
  /** 이 사건을 보여 주는 중으로 멈춘다 */
  event?: (event: GameEvent, state: GameState) => boolean;
  /** 이 상태에서 답을 기다리는 중으로 멈춘다 */
  waiting?: (state: GameState, requests: Request[]) => boolean;
  /** 이 장면이 나올 수 있는 시점. 빼면 셋 다 */
  only?: Who[];
  role?: Role;
  size?: number;
  /** 대사를 바꿔 넣는다 */
  rewrite?: (event: EventOf<'said'>) => EventOf<'said'>;
  /** 나에게 묻기 시작하면 이 사람을 누른다 */
  press?: (state: GameState) => PlayerId | undefined;
}

const human = (state: GameState) => state.players.find((player) => player.human);
/** 스스로 정체를 밝혔고 아직 살아 있는 등장인물 */
const claimant = (state: GameState) =>
  claimsIn(state.log).find((claim) => state.players.some((one) => one.id === claim.playerId && one.alive && !one.human))?.playerId;
const asksMe = (requests: Request[], kind: Request['kind']) => requests.some((one) => one.kind === kind && one.playerId === HUMAN_ID);
const LONG =
  '아니, 제 말 좀 끝까지 들어 보세요. 어젯밤에 복도에서 들린 소리가 분명히 두 번이었고, 첫 번째 소리는 계단 쪽, 두 번째 소리는 욕실 앞이었단 말입니다. 그런데 방금 하신 말씀대로라면 소리는 한 번이어야 하잖아요. 둘 중 하나는 거짓말을 하고 있는 거고, 저는 적어도 제가 들은 것만큼은 정확하게 기억하고 있어요. 그러니까 지금 고개 돌리지 마시고 저를 똑바로 보면서 다시 한번 말씀해 주시겠어요?';

const SCENES: Record<string, Scene> = {
  opening: { about: '첫날 아침', event: (e) => e.type === 'opening' },
  trace: { about: '흔적이 드러남', event: (e) => e.type === 'trace' },
  walked: { only: ['play'], about: '나의 지난밤 (함께 하기)', event: (e) => e.type === 'walked' && e.playerId === HUMAN_ID },
  sighting: { only: ['play', 'director'], about: '내가 본 사람', event: (e) => e.type === 'sighting' && (as === 'director' || e.witnessId === HUMAN_ID) },
  checked: { only: ['play', 'director'], about: '경찰의 조사 결과', event: (e) => e.type === 'checked', role: 'police' },
  murdered: { about: '밤사이 죽은 사람', event: (e) => e.type === 'died' && e.cause === 'murdered' },
  morning: { about: '누가 죽었는지 알려지는 아침', event: (e) => e.type === 'morning' && e.victimId !== null },
  saved: { about: '의사가 살린 아침', event: (e) => e.type === 'morning' && e.victimId === null && !e.locked },
  keys: { about: '여섯 명 판의 둘째 날 아침, 열쇠가 사라짐', size: 6, event: (e) => e.type === 'morning' && e.locked },
  brink: { about: '오늘이 마지막일 수 있는 날', event: (e) => e.type === 'brink' },
  first: { about: '첫마디', event: (e) => e.type === 'said' },
  talk: { about: '토론, 둘째 날', event: (e) => e.type === 'said' && e.kind === 'talk' && e.day === 2 && e.toId !== null },
  lie: { about: '거짓말이 섞인 말', event: (e) => e.type === 'said' && e.kind === 'talk' && !!e.inner?.lie },
  long: {
    about: '가장 긴 말, 긴 속마음, 거짓말',
    event: (e) => e.type === 'said' && e.kind === 'talk' && e.day === 2 && e.playerId !== HUMAN_ID,
    rewrite: (e) => ({
      ...e,
      text: LONG,
      gesture: '떨리는 손을 감추며',
      inner: {
        suspicion: e.inner?.suspicion ?? {},
        aside: '이렇게까지 길게 말한 건 처음인데, 숨이 차서 목소리가 떨리는 걸 겁먹은 거로 보면 안 되는데. 제발 아무도 내 소매 끝에 묻은 걸 보지 마라.',
        lie: '소리는 한 번뿐이었고, 그 소리를 낸 사람은 본인이다. 욕실 앞에 서 있던 것도 본인이었다.',
      },
    }),
  },
  claimed: { about: '스스로 정체를 밝힘', event: (e, s) => e.type === 'said' && e.playerId !== HUMAN_ID && claimAt(s.log, e.seq) !== null },
  silent: { only: ['play'], about: '대답하지 않음', event: (e) => e.type === 'silent' },
  confessed: { about: '비밀 카드를 뒤집음', event: (e) => e.type === 'confessed' },
  asked: { only: ['play'], about: '누가 나에게 말을 걸어 내가 대답할 차례', waiting: (_s, r) => asksMe(r, 'speak') },
  thinking: { about: 'AI가 다음 말을 고르는 중', waiting: (s, r) => s.day === 2 && s.talk.said > 2 && r.some((one) => one.kind === 'speak' && one.playerId !== HUMAN_ID) },
  vote: { only: ['play'], about: '지목 투표', waiting: (_s, r) => asksMe(r, 'nominate') },
  'vote-claimed': { only: ['play'], about: '정체를 밝힌 사람을 지목하려고 고름', waiting: (s, r) => asksMe(r, 'nominate') && claimant(s) !== undefined, press: claimant },
  watching: { about: '구경하는데 AI들이 투표하는 중', waiting: (s) => s.phase === 'nomination' },
  counting: { about: '지목 개표', event: (e) => e.type === 'nominated' && e.nomineeId !== null },
  tie: { about: '지목 실패', event: (e) => e.type === 'nominated' && e.nomineeId === null },
  defend: { only: ['play'], about: '내가 마지막 변론', waiting: (_s, r) => asksMe(r, 'defend') },
  defending: { about: '남의 마지막 변론', event: (e) => e.type === 'said' && e.kind === 'defense' && e.playerId !== HUMAN_ID },
  verdict: { only: ['play'], about: '처형 찬반', waiting: (_s, r) => asksMe(r, 'judge') },
  judging: { about: '찬반 개표', event: (e) => e.type === 'judged' },
  executed: { about: '처형되고 정체가 드러남', event: (e) => e.type === 'died' && e.cause === 'executed' },
  dead: { only: ['play'], about: '내가 죽은 뒤의 낮', event: (e, s) => e.type === 'said' && e.kind === 'talk' && s.players.some((p) => p.human && p.death && p.death.day < e.day) },
  nightfall: { about: '밤이 됨', event: (e) => e.type === 'nightfall' },
  'night-kill': { only: ['play'], about: '동료의 귓속말을 듣고 고르기', role: 'mafia', waiting: (s, r) => asksMe(r, 'kill') && !isLockedNight(s) && (s.night?.whispers.length ?? 0) > 0 },
  'night-keys': { only: ['play'], about: '여섯 명 판의 첫날 밤, 열쇠를 훔치는 마피아', role: 'mafia', size: 6, waiting: (s, r) => asksMe(r, 'kill') && isLockedNight(s) && (s.night?.whispers.length ?? 0) > 0 },
  'night-locked': { about: '여섯 명 판의 첫날 밤, 모두 문을 잠금', size: 6, role: 'doctor', waiting: (s) => s.phase === 'night' && isLockedNight(s) },
  'night-alone': { only: ['play'], about: '혼자 남은 마피아', role: 'mafia', size: 5, waiting: (_s, r) => asksMe(r, 'kill') },
  'night-check': { only: ['play'], about: '경찰의 밤', role: 'police', waiting: (_s, r) => asksMe(r, 'check') },
  'night-protect': { only: ['play'], about: '의사의 밤', role: 'doctor', waiting: (_s, r) => asksMe(r, 'protect') },
  'night-sleep': { only: ['play'], about: '할 일 없는 밤', role: 'citizen', waiting: (s) => s.phase === 'night' && !!human(s)?.alive },
  'night-whisper': { only: ['director'], about: '귓속말을 엿듣기 (다 알고 구경)', event: (e) => e.type === 'whisper' },
  'night-moved': { only: ['director'], about: '경찰이나 의사가 움직임 (다 알고 구경)', event: (e) => e.type === 'moved' },
  ended: { about: '승패가 갈린 순간', event: (e) => e.type === 'ended' },
  fireside: { about: '난롯가 뒷이야기', event: (e, s) => e.type === 'said' && e.kind === 'epilogue' && s.log.filter((x) => x.type === 'said' && x.kind === 'epilogue' && x.seq <= e.seq).length === 3 },
  over: { about: '모두 끝난 뒤', waiting: (s) => s.phase === 'over' },
};

const script = createScriptMind();
const frozen: Mind = { decide: () => new Promise(() => {}) };
const trouble = params.get('trouble') as LlmTrouble | null;
const broken: Mind = {
  decide: () => Promise.reject(new LlmError(trouble ?? 'unreachable', 'Claude 계정의 사용량을 다 썼어요. 잠시 뒤에 다시 시도하거나 대본으로 이어 갈 수 있어요.')),
};

const LOBBIES: Record<string, string> = {
  lobby: '처음 화면',
  'lobby-alone': '처음 화면, AI 연결이 없을 때',
  'lobby-searching': '처음 화면, 연결을 찾는 중',
  'lobby-saved': '처음 화면, 하던 판이 있을 때',
  'lobby-ended': '처음 화면, 방금 끝난 판이 있을 때',
};

const CONNECTIONS: Connection[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    ready: true,
    note: '이 컴퓨터에 로그인해 둔 Claude 계정의 사용량으로 답해요.',
    command: null,
    models: [
      { id: 'opus', name: 'Opus 5.6', note: '가장 능청스러워요' },
      { id: 'sonnet', name: 'Sonnet 5.6', note: '연기도 빠르기도 고루 좋아요' },
      { id: 'haiku', name: 'Haiku 5.5', note: '가장 빨라요' },
    ],
    open: () => {
      throw new Error('장면 모음에서는 부르지 않는다');
    },
  },
  {
    id: 'api',
    name: 'Anthropic API',
    ready: false,
    note: 'API 키나 로그인이 필요해요.',
    command: 'ant auth login',
    models: [],
    open: () => {
      throw new Error('장면 모음에서는 부르지 않는다');
    },
  },
];

async function showLobby(name: string) {
  const kind = name.replace('lobby-', '');
  const found = kind === 'saved' || kind === 'ended' ? await findScene(SCENES[kind === 'saved' ? 'talk' : 'over']!) : null;
  const game = found && { ...found, seeAll: as === 'director', marks: [], engine: null };
  return (
    <Lobby
      connections={kind === 'searching' ? null : kind === 'alone' ? [] : CONNECTIONS}
      onSearchAgain={() => console.log('다시 찾기')}
      initial={{ cast: CAST.slice(0, 6).map((one) => one.id) }}
      saved={kind === 'saved' ? game : null}
      ended={kind === 'ended' ? game : null}
      onStart={(setup) => console.log('시작', setup)}
      onResume={() => console.log('이어 하기')}
    />
  );
}

/** 화면에 그 글이 적힌 단추가 나타나면 누른다 */
function clickInTurn(words: string[]): void {
  const [word, ...rest] = words;
  if (!word) return;
  const button = [...document.querySelectorAll('button')].find((one) => one.textContent?.includes(word) && !one.disabled);
  if (button) button.click();
  setTimeout(() => clickInTurn(button ? rest : words), 120);
}

/** 사람 몫의 답. 아무도 의심하지 않도록 무난하게 */
function myAnswer(request: Request, state: GameState, turn: number): Answer {
  const { playerId } = request;
  const others = state.players.filter((player) => player.alive && player.id !== playerId);
  switch (request.kind) {
    case 'speak':
    case 'defend':
    case 'epilogue': {
      const texts = ['저는 방에서 자고 있었어요. 믿어 주세요.', '', '그건 저도 궁금한데요. 먼저 말씀해 보시죠.'];
      return { kind: request.kind, playerId, utterance: { text: texts[turn % 3]!, gesture: '', emotion: 'calm', toId: others[turn % others.length]?.id ?? null, confess: turn % 4 === 3 } };
    }
    case 'nominate':
      return { kind: 'nominate', playerId, targetId: request.options[turn % request.options.length]!, line: '' };
    case 'judge':
      return { kind: 'judge', playerId, guilty: turn % 2 === 0, line: '' };
    case 'kill':
      return { kind: 'kill', playerId, targetId: request.options[0]!, text: '오늘은 이 사람으로 하죠.' };
    case 'check':
    case 'protect':
      return { kind: request.kind, playerId, targetId: request.options[turn % request.options.length]! };
  }
}

async function findScene(scene: Scene): Promise<{ state: GameState; seen: number }> {
  const size = Number(params.get('n') ?? scene.size ?? 6);
  const signal = new AbortController().signal;
  for (let game = 0; game < 400; game += 1) {
    const seed = `${params.get('seed') ?? ''}${game}`;
    const cast = [...CAST.slice(game % 3), ...CAST].map((one) => one.id).filter((id, i, all) => all.indexOf(id) === i).slice(0, as === 'play' && scene.size ? scene.size - 1 : size);
    const role = (params.get('role') as Role | null) ?? scene.role;
    let state: GameState;
    try {
      state = createGame({ seed, cast, talk: 'normal', humanName: as === 'play' ? '지원' : null, ...(as === 'play' && role && { humanRole: role }) });
    } catch (error) {
      throw new Error(`판을 차릴 수 없다: ${String(error)}`);
    }
    let checkedUpTo = 0;
    for (let turn = 0; turn < 300; turn += 1) {
      const found = scene.event && state.log.slice(checkedUpTo).find((event) => scene.event!(event, state));
      if (found) return { state, seen: found.seq };
      checkedUpTo = state.log.length;
      const requests = pendingRequests(state);
      if (scene.waiting?.(state, requests)) return { state, seen: state.log.length };
      if (state.phase === 'over') break;
      const now = state;
      const answers = await Promise.all(
        requests.map((request) =>
          request.playerId === HUMAN_ID
            ? myAnswer(request, now, turn + game)
            : script.decide(request, viewFor(now, { as: 'player', id: request.playerId }), signal),
        ),
      );
      state = applyAnswers(state, answers);
    }
  }
  throw new Error('400판을 돌려도 이런 장면이 나오지 않았다');
}

function Index() {
  return (
    <main style={{ background: '#FBFAF5', padding: 28, minHeight: '100%' }}>
      <h1 style={{ fontWeight: 700 }}>장면 모음</h1>
      <ul>
        {Object.entries(LOBBIES).map(([name, about]) => (
          <li key={name}>
            <b>{name}</b> <a href={`?scene=${name}`}>{about}</a>
          </li>
        ))}
        {Object.entries<Scene>({ deal: { about: '카드 받기', only: ['play', 'director'] }, ...SCENES }).map(([name, { about, only }]) => (
          <li key={name}>
            <b>{name}</b> {about}:{' '}
            {(only ?? ['play', 'director', 'audience']).map((who) => (
              <a key={who} href={`?scene=${name}&as=${who}`} style={{ marginRight: 12 }}>
                {who}
              </a>
            ))}
          </li>
        ))}
      </ul>
    </main>
  );
}

/** keyboard=300 이면 전화기 자판이 그만큼 올라온 것처럼 군다 */
function raiseKeyboard(high: number) {
  const seen = Object.assign(new EventTarget(), { scale: 1, offsetTop: 0, height: window.innerHeight - high });
  Object.defineProperty(window, 'visualViewport', { value: seen });
}

async function show() {
  const root = createRoot(document.getElementById('root')!);
  const name = params.get('scene');
  if (params.has('keyboard')) raiseKeyboard(Number(params.get('keyboard')));
  measureZoom();
  if (!name) return root.render(<Index />);
  clickInTurn((params.get('click') ?? '').split(',').filter(Boolean));
  if (LOBBIES[name]) return root.render(await showLobby(name));
  if (name === 'deal') {
    const { state } = await findScene({ about: '', waiting: () => true });
    const view = viewFor(state, as === 'play' ? { as: 'player', id: HUMAN_ID } : { as: 'director' });
    return root.render(<Deal view={view} onDone={() => console.log('자리에 앉기')} />);
  }
  const scene = SCENES[name];
  if (!scene) throw new Error(`모르는 장면: ${name}`);
  const { state, seen } = await findScene(scene);
  if (scene.rewrite) state.log = state.log.map((event) => (event.seq === seen && event.type === 'said' ? scene.rewrite!(event) : event));

  const mind = trouble ? broken : live ? script : frozen;
  const session = new Session({
    state,
    seen,
    seeAll: as === 'director',
    speed: 'normal',
    scripted: false,
    mindOf: () => mind,
    standIn: script,
  });
  if (!live) {
    const at = Number(params.get('at') ?? 99);
    const freeze = () => {
      const { now, revealed } = session.snapshot();
      const total = now?.type === 'nominated' ? now.ballots.length : now?.type === 'judged' ? now.judgements.length : 0;
      if (now?.seq === seen && revealed >= Math.min(at, total)) session.setPaused(true);
    };
    if (scene.event) session.subscribe(() => !session.snapshot().paused && freeze());
  }
  Object.assign(window, { session });
  root.render(<Table session={session} onLeave={() => console.log('나가기')} />);
  void session.start();

  const pressed = state.players.findIndex((player) => player.id === scene.press?.(state));
  if (pressed < 0) return;
  // 물음이 화면에 그려진 뒤에 눌러야 고른 것이 된다. 화면이 막 열렸을 때의 누름은 버려지므로 고를 때까지 누른다
  const press = () => {
    const seat = document.querySelectorAll<HTMLButtonElement>('.seat')[pressed];
    if (seat?.ariaPressed === 'true') return;
    if (seat?.ariaPressed) seat.click();
    requestAnimationFrame(press);
  };
  press();
}

show().catch((error: unknown) => {
  document.body.textContent = String(error);
  console.error(error);
});
