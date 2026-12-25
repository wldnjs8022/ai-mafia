import { useEffect, useRef, useState } from 'react';
import type { GameView } from '../../core/types.ts';
import { copyText } from '../lobby/copy.ts';
import { Dialog } from '../parts/Dialog.tsx';
import { transcriptOf } from './transcript.ts';

export function CopyScript({ view }: { view: GameView }) {
  const [copied, setCopied] = useState(false);
  /** 클립보드가 막혀 있을 때 직접 복사할 글 */
  const [blocked, setBlocked] = useState<string | null>(null);

  const field = useRef<HTMLTextAreaElement>(null);
  // 창이 열리면서 닫기 단추로 초점이 가므로 그다음에 고른다
  useEffect(() => {
    if (blocked === null) return;
    const id = requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.select();
    });
    return () => cancelAnimationFrame(id);
  }, [blocked]);

  const copy = async () => {
    const text = transcriptOf(view);
    const done = await copyText(text);
    setCopied(done);
    if (!done) setBlocked(text);
  };

  return (
    <>
      <button type="button" className="btn" onClick={() => void copy()}>
        <span aria-live="polite">{copied ? '기록을 복사했어요' : '이 판 기록 복사하기'}</span>
      </button>
      {blocked !== null && (
        <Dialog title="기록" onClose={() => setBlocked(null)} wide>
          <p>복사가 막혀 있어요. 글을 모두 골라 두었으니 복사 단축키를 눌러 주세요.</p>
          <textarea
            className="script-text"
            aria-label="처음부터 끝까지의 기록"
            readOnly
            ref={field}
            value={blocked}
          />
        </Dialog>
      )}
    </>
  );
}
