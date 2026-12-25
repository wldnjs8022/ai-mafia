import type { TroubleChoice } from '../../core/runner.ts';
import type { LlmTrouble } from '../../llm/llm.ts';
import type { Trouble } from '../session.ts';
import { Dialog } from './Dialog.tsx';

const TITLES: Record<LlmTrouble, string> = {
  not_ready: '지금은 AI를 쓸 수 없어요',
  limited: '지금은 Claude에게 더 물을 수 없어요',
  unreachable: 'AI의 답을 받지 못했어요',
  refused: 'AI가 답하지 않았어요',
  bad_reply: 'AI의 답을 알아듣지 못했어요',
  cancelled: 'AI가 답을 멈췄어요',
};

interface TroubleDialogProps {
  trouble: Trouble;
  onChoose: (choice: TroubleChoice) => void;
  onLeave: () => void;
}

export function TroubleDialog({ trouble, onChoose, onLeave }: TroubleDialogProps) {
  return (
    <Dialog title={TITLES[trouble.code]}>
      <p>{trouble.message}</p>
      <p className="dialog-note">
        판은 그대로 멈춰 있어요. 대본으로 이어 가면 남은 이야기는 AI 대신 미리 써 둔 대사로 진행됩니다.
      </p>
      <div className="dialog-actions">
        <button type="button" className="btn red" onClick={() => onChoose('retry')}>
          다시 시도하기
        </button>
        <button type="button" className="btn" onClick={() => onChoose('script')}>
          대본으로 이어 가기
        </button>
        <button type="button" className="btn" onClick={onLeave}>
          나갔다가 나중에 잇기
        </button>
      </div>
    </Dialog>
  );
}
