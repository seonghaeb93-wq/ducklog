// 필기도구 고르기 창의 그림. 도구 모음의 다른 아이콘처럼 선으로 그리고 심이 위를 보게 세웠다.

/** 깎은 연필의 윤곽. 아래 끝은 지우개든 마감이든 둥글다 */
const BODY = 'M7 15L12 3L17 15V40.500Q17 43 14.500 43H9.500Q7 43 7 40.500Z';
/** 나무와 칠한 몸통의 물결 경계 */
const WOOD = 'M7 15q1.670 2 3.330 0q1.670 2 3.340 0q1.660 2 3.330 0';

export function WriterIcon({ kind }: { kind: string }) {
  return (
    <svg className="writer-icon" viewBox="0 0 24 46" width={24} height={46} fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {kind === 'plain' && (
        <>
          <circle cx={12} cy={3.200} r={0.900} fill="currentColor" />
          <path d="M12 4.500L16 14H8Z" />
          <path d="M8 14V38.500Q8 40.500 10 40.500H14Q16 40.500 16 38.500V14" />
          <path d="M8 21H16M16 18h2.800V31" />
          <path d="M10.500 40.500V43.500H13.500V40.500" />
        </>
      )}
      {kind === 'hb' && (
        <>
          <path d={BODY} />
          <path d={WOOD} />
          <path d="M12 3l1.600 3.800h-3.200Z" fill="currentColor" />
          <path d="M7 34.500H17M7 37.500H17" />
        </>
      )}
      {kind === 'soft' && (
        <>
          <path d={BODY} />
          <path d={WOOD} />
          {/* 4B는 심이 굵게 많이 드러난다 */}
          <path d="M12 3l3.300 7.900h-6.600Z" fill="currentColor" />
          <path d="M7 31H17V34.500H7Z" fill="currentColor" />
        </>
      )}
      {kind === 'color' && (
        <>
          <path d={BODY} />
          <path d={WOOD} />
          <path d="M12 3l2.900 7h-5.800Z" fill="#e8515a" stroke="#e8515a" />
          <path d="M10.330 17.500V43M13.670 17.500V43" strokeWidth={1.200} />
        </>
      )}
      {kind === 'water' && (
        <>
          <path d="M12 3C15.500 8 16 12 14.500 16H9.500C8 12 8.500 8 12 3Z" fill="currentColor" />
          <path d="M9.500 16V21H14.500V16" />
          <path d="M9.500 21L10.800 41Q12 43.500 13.200 41L14.500 21" />
        </>
      )}
      {kind === 'crayon' && (
        <>
          {/* 뭉툭한 심, 종이로 감싼 굵은 몸통, 물결 띠와 동그란 이름표 */}
          <path d="M8 14L10.200 6.500Q12 3 13.800 6.500L16 14Z" fill="#e8515a" stroke="#e8515a" />
          <path d="M5.500 14H18.500V40.500Q18.500 43 16 43H8Q5.500 43 5.500 40.500Z" fill="#e8515a" fillOpacity={0.18} />
          <path d="M5.500 18.500q2.170 2.400 4.330 0t4.340 0t4.330 0M5.500 37.500q2.170 2.400 4.330 0t4.340 0t4.330 0" />
          <ellipse cx={12} cy={28} rx={3.800} ry={5.200} fill="#e8515a" stroke="none" />
        </>
      )}
      {kind === 'fountain' && (
        <>
          <path d="M12 3C13.800 7.500 17.500 10 17 14.500L15 20H9L7 14.500C6.500 10 10.200 7.500 12 3Z" />
          <path d="M12 3.500V12" />
          <circle cx={12} cy={14} r={1.600} />
          <path d="M8.500 20V24.500H15.500V20" />
          <path d="M7 24.500H17V38.500Q17 43 12 43T7 38.500Z" />
          <path d="M7 29H17" />
        </>
      )}
    </svg>
  );
}
