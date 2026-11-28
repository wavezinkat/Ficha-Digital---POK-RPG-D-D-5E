/* Tema claro/escuro: guardado no navegador e aplicado antes da tela aparecer. */
(() => {
  const KEY = 'pokeRpgTheme', root = document.documentElement;
  const read = () => { try { return localStorage.getItem(KEY) === 'dark'; } catch (e) { return false; } };
  const sync = on => {
    root.classList.toggle('dark', on);
    document.querySelectorAll('.dark-switch input').forEach(i => { i.checked = on; });
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta && !meta.dataset.light) meta.dataset.light = meta.content;
    if (meta) meta.content = on ? '#101619' : meta.dataset.light;
  };
  window.setDarkMode = on => { on = !!on; try { localStorage.setItem(KEY, on ? 'dark' : 'light'); } catch (e) {} sync(on); };
  window.isDarkMode = () => root.classList.contains('dark');
  root.classList.toggle('dark', read());
  document.addEventListener('DOMContentLoaded', () => sync(read()));
  document.addEventListener('change', e => { if (e.target.matches('.dark-switch input')) window.setDarkMode(e.target.checked); });
})();
