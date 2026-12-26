// 산장 벽에 난 창 하나. 덧창 두 짝이 바깥으로 열리고 그 안에 불 켜진 방이 있다.

import { useState } from 'react';
import type { Emotion, PlayerId } from '../../core/types.ts';
import { personArt, sleepArt } from '../art/names.ts';
import { Puppet } from '../day/Puppet.tsx';
import { Pic } from '../parts/Pic.tsx';
import './window.css';

/** 덧창이 닫혔다, 깨어서 내다본다, 덧창이 열린 채 잔다, 죽어서 비었다 */
export type RoomState = 'shut' | 'awake' | 'asleep' | 'empty';

interface WindowProps {
  id: PlayerId;
  state: RoomState;
  /** 내다보는 사람의 얼굴 */
  feeling?: Emotion;
}

export function Window({ id, state, feeling = 'calm' }: WindowProps) {
  // 덧창이 다 닫힐 때까지는 방금 본 방 안이 그대로 보인다
  const [inside, setInside] = useState<RoomState>('asleep');
  if (state !== 'shut' && state !== inside) setInside(state);
  return (
    <span className={`night-window ${state}`} aria-hidden="true">
      <span className="window-halo" />
      <span className="window-room">
        {inside === 'awake' ? (
          <>
            <Pic name="bg/room" className="window-den" />
            <span className="window-person">
              <Puppet name={personArt(id, feeling)} />
            </span>
          </>
        ) : (
          state !== 'empty' && <Pic name={sleepArt(id)} className="window-bed" />
        )}
      </span>
      <span className="window-frame">
        <i />
      </span>
      <Leaf side="left" />
      <Leaf side="right" />
      <span className="window-leak" />
      {state === 'empty' ? (
        <span className="window-ribbon" />
      ) : (
        <span className="window-zz">
          <i>z</i>
          <i>z</i>
        </span>
      )}
    </span>
  );
}

function Leaf({ side }: { side: 'left' | 'right' }) {
  return (
    <span className={`night-leaf ${side}`}>
      <i className="leaf-out" />
      <i className="leaf-in" />
      <i className="leaf-edge" />
    </span>
  );
}
