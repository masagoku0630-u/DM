/* 商品一覧・カード一覧などのスマホ用ナビゲーション。 */
(() => {
  const button = document.querySelector('.menu-button');
  const nav = document.querySelector('.global-nav');
  if (!button || !nav) return;
  nav.id ||= 'global-nav';
  button.setAttribute('aria-controls', nav.id);
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    button.setAttribute('aria-expanded', String(nav.classList.toggle('is-open')));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      nav.classList.remove('is-open');
      button.setAttribute('aria-expanded', 'false');
      button.focus();
    }
  });

  const assets = new URL('assets/', document.currentScript.src);
  document.addEventListener('DOMContentLoaded', () => {
    if (document.querySelector('script[src$="/portfolio-return.js"]')) return;
    if (!document.querySelector('link[href$="/portfolio-return.css"]')) {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = new URL('portfolio-return.css', assets).href;
      document.head.append(style);
    }
    const script = document.createElement('script');
    script.src = new URL('portfolio-return.js', assets).href;
    document.head.append(script);
  });
})();
