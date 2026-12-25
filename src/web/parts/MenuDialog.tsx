import { useState } from 'react';
import type { Speed } from '../pace.ts';
import { Dialog } from './Dialog.tsx';
import './menu.css';
import { Rules } from './Rules.tsx';

/** marks는 빠르기를 나타내는 세모의 수 */
const SPEEDS: { id: Speed; name: string; marks: number }[] = [
  { id: 'slow', name: '느리게', marks: 1 },
  { id: 'normal', name: '보통', marks: 2 },
  { id: 'fast', name: '빠르게', marks: 3 },
];

interface MenuDialogProps {
  speed: Speed;
  onSpeed: (speed: Speed) => void;
  onLeave: () => void;
  onClose: () => void;
}

export function MenuDialog({ speed, onSpeed, onLeave, onClose }: MenuDialogProps) {
  const [rules, setRules] = useState(false);
  if (rules) {
    // key가 없으면 메뉴 창을 그대로 물려 써서, 누른 단추가 사라지며 초점을 잃는다
    return (
      <Dialog key="rules" title="규칙" onClose={onClose} wide>
        <Rules />
      </Dialog>
    );
  }
  return (
    <Dialog title="메뉴" onClose={onClose}>
      <div className="menu-sheet">
        <fieldset className="menu-speeds">
          <legend>말이 지나가는 속도</legend>
          <div className="menu-speeds-tray">
            {SPEEDS.map(({ id, name, marks }) => (
              <label key={id} className={speed === id ? 'on' : ''}>
                <input type="radio" name="speed" checked={speed === id} onChange={() => onSpeed(id)} />
                <span className="menu-speeds-marks" aria-hidden="true">
                  {Array.from({ length: marks }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
                {name}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="dialog-note">
          다 읽었으면 종이를 <span className="menu-keys">누르거나 스페이스 키를 </span>눌러 바로 넘길 수 있어요.
        </p>
        <div className="menu-doors">
          <button type="button" className="btn" onClick={() => setRules(true)}>
            규칙 보기
          </button>
          <button type="button" className="btn red" onClick={onLeave}>
            산장 나가기
          </button>
        </div>
        <p className="dialog-note">나가도 이 판은 남아 있어요. 처음 화면에서 이어 할 수 있어요.</p>
      </div>
    </Dialog>
  );
}
