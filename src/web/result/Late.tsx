import { pictureUrl } from '../art/pictures.ts';

interface LatePicProps {
  /** art/names.ts가 돌려준 이름 */
  name: string;
  className?: string;
}

/** 굴려 내려와야 보이는 그림. 가까워졌을 때 받는다 */
export function LatePic({ name, className = '' }: LatePicProps) {
  return (
    <img className={`pic ${className}`} src={pictureUrl(name)} alt="" loading="lazy" decoding="async" draggable={false} />
  );
}

/** 늦게 받는 카드 한 장. 모양은 parts/Card.tsx의 카드와 같다 */
export function LateCard({ name, className = '' }: LatePicProps) {
  return (
    <span className={`card ${className}`}>
      <span className="card-face">
        <LatePic name={name} />
      </span>
    </span>
  );
}
