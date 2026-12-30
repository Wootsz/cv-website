// Language toggle (EN/NL). The initial language is set by a tiny inline
// script in each page's <head> so the page never flashes the wrong language.
(function () {
  var root = document.documentElement;

  function apply(lang) {
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    var t = root.getAttribute('data-title-' + lang);
    if (t) document.title = t;
    var d = document.querySelector('meta[name="description"]');
    var dv = root.getAttribute('data-desc-' + lang);
    if (d && dv) d.setAttribute('content', dv);
    document.querySelectorAll('.lang-toggle').forEach(function (btn) {
      btn.innerHTML = lang === 'nl' ? '<b>NL</b> · EN' : '<b>EN</b> · NL';
      btn.setAttribute('aria-label', lang === 'nl' ? 'Switch to English' : 'Schakel naar Nederlands');
    });
    document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }

  document.addEventListener('DOMContentLoaded', function () {
    apply(root.getAttribute('data-lang') || 'en');
    document.querySelectorAll('.lang-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = root.getAttribute('data-lang') === 'nl' ? 'en' : 'nl';
        try { localStorage.setItem('lang', next); } catch (e) {}
        apply(next);
      });
    });
    var y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
  });
})();
