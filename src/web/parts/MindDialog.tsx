import { Dialog } from './Dialog.tsx';
import './menu.css';

interface MindDialogProps {
  onOpen: () => void;
  onClose: () => void;
}

/** 추리하며 구경하던 사람이 속마음 보기를 처음 켤 때 묻는다. 한 번 보면 그 판의 추리는 끝난다 */
export function MindDialog({ onOpen, onClose }: MindDialogProps) {
  return (
    <Dialog title="속마음 보기" onClose={onClose}>
      <div className="menu-sheet">
        <p>
          모두의 정체와 속마음이 보여요.
          <br />이 판은 더 추리할 수 없어요.
        </p>
        <div className="menu-doors">
          <button type="button" className="btn" onClick={onClose}>
            계속 추리하기
          </button>
          <button type="button" className="btn red" onClick={onOpen}>
            그래도 보기
          </button>
        </div>
      </div>
    </Dialog>
  );
}
