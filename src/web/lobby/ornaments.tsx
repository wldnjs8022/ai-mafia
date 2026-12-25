// 첫 화면에 붙이는 작은 종이 조각. 색은 놓인 자리의 글자색을 따른다.

/** 함께 하기. 어깨를 맞댄 세 사람 */
export function Folks() {
  return (
    <svg viewBox="0 0 100 56" aria-hidden="true" fill="currentColor">
      <circle cx="20" cy="20" r="10.5" />
      <path d="M0 56v-5c0-9.5 8-16.5 19-16.5 4 0 7 1 10 2.7C25 41 23 45.5 23 51v5z" />
      <circle cx="80" cy="20" r="10.5" />
      <path d="M100 56v-5c0-9.5-8-16.5-19-16.5-4 0-7 1-10 2.7C75 41 77 45.5 77 51v5z" />
      <circle cx="50" cy="13" r="12.5" />
      <path d="M27.5 56v-5.5C27.5 38.5 37 30 50 30s22.5 8.5 22.5 20.5V56z" />
    </svg>
  );
}

/** 다 알고 구경하기. 펼친 책 */
export function OpenBook() {
  return (
    <svg viewBox="0 0 100 66" aria-hidden="true" fill="none" stroke="currentColor" strokeLinejoin="round">
      <path d="M50 11C40 3 25 2 12 5v46c13-2 28-1 38 7 10-8 25-9 38-7V5C75 2 60 3 50 11z" strokeWidth="5" />
      <path d="M50 11v46" strokeWidth="4" />
      <path d="M8 10 4 57c14-2 32-2 41 4 3 2 7 2 10 0 9-6 27-6 41-4l-4-47" strokeWidth="6" />
    </svg>
  );
}

/** 추리하며 구경하기. 돋보기 */
export function Magnifier() {
  return (
    <svg viewBox="0 0 100 76" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round">
      <circle cx="61" cy="30" r="24" strokeWidth="8" />
      <path d="M43 48 25 66" strokeWidth="13" />
      <path d="M48 25c2-6 6-9 12-10" strokeWidth="4" opacity="0.5" />
    </svg>
  );
}

/** 명판 단추 양쪽의 눈송이 */
export function Flake() {
  return (
    <svg className="flake" viewBox="-16 -16 32 32" aria-hidden="true">
      {[0, 60, 120].map((turn) => (
        <path
          key={turn}
          transform={`rotate(${turn})`}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          d="M0-14v28M-4-13l4 4 4-4M-4 13l4-4 4 4"
        />
      ))}
    </svg>
  );
}

/** 고른 열쇠표 곁에서 반짝이는 금종이 세 조각 */
export function Glints() {
  return (
    <svg className="glints" viewBox="0 0 110 110" aria-hidden="true">
      <path d="M71 9 91 3l9 44-14 3z" />
      <path d="M12 48 29 27l43 45-12 11z" />
      <path d="M2 103l5-21 46 13-2 9z" />
    </svg>
  );
}
