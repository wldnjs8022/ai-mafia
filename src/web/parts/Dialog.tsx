import { useLayoutEffect, useRef, type ReactNode } from 'react';
import '../styles/dialog.css';
import '../styles/grained.css';
import { Roll } from './Roll.tsx';

interface DialogProps {
  title: string;
  children: ReactNode;
  /** 없으면 닫을 수 없는 창이다. 무엇이든 골라야 한다 */
  onClose?: () => void;
  wide?: boolean;
  /** 명판에 대신 적을 짧은 말. 제목이 길면 이렇게 하고 제목은 종이 위에 따로 크게 적는다 */
  sign?: string;
  /** 종이 한 장 말고 다른 물건을 펼칠 때 그 물건의 이름. 굴러가는 칸은 그 안에서 스스로 만든다 */
  thing?: string;
}

/** 어두워진 무대 위에 올려놓는 물건 하나. 보통은 종이 한 장이다. 펼쳐 둔 동안 뒤는 만질 수 없다 */
export function Dialog({ title, children, onClose, wide = false, sign, thing }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // 화면에서 떼어 내기 전에 닫아야 브라우저가 창을 연 단추로 초점을 돌려준다
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      // Esc를 거듭 누르면 막아도 브라우저가 닫아 버린다. 아직 걷지 않은 창이면 다시 편다
      onClose={() => {
        if (ref.current?.isConnected) ref.current.showModal();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose?.();
      }}
    >
      <div className={`dialog-sheet ${thing ?? 'panel grained'} ${wide ? 'wide' : ''}`}>
        <header className="dialog-head">
          {sign ? <p className="plaque">{sign}</p> : <h2 className="plaque">{title}</h2>}
          {onClose && (
            <button type="button" className="btn dialog-close" onClick={onClose}>
              닫기
            </button>
          )}
        </header>
        {thing ? children : <Roll label={wide ? title : undefined}>{children}</Roll>}
      </div>
    </dialog>
  );
}
