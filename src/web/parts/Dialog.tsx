import { useLayoutEffect, useRef, type ReactNode } from 'react';
import '../styles/dialog.css';
import { useMore } from './more.ts';

interface DialogProps {
  title: string;
  children: ReactNode;
  /** 없으면 닫을 수 없는 창이다. 무엇이든 골라야 한다 */
  onClose?: () => void;
  wide?: boolean;
}

/** 판 위에 올려놓는 종이 한 장. 여는 동안 뒤는 만질 수 없다 */
export function Dialog({ title, children, onClose, wide = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const { end, more } = useMore();
  // 화면에서 떼어 내기 전에 닫아야 브라우저가 창을 연 단추로 초점을 돌려준다
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? 'wide' : ''}`}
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
      <div className="dialog-sheet">
        <header className="dialog-head">
          <h2>{title}</h2>
          {onClose && (
            <button type="button" className="dialog-close" onClick={onClose}>
              닫기
            </button>
          )}
        </header>
        <div className="dialog-body">
          {children}
          <p className={`dialog-more ${more ? 'on' : ''}`} aria-hidden="true">
            아래에 더 있어요
          </p>
          <span className="dialog-end" ref={end} />
        </div>
      </div>
    </dialog>
  );
}
