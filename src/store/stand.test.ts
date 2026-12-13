import { describe, expect, it } from 'vitest';
import { BLANK, arrange, moveTo } from './stand';

describe('노트 칸', () => {
  it('줄 수만큼만 칸을 만든다', () => {
    expect(arrange([], ['a', 'b'])).toEqual(['a', 'b']);
    expect(arrange([], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c', BLANK]);
  });
  it('놓아 둔 자리를 지키고 새 노트는 빈 칸에 넣는다', () => {
    expect(arrange([BLANK, 'a', 'b'], ['a', 'b', 'c'])).toEqual(['c', 'a', 'b', BLANK]);
  });
  it('줄이 줄어 자리를 잃은 노트는 빈 칸으로 온다', () => {
    expect(arrange(['a', BLANK, BLANK, BLANK, 'b'], ['a', 'b'])).toEqual(['a', 'b']);
  });
  it('빈 칸으로 옮기거나 서로 바꾼다', () => {
    expect(moveTo(['a', 'b', 'c', BLANK], 'a', 3)).toEqual([BLANK, 'b', 'c', 'a']);
    expect(moveTo(['a', 'b'], 'b', 0)).toEqual(['b', 'a']);
  });
});
