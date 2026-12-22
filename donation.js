(() => {
  const upiId = 'biswarupdey@fam';
  const payee = 'TheRook Developer';
  const amountInput = document.getElementById('donationAmount');
  const qr = document.getElementById('upiQr');
  const payLink = document.getElementById('upiPay');
  const hint = document.getElementById('qrHint');
  const basePayment = () => {
    const params = new URLSearchParams({ pa: upiId, pn: payee, cu: 'INR' });
    const raw = amountInput.value.trim();
    if (raw) {
      const amount = Number(raw);
      if (Number.isFinite(amount) && amount > 0) params.set('am', amount.toFixed(2));
    }
    return 'upi://pay?' + params.toString();
  };
  const updatePayment = () => {
    const raw = amountInput.value.trim();
    const amount = Number(raw);
    const valid = !raw || (Number.isFinite(amount) && amount > 0);
    amountInput.setCustomValidity(valid ? '' : 'Enter an amount greater than zero.');
    const uri = basePayment();
    payLink.href = uri;
    qr.src = 'https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=' + encodeURIComponent(uri);
    hint.textContent = raw && valid
      ? 'Scan to pay ₹' + amount.toFixed(2) + ' using a UPI app.'
      : 'Scan with a UPI app. You can enter the amount in your app.';
  };
  amountInput.addEventListener('input', updatePayment);
  payLink.addEventListener('click', event => {
    if (amountInput.value.trim() && !amountInput.reportValidity()) event.preventDefault();
  });
  document.getElementById('copyUpi').addEventListener('click', async () => {
    const button = document.getElementById('copyUpi');
    try {
      await navigator.clipboard.writeText(upiId);
      button.textContent = 'COPIED';
    } catch {
      button.textContent = upiId;
    }
    setTimeout(() => { button.textContent = 'COPY'; }, 1800);
  });
  updatePayment();
})();