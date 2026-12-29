import { onPage } from './on-page';

const paperSize = 24;
const paperScale = 2;
const tileSize = paperSize * paperScale;
const rimWidth = 11;
const bend = 16;

interface RimStrip {
  x: number;
  y: number;
  pixels: ImageData;
}

interface GlassSurface {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  radius: number;
  squircle: boolean;
  strips: RimStrip[];
  lastRect?: DOMRect;
}

function prepareRim(surface: GlassSurface, width: number, height: number) {
  surface.canvas.width = width;
  surface.canvas.height = height;

  const corner = Math.min(
    Math.ceil(surface.radius + rimWidth),
    Math.floor(width / 2),
    Math.floor(height / 2),
  );
  const side = Math.min(rimWidth, corner);
  const middle = height - 2 * corner;
  const rectangles = [
    [0, 0, width, corner],
    [0, height - corner, width, corner],
    [0, corner, side, middle],
    [width - side, corner, side, middle],
  ];
  surface.strips = rectangles
    .filter(([, , w, h]) => w > 0 && h > 0)
    .map(([x, y, w, h]) => ({
      x,
      y,
      pixels: surface.context.createImageData(w, h),
    }));
}

function paintRim(
  { context, radius, squircle, strips }: GlassSurface,
  rect: DOMRect,
  paper: Uint8ClampedArray,
) {
  const halfWidth = rect.width / 2;
  const halfHeight = rect.height / 2;
  const corner = Math.min(radius, halfWidth, halfHeight);

  for (const { x, y, pixels } of strips) {
    for (let row = 0; row < pixels.height; row++) {
      for (let col = 0; col < pixels.width; col++) {
        const offset = (row * pixels.width + col) * 4;
        const localX = x + col + 0.5;
        const localY = y + row + 0.5;
        const px = localX - halfWidth;
        const py = localY - halfHeight;
        const qx = Math.abs(px) - (halfWidth - corner);
        const qy = Math.abs(py) - (halfHeight - corner);
        let distance = Math.max(qx, qy) - corner;
        let normalX = Number(qx > qy);
        let normalY = 1 - normalX;
        if (qx > 0 && qy > 0) {
          // A squircle is a fourth-power superellipse. Its gradient gives
          // the edge normal for both the refraction and the highlight.
          const length = squircle
            ? Math.sqrt(Math.sqrt(qx ** 4 + qy ** 4))
            : Math.hypot(qx, qy);
          const slopeX = squircle ? (qx / length) ** 3 : qx / length;
          const slopeY = squircle ? (qy / length) ** 3 : qy / length;
          const slope = Math.hypot(slopeX, slopeY);
          distance = (length - corner) / slope;
          normalX = slopeX / slope;
          normalY = slopeY / slope;
        }
        const band = Math.min(1, 1 + distance / rimWidth);
        const coverage = Math.min(1, 0.5 - distance);
        if (band <= 0 || coverage <= 0) {
          pixels.data[offset + 3] = 0;
          continue;
        }

        // As in KMA-Chromecast, bend the scene along the rounded edge normal.
        // The center is transparent and the foreground is ordinary HTML.
        const nx = normalX * Math.sign(px);
        const ny = normalY * Math.sign(py);
        const displacement = Math.sin(band * Math.PI) * bend;
        const sampleX = Math.floor(
          (rect.left + localX + nx * displacement) * paperScale,
        );
        const sampleY = Math.floor(
          (rect.top + localY + ny * displacement) * paperScale,
        );
        const tileX = ((sampleX % tileSize) + tileSize) % tileSize;
        const tileY = ((sampleY % tileSize) + tileSize) % tileSize;
        const sample = (tileY * tileSize + tileX) * 4;

        const light = -0.45 * nx - 0.8 * ny;
        const sheen = band ** 5 * (light > 0 ? light * 108 : -21);
        pixels.data[offset] = paper[sample] + sheen + 8 * band;
        pixels.data[offset + 1] = paper[sample + 1] + sheen + 5 * band;
        pixels.data[offset + 2] = paper[sample + 2] + sheen * 0.8;
        pixels.data[offset + 3] = Math.min(1, band * 3) * coverage * 255;
      }
    }
    context.putImageData(pixels, x, y);
  }
}

onPage('body', (body, signal) => {
  const surfaces = Array.from(
    body.querySelectorAll<HTMLCanvasElement>('[data-glass-rim]'),
  ).flatMap((canvas): GlassSurface[] => {
    const context = canvas.getContext('2d');
    const panel = canvas.parentElement;
    if (!context || !panel) return [];
    const style = getComputedStyle(panel);
    const radius = parseFloat(style.borderTopLeftRadius);
    const cornerShape = style.getPropertyValue('corner-top-left-shape');
    const squircle =
      cornerShape === 'squircle' || cornerShape === 'superellipse(2)';
    return [{ canvas, context, radius, squircle, strips: [] }];
  });

  if (!surfaces.length) return;
  const dotPaper = new Image();
  dotPaper.addEventListener(
    'load',
    () => {
      const tile = document.createElement('canvas');
      tile.width = tile.height = tileSize;
      const context = tile.getContext('2d');
      if (!context) return;

      context.fillStyle = getComputedStyle(document.documentElement)
        .getPropertyValue('--bg')
        .trim();
      context.fillRect(0, 0, tileSize, tileSize);
      context.drawImage(dotPaper, 0, 0, tileSize, tileSize);
      const paper = context.getImageData(0, 0, tileSize, tileSize).data;

      let frame = 0;
      const moving = new Set<HTMLElement>();
      const scheduleDraw = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const bounds = surfaces.map(({ canvas }) =>
            canvas.getBoundingClientRect(),
          );
          surfaces.forEach((surface, index) => {
            const rect = bounds[index];
            if (
              !rect.width ||
              !rect.height ||
              rect.bottom < 0 ||
              rect.top > innerHeight
            )
              return;
            const last = surface.lastRect;
            if (
              last?.x === rect.x &&
              last.y === rect.y &&
              last.width === rect.width &&
              last.height === rect.height
            )
              return;
            const width = Math.ceil(rect.width);
            const height = Math.ceil(rect.height);
            if (
              surface.canvas.width !== width ||
              surface.canvas.height !== height ||
              !surface.strips.length
            ) {
              prepareRim(surface, width, height);
            }
            paintRim(surface, rect, paper);
            surface.lastRect = rect;
          });
          if (moving.size) scheduleDraw();
        });
      };

      function trackMovement(event: TransitionEvent) {
        const panel = event.target;
        if (
          event.propertyName !== 'transform' ||
          !(panel instanceof HTMLElement) ||
          !panel.classList.contains('liquid-glass')
        )
          return;
        if (event.type === 'transitionrun') moving.add(panel);
        else moving.delete(panel);
        scheduleDraw();
      }

      document.addEventListener('transitionrun', trackMovement, { signal });
      document.addEventListener('transitionend', trackMovement, { signal });
      document.addEventListener('transitioncancel', trackMovement, { signal });
      const observer = new ResizeObserver(scheduleDraw);
      surfaces.forEach(({ canvas }) => observer.observe(canvas));
      window.addEventListener('resize', scheduleDraw, { signal });
      window.addEventListener('scroll', scheduleDraw, {
        passive: true,
        signal,
      });
      signal.addEventListener('abort', () => {
        observer.disconnect();
        cancelAnimationFrame(frame);
      });
      scheduleDraw();
    },
    { once: true, signal },
  );
  dotPaper.src = '/engineering-paper.svg';
});
