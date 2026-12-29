import { createSignalShapes, spinRecord, type Particle } from '../../../src/scripts/signal-shapes';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tau = Math.PI * 2;
const clamp = (n: number) => Math.max(-1, Math.min(1, n));
const fullScrollSpeed = 1500; // CSS pixels per second

function setup(field: HTMLElement) {
  const background = field.hasAttribute('data-background');
  const canvas = field.querySelector('canvas')!;
  const context = canvas.getContext('2d');
  if (!context) return;
  const ctx = context;
  const pause = field.querySelector<HTMLButtonElement>('[data-pause]')!;
  const modes = field.querySelectorAll<HTMLButtonElement>('[data-shape]');
  let shape = field.dataset.field!;
  const landscape = background && shape === 'terrain';
  const finePointer =
    background && (shape === 'mark' || shape === 'code' || shape === 'vinyl')
      ? matchMedia('(hover: hover) and (pointer: fine)')
      : null;
  let breathing: Animation | undefined;
  let scrollDelta = 0;
  let swell = 0;
  let wavePhase = 0;
  let waveDirection = 1;
  let tiltMomentum = 0;
  let scrollTilt = 0;
  let shapes: ReturnType<typeof createSignalShapes>;
  let width = 0,
    height = 0,
    t = 0,
    frame = 0,
    last = 0;
  let x = 0,
    y = 0,
    tx = 0,
    ty = 0;
  const pauseKey = 'signal-motion';
  let paused = reduced.matches;
  if (background) {
    try {
      const choice = sessionStorage.getItem(pauseKey);
      if (choice === 'pause') paused = true;
      if (choice === 'play') paused = false;
    } catch {
      // Storage can be disabled. The control still works on this page.
    }
  }
  let visible = false;

  function dot(px: number, py: number, r: number, alpha: number) {
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.beginPath();
    ctx.arc(px, py, r, 0, tau);
    ctx.fill();
  }

  function advanceTerrain(dt: number) {
    const speed = Math.min(2, Math.abs(scrollDelta) / dt / fullScrollSpeed);
    if (scrollDelta) waveDirection = Math.sign(scrollDelta);
    scrollDelta = 0;

    // Respond quickly, then let the wave travel as it fades over about 1.5s.
    const easing = 1 - Math.exp(-dt / (speed > swell ? 0.085 : 0.32));
    swell = Math.min(1, swell + (speed - swell) * easing);
    if (!speed && swell < 0.01) swell = 0;
    wavePhase += waveDirection * dt * tau * (0.6 + swell * 0.55);
  }

  // A perspective grid of overlapping ridges. Tilt toward the pointer while
  // keeping the projected peaks within the same band on a phone.
  function terrain() {
    const columns = Math.round(Math.min(width / 4, 164));
    const rows = Math.round(Math.min(height / 5, 64));
    const drift = 0.026 * Math.sin(t * 0.55) + x * 0.068;
    const step = Math.min(width / 590, 1);
    for (let i = 0; i < rows; i++) {
      const v = i / rows;
      const z = v - 0.45;
      const depth = 0.84 + v * 0.45;
      const fade = Math.min(1, v * 7, (1 - v) * 5);
      const surge = swell * Math.cos(tau * 1.5 * v - wavePhase);
      const glow = (swell + surge) * 0.09;
      for (let j = 0; j < columns; j++) {
        const u = j / columns - 0.5;
        const a = u - drift + z * x * 0.14;
        const big = Math.exp(
          -48 * (a - 0.095 + z * 0.28) ** 2 - 17 * (z + 0.11) ** 2,
        );
        const left = Math.exp(
          -58 * (a + 0.213 - z * 0.35) ** 2 - 15 * (z - 0.04) ** 2,
        );
        const right = Math.exp(
          -74 * (a - 0.335 + z * 0.25) ** 2 - 20 * (z - 0.105) ** 2,
        );
        const crest = big * 0.385 + left * 0.224 + right * 0.22;
        const ripple =
          0.035 * Math.sin(22 * a + 11 * z - t * 0.73) +
          0.02 * Math.sin(33 * z - 12 * a + t * 0.5) +
          0.004 * Math.sin(72 * a + 33 * z + t * 0.4);
        const px = 0.5 + (u + 0.068 * z + x * 0.035) * depth;
        const restingY =
          0.568 +
          z * (0.7 - y * 0.15) -
          crest * (0.93 - y * 0.1) +
          ripple +
          Math.sin(9 * a - 5 * z + t * 0.4) * 0.048 +
          y * 0.066;
        // Taper the lift near the top so the highest ridge stays in frame.
        const lift = crest * swell * 0.16 + surge * 0.035;
        const py = restingY - lift * Math.min(1, restingY * 5);
        const edge = Math.min(
          1,
          (0.5 - Math.abs(u)) * 8,
          (0.5 - Math.abs(px - 0.5)) * 8,
          (1 - py) * 6,
          py * 10,
        );
        if (edge <= 0) continue;
        const light =
          (crest - ripple) * 1.8 +
          0.12 * Math.cos(13 * z + 12 * a - t * 0.65) +
          glow;
        ctx.fillStyle =
          light > 0.63
            ? '#ffda73'
            : light > 0.38
              ? '#fabd2f'
              : light > 0.19
                ? '#f99d3c'
                : v < 0.65
                  ? '#d58043'
                  : '#afbf8a';
        dot(
          px * width,
          py * height,
          (0.59 + step * 0.49 + light * 0.3) * depth,
          fade * edge * (0.48 + light * 0.68 + v * 0.22),
        );
      }
    }
  }
  function wave() {
    const count = Math.min(width / 2, 210);
    ['#83a598', '#b8bb26', '#fabd2f', '#fe8019', '#fb4934'].forEach(
      (color, k) => {
        ctx.fillStyle = color;
        for (let row = 0; row < 6; row++) {
          const f = k + row / 6;
          for (let j = 0; j < count; j++) {
            const u = j / count;
            const edge = Math.sin(Math.PI * u);
            const shift = 12 * u + t * 0.82 + x * 2.1 + f * 0.48;
            const v =
              0.5 +
              edge *
                (Math.sin(shift) * 0.26 +
                  0.12 * Math.cos(shift * 1.55 + f * 0.4) +
                  0.16 * y) +
              (f - 2.5) * 0.03;
            dot(
              u * width,
              v * height,
              0.85,
              (1 - row * 0.105) * Math.min(1, edge * 5),
            );
          }
        }
      },
    );
  }

  function sculpture() {
    shapes ??= createSignalShapes();
    const vinyl = shape === 'vinyl';
    const mark = shape === 'mark';
    const scrollDriven = finePointer?.matches === false;
    let yaw = x * 0.5;
    let pitch = y * 0.31;
    if (scrollDriven) {
      // Turn up to 32° sideways and 14° vertically from the resting pose.
      yaw = (vinyl ? -0.18 : 0) + scrollTilt * 0.56;
      pitch = (vinyl ? 0.43 : 0) + scrollTilt * 0.245;
    } else if (!background || !mark) {
      yaw += (vinyl ? -0.18 : 0.18) + Math.sin(t * 0.47) * 0.15;
      pitch += vinyl ? 0.43 : -0.1;
    }
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);
    const scale = Math.min(
      width * (vinyl ? 0.32 : 0.39),
      height * (mark ? 0.43 : vinyl ? 0.46 : 0.48),
    );
    const radius = background
      ? Math.max(0.9, Math.min(1.35, scale / 190))
      : width < 320
        ? 0.7
        : 0.92;
    const project = ({ x: dx, y: dy, z: dz, glow = 1 }: Particle) => {
      const u = dx * cosYaw + dz * sinYaw;
      const depth = -dx * sinYaw + dz * cosYaw;
      const v = dy * cosPitch - depth * sinPitch;
      const size = (scale * 3.9) / (3.9 - depth * cosPitch - dy * sinPitch);
      dot(
        width * (0.5 + x * 0.05) + u * size,
        height * (0.5 + y * 0.065) + v * size,
        radius,
        glow * (0.66 + 0.25 * depth),
      );
    };
    ctx.fillStyle = mark ? '#b8bb26' : '#ffca55';
    if (vinyl) {
      shapes.deck.points.forEach(project);
      ctx.fillStyle = '#9bd1b5';
      shapes.record.points.forEach((p) => project(spinRecord(p, t)));
    } else {
      (shape === 'code' ? shapes.code : shapes.ai).points.forEach(project);
    }
  }
  function draw() {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    if (shape === 'terrain') terrain();
    else if (shape === 'wave') wave();
    else sculpture();
  }
  function tick(now: number) {
    frame = 0;
    if (now - last >= 1000 / 36) {
      const dt = last ? (now - last) / 1000 : 1 / 30;
      if (last) t += Math.min(0.06, dt);
      if (landscape && (scrollDelta || swell)) advanceTerrain(dt);
      const pointerOnly = shape === 'mark' && finePointer?.matches;
      const easing = pointerOnly ? 0.25 : 0.13;
      x += (tx - x) * easing;
      y += (ty - y) * easing;
      // Stop drawing the desktop mark once it has caught up to the cursor.
      if (pointerOnly && Math.abs(tx - x) + Math.abs(ty - y) < 0.001) {
        x = tx;
        y = ty;
        draw();
        return;
      }
      draw();
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }
  function tilt(now: number) {
    const spinning = shape === 'vinyl';
    if (spinning && !scrollDelta && now - last < 1000 / 36) {
      frame = requestAnimationFrame(tilt);
      return;
    }
    const dt = last ? Math.max(0.001, (now - last) / 1000) : 1 / 60;
    last = now;
    if (spinning) t += Math.min(0.064, dt);

    // Smooth the signed speed, with a bounded coast even after a large page jump.
    const speed = scrollDelta / dt / fullScrollSpeed;
    scrollDelta = 0;
    if (speed * tiltMomentum < 0) tiltMomentum = 0;
    tiltMomentum += (speed - tiltMomentum) * (1 - Math.exp(-dt / 0.16));
    tiltMomentum = Math.max(-2, Math.min(2, tiltMomentum));
    const target = clamp(tiltMomentum);
    scrollTilt += (target - scrollTilt) * (1 - Math.exp(-dt / 0.09));
    if (Math.abs(scrollTilt) + Math.abs(tiltMomentum) < 0.001) {
      scrollTilt = tiltMomentum = 0;
    }
    draw();
    if (spinning || scrollTilt || tiltMomentum) {
      frame = requestAnimationFrame(tilt);
    } else {
      last = frame = 0;
    }
  }
  function schedule() {
    if (frame || !visible || paused || document.hidden) return;
    if (finePointer?.matches === false) {
      if (scrollDelta || shape === 'vinyl') frame = requestAnimationFrame(tilt);
    } else {
      frame = requestAnimationFrame(tick);
    }
  }
  function sync() {
    scrollDelta = tiltMomentum = swell = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    pause.toggleAttribute('data-paused', paused);
    pause.setAttribute(
      'aria-label',
      paused ? 'Play animation' : 'Pause animation',
    );
    if (finePointer?.matches === false) {
      // Let the compositor breathe independently of scroll and canvas updates.
      if (paused || !visible || document.hidden) {
        breathing?.pause();
        return;
      }
      if (scrollTilt) {
        scrollTilt = 0;
        draw();
      }
      breathing ??= canvas.animate(
        [
          { transform: 'scale(0.975)', opacity: 0.17 },
          { transform: 'scale(1.025)', opacity: 0.27 },
        ],
        {
          duration: 3200,
          easing: 'ease-in-out',
          iterations: Infinity,
          direction: 'alternate',
        },
      );
      breathing.play();
    }
    schedule();
  }
  new ResizeObserver(([entry]) => {
    // Size the drawing surface before the breathing transform is applied.
    width = entry.contentRect.width;
    height = entry.contentRect.height;
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!visible || paused) return;
      // The background follows the whole viewport, even above the terrain.
      if (background) {
        if (e.pointerType !== 'mouse' || finePointer?.matches === false) return;
        tx = (e.clientX / innerWidth - 0.5) * 1.5;
        ty = e.clientY / innerHeight - 0.5;
        schedule();
        return;
      }
      const rect = canvas.getBoundingClientRect();
      tx = clamp((e.clientX - rect.left - width / 2) / (0.68 * width));
      ty = clamp((e.clientY - rect.top - height / 2) / height);
    },
    { passive: true },
  );
  function resetPointer() {
    tx = ty = 0;
    schedule();
  }
  document.documentElement.addEventListener('pointerleave', resetPointer);
  if (landscape || finePointer) {
    let previousScroll = window.scrollY;
    document.addEventListener(
      'scroll',
      () => {
        if (finePointer?.matches) return;
        // Ignore rubber-band overscroll so a bounce doesn't reverse the turn.
        const root = document.documentElement;
        const limit = root.scrollHeight - root.clientHeight;
        const scroll = Math.max(0, Math.min(limit, window.scrollY));
        const delta = scroll - previousScroll;
        previousScroll = scroll;
        if (paused || !visible || document.hidden || !delta) return;
        scrollDelta += delta;
        schedule();
      },
      { passive: true },
    );
    finePointer?.addEventListener('change', () => {
      breathing?.cancel();
      breathing = undefined;
      previousScroll = window.scrollY;
      scrollTilt = x = y = tx = ty = 0;
      draw();
      sync();
    });
  }
  modes.forEach((button) =>
    button.addEventListener('click', () => {
      shape = button.dataset.shape!;
      modes.forEach((b) =>
        b.setAttribute('aria-pressed', String(b === button)),
      );
      draw();
    }),
  );
  function setPaused(value: boolean) {
    paused = value;
    sync();
    if (background) {
      try {
        if (paused === reduced.matches) sessionStorage.removeItem(pauseKey);
        else sessionStorage.setItem(pauseKey, paused ? 'pause' : 'play');
      } catch {
        // Keep the page-local preference.
      }
    }
  }
  pause.addEventListener('click', () => setPaused(!paused));
  reduced.addEventListener('change', () => setPaused(reduced.matches));
  document.addEventListener('visibilitychange', sync);
}
document.querySelectorAll<HTMLElement>('[data-field]').forEach(setup);
