import { NO_NAME } from '../core/game.ts';
import { NAMELESS } from '../core/narrate.ts';
import type { GameView } from '../core/types.ts';
import { LlmError, type Llm } from '../llm/llm.ts';
import type { Mind } from './mind.ts';
import { buildPrompt } from './prompts.ts';
import { readReply } from './replies.ts';

function withRealNames(view: GameView): GameView {
  const players = view.players.map((one) => (one.name === NO_NAME ? { ...one, name: NAMELESS } : one));
  return { ...view, players };
}

/** AI가 연기하는 머리. 답이 어긋나거나 거절하면 한 번만 더 묻는다 */
export function createLlmMind(llm: Llm): Mind {
  return {
    async decide(request, seen, signal) {
      const view = withRealNames(seen);
      const prompt = buildPrompt(request, view);
      const ask = async () => readReply(request, view, await llm.ask(prompt, signal));
      try {
        return await ask();
      } catch (error) {
        const again = error instanceof LlmError && (error.code === 'bad_reply' || error.code === 'refused');
        if (!again || signal.aborted) throw error;
        return ask();
      }
    },
  };
}
