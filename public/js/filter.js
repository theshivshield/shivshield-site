// Topic filter for listing pages. Without JavaScript every item simply stays visible.
(function () {
  document.querySelectorAll('[data-filter-group]').forEach(function (group) {
    var items = document.querySelectorAll('[data-topic]');
    group.hidden = false;
    group.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      var topic = btn.getAttribute('data-filter');
      group.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      items.forEach(function (item) {
        item.hidden = topic !== 'all' && item.getAttribute('data-topic') !== topic;
      });
    });
  });
})();
