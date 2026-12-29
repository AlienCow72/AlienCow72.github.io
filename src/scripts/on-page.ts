// Astro runs each bundled script once. Mount each new page's elements and
// release observers, animation frames and global listeners before replacement.
export function onPage(
  selector: string,
  mount: (element: HTMLElement, signal: AbortSignal) => void,
) {
  document.addEventListener('astro:page-load', () => {
    const elements = document.querySelectorAll<HTMLElement>(selector);
    if (!elements.length) return;
    const controller = new AbortController();
    document.addEventListener('astro:before-swap', () => controller.abort(), {
      once: true,
    });
    elements.forEach((element) => mount(element, controller.signal));
  });
}
