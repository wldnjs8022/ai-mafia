import { useState } from 'react';
import type { Speed } from '../pace.ts';
import { Dialog } from './Dialog.tsx';
import { Rules } from './Rules.tsx';

const SPEEDS: { id: Speed; name: string }[] = [
  { id: 'slow', name: '느리게' },
  { id: 'normal', name: '보통' },
  { id: 'fast', name: '빠르게' },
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
      <fieldset className="choice">
        <legend>말이 지나가는 속도</legend>
        <div className="choice-row">
          {SPEEDS.map(({ id, name }) => (
            <label key={id} className={speed === id ? 'on' : ''}>
              <input type="radio" name="speed" checked={speed === id} onChange={() => onSpeed(id)} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="dialog-note">다 읽었으면 종이를 누르거나 스페이스 키를 눌러 바로 넘길 수 있어요.</p>
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={() => setRules(true)}>
          규칙 보기
        </button>
        <button type="button" className="btn red" onClick={onLeave}>
          산장 나가기
        </button>
      </div>
      <p className="dialog-note">나가도 이 판은 남아 있어요. 처음 화면에서 이어 할 수 있습니다.</p>
    </Dialog>
  );
}
