// 책의 몸통: 속지 뒤에 보이는 딱딱한 표지와 옆에 쌓인 종이. 덮은 책은 두께까지 보인다.
import { CoverFill } from '../covers';

const Board = ({ cover }: { cover: string }) => (
  <svg viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
    <CoverFill cover={cover} width={800} height={1000} />
  </svg>
);

/** 속지와 같은 모양을 조금씩 비켜 겹쳐, 모서리가 둥근 종이 묶음처럼 보이게 한다. depth는 두께(px), side는 -1이면 왼쪽 */
function edges(depth: number, side: -1 | 1) {
  // 한 장 한 장의 선이 눈에 보이는 굵기
  const sheets = Math.max(1, Math.round(depth / 2.5));
  const step = depth / sheets;
  return Array.from({ length: sheets }, (_, i) => {
    const out = (i + 1) * step;
    // 바깥 장일수록 위아래가 조금 짧아 둥글게 낮아진다.
    const shrink = -(i + 1) * 0.35;
    return `${side * (out - 1.1)}px 0 0 ${shrink}px var(--paper), ${side * out}px 0 0 ${shrink}px #a89f8c`;
  });
}

/** 표지가 속지보다 바깥으로 나온 폭(px). 어느 장을 펼쳐도 같아야 표지가 움직이지 않는다. */
export const RIM = 24;

/** before, after는 지나간 장과 남은 장의 두께(px) */
export function BookBody({ cover, closed, before, after }: { cover: string; closed: boolean; before: number; after: number }) {
  if (closed) {
    return (
      // 뒤표지, 속지, 앞표지의 두께를 차례로 쌓고, 책등이 왼쪽 끝을 감싼다.
      // 양장본처럼 속지는 두 표지보다 안쪽에 있다.
      <div className="closed-book" aria-hidden>
        <div className="board back">
          <Board cover={cover} />
        </div>
        <div className="block" />
        <div className="board lid">
          <Board cover={cover} />
        </div>
        <div className="spine">
          <Board cover={cover} />
        </div>
      </div>
    );
  }
  return (
    <>
      <div className="board open" style={{ left: -RIM, right: -RIM }} aria-hidden>
        <Board cover={cover} />
      </div>
      <div className="stack" style={{ boxShadow: [...edges(before, -1), ...edges(after, 1)].join(', ') }} aria-hidden />
    </>
  );
}
