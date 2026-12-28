/*
 * Splash kuryeri — ALOHIDA OQIMDA chiziladi (OffscreenCanvas). Asosiy oqim ilova kodini yuklash bilan band bo'lganda ham
 * kuryer to'xtamaydi: SVG/CSS animatsiyasi shu paytda butunlay qotib qolardi. index.html (#boot) ishga tushiradi.
 *   atlas.webp — bo'laklar; rig.json — har bo'lakning 1 soniyalik harakati (60 qadam, oraliqlari hisoblanadi).
 * Xabarlar: ← {canvas, w, h, slow}   → 'ready' (birinchi kadr = poster bilan bir xil holat)   ← 'go'   ← {w, h}
 * Xato bo'lsa jim qoladi — index.html 2.5 s kutib SVG variantga o'tadi.
 */
let cv, cx, rig, atlas, t0 = 0, running = false, slow = 1;
const RAD = Math.PI / 180;

const CHAIN_TOP = 'M436 808.5L697 821.2A57 57 0 0 1 701 935';
const CHAIN_LOW = 'M701 935L427 934.5';
let chainTop, chainLow;

function lerpTrack(name, f) {
  const v = rig.tracks[name], n = rig.steps, i = Math.floor(f) % n, j = (i + 1) % n, k = f - Math.floor(f);
  let dr = v[j * 3 + 2] - v[i * 3 + 2];
  if (dr < -180) dr += 360;             // to'liq aylanish chegarasi (shatun)
  return [v[i * 3] + (v[j * 3] - v[i * 3]) * k, v[i * 3 + 1] + (v[j * 3 + 1] - v[i * 3 + 1]) * k, (v[i * 3 + 2] + dr * k) * RAD];
}
const apply = ([x, y, r]) => { cx.translate(x, y); cx.rotate(r); };

function strokeChain(path, offset, shift) {
  cx.save();
  cx.translate(0, shift);
  cx.lineCap = 'round';
  const line = (color, width, dash) => { cx.strokeStyle = color; cx.lineWidth = width; cx.setLineDash(dash); cx.lineDashOffset = offset; cx.stroke(path); };
  line('#1c1815', 5, []); line('#675b4e', 2.4, []); line('#b5a794', 3.9, [2.6, 5.4]); line('#40372f', 1.5, [0.01, 7.99]);
  cx.restore();
}

function draw(sec) {
  const s = cv.width / rig.view[2];
  cx.setTransform(1, 0, 0, 1, 0, 0);
  cx.clearRect(0, 0, cv.width, cv.height);
  cx.setTransform(s, 0, 0, s, -rig.view[0] * s, -rig.view[1] * s);
  cx.imageSmoothingEnabled = true;
  cx.imageSmoothingQuality = 'high';
  const f = (sec % 1) * rig.steps;
  for (const [name, track, at] of rig.ops) {
    if (name === '@chain') {
      const i = Math.floor(f), c = rig.chain;
      const off = c[i] + (c[i + 1] - c[i]) * (f - i);
      strokeChain(chainTop, off, 0);
      strokeChain(chainLow, off, 0.1 - 0.6 * Math.cos(sec * 4 * Math.PI));
      continue;
    }
    const [sx, sy, w, h, x, y] = rig.sprites[name];
    cx.save();
    if (at) cx.translate(at[0], at[1]);
    if (track === '@wheel') cx.rotate((sec / 1.25) * 2 * Math.PI);
    else if (track === '@jockey') cx.rotate((sec / 0.4) * 2 * Math.PI);
    else if (track) for (const t of track.split('>')) apply(lerpTrack(t, f));
    cx.drawImage(atlas, sx, sy, w, h, x, y, w, h);
    cx.restore();
  }
}

const next = self.requestAnimationFrame ? (fn) => self.requestAnimationFrame(fn) : (fn) => setTimeout(() => fn(performance.now()), 16);
function loop(now) {
  if (!t0) t0 = now;
  draw((now - t0) / 1000 / slow);
  next(loop);
}

async function start(m) {
  cv = m.canvas; slow = m.slow || 1;
  cv.width = m.w; cv.height = m.h;
  cx = cv.getContext('2d');
  const [r, blob] = await Promise.all([fetch('rig.json').then((x) => x.json()), fetch('atlas.webp').then((x) => x.blob())]);
  atlas = await createImageBitmap(blob);
  chainTop = new Path2D(CHAIN_TOP); chainLow = new Path2D(CHAIN_LOW);
  rig = r;
  draw(0);
  next(() => self.postMessage('ready'));
}

self.onmessage = ({ data: m }) => {
  if (m === 'go') { if (!running) { running = true; next(loop); } return; }
  if (m.canvas) { start(m).catch(() => {}); return; }
  if (cv && m.w) { cv.width = m.w; cv.height = m.h; if (rig) draw(t0 ? (performance.now() - t0) / 1000 / slow : 0); }
};
