import { API_URL } from '@/lib/api';

function resolveImg(url: string): string {
  return url.startsWith('/api/') ? `${API_URL}${url}` : url;
}

function safeFileName(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 40);
  return cleaned || 'doodle';
}

function triggerDownload(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Download a doodle either as the raw drawing or with a pastel author-name footer bar.
 */
export async function downloadDoodle(
  imageUrl: string,
  authorName: string,
  withAuthorFooter: boolean
): Promise<void> {
  const resolved = resolveImg(imageUrl);
  const baseName = safeFileName(authorName);

  if (!withAuthorFooter) {
    try {
      const res = await fetch(resolved);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      triggerDownload(objUrl, `doodle-${baseName}.png`);
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
      return;
    } catch {
      triggerDownload(resolved, `doodle-${baseName}.png`);
      return;
    }
  }

  // Render drawing + pastel author footer onto an offscreen canvas
  const img = await loadImage(resolved);
  const drawW = Math.max(600, img.naturalWidth || 600);
  const drawH = Math.max(380, img.naturalHeight || 380);
  const pad = Math.round(drawW * 0.04);
  const footerH = Math.round(Math.max(72, drawW * 0.11));

  const canvas = document.createElement('canvas');
  canvas.width = drawW + pad * 2;
  canvas.height = drawH + pad * 2 + footerH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    triggerDownload(resolved, `doodle-${baseName}.png`);
    return;
  }

  // Soft pastel pink outer frame
  const bgGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bgGrad.addColorStop(0, '#FFF4F8');
  bgGrad.addColorStop(1, '#FCE7F3');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // White inner drawing surface + subtle pink border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(pad, pad, drawW, drawH);
  ctx.strokeStyle = '#FBCFE8';
  ctx.lineWidth = Math.max(2, Math.round(drawW * 0.004));
  ctx.strokeRect(pad, pad, drawW, drawH);

  // Draw artwork centered/fitted
  ctx.drawImage(img, pad, pad, drawW, drawH);

  // Footer text (Artist Name on left, MeekorMeekor 2026 on right)
  const footerCenterY = pad + drawH + Math.round(footerH * 0.56);
  const fontSizeMain = Math.round(Math.max(20, drawW * 0.036));
  const fontSizeSub = Math.round(Math.max(14, drawW * 0.023));

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#BE185D';
  ctx.font = `700 ${fontSizeMain}px "Prompt", "Noto Sans Thai", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(`🐾 วาดโดย: ${authorName}`, pad, footerCenterY);

  ctx.fillStyle = '#EC4899';
  ctx.globalAlpha = 0.72;
  ctx.font = `600 ${fontSizeSub}px "Prompt", "Noto Sans Thai", system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText('MeekorMeekor • 2026', canvas.width - pad, footerCenterY);
  ctx.globalAlpha = 1;

  const dataUrl = canvas.toDataURL('image/png');
  triggerDownload(dataUrl, `doodle-${baseName}-with-name.png`);
}
