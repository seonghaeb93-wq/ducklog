// 파일을 고르고 내려받는 일. 여러 곳에서 같은 방법을 쓴다.

/** 파일 고르기 창을 연다. 누른 순간에 불러야 열린다. 창이 닫힐 때까지 돌려준 것을 붙들고 있어야 한다 */
export function pickFile(accept: string, done: (file: File) => void): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'file';
  if (accept) input.accept = accept;
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) done(file);
  };
  input.click();
  return input;
}

export function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
