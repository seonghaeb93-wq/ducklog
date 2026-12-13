// 보낼 파일을 친구에게 건넨다. 안드로이드 앱은 공유 창을, 웹은 공유 창이나 내려받기를 쓴다.
import { download } from '../store/files';
import { isNative } from '../store/standalone';

interface Files {
  /** 문서/DUCKLOG에 파일로 저장하고 공유 창을 연다. 잘 됐으면 빈 글, 아니면 까닭 */
  share(name: string, text: string): string;
}

/** 건네는 창을 열었으면 어떻게 했는지 알릴 말을 돌려준다. 취소하거나 실패하면 던진다. */
export async function deliver(text: string, slot = 1): Promise<string> {
  // 권마다 파일을 따로 남긴다.
  const NAME = `DUCKLOG-교환일기${slot > 1 ? slot : ''}.json`;
  const native = isNative ? (window as unknown as { DuckFiles?: Files }).DuckFiles : undefined;
  if (native) {
    const problem = native.share(NAME, text);
    if (problem) throw new Error(problem);
    return '공유 창에서 카톡 등을 골라 보내세요. 파일은 문서/DUCKLOG에도 저장되어 있어요.';
  }
  const file = new File([text], NAME, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '교환일기' });
      return '공유했어요.';
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') throw new Error('보내기를 취소했어요. 장은 아직 고칠 수 있어요.');
      // 공유 창을 못 열면 내려받기로 넘어간다.
    }
  }
  download(NAME, file);
  return '교환일기 파일을 내려받습니다. 다운로드 폴더의 파일을 친구에게 보내 주세요.';
}
