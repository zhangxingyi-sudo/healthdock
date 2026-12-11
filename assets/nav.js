// Header menus: close an open menu on outside click, on Escape, or when another menu opens. No network calls.
(function () {
  'use strict';
  function menus() { return document.querySelectorAll('.nav-menu[open]'); }
  document.addEventListener('click', function (ev) {
    menus().forEach(function (m) { if (!m.contains(ev.target)) m.removeAttribute('open'); });
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    menus().forEach(function (m) { m.removeAttribute('open'); });
  });
})();
