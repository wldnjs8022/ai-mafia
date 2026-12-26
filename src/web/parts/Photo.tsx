import { Pic } from './Pic.tsx';

/** 칸에 맞춰 위아래를 잘라 보여 주는 사진. 크롬은 object-fit으로 자른 그림을 거칠게 줄이므로, 그림은 통째로 그리고 둘레 칸이 자른다 */
export function Photo({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`photo ${className}`}>
      <Pic name={name} />
    </span>
  );
}
