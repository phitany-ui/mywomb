// My Womb wireframe: menu toggle, cookie banner, package tabs, 4R progress
(function () {
  // Mobile menu
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.querySelector('.nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Cookie banner (demo only, remembers dismissal for this browser)
  var cookie = document.querySelector('.cookie');
  if (cookie) {
    var seen = false;
    try { seen = localStorage.getItem('mw-cookie') === '1'; } catch (e) {}
    if (!seen) cookie.hidden = false;
    cookie.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        cookie.hidden = true;
        try { localStorage.setItem('mw-cookie', '1'); } catch (e) {}
      });
    });
  }

  // Package tabs: Daily / Live-in
  document.querySelectorAll('[data-tabs]').forEach(function (group) {
    var buttons = group.querySelectorAll('[role="tab"]');
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        buttons.forEach(function (b) {
          var on = b === btn;
          b.setAttribute('aria-selected', on ? 'true' : 'false');
          var panel = document.getElementById(b.getAttribute('aria-controls'));
          if (panel) panel.hidden = !on;
        });
      });
    });
  });

  // 4R page: highlight the stage in view
  var links = document.querySelectorAll('.r-progress a');
  var chapters = document.querySelectorAll('.r-chapter');
  if (links.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) {
          a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    chapters.forEach(function (c) { io.observe(c); });
  }
})();
