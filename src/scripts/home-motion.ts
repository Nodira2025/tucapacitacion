export {};
const home = document.querySelector<HTMLElement>('.human-home');
if (home) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const control = home.querySelector<HTMLButtonElement>('.b-motion')!;
  const host = home.querySelector<HTMLElement>('.model')!;
  const animations = new Set<Animation>();
  let userPaused = false;
  try {
    userPaused = sessionStorage.getItem('tc-motion-paused') === 'true';
  } catch {}
  const paused = () => preference.matches || userPaused;
  let visible = false;
  let loading = false;
  let render: ((running: boolean) => void) | undefined;
  async function updateScene() {
    const running = visible && !paused();
    if (render) return render(running);
    if (!running || loading) return;
    loading = true;
    // Keep the rendered WebP when WebGL is unavailable or data saving is enabled.
    if ((navigator as Navigator & { connection?: { saveData: boolean } }).connection?.saveData)
      return;
    const canvas = document.createElement('canvas');
    try {
      if (
        !canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
      )
        return;
      const { attachScene } = await import('./learning-scene');
      if (paused() || !visible) {
        loading = false;
        return;
      }
      render = attachScene(host, canvas);
      render(true);
    } catch {
      canvas.remove();
    }
  }
  function sync() {
    if (!home) return;
    home.dataset.motion = paused() ? 'paused' : 'running';
    const label = preference.matches
      ? 'Movimiento reducido'
      : userPaused
        ? 'Activar animaciones'
        : 'Pausar animaciones';
    control.setAttribute('aria-label', label);
    control.title = label;
    control.setAttribute('aria-pressed', String(paused()));
    control.disabled = preference.matches;
    if (paused()) animations.forEach((a) => a.finish());
    void updateScene();
  }
  control.hidden = false;
  control.addEventListener('click', () => {
    userPaused = !userPaused;
    try {
      sessionStorage.setItem('tc-motion-paused', String(userPaused));
    } catch {}
    sync();
  });
  sync();
  preference.addEventListener('change', sync);
  function reveal(el: Element, delay = 0, intro = false) {
    if (paused()) return;
    const anim = el.animate(
      [
        {
          opacity: 0,
          transform: intro
            ? 'translateY(14px)'
            : 'perspective(900px) translateY(34px) rotateX(-6deg)',
        },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: intro ? 610 : 720,
        delay,
        easing: 'cubic-bezier(.18,.76,.22,1)',
        fill: 'backwards',
      },
    );
    animations.add(anim);
    anim.finished.then(
      () => animations.delete(anim),
      () => animations.delete(anim),
    );
  }
  home.querySelectorAll('[data-intro]').forEach((el, i) => reveal(el, i * 70, true));
  if ('IntersectionObserver' in window) {
    // The orientation link is already visible in the hero. Keep floating chat clear of the controls.
    new IntersectionObserver(([entry]) => {
      document.body.toggleAttribute('data-near-hero', entry.boundingClientRect.bottom > 0);
    }).observe(home.querySelector('.n-discover')!);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      void updateScene();
    }).observe(host);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          if (el.matches('.course-grid, .n-proof-grid, .h-mode-grid, .enrollment-steps ol')) {
            Array.from(el.children).forEach((child, i) => reveal(child, i * 85));
          } else reveal(el);
          observer.unobserve(el);
        }
      },
      { threshold: 0.05 },
    );
    home
      .querySelectorAll('[data-reveal], .enrollment-steps ol, .faq-grid')
      .forEach((el) => observer.observe(el));
  }
}
