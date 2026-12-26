// 내가 할 일이 없는 밤. 산장 어딘가에서 누군가 움직이지만 누구인지는 알 수 없다.

import { isLockedNight } from '../../core/rules.ts';
import type { GameView } from '../../core/types.ts';
import type { Snapshot } from '../session.ts';
import type { Room } from './People.tsx';
import { Scenery } from './Scenery.tsx';
import { Sheet, Words } from './Sheet.tsx';
import { recapOf, useMurmur } from './tonight.ts';

/** 모두 덧창을 닫은 벽. 누가 깨어 있는지 드러나지 않게 산 사람의 창은 다 똑같다 */
export function shutRooms(view: GameView): Room[] {
  return view.players.map(({ id, name, alive }) => ({
    id,
    name: id === view.meId ? '나' : name,
    state: alive ? 'shut' : 'empty',
    tips: [],
  }));
}

interface AsleepProps {
  snap: Snapshot;
  onNext: () => void;
  onNotebook: () => void;
}

export function Asleep({ snap, onNext, onNotebook }: AsleepProps) {
  return (
    <Scenery className="resting" rooms={shutRooms(snap.view)} label="산장의 방" paused={snap.paused} onNext={onNext}>
      <AsleepSheet snap={snap} onNotebook={onNotebook} />
    </Scenery>
  );
}

interface AsleepSheetProps {
  snap: Snapshot;
  /** 밤새 할 일이 없는 사람에게만 준다. 고르기 전에 잠깐 지나가는 화면이면 비운다 */
  onNotebook?: () => void;
}

export function AsleepSheet({ snap, onNotebook }: AsleepSheetProps) {
  const { view, paused } = snap;
  const murmur = useMurmur(view.day, paused);
  const recap = recapOf(view);
  const me = view.players.find((player) => player.id === view.meId);
  const dead = view.players.some((player) => player.human && !player.alive);
  return (
    <Sheet className="alone" role={me?.alive ? me.role : null}>
      <div className="night-talk">
        <Words of={murmur}>
          <h2>{isLockedNight(view) ? '모두 문을 잠근 밤' : '모두 잠든 밤'}</h2>
          <p className="night-murmur" key={murmur}>
            {murmur}
          </p>
          {recap && <p className="night-brief">{recap}</p>}
          {dead && snap.canSeeAll && !snap.seeAll && (
            <p className="night-brief">위에서 속마음 보기를 켜면 누가 깨어 있는지 볼 수 있어요.</p>
          )}
        </Words>
      </div>
      {onNotebook && (
        <button type="button" className="btn" onClick={onNotebook}>
          수첩 펼치기
        </button>
      )}
    </Sheet>
  );
}
