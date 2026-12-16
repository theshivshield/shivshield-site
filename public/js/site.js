// Mobile menu toggle. Kept as an external file so the Content Security Policy can forbid inline scripts.
(function () {
  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', function () {
    var open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    nav.classList.toggle('open', !open);
  });
})();

// Static pages cannot know who is signed in; a non-secret hint cookie switches the label.
(function () {
  if (!/(?:^|;\s*)(?:__Host-)?ss_signed_in=1/.test(document.cookie)) return;
  document.querySelectorAll('[data-account-link]').forEach(function (a) {
    a.textContent = 'My learning';
    a.setAttribute('href', '/account');
    a.classList.add('signed-in');
  });
})();

// Header shadow once the page scrolls, and a gentle fade-in for sections marked .reveal.
(function () {
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  var items = document.querySelectorAll('.reveal');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!items.length || reduce || !('IntersectionObserver' in window)) return;
  document.documentElement.classList.add('js');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(function (el) {
    // Anything already on screen shows at once, so nothing flickers on load.
    var r = el.getBoundingClientRect();
    if (r.top < window.innerHeight) el.classList.add('in');
    io.observe(el);
  });
})();

// Static pages are built ahead of time, so hide a batch row once its start date has passed.
(function () {
  var today = new Date().toISOString().slice(0, 10);
  document.querySelectorAll('[data-batch-start]').forEach(function (row) {
    if (row.getAttribute('data-batch-start') < today) row.hidden = true;
  });
})();
