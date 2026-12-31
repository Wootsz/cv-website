// Sets language and theme before anything is drawn. The other pages do this
// with inline scripts; here the security policy in _headers doesn't allow those.
(function () {
  var root = document.documentElement, l, t;
  try { l = localStorage.getItem('lang'); t = localStorage.getItem('theme'); } catch (e) {}
  if (l !== 'en' && l !== 'nl') l = (navigator.language || '').toLowerCase().indexOf('nl') === 0 ? 'nl' : 'en';
  if (!/^(normal|sunny|nature|ocean|dark)$/.test(t)) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'normal';
  root.setAttribute('data-lang', l);
  root.setAttribute('data-theme', t);
})();
