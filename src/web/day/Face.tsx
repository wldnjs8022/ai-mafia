import type { Emotion, PlayerId } from '../../core/types.ts';
import { portrait } from '../art/index.ts';

const cache = new Map<string, string>();

/** 기록에는 같은 얼굴이 수백 번 나온다. SVG를 그대로 심으면 무거워서 그림 한 장으로 바꿔 돌려쓴다 */
function faceUrl(id: PlayerId, emotion: Emotion): string {
  const key = `${id}/${emotion}`;
  const known = cache.get(key);
  if (known) return known;
  const svg = portrait(id, emotion, 'head').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}

export function Face({ id, emotion = 'calm' }: { id: PlayerId; emotion?: Emotion }) {
  return <img className="face-img" src={faceUrl(id, emotion)} alt="" draggable={false} />;
}
