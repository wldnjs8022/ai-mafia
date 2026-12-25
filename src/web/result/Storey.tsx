import type { ReactNode } from 'react';

interface StoreyProps {
  id: string;
  title: string;
  className: string;
  children: ReactNode;
}

/** 인형의 집 한 층. 위를 지나는 들보에 제목 명판이 걸려 있다 */
export function Storey({ id, title, className, children }: StoreyProps) {
  return (
    <section className={`storey ${className}`} aria-labelledby={id}>
      <h2 id={id} className="storey-sign">
        <span>{title}</span>
      </h2>
      <div className="storey-in">{children}</div>
    </section>
  );
}
