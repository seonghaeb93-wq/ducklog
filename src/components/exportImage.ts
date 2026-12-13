import { download } from '../store/files';
import { NIGHT_TEXT, TEXT_CSS } from '../text/html';
// 지금 펼친 장을 PNG 파일로 저장한다. 페이지의 SVG와 필기 캔버스를 겹쳐 그린다.
const SCALE = 2;

/** SVG를 그림으로 바꿀 때는 바깥 파일을 못 읽어 안에 담아야 한다 */
async function embed(copy: SVGSVGElement) {
  for (const image of copy.querySelectorAll('image')) {
    const href = image.getAttribute('href');
    if (!href || href.startsWith('data:')) continue;
    const blob = await (await fetch(href)).blob();
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    image.setAttribute('href', data);
  }
}

export async function loadSvg(svg: SVGSVGElement, width: number, height: number): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  await embed(copy);
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));
  copy.setAttribute('font-family', "system-ui, 'Noto Sans KR', sans-serif");
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('장을 그림으로 바꾸지 못했습니다.'));
    image.src = url;
  });
}

/** 글상자 층은 HTML이라 SVG 안에 담아 그린다 */
export function loadText(layer: HTMLElement, width: number, height: number): Promise<HTMLImageElement> {
  const [w, h] = [parseFloat(layer.style.width), parseFloat(layer.style.height)];
  const boxes = [...layer.querySelectorAll<HTMLElement>('.text-box')]
    .map((box) => {
      const content = new XMLSerializer().serializeToString(box.querySelector('.text-content')!);
      return `<div style="position:absolute;left:${box.style.left};top:${box.style.top};width:${box.offsetWidth + 1}px;text-align:left">${content}</div>`;
    })
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${w} ${h}"><foreignObject width="${w}" height="${h}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative"><style>${TEXT_CSS}${layer.closest('main.night') ? NIGHT_TEXT : ''}</style>${boxes}</div></foreignObject></svg>`;
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('글을 그림으로 바꾸지 못했습니다.'));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export async function saveImage(page: HTMLElement, paper: string, name: string, texture?: HTMLCanvasElement) {
  const [width, height] = [page.offsetWidth, page.offsetHeight];
  const canvas = document.createElement('canvas');
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  const context = canvas.getContext('2d')!;
  context.scale(SCALE, SCALE);
  const bounds = page.getBoundingClientRect();
  const ratio = width / bounds.width;
  // 닫힌 표지는 오른쪽 장만 있다.
  if (!page.classList.contains('closed')) {
    context.fillStyle = paper;
    context.fillRect(0, 0, width, height);
    if (texture) {
      context.fillStyle = context.createPattern(texture, 'repeat')!;
      context.fillRect(0, 0, width, height);
    }
  }

  for (const surface of page.querySelectorAll<HTMLElement>('.surface')) {
    const at = surface.getBoundingClientRect();
    const [x, y] = [(at.left - bounds.left) * ratio, (at.top - bounds.top) * ratio];
    const [w, h] = [at.width * ratio, at.height * ratio];
    for (const layer of surface.children) {
      if (layer instanceof SVGSVGElement && !layer.classList.contains('decor-selection')) {
        context.drawImage(await loadSvg(layer, w * SCALE, h * SCALE), x, y, w, h);
      } else if (layer instanceof HTMLCanvasElement && layer.width && layer.height) {
        context.drawImage(layer, x, y, w, h);
      } else if (layer.classList.contains('text-layer')) {
        context.drawImage(await loadText(layer as HTMLElement, w * SCALE, h * SCALE), x, y, w, h);
      }
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('그림 파일을 만들지 못했습니다.');
  download(`${name}.png`, blob);
}
