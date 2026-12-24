import gsap from 'gsap';

// The nearest control leans toward the pointer and springs back when it leaves.
const REACH = 46; // px outside the control where the pull begins
const MAX = 13;

export function startMagnets(selector) {
  let held = null;
  let queued = null;
  const release = () => {
    if (held) gsap.to(held, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1,.42)', overwrite: true, clearProps: 'transform' });
    held = null;
  };
  function update() {
    const { clientX: x, clientY: y } = queued;
    queued = null;
    let best = null;
    for (const n of document.querySelectorAll(selector)) {
      const r = n.getBoundingClientRect();
      if (!r.width) continue;
      // Measure from the resting place, not from where the pull has moved it.
      const cx = r.left + r.width / 2 - gsap.getProperty(n, 'x');
      const cy = r.top + r.height / 2 - gsap.getProperty(n, 'y');
      const gap = Math.hypot(Math.max(0, Math.abs(x - cx) - r.width / 2), Math.max(0, Math.abs(y - cy) - r.height / 2));
      if (gap < REACH && (!best || gap < best.gap)) best = { n, gap, dx: x - cx, dy: y - cy };
    }
    if (best?.n !== held) release();
    if (!best) return;
    held = best.n;
    const pull = 0.34 * (1 - best.gap / REACH);
    const clamp = gsap.utils.clamp(-MAX, MAX);
    gsap.to(held, { x: clamp(best.dx * pull), y: clamp(best.dy * pull), duration: 0.45, ease: 'power3.out', overwrite: true });
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (!queued) requestAnimationFrame(update);
    queued = e;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', release);
}
