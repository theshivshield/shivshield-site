// Enhances the lead forms: preselects the course from the URL and submits without a page reload.
// Without JavaScript the form still posts to /api/lead and the server redirects to /thank-you.
(function () {
  var params = new URLSearchParams(location.search);
  document.querySelectorAll('form.lead-form').forEach(function (form) {
    var course = params.get('course');
    var select = form.querySelector('select[name="course"]');
    if (course && select && Array.prototype.some.call(select.options, function (o) { return o.value === course; })) {
      select.value = course;
    }
    if (params.get('waitlist') === '1') {
      var kind = form.querySelector('input[name="kind"]');
      if (kind) kind.value = 'waitlist';
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var status = form.querySelector('.form-status');
      var button = form.querySelector('button[type="submit"]');
      status.className = 'form-status';
      status.textContent = 'Sending…';
      button.disabled = true;
      fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
            location.assign('/thank-you');
          });
        })
        .catch(function (err) {
          status.classList.add('err');
          status.textContent = err.message;
          button.disabled = false;
          if (window.turnstile && window.turnstile.reset) window.turnstile.reset();
        });
    });
  });
})();
