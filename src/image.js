// Preprocessing variants of a cropped plate image; OCR is tried on each until one yields a plate.

function toGray(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  const hist = new Array(256).fill(0);
  let lo = 255, hi = 0;
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = g;
    if (g < lo) lo = g;
    if (g > hi) hi = g;
  }
  const range = Math.max(1, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    const g = Math.round(((d[i] - lo) * 255) / range);
    d[i] = d[i + 1] = d[i + 2] = g;
    hist[g]++;
  }
  return { c, ctx, img, hist };
}

function otsu(hist, total) {
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, threshold = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const between = wB * wF * ((sumB / wB - (sum - sumB) / wF) ** 2);
    if (between > best) { best = between; threshold = t; }
  }
  return threshold;
}

function render(base, mapFn) {
  const out = document.createElement('canvas');
  out.width = base.c.width;
  out.height = base.c.height;
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(out.width, out.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const g = mapFn(base.img.data[i]);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

export function variants(src) {
  const base = toGray(src);
  const t = otsu(base.hist, src.width * src.height);
  return [
    { name: 'серый', canvas: render(base, (g) => g) },
    { name: 'чёрно-белый', canvas: render(base, (g) => (g > t ? 255 : 0)) },
    { name: 'инверсия', canvas: render(base, (g) => 255 - g) },
  ];
}

// Maps the on-screen frame to pixels of the video, which is shown with object-fit: cover.
export function cropRect(video, box, frame) {
  const scale = Math.max(box.width / video.width, box.height / video.height);
  const ox = (box.width - video.width * scale) / 2;
  const oy = (box.height - video.height * scale) / 2;
  const x = (frame.left - box.left - ox) / scale;
  const y = (frame.top - box.top - oy) / scale;
  const sx = Math.max(0, x);
  const sy = Math.max(0, y);
  return {
    sx,
    sy,
    sw: Math.min(frame.width / scale, video.width - sx),
    sh: Math.min(frame.height / scale, video.height - sy),
  };
}
