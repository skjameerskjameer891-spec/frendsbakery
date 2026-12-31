(() => {
  function removeFixedTiers() {
    const app = document.getElementById('app');
    if (!app) return;

    const quickTip = app.querySelector('.card h3');
    if (quickTip && quickTip.textContent === 'Quick tip') {
      quickTip.closest('.card').innerHTML = '<h3>Purchase Summary</h3><p class="muted">Every purchase amount counts toward customer loyalty. There are no fixed ₹300, ₹500 or ₹700 limits.</p>';
    }

    if (!app.querySelector('h2') || !app.querySelector('h2').textContent.includes('Customers')) return;

    app.querySelectorAll('.card').forEach(card => {
      const bold = card.querySelector('b');
      if (!bold) return;
      const match = bold.textContent.match(/(FB-\d+)/);
      if (!match || typeof db === 'undefined') return;
      if (card.querySelector('.customer-purchase-summary')) return;

      const customer = db.customers.find(item => String(item.id) === match[1]);
      if (!customer) return;
      const sales = salesForCustomer(customer).filter(s => s.status === 'Completed');
      const totalPurchases = sales.length;
      const amountCounts = {};
      sales.forEach(sale => {
        const amount = Math.round(saleNet(sale));
        amountCounts[amount] = (amountCounts[amount] || 0) + 1;
      });
      const common = Object.entries(amountCounts).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];

      const tierLines = Array.from(card.querySelectorAll('p')).filter(p => /SILVER ELIGIBLE|GOLD ELIGIBLE|PLATINUM ELIGIBLE/.test(p.textContent));
      tierLines.forEach(p => p.remove());
      card.querySelectorAll('.bar').forEach(bar => bar.remove());

      card.insertAdjacentHTML('beforeend', `<div class="customer-purchase-summary"><p><b>Lifetime purchases:</b> ${totalPurchases}</p><p><b>Most frequently purchased amount:</b> ${common ? '₹' + Number(common[0]).toLocaleString('en-IN') + ' (' + common[1] + ' purchases)' : 'No purchases yet'}</p></div>`);
    });
  }

  const observer = new MutationObserver(() => removeFixedTiers());
  observer.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  removeFixedTiers();
})();
