/* Stiffness of the shelf's spring, per second. */
const SPRING = 9;

/**
 * Returns { goTo(index), teardown() }.
 */
export function setupHero(hero, works) {
  const stage = hero.querySelector('[data-stage]');
  const track = hero.querySelector('[data-stage-track]');
  const slides = [...hero.querySelectorAll('[data-slide]')];
  const infos = [...hero.querySelectorAll('[data-info]')];
  const live = hero.querySelector('[data-stage-live]');
  const openButton = hero.querySelector('[data-stage-open]');
  const count = slides.length;
  const titles = works.map(work => work.title);
  openButton.setAttribute('aria-label', `查看作品：${titles[0]}`);

  const controller = new AbortController();
  const { signal } = controller;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = (value) => ((value % count) + count) % count;
  const books = works.map(work => ({
    slug: work.slug,
    cover: work.cover,
    title: work.title,
    number: work.number,
    category: work.category,
    author: work.author ?? undefined,
    byline: work.author ? `${work.category === '播客' ? '主理人' : '作者'} · ${work.author}` : undefined,
  }));

  let disposed = false;
  let mode = 'css';
  let glFailed = false;
  let gl;
  let generation = 0;
  let active = 0;
  let frame = 0;
  let lastTime = 0;
  let position = 0;
  let lastPosition = 0;
  let target = 0;
  let velocity = 0;
  let spring = 0;
  let alpha = 0;
  let dragging = false;
  let wheeling = false;
  let wheelTimer = 0;
  let scrollFrame = 0;
  let onScreen = true;
  let suppressClick = false;
  function setActive(index, announce = true) {
    if (index === active) return;
    active = index;
    const toggle = (element, on) => element.toggleAttribute('data-active', on);
    slides.forEach((slide, i) => toggle(slide, i === index));
    infos.forEach((info, i) => toggle(info, i === index));
    openButton.setAttribute('aria-label', `查看作品：${titles[index]}`);
    hero.querySelector('[data-current]').textContent = works[index].number;
    slides.forEach((slide, i) => slide.tabIndex = i === index ? 0 : -1);
    if (slides.includes(document.activeElement)) slides[index].focus({ preventScroll: true });
    if (announce) live.textContent = `第 ${index + 1} 项，共 ${count} 项：${titles[index]}`;
  }

  /* ---------- fallback: native scroll-snap ---------- */
  function nearestSlide() {
    const centre = track.scrollLeft + track.clientWidth / 2;
    let best = 0;
    let bestDistance = Infinity;
    slides.forEach((slide, index) => {
      const distance = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - centre);
      if (distance < bestDistance) { bestDistance = distance; best = index; }
    });
    return best;
  }

  function scrollToSlide(index, instant = false) {
    const slide = slides[index];
    track.scrollTo({
      left: slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2,
      behavior: instant || reducedMotion.matches ? 'instant' : 'smooth',
    });
  }

  track.addEventListener('scroll', () => {
    if (mode === 'gl') { track.scrollLeft = 0; return; }
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      if (mode !== 'gl') setActive(nearestSlide());
    });
  }, { passive: true, signal });

  /* ---------- WebGL strip ---------- */
  function tick(time) {
    frame = 0;
    if (!gl || disposed) return;
    const delta = Math.min(.05, Math.max(.001, (time - lastTime) / 1000));
    lastTime = time;
    const previous = lastPosition;
    if (!dragging && !wheeling) {
      // A critically damped spring: the shelf gathers speed and settles, instead of starting at full speed.
      spring += (SPRING * SPRING * (target - position) - 2 * SPRING * spring) * delta;
      position += spring * delta;
    }
    lastPosition = position;
    const measured = (position - previous) / delta;
    velocity += (measured - velocity) * (1 - Math.exp(-delta * 14));
    alpha = Math.min(1, alpha + delta / .6);

    const settled = !dragging && !wheeling && alpha >= 1
      && Math.abs(target - position) < .0006 && Math.abs(velocity) < .004;
    if (settled) { position = target; velocity = 0; spring = 0; }
    const easing = gl.render(position, velocity, 1 - (1 - alpha) ** 3);
    setActive(wrap(Math.round(dragging || wheeling ? position : target)));
    if (!settled || easing) invalidate(true);
  }

  function invalidate(continuing = false) {
    if (frame || !gl || disposed || !onScreen || document.hidden) return;
    if (!continuing) lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function release() {
    spring = Math.max(-8, Math.min(8, velocity));
    target = Math.round(position + Math.max(-1.4, Math.min(1.4, velocity * .22)));
    invalidate();
  }

  function goTo(index) {
    if (mode !== 'gl') { scrollToSlide(index); return; }
    const base = Math.round(target);
    let step = wrap(index) - wrap(base);
    if (step > count / 2) step -= count;
    if (step < -count / 2) step += count;
    target = base + step;
    invalidate();
  }

  function stepBy(direction) {
    if (mode !== 'gl') { scrollToSlide(wrap(active + direction)); return; }
    target = Math.round(target) + direction;
    invalidate();
  }

  function resizeStage() {
    if (!gl) return;
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    gl.resize(width, height);
    if (frame) return;
    gl.render(position, velocity, 1 - (1 - alpha) ** 3);
  }

  function stopGL() {
    generation += 1;
    cancelAnimationFrame(frame);
    frame = 0;
    window.clearTimeout(wheelTimer);
    dragging = wheeling = false;
    stage.removeAttribute('data-dragging');
    if (gl) {
      gl.dispose();
      gl = undefined;
      // A disposed context cannot be revived, so hand the next run a fresh canvas.
      const canvas = hero.querySelector('[data-stage-canvas]');
      canvas.replaceWith(canvas.cloneNode(false));
    }
  }

  /* Outside WebGL the same cover designs are shown flat. */
  let flatCovers;
  function paintFlatCovers() {
    flatCovers ??= (async () => {
      const { CW, CH, loadCoverFonts, paintCover } = await import('./book-covers.js');
      await loadCoverFonts(books);
      const scratch = document.createElement('canvas');
      scratch.width = CW;
      scratch.height = CH;
      const pen = scratch.getContext('2d');
      for (const [index, slide] of slides.entries()) {
        if (disposed) return;
        const image = slide.querySelector('img');
        try { await image.decode(); } catch { continue; }
        pen.clearRect(0, 0, CW, CH);
        paintCover(pen, 'color', books[index], image);
        const flat = document.createElement('canvas');
        flat.className = 'slide-book';
        flat.width = CW * .625;
        flat.height = CH * .625;
        const out = flat.getContext('2d');
        out.imageSmoothingQuality = 'high';
        out.drawImage(scratch, 0, 0, flat.width, flat.height);
        flat.setAttribute('aria-hidden', 'true');
        slide.querySelector('.slide-cover').append(flat);
        await new Promise(resolve => setTimeout(resolve));
      }
    })().catch(() => { /* the poster stays */ });
  }

  function useFallback() {
    paintFlatCovers();
    mode = 'css';
    stopGL();
    hero.dataset.mode = 'css';
    requestAnimationFrame(() => { if (!disposed && mode === 'css') scrollToSlide(active, true); });
  }

  async function chooseMode() {
    if (disposed) return;
    if (reducedMotion.matches || glFailed) { useFallback(); return; }
    if (gl || mode === 'gl') return;
    const run = ++generation;
    // On a slow connection, show the plain carousel rather than an empty stage while textures load.
    window.setTimeout(() => {
      if (!disposed && run === generation && mode !== 'gl') hero.dataset.mode = 'css';
    }, 1400);
    try {
      const { createStageGL } = await import('./stage-gl.js');
      const canvas = hero.querySelector('[data-stage-canvas]');
      canvas.addEventListener('webglcontextlost', () => {
        if (disposed || mode !== 'gl' || !canvas.isConnected) return;
        glFailed = true;
        useFallback();
      }, { signal });
      const created = await createStageGL(canvas, books);
      if (disposed || run !== generation || reducedMotion.matches) { created.dispose(); return; }
      gl = created;
      mode = 'gl';
      lastPosition = position = active - 1.15;
      target = active;
      velocity = 0;
      spring = 0;
      alpha = 0;
      track.scrollLeft = 0;
      hero.dataset.mode = 'gl';
      resizeStage();
      invalidate();
    } catch {
      if (disposed || run !== generation) return;
      glFailed = true;
      useFallback();
    }
  }

  /* drag */
  let pointerId = -1;
  let startX = 0;
  let startPosition = 0;
  stage.addEventListener('pointerdown', event => {
    if (mode !== 'gl' || !gl || event.button !== 0 || pointerId !== -1) return;
    pointerId = event.pointerId;
    startX = event.clientX;
    startPosition = position;
    suppressClick = false;
  }, { signal });
  /* the open book turns a little toward the pointer, so the foil catches the light */
  stage.addEventListener('pointermove', event => {
    if (mode !== 'gl' || !gl || event.pointerType === 'touch') return;
    const rect = stage.getBoundingClientRect();
    gl.pointer((event.clientX - rect.left) / rect.width * 2 - 1, (event.clientY - rect.top) / rect.height * 2 - 1);
    gl.hover(dragging ? null : event.clientX - (rect.left + rect.width / 2));
    invalidate();
  }, { signal });
  stage.addEventListener('pointerleave', () => { gl?.pointer(0, 0); gl?.hover(null); invalidate(); }, { signal });
  stage.addEventListener('pointermove', event => {
    if (event.pointerId !== pointerId || !gl) return;
    const moved = event.clientX - startX;
    if (!dragging) {
      if (Math.abs(moved) < 6) return;
      dragging = true;
      suppressClick = true;
      stage.setAttribute('data-dragging', '');
      try { stage.setPointerCapture(pointerId); } catch { /* pointer already gone */ }
    }
    position = startPosition - moved / gl.spacing;
    invalidate();
  }, { signal });
  const endDrag = (event) => {
    if (event.pointerId !== pointerId) return;
    pointerId = -1;
    if (!dragging) return;
    dragging = false;
    stage.removeAttribute('data-dragging');
    release();
  };
  stage.addEventListener('pointerup', endDrag, { signal });
  stage.addEventListener('pointercancel', endDrag, { signal });
  stage.addEventListener('dragstart', event => event.preventDefault(), { signal });

  stage.addEventListener('click', event => {
    if (mode !== 'gl' || !gl) return;
    if (suppressClick && event.detail !== 0) {
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.target.closest('[data-slide]')) return;
    // A click beside the centre brings that neighbour to the centre.
    const rect = stage.getBoundingClientRect();
    const steps = gl.stepsAt(event.clientX - (rect.left + rect.width / 2));
    if (steps) stepBy(steps);
  }, { capture: true, signal });

  /* wheel: only a predominantly horizontal gesture is ours */
  stage.addEventListener('wheel', event => {
    if (mode !== 'gl' || !gl || event.ctrlKey) return;
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.2) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 32 : 1;
    position += event.deltaX * unit / gl.spacing;
    wheeling = true;
    window.clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => { wheeling = false; release(); }, 110);
    invalidate();
  }, { passive: false, signal });

  /* keyboard, buttons, focus */
  document.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const focused = document.activeElement;
    const inside = !!focused && hero.contains(focused);
    if (!inside && focused && focused !== document.body) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (!inside && (rect.bottom < 80 || rect.top > window.innerHeight - 80)) return;
    event.preventDefault();
    stepBy(event.key === 'ArrowRight' ? 1 : -1);
  }, { signal });

  hero.querySelector('[data-stage-prev]').addEventListener('click', () => stepBy(-1), { signal });
  hero.querySelector('[data-stage-next]').addEventListener('click', () => stepBy(1), { signal });
  openButton.addEventListener('click', () => slides[active].click(), { signal });
  slides.forEach((slide, index) => {
    slide.addEventListener('focus', () => {
      if (index === active) return;
      if (mode === 'gl') goTo(index);
      else if (slide.matches(':focus-visible')) scrollToSlide(index);
    }, { signal });
  });

  /* lifecycle */
  const resizeObserver = new ResizeObserver(resizeStage);
  resizeObserver.observe(stage);
  const visibility = new IntersectionObserver(entries => {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) invalidate();
    else { cancelAnimationFrame(frame); frame = 0; }
  });
  visibility.observe(stage);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
    else invalidate();
  }, { signal });
  const onModeChange = () => {
    if (reducedMotion.matches) useFallback();
    else { mode = 'css'; void chooseMode(); }
  };
  reducedMotion.addEventListener('change', onModeChange, { signal });

  if (reducedMotion.matches) hero.dataset.mode = 'css';

  void chooseMode();

  function show(index) {
    if (mode === 'gl') { goTo(index); return; }
    setActive(wrap(index));
    scrollToSlide(wrap(index), true);
  }

  return {
    goTo: show,
    teardown() {
      disposed = true;
      controller.abort();
      resizeObserver.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(scrollFrame);
      stopGL();
    },
  };
}
