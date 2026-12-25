// 로비에서 누가 연기할지를 정하는 셈. 화면은 여기서 돌려준 것만 그린다.

import type { Connection } from '../../llm/connections.ts';
import type { Engine } from '../setup.ts';

/** 고른 연결이 지금도 준비돼 있는지. 연습 모드(null)는 언제나 된다 */
function isUsable(engine: Engine, connections: readonly Connection[]): boolean {
  return (
    engine === null ||
    connections.some(
      (one) => one.id === engine.connection && one.ready && one.models.some((model) => model.id === engine.model),
    )
  );
}

export function engineOf(connection: Connection): Engine {
  const model = connection.models[0];
  return connection.ready && model ? { connection: connection.id, model: model.id } : null;
}

/**
 * 하던 판을 이을 AI. 같은 연결이면 로비에서 고른 모델로 잇는다. 막힌 모델을 바꾸라고 안내하는 창이 있다.
 * 연결이 다르면 하던 대로 둔다. 말없이 돈이 드는 쪽으로 넘어갈 수 있다
 */
export function engineToResume(saved: Engine, chosen: Engine): Engine {
  return saved && chosen?.connection === saved.connection ? chosen : saved;
}

/** 고른 것이 있고 아직 되면 그것, 아니면 준비된 첫 연결, 그것도 없으면 연습 모드 */
export function settleEngine(wanted: Engine | undefined, connections: readonly Connection[]): Engine {
  if (wanted !== undefined && isUsable(wanted, connections)) return wanted;
  for (const connection of connections) {
    const engine = engineOf(connection);
    if (engine) return engine;
  }
  return null;
}
