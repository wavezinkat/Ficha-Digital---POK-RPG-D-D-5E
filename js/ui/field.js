/* A mesa só é iniciada quando alguém abre uma ficha, uma ferramenta ou o guia. */
(() => {
  const scripts = Array.from(document.querySelector('#game-scripts').content.querySelectorAll('script'), tag => tag.src);
  const loaded = new Map();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function animateOnIntent(button, sprite) {
    const still = sprite.getAttribute('src');
    function updateSprite() {
      const animate = !motion.matches && button.matches(':hover,:focus-visible');
      const src = animate ? sprite.dataset.animatedSrc : still;
      if (sprite.getAttribute('src') !== src) sprite.src = src;
    }
    for (const event of ['pointerenter','pointerleave','focus','blur']) button.addEventListener(event, updateSprite);
    motion.addEventListener('change', updateSprite);
  }
  let game, next = 0, hinted = 0, entering = false;
  function loadScript(path) {
    const url = new URL(path, document.baseURI).href;
    if (!loaded.has(url)) {
      const request = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = url;
        script.onload = resolve;
        script.onerror = () => {
          loaded.delete(url);
          script.remove();
          reject(new Error('Não foi possível carregar ' + url.split('/').pop()));
        };
        document.head.append(script);
      });
      loaded.set(url, request);
    }
    return loaded.get(url);
  }
  const styles = new Map();
  function prepareStyles() {
    const anchor = document.getElementById('field-style');
    return Promise.all(Array.from(document.getElementById('game-styles').content.querySelectorAll('link'), tag => {
      if (!styles.has(tag.href)) {
        styles.set(tag.href, new Promise((resolve, reject) => {
          const link = tag.cloneNode();
          link.onload = resolve;
          link.onerror = () => { styles.delete(tag.href); link.remove(); reject(new Error('Não foi possível carregar o visual da mesa')); };
          anchor.before(link);
        }));
      }
      return styles.get(tag.href);
    }));
  }
  function preloadScripts() {
    if (location.protocol === 'file:') return;
    while (hinted < Math.min(next + 6, scripts.length)) {
      const url = scripts[hinted++];
      if (loaded.has(url)) continue;
      const link = document.createElement('link');
      link.rel = 'preload';
      link.as = 'script';
      link.href = url;
      document.head.append(link);
    }
  }
  async function prepareGame() {
    if (!game) {
      game = (async () => {
        preloadScripts();
        await prepareStyles();
        while (next < scripts.length) {
          await loadScript(scripts[next]);
          next++;
          preloadScripts();
        }
      })().catch(error => { game = null; throw error; });
    }
    return game;
  }
  function prepareGuide() {
    return Promise.all(['js/data/inventory-data.js','js/data/pokedex-data.js','js/data/pokemon-types.js',
      'js/features/type-chart.js','js/guide/knowledge.js'].map(loadScript));
  }
  const previewAudio = new Audio();
  previewAudio.preload = 'none';
  window.FieldDesk = { loadScript, prepareGuide, prepareGame, previewAudio, animateOnIntent };
  const status = document.createElement('span');
  status.className = 'field-load';
  status.setAttribute('role', 'status');
  document.body.append(status);
  document.querySelector('#start').addEventListener('click', async event => {
    const button = event.target.closest('[data-entry]');
    if (!button || entering) return;
    entering = true;
    button.setAttribute('aria-busy', 'true');
    status.textContent = 'Abrindo a mesa…';
    try {
      await prepareGame();
      status.textContent = '';
      ({new: wizOpen, library: libOpen, master: masterEntry, random: diceAsk})[button.dataset.entry]();
    } catch (error) {
      status.textContent = error.message + '. Toque de novo para tentar.';
    } finally {
      button.removeAttribute('aria-busy');
      entering = false;
    }
  });

  const sound = document.querySelector('#field-audio');
  const settings = () => {
    try { return {m:1, s:1, ...JSON.parse(localStorage.getItem('pokeRpgAudio'))}; }
    catch { return {m:1, s:1}; }
  };
  function drawAudio() {
    const prefs = typeof AU === 'undefined' ? settings() : AU;
    const on = !!(prefs.m || prefs.s);
    sound.querySelector('span').textContent = on ? 'Som ligado' : 'Som desligado';
    sound.querySelector('i').className = 'fas fa-volume-' + (on ? 'high' : 'xmark');
    sound.setAttribute('aria-label', on ? 'Silenciar áudio' : 'Ligar áudio');
    sound.setAttribute('aria-pressed', String(on));
  }
  sound.addEventListener('click', async () => {
    const prefs = typeof AU === 'undefined' ? settings() : AU;
    if (prefs.m || prefs.s) {
      prefs.previousSound = [prefs.m, prefs.s];
      prefs.m = prefs.s = 0;
    } else {
      [prefs.m, prefs.s] = prefs.previousSound || [1,1];
    }
    try { localStorage.setItem('pokeRpgAudio', JSON.stringify(prefs)); } catch {}
    if (typeof AU !== 'undefined') {
      for (const [key, id] of [['m','au-m'],['s','au-s']]) {
        const checkbox = document.getElementById(id);
        if (checkbox) checkbox.checked = !!prefs[key];
      }
      applyAu();
    } else if (prefs.m) {
      try {
        await loadScript('music/playlist.js');
        if (typeof AU !== 'undefined' || !settings().m) return drawAudio();
        let saved = {};
        try { saved = JSON.parse(localStorage.getItem('pokeRpgMusic')) || {}; } catch {}
        const track = MUSIC_LIST.find(t => t.f === saved.track) || MUSIC_LIST[0];
        if (track) {
          previewAudio.src = track.f;
          previewAudio.volume = prefs.mv ?? .3;
          previewAudio.loop = true;
          await previewAudio.play();
        }
      } catch { /* O próximo gesto na mesa também pode iniciar a reprodução. */ }
    } else {
      previewAudio.pause();
    }
    drawAudio();
  });
  drawAudio();
  new MutationObserver(drawAudio).observe(document.getElementById('start'), {attributes:true, attributeFilter:['class']});
  document.getElementById('dock').addEventListener('keydown', event => {
    const tabs = [...event.currentTarget.querySelectorAll('button[data-w]')];
    const current = tabs.indexOf(event.target);
    if (current < 0 || !['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length-1 :
      (current + (event.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[index].focus();
    tabs[index].click();
  });
})();
