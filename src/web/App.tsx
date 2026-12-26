import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { boardArt, dealArt } from './art/names.ts';
import { preload } from './art/pictures.ts';
import { createGame } from '../core/game.ts';
import { viewFor } from '../core/view.ts';
import { HUMAN_ID } from '../core/types.ts';
import { findConnections, type Connection } from '../llm/connections.ts';
import { LlmError, type Llm } from '../llm/llm.ts';
import { createLlmMind } from '../minds/llm-mind.ts';
import { createScriptMind } from '../minds/script-mind.ts';
import { endedGame } from './lobby/ended.ts';
import { Deal } from './screens/Deal.tsx';
import { Lobby } from './screens/Lobby.tsx';
import { Table } from './screens/Table.tsx';
import { Session } from './session.ts';
import { configFrom, type Engine, type Setup } from './setup.ts';
import { loadGame, loadSetup, loadSpeed, saveGame, saveSetup, watchGame, type SavedGame } from './storage.ts';

type Place =
  /** ended는 방금 나온 끝난 판. 창이 열려 있는 동안만 들고 있다가 다른 판을 시작하면 잊는다 */
  | { at: 'lobby'; ended: SavedGame | null }
  /** 카드를 받아 보는 중. 아직 판은 굴러가지 않는다 */
  | { at: 'deal'; session: Session }
  | { at: 'table'; session: Session };

const standIn = createScriptMind();

/** 하던 판이 쓰던 연결을 찾지 못했을 때. 말없이 대본으로 바꾸지 않고 어떻게 할지 묻게 된다 */
const lost: Llm = {
  ask: async () => {
    throw new LlmError('unreachable', '이 판을 연기하던 AI를 찾지 못했어요. 처음 화면으로 나가면 연결을 다시 확인할 수 있어요.');
  },
};

function openSession(game: SavedGame, connections: readonly Connection[]): Session {
  const { engine } = game;
  const connection = connections.find((one) => one.id === engine?.connection);
  const mind = engine ? createLlmMind(connection?.open(engine.model) ?? lost) : standIn;
  return new Session({
    ...game,
    speed: loadSpeed(),
    scripted: engine === null,
    mindOf: () => mind,
    standIn,
    onSave: ({ scripted, ...now }) => saveGame({ ...now, engine: scripted ? null : engine }),
  });
}

export function App() {
  /** null이면 아직 찾는 중 */
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const [place, setPlace] = useState<Place>({ at: 'lobby', ended: null });
  const searching = useRef<Promise<Connection[]>>(Promise.resolve([]));
  const [, crash] = useState<never>();

  const search = () => {
    setConnections(null);
    const found = findConnections();
    searching.current = found;
    void found.then((list) => {
      if (searching.current === found) setConnections(list);
    });
  };
  useEffect(search, []);
  // 처음 화면을 굴려 놓은 만큼 다음 화면도 굴러간 채로 열리지 않게 한다
  useLayoutEffect(() => {
    // 요즘 브라우저의 scrollTo는 Promise를 돌려준다. 그대로 넘기면 React가 정리 함수로 여긴다
    window.scrollTo(0, 0);
  }, [place.at]);

  // 다음 화면에 쓸 그림을 지금 화면을 보는 동안 받아 둔다
  useEffect(() => {
    const tall = matchMedia('(max-aspect-ratio: 1/1)').matches;
    if (place.at === 'lobby') {
      // 추리하며 구경하는 판은 카드를 받지 않고 곧장 첫 소식으로 간다
      const names = ['ui/drape', 'bg/lounge', 'bg/front', 'event/opening', ...dealArt(tall)];
      // 처음 화면의 그림이 먼저 줄을 서게 한 박자 늦게 청한다
      const id = setTimeout(() => preload(names), 300);
      return () => clearTimeout(id);
    }
    const { players, log } = place.session.state;
    const traces = log.flatMap((event) => (event.type === 'trace' ? [event.place] : []));
    preload(boardArt(players.map((player) => player.id), traces, tall));
  }, [place]);

  const sitDown = (session: Session) => {
    setPlace({ at: 'table', session });
    // 판을 굴리다 난 탈도 화면을 그리다 난 것처럼 Mishap이 받게 한다. 그러지 않으면 말없이 멈춰 선다
    session.start().catch((error: unknown) =>
      crash(() => {
        throw error;
      }),
    );
  };

  const begin = (setup: Setup, keep: Engine | undefined) => {
    // AI를 찾기 전에 연습 모드로 들어간 것은 그것을 고른 것이 아니다
    saveSetup({ ...setup, engine: keep });
    const state = createGame(configFrom(setup));
    const session = openSession(
      { state, seen: 0, seeAll: setup.mode === 'director', marks: [], engine: setup.engine },
      connections ?? [],
    );
    if (setup.mode === 'audience') sitDown(session);
    else setPlace({ at: 'deal', session });
  };

  // 연습 모드로 하던 판은 연결을 찾기 전에도 이어 할 수 있다. AI가 있어야 하는 판은 찾을 때까지 단추가 꺼져 있다
  const resume = (game: SavedGame) => sitDown(openSession(game, connections ?? []));

  const leave = (session: Session) => {
    session.stop();
    setPlace({ at: 'lobby', ended: endedGame(session) });
  };

  // 다른 창에서 판이 나아갔다. 여기 남은 옛 판이 덮어쓰기 전에 처음 화면으로 나가 새로 읽는다. 다 끝난 결과를 읽는 창은 저장할 것이 없으니 둔다
  useEffect(() =>
    watchGame(() => {
      if (place.at === 'lobby') setPlace({ ...place });
      else if (place.at === 'table' && !place.session.snapshot().over) leave(place.session);
    }),
  );

  switch (place.at) {
    case 'lobby':
      return (
        <Lobby
          connections={connections}
          onSearchAgain={search}
          initial={loadSetup()}
          saved={loadGame()}
          ended={place.ended}
          onStart={begin}
          onResume={resume}
        />
      );
    case 'deal': {
      const { state } = place.session;
      const playing = state.config.humanName !== null;
      const view = viewFor(state, playing ? { as: 'player', id: HUMAN_ID } : { as: 'director' });
      return <Deal view={view} onDone={() => sitDown(place.session)} />;
    }
    case 'table':
      return <Table session={place.session} onLeave={() => leave(place.session)} />;
  }
}
