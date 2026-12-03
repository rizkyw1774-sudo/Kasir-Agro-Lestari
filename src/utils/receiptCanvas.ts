function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });
}

type DrawOp =
  | { t: 'txt'; s: string; x: number; y: number; f: string; al: CanvasTextAlign }
  | { t: 'line'; y: number }
  | { t: 'img'; im: HTMLImageElement; x: number; y: number; w: number; h: number };

export async function renderReceiptToCanvas(
  paperEl: HTMLElement,
  paperSize: '58' | '80' | 'a5',
  scale = 2
): Promise<HTMLCanvasElement> {
  const W = paperSize === '58' ? 384 : paperSize === 'a5' ? 640 : 576;
  const pad = Math.round(W * 0.045);
  const inner = W - pad * 2;
  const fam = getComputedStyle(paperEl).fontFamily || 'monospace';
  const fs = paperSize === '58' ? 19 : paperSize === 'a5' ? 22 : 21;
  const lh = Math.round(fs * 1.38);

  const ops: DrawOp[] = [];
  let y = pad;
  const measCanvas = document.createElement('canvas');
  const meas = measCanvas.getContext('2d')!;
  const font = (w: number, size: number) => `${w >= 700 ? '700 ' : '400 '}${size}px ${fam}`;

  function wrap(txt: string, w: number, f: string): string[] {
    meas.font = f;
    const out: string[] = [];
    String(txt)
      .split('\n')
      .forEach((par) => {
        let line = '';
        par.split(/(\s+)/).forEach((tok) => {
          if (meas.measureText(tok).width > w) {
            for (const ch of tok) {
              if (meas.measureText(line + ch).width > w) {
                out.push(line);
                line = ch;
              } else {
                line += ch;
              }
            }
          } else if (meas.measureText(line + tok).width > w && line.trim()) {
            out.push(line.trimEnd());
            line = tok.trimStart();
          } else {
            line += tok;
          }
        });
        out.push(line.trimEnd());
      });
    return out;
  }

  async function walk(el: Element, center: boolean): Promise<void> {
    for (const c of Array.from(el.children)) {
      const cs = getComputedStyle(c);
      if (c.tagName === 'IMG') {
        const im = await loadImg((c as HTMLImageElement).src);
        if (im) {
          const h = Math.min(im.height * ((inner * 0.5) / im.width), 90);
          const w = im.width * (h / im.height);
          ops.push({ t: 'img', im, x: (W - w) / 2, y, w, h });
          y += h + 8;
        }
        continue;
      }
      if (c.classList.contains('receipt-divider')) {
        ops.push({ t: 'line', y: y + lh / 2 });
        y += lh;
        continue;
      }
      const w = parseInt(cs.fontWeight, 10) || 400;
      const sizeScale = (parseFloat(cs.fontSize) || 12) / 12;
      const size = Math.round(fs * Math.min(1.35, Math.max(0.8, sizeScale)));
      const f = font(w, size);
      const l = Math.round(size * 1.38);

      if (c.classList.contains('receipt-row')) {
        const sp = c.querySelectorAll(':scope > span');
        if (sp.length >= 2) {
          const leftTxt = (sp[0].textContent || '').trim();
          const rightTxt = (sp[sp.length - 1].textContent || '').trim();
          meas.font = f;

          if (c.classList.contains('receipt-row-meta')) {
            const lw = meas.measureText(leftTxt).width;
            const availRight = Math.max(96, inner - lw - 12);
            const rightLines = wrap(rightTxt, availRight, f);
            rightLines.forEach((t, i) => {
              if (i === 0) ops.push({ t: 'txt', s: leftTxt, x: pad, y, f, al: 'left' });
              ops.push({ t: 'txt', s: t, x: W - pad, y, f, al: 'right' });
              y += l;
            });
            y += 2;
            continue;
          }

          const rw = meas.measureText(rightTxt).width;
          if (rw > inner * 0.58) {
            wrap(leftTxt, inner, f).forEach((t) => {
              ops.push({ t: 'txt', s: t, x: pad, y, f, al: 'left' });
              y += l;
            });
            wrap(rightTxt, inner, f).forEach((t) => {
              ops.push({ t: 'txt', s: t, x: W - pad, y, f, al: 'right' });
              y += l;
            });
            y += 2;
            continue;
          }

          const availLeft = Math.max(80, inner - rw - 12);
          const left = wrap(leftTxt, availLeft, f);
          left.forEach((t, i) => {
            ops.push({ t: 'txt', s: t, x: pad, y, f, al: 'left' });
            if (i === 0) ops.push({ t: 'txt', s: rightTxt, x: W - pad, y, f, al: 'right' });
            y += l;
          });
          y += 2;
          continue;
        }
      }

      const kids = Array.from(c.children).filter((k) => k.tagName !== 'BR');
      if (kids.length && kids.some((k) => k.tagName === 'DIV' || k.tagName === 'IMG')) {
        const ctr =
          center || c.classList.contains('receipt-center') || cs.textAlign === 'center';
        await walk(c, ctr);
        continue;
      }

      const txt = (c as HTMLElement).innerText.trim();
      if (!txt) continue;
      const ctr =
        center || c.classList.contains('receipt-center') || cs.textAlign === 'center';
      wrap(txt, inner, f).forEach((t) => {
        ops.push({ t: 'txt', s: t, x: ctr ? W / 2 : pad, y, f, al: ctr ? 'center' : 'left' });
        y += l;
      });
      y += Math.round(l * 0.18);
    }
  }

  await walk(paperEl, false);
  const H = y + pad;
  const cv = document.createElement('canvas');
  cv.width = W * scale;
  cv.height = H * scale;
  const g = cv.getContext('2d')!;
  g.scale(scale, scale);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#000000';
  g.textBaseline = 'top';

  for (const o of ops) {
    if (o.t === 'txt') {
      g.font = o.f;
      g.textAlign = o.al;
      g.fillText(o.s, o.x, o.y);
    } else if (o.t === 'line') {
      g.save();
      g.setLineDash([6, 5]);
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(pad, o.y);
      g.lineTo(W - pad, o.y);
      g.stroke();
      g.restore();
    } else if (o.t === 'img') {
      g.drawImage(o.im, o.x, o.y, o.w, o.h);
    }
  }
  return cv;
}
