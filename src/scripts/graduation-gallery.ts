document.querySelectorAll<HTMLElement>('[data-graduation-gallery]').forEach((gallery) => {
  const track = gallery.querySelector<HTMLElement>('[data-photo-track]');
  const previous = gallery.querySelector<HTMLButtonElement>('[data-photo-previous]');
  const next = gallery.querySelector<HTMLButtonElement>('[data-photo-next]');
  const status = gallery.querySelector<HTMLOutputElement>('[data-photo-status]');
  if (!track || !previous || !next || !status) return;
  const photos = Array.from(track.querySelectorAll<HTMLAnchorElement>('.graduation-photo'));
  const markers = Array.from(gallery.querySelectorAll<HTMLElement>('[data-photo-marker]'));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  function update() {
    frame = 0;
    if (!track || !previous || !next || !status) return;
    const bounds = track.getBoundingClientRect();
    const visible = photos.map((photo, index) => {
      const rect = photo.getBoundingClientRect();
      return rect.right > bounds.left + 10 && rect.left < bounds.right - 10 ? index : -1;
    }).filter((index) => index !== -1);
    previous.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    const first = visible[0], last = visible.at(-1);
    if (first !== undefined && last !== undefined) {
      const label = first === last ? `Foto ${first + 1} de ${photos.length}` : `Fotos ${first + 1}–${last + 1} de ${photos.length}`;
      if (status.value !== label) status.value = label;
    }
    markers.forEach((marker, index) => marker.classList.toggle('is-visible', visible.includes(index)));
  }
  function requestUpdate() { if (!frame) frame = requestAnimationFrame(update); }
  function move(direction: number) {
    if (!track) return;
    const step = photos.length > 1 ? photos[1].offsetLeft - photos[0].offsetLeft : track.clientWidth;
    track.scrollBy({ left: direction * step, behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('scroll', requestUpdate, { passive: true });
  track.addEventListener('keydown', (event) => {
    if (event.target !== track) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      track.scrollTo({ left: event.key === 'Home' ? 0 : track.scrollWidth, behavior: reduced.matches ? 'instant' : 'smooth' });
    }
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(requestUpdate).observe(track);
  else window.addEventListener('resize', requestUpdate, { passive: true });
  requestUpdate();
});
