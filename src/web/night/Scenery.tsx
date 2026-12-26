// 눈 내리는 산장의 바깥벽. 밤의 모든 장면이 이 벽 앞에서 벌어지고, 할 말과 할 일은 아래 종이판에 적힌다.

import type { MouseEvent, ReactNode } from 'react';
import type { PlayerId } from '../../core/types.ts';
import { useKeyboard } from '../day/useKeyboard.ts';
import { watchDepth } from '../parts/depth.ts';
import { Snowfall } from '../parts/Snowfall.tsx';
import { People, type Room } from './People.tsx';

interface SceneryProps {
  rooms: Room[];
  /** 창들을 무엇이라고 읽어 줄지 */
  label: string;
  onPick?: (id: PlayerId) => void;
  /** 아래 종이판 */
  children: ReactNode;
  /** 아무 데나 누르면 다음 장면으로. 내가 고를 차례면 비운다 */
  onNext?: () => void;
  paused: boolean;
  className?: string;
}

export function Scenery({ rooms, label, onPick, children, onNext, paused, className = '' }: SceneryProps) {
  const lifted = useKeyboard();
  const onPress = (event: MouseEvent) => {
    if ((event.target as Element).closest('button, input')) return;
    // 글을 긁어 두려고 끈 것이면 넘기지 않는다
    if (getSelection()?.toString()) return;
    onNext?.();
  };
  return (
    <main
      ref={watchDepth}
      className={`night-main ${className} ${paused ? 'still' : ''} ${lifted ? 'with-keyboard' : ''}`}
      style={lifted ?? undefined}
      onClick={onPress}
    >
      <div className="night-wall deep">
        <div className="night-house" />
        <Snowfall className="night-snow" flakes={54} />
        <div className="night-shade" />
        {/* 키보드는 스페이스로 넘긴다 */}
        {onNext && (
          <button type="button" className="night-next" tabIndex={-1} aria-label="다음으로 넘어가기" onClick={onNext} />
        )}
        <People rooms={rooms} label={label} onPick={onPick} />
      </div>
      {children}
    </main>
  );
}
