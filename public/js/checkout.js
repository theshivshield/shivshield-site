// Razorpay checkout. The order (amount, currency) is created on our server; the browser only
// opens Razorpay's own payment window and hands the signed result back for verification.
(function () {
  var btn = document.getElementById('rzp-pay');
  if (!btn) return;
  var terms = document.getElementById('terms');
  var errorBox = document.getElementById('rzp-error');

  function show(message) {
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = resolve;
      s.onerror = function () { reject(new Error('load')); };
      document.head.appendChild(s);
    });
  }

  function post(url, data) {
    var body = new FormData();
    Object.keys(data).forEach(function (k) { body.append(k, data[k]); });
    return fetch(url, { method: 'POST', body: body, credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (res) { return res.json(); });
  }

  btn.addEventListener('click', function () {
    errorBox.hidden = true;
    if (!terms.checked) {
      show('Please tick the box to accept the terms and refund policy.');
      terms.focus();
      return;
    }
    btn.disabled = true;
    post('/api/pay/razorpay/order', { product: btn.getAttribute('data-product'), terms: 'yes' })
      .then(function (order) {
        if (!order.ok) throw new Error(order.error || 'Something went wrong. Please try again.');
        return loadRazorpay().then(function () { return order; }, function () {
          throw new Error('The payment window could not load. Check your connection or ad blocker and try again.');
        });
      })
      .then(function (order) {
        var rzp = new window.Razorpay({
          key: order.key,
          amount: order.amount,
          currency: order.currency,
          name: order.name,
          description: order.description,
          order_id: order.razorpayOrderId,
          prefill: order.prefill,
          theme: { color: '#0b1f3a' },
          modal: { ondismiss: function () { btn.disabled = false; } },
          handler: function (result) {
            show('Confirming your payment, please wait...');
            post('/api/pay/razorpay/verify', {
              razorpay_order_id: result.razorpay_order_id,
              razorpay_payment_id: result.razorpay_payment_id,
              razorpay_signature: result.razorpay_signature,
            }).then(function (v) {
              if (v.ok) window.location.assign(v.redirect);
              else show(v.error);
            }, function () {
              // The webhook will still confirm the payment; send the student to their account.
              window.location.assign('/account?m=paid&order=' + encodeURIComponent(order.orderId));
            });
          },
        });
        rzp.on('payment.failed', function (r) {
          show('Payment did not go through' + (r && r.error && r.error.description ? ': ' + r.error.description : '.') + ' You have not been charged. Please try again.');
          btn.disabled = false;
        });
        rzp.open();
      })
      .catch(function (e) {
        show(e && e.message ? e.message : 'Something went wrong. Please try again.');
        btn.disabled = false;
      });
  });
})();
