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
