const isAndroid =
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '');

/**
 * Dark inside the Android WebView shell, and whatever the OS asks for on the web.
 * The tokens in index.css are already dark, so this only pins the `.dark` class.
 */
export function initTheme() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const apply = (dark) => root.classList.toggle('dark', !!dark);

  if (isAndroid) {
    apply(true);
    return;
  }

  const query = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (!query) {
    apply(true);
    return;
  }

  apply(query.matches);
  const onChange = (event) => apply(event.matches);
  if (query.addEventListener) query.addEventListener('change', onChange);
  else if (query.addListener) query.addListener(onChange);
}