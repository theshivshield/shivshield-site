// Studio helpers: confirm before deleting, and resumable (tus) video uploads straight to
// Cloudflare Stream, so large recordings never pass through the website's server.
(function () {
  document.querySelectorAll('form[data-confirm]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      if (!window.confirm(form.getAttribute('data-confirm'))) e.preventDefault();
    });
  });

  // Stream requires chunks of at least 5 MiB in multiples of 256 KiB (the last chunk may be smaller).
  var CHUNK = 50 * 1024 * 1024;
  var MAX_RETRIES = 5;

  function post(url, data) {
    var body = new FormData();
    Object.keys(data).forEach(function (k) { body.append(k, data[k]); });
    return fetch(url, { method: 'POST', body: body, credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); });
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function serverOffset(uploadUrl) {
    return fetch(uploadUrl, { method: 'HEAD', headers: { 'Tus-Resumable': '1.0.0' } }).then(function (r) {
      var o = r.headers.get('Upload-Offset');
      return o === null ? null : Number(o);
    });
  }

  function sendChunk(uploadUrl, file, offset) {
    var end = Math.min(offset + CHUNK, file.size);
    return fetch(uploadUrl, {
      method: 'PATCH',
      headers: { 'Tus-Resumable': '1.0.0', 'Upload-Offset': String(offset), 'Content-Type': 'application/offset+octet-stream' },
      body: file.slice(offset, end),
    }).then(function (r) {
      if (!r.ok) throw new Error('chunk ' + r.status);
      var o = r.headers.get('Upload-Offset');
      return o === null ? end : Number(o);
    });
  }

  function upload(uploadUrl, file, onProgress) {
    var offset = 0;
    var retries = 0;
    function next() {
      if (offset >= file.size) return Promise.resolve();
      return sendChunk(uploadUrl, file, offset).then(function (o) {
        offset = o;
        retries = 0;
        onProgress(offset / file.size);
        return next();
      }, function () {
        if (++retries > MAX_RETRIES) throw new Error('The upload kept failing. Check your connection and try again.');
        return wait(1000 * Math.pow(2, retries)).then(function () {
          return serverOffset(uploadUrl).then(function (o) { if (o !== null) offset = o; }, function () {});
        }).then(next);
      });
    }
    return next();
  }

  document.querySelectorAll('form.video-upload').forEach(function (form) {
    var status = form.querySelector('.status');
    var bar = form.querySelector('progress');
    var button = form.querySelector('button');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var file = form.elements.file.files[0];
      var title = form.elements.title.value.trim();
      if (!file || !title) return;
      button.disabled = true;
      bar.hidden = false;
      status.textContent = 'Preparing upload...';
      var platform = form.getAttribute('data-platform');
      var moduleNo = form.getAttribute('data-module');
      var assetId = null;
      post('/api/studio/video', { platform: platform, module: moduleNo, title: title, size: String(file.size), filename: file.name })
        .then(function (res) {
          if (!res.ok) throw new Error(res.error || 'The upload could not start.');
          assetId = res.assetId;
          window.addEventListener('beforeunload', warn);
          return upload(res.uploadUrl, file, function (p) {
            bar.value = Math.round(p * 100);
            status.textContent = 'Uploading: ' + Math.round(p * 100) + '%. Keep this tab open.';
          });
        })
        .then(function () {
          window.removeEventListener('beforeunload', warn);
          status.textContent = 'Uploaded. Stream is now processing the video; this takes a few minutes.';
          return post('/api/studio/asset', { id: assetId, action: 'refresh' }).catch(function () {});
        })
        .then(function () {
          window.location.assign('/studio?platform=' + encodeURIComponent(platform) + '&m=uploaded#module-' + moduleNo);
        })
        .catch(function (err) {
          window.removeEventListener('beforeunload', warn);
          status.textContent = err && err.message ? err.message : 'The upload failed. Please try again.';
          button.disabled = false;
        });
    });
  });

  function warn(e) { e.preventDefault(); e.returnValue = ''; }
})();
