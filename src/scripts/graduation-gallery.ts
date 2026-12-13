document.querySelectorAll<HTMLElement>('[data-graduation-gallery]').forEach((gallery) => {
  const track = gallery.querySelector<HTMLElement>('[data-photo-track]');
  const previous = gallery.querySelector<HTMLButtonElement>('[data-photo-previous]');
  const next = gallery.querySelector<HTMLButtonElement>('[data-photo-next]');
  const status = gallery.querySelector<HTMLOutputElement>('[data-photo-status]');
  const controls = gallery.querySelector<HTMLElement>('.graduation-gallery-controls');
  if (!track || !previous || !next || !status || !controls) return;
  const photos = Array.from(track.querySelectorAll<HTMLAnchorElement>('.graduation-photo'));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const home = gallery.closest<HTMLElement>('.human-home');
  const behavior = (): ScrollBehavior =>
    reduced.matches || home?.dataset.motion === 'paused' ? 'instant' : 'smooth';

  // Photos retain their original proportions, so each step has a different width.
  function move(direction: number) {
    if (!track) return;
    const edge = track.getBoundingClientRect().left;
    const offsets = photos.map((photo) => photo.getBoundingClientRect().left - edge);
    const delta =
      direction === 1
        ? offsets.find((offset) => offset > 2)
        : offsets.reverse().find((offset) => offset < -2);
    if (delta !== undefined) track.scrollBy({ left: delta, behavior: behavior() });
  }

  let frame = 0;
  function update() {
    frame = 0;
    if (!track || !previous || !next || !status) return;
    const bounds = track.getBoundingClientRect();
    const visible = photos
      .map((photo, index) => {
        const rect = photo.getBoundingClientRect();
        return rect.right > bounds.left + 10 && rect.left < bounds.right - 10 ? index : -1;
      })
      .filter((index) => index !== -1);
    previous.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    const first = visible[0],
      last = visible.at(-1);
    if (first === undefined || last === undefined) return;
    const label =
      first === last
        ? `Foto ${first + 1} de ${photos.length}`
        : `Fotos ${first + 1}–${last + 1} de ${photos.length}`;
    if (status.value !== label) status.value = label;
  }
  function requestUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  controls.hidden = false;
  track.addEventListener('scroll', requestUpdate, { passive: true });
  track.addEventListener('keydown', (event) => {
    if (event.target !== track) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      track.scrollTo({ left: event.key === 'Home' ? 0 : track.scrollWidth, behavior: behavior() });
    }
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(requestUpdate).observe(track);
  else window.addEventListener('resize', requestUpdate, { passive: true });
  requestUpdate();

  // Keep ordinary links for non-JS visitors and anyone opening a new tab.
  const preview = gallery.querySelector<HTMLDialogElement>('.graduation-preview');
  if (!preview?.showModal) return;
  const image = new Image();
  gallery.querySelectorAll<HTMLAnchorElement>('[data-enlarge]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      image.alt = link.querySelector('img')?.alt || 'Acto de colación 2026';
      image.src = link.href;
      preview.append(image);
      preview.showModal();
    });
  });
  preview.querySelector('button')?.addEventListener('click', () => preview.close());
  preview.addEventListener('click', (event) => {
    if (event.target === preview) preview.close();
  });
  preview.addEventListener('close', () => image.remove());
});
