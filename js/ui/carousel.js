/* Carrossel "Melhores treinadores" da página inicial: setas, bolinhas, deslizar no celular e rotação automática. */
(() => {
  const root = document.getElementById('trainer-carousel');
  if (!root) return;
  const track = root.querySelector('.tc-track');
  const slides = [...root.querySelectorAll('.tc-slide')];
  const dots = root.querySelector('.tc-dots');
  const play = root.querySelector('.tc-play');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const DELAY = 6500;
  let index = 0, timer = 0, paused = motion.matches, hover = false;
  let visible = !('IntersectionObserver' in window);

  slides.forEach((slide, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', 'Ver ' + slide.querySelector('h3').textContent);
    dot.onclick = () => go(i);
    dots.append(dot);
  });

  function draw() {
    for (const image of slides[index].querySelectorAll('img[data-src]')) {
      image.src = image.dataset.src;
      image.removeAttribute('data-src');
    }
    track.style.transform = 'translateX(' + (-index * 100) + '%)';
    slides.forEach((slide, i) => {
      slide.toggleAttribute('inert', i !== index);
      slide.setAttribute('aria-hidden', String(i !== index));
    });
    [...dots.children].forEach((dot, i) => {
      dot.classList.toggle('on', i === index);
      dot.setAttribute('aria-selected', String(i === index));
    });
    play.setAttribute('aria-label', paused ? 'Retomar rotação' : 'Pausar rotação');
    play.firstElementChild.className = 'fas fa-' + (paused ? 'play' : 'pause');
    track.setAttribute('aria-live', paused || hover ? 'polite' : 'off');
  }
  function schedule() {
    clearTimeout(timer);
    if (!visible || paused || hover || document.hidden || motion.matches) return;
    timer = setTimeout(() => go(index + 1), DELAY);
  }
  function go(i) {
    index = (i + slides.length) % slides.length;
    draw();
    schedule();
  }
  root.querySelectorAll('.tc-nav').forEach(button => button.onclick = () => go(index + Number(button.dataset.dir)));
  play.onclick = () => { paused = !paused; draw(); schedule(); };
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; draw(); schedule(); } });
  root.addEventListener('pointerleave', () => { hover = false; draw(); schedule(); });
  root.addEventListener('focusin', () => { hover = true; schedule(); });
  root.addEventListener('focusout', () => { hover = root.matches(':hover'); schedule(); });
  document.addEventListener('visibilitychange', schedule);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }).observe(root);
  }
  motion.addEventListener('change', () => { if (motion.matches) paused = true; draw(); schedule(); });
  root.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { go(index - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(index + 1); e.preventDefault(); }
  });

  /* deslizar com o dedo */
  let startX = null, startY = 0;
  track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { startX = e.clientX; startY = e.clientY; } });
  track.addEventListener('pointerup', e => {
    if (startX == null) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    startX = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
  });
  track.addEventListener('pointercancel', () => { startX = null; });

  root.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(Number(b.dataset.go)));

  draw();
  schedule();
})();
