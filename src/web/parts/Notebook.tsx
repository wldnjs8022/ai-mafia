// 수첩. 왼쪽에는 누가 무엇을 말하고 누구에게 표를 던졌는지, 오른쪽에는 어떤 단서가 나왔는지 모아 둔다.

import { useState } from 'react';
import type { PlayerId } from '../../core/types.ts';
import type { Snapshot } from '../session.ts';
import '../styles/notebook.css';
import { Clues } from './Clues.tsx';
import { Dialog } from './Dialog.tsx';
import { headcount } from './headcount.ts';
import { Person } from './Person.tsx';
import { Roll } from './Roll.tsx';

type Page = 'people' | 'clues';

const PAGES: { id: Page; name: string }[] = [
  { id: 'people', name: '사람들' },
  { id: 'clues', name: '단서' },
];

interface NotebookProps {
  snap: Snapshot;
  onMark: (id: PlayerId) => void;
  onClose: () => void;
}

export function Notebook({ snap, onMark, onClose }: NotebookProps) {
  // 넓은 화면에는 두 쪽이 다 펼쳐져 있다. 좁은 화면에서만 색인표로 한 쪽씩 넘긴다
  const [page, setPage] = useState<Page>('people');
  const { alive, mafia } = headcount(snap.view);
  return (
    <Dialog title="수첩" onClose={onClose} thing={`notebook at-${page}`}>
      <i className="book-ribbon" />
      <div className="book-pages">
        <Roll className="book-page people" label="사람들">
          <div className="book-top">
            <h3>사람들</h3>
            <p className="book-count">
              남은 {alive}명 중 마피아 {mafia}명
            </p>
          </div>
          {!snap.seeAll && (
            <p className="dialog-note">누구를 의심하는지는 나만 봐요. 끝나면 얼마나 맞혔는지 알려 드려요.</p>
          )}
          <ul>
            {snap.view.players.map((player) => (
              <Person key={player.id} player={player} snap={snap} onMark={onMark} />
            ))}
          </ul>
        </Roll>
        <Roll className="book-page clues" label="단서">
          <Clues snap={snap} />
        </Roll>
        <i className="book-rings" />
      </div>
      <div className="book-tabs" role="group" aria-label="수첩의 쪽">
        {PAGES.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={page === id} onClick={() => setPage(id)}>
            {name}
          </button>
        ))}
      </div>
    </Dialog>
  );
}
