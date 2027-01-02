'use client';

const spriteCache = new Map<string, Promise<HTMLCanvasElement>>();
const imgCache = new Map<string, Promise<HTMLImageElement>>();

export function loadGameImage(url: string): Promise<HTMLImageElement> {
  const cached = imgCache.get(url);
  if (cached) return cached;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
  imgCache.set(url, p);
  return p;
}

/**
 * Configures a canvas for razor-sharp HiDPI (minimum 2x internal resolution)
 * so text, mascots, props, and backgrounds stay crisp even in large Theater Mode.
 */
export function prepareHiDpiCanvas(
  canvas: HTMLCanvasElement | null,
  logicalW: number,
  logicalH: number
): CanvasRenderingContext2D | null {
  if (!canvas) return null;
  const dpr = Math.max(2, Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 2 : 2, 3));
  const targetW = Math.round(logicalW * dpr);
  const targetH = Math.round(logicalH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/**
 * Loads a mascot JPG on a solid white background, flood-fills from the edges
 * to strip the white background cleanly into transparency, and crops to its
 * tight bounding box for crisp canvas rendering.
 */
export function loadTransparentSprite(url: string): Promise<HTMLCanvasElement> {
  const cached = spriteCache.get(url);
  if (cached) return cached;

  const p = loadGameImage(url).then((img) => {
    const w = img.naturalWidth || 256;
    const h = img.naturalHeight || 256;
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const ctx = tmp.getContext('2d');
    if (!ctx) return tmp;

    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const isNearWhite = (idx: number) => {
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      return r > 232 && g > 232 && b > 232;
    };

    const enqueue = (x: number, y: number) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const pos = y * w + x;
      if (visited[pos]) return;
      if (!isNearWhite(pos * 4)) return;
      visited[pos] = 1;
      queue[tail++] = pos;
    };

    // Seed flood fill from all 4 borders
    for (let x = 0; x < w; x++) {
      enqueue(x, 0);
      enqueue(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      enqueue(0, y);
      enqueue(w - 1, y);
    }

    while (head < tail) {
      const pos = queue[head++];
      d[pos * 4 + 3] = 0;
      const x = pos % w;
      const y = (pos - x) / w;
      enqueue(x + 1, y);
      enqueue(x - 1, y);
      enqueue(x, y + 1);
      enqueue(x, y - 1);
    }

    // Soft anti-alias pass on border pixels adjacent to transparency
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const pos = y * w + x;
        const alpha = d[pos * 4 + 3];
        if (alpha > 0) {
          const r = d[pos * 4];
          const g = d[pos * 4 + 1];
          const b = d[pos * 4 + 2];
          if (r > 220 && g > 220 && b > 220) {
            const hasTransNeighbor =
              (x > 0 && d[(pos - 1) * 4 + 3] === 0) ||
              (x < w - 1 && d[(pos + 1) * 4 + 3] === 0) ||
              (y > 0 && d[(pos - w) * 4 + 3] === 0) ||
              (y < h - 1 && d[(pos + w) * 4 + 3] === 0);
            if (hasTransNeighbor) {
              d[pos * 4 + 3] = 90;
            }
          }
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (maxX <= minX || maxY <= minY) return tmp;
    const pad = 4;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
    const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    const outCtx = out.getContext('2d');
    outCtx?.drawImage(tmp, cx, cy, cw, ch, 0, 0, cw, ch);
    return out;
  });

  spriteCache.set(url, p);
  return p;
}
