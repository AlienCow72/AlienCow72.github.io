import type {
  TransitionBeforePreparationEvent,
  TransitionBeforeSwapEvent,
} from 'astro:transitions/client';

const nav = document.querySelector<HTMLElement>('.site-links')!;
const links = Array.from(nav.querySelectorAll('a'));
const pill = nav.querySelector<HTMLElement>('.nav-pill')!;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let motion: Animation | undefined;

function moveTo(link: HTMLAnchorElement) {
  if (pill.parentElement === link) return;
  // Start from the visible position, including a slide interrupted by another click.
  const from = pill.getBoundingClientRect();
  motion?.cancel();
  link.prepend(pill);
  if (reduced.matches) return;
  const to = link.getBoundingClientRect();
  const style = getComputedStyle(pill);
  // WebKit can freeze a transformed layer when Astro moves the header.
  // Animate only the absolute highlight's bounds, leaving the links in place.
  motion = pill.animate(
    [
      { left: `${from.left - to.left}px`, width: `${from.width}px` },
      { left: '0px', width: '100%' },
    ],
    {
      duration: Number(style.getPropertyValue('--pill-duration-ms')),
      easing: style.getPropertyValue('--pill-easing').trim(),
    },
  );
  return motion;
}

reduced.addEventListener('change', () => motion?.cancel());

// Astro starts preparation synchronously on activation, before fetching HTML.
document.addEventListener('astro:before-preparation', (event) => {
  const preparation = event as TransitionBeforePreparationEvent;
  const { to, loader } = preparation;
  const link = links.find((item) => item.pathname === to.pathname);
  const slide = link && moveTo(link);
  if (!slide) return;

  // Fetch immediately, but keep the destination's first paint out of the slide.
  // A second click or a change to reduced motion can cancel the animation.
  const settled = Promise.allSettled([slide.finished]);
  preparation.loader = async () => {
    await Promise.all([loader(), settled]);
  };
});

// The rendered destination accounts for nested routes, redirects and history.
document.addEventListener('astro:before-swap', (event) => {
  const { newDocument } = event as TransitionBeforeSwapEvent;
  const href = newDocument
    .querySelector('.site-links [aria-current]')
    ?.getAttribute('href');
  const active = links.find((link) => link.pathname === href);
  if (!active) return;
  nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
  active.setAttribute('aria-current', 'page');
  moveTo(active);
});
