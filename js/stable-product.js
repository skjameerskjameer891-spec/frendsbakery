(() => {
  'use strict';

  function normalize(value) {
    return String(value || '').trim().replace(/\s+/g, ' ');
  }

  window.addProduct = function () {
    const name = normalize(document.getElementById('pn')?.value);
    const category = normalize(document.getElementById('pcat')?.value) || 'General';
    const cost = Number(document.getElementById('pc')?.value || 0);
    const price = Number(document.getElementById('pp')?.value || 0);
    const stock = Number(document.getElementById('ps')?.value || 0);
    const min = Number(document.getElementById('pmin')?.value || 5);

    if (!name) return toast('Enter product name');
    if (!Number.isFinite(cost) || cost < 0) return toast('Enter a valid cost price');
    if (!Number.isFinite(price) || price < 0) return toast('Enter a valid selling price');
    if (!Number.isFinite(stock) || stock < 0) return toast('Enter a valid opening stock');
    if (!Number.isFinite(min) || min < 0) return toast('Enter a valid minimum stock');

    const existing = db.products.find(product => normalize(product.name).toLowerCase() === name.toLowerCase());
    if (existing) {
      existing.name = name;
      existing.cat = category;
      existing.cost = cost;
      existing.price = price;
      existing.stock = Number(existing.stock || 0) + stock;
      existing.min = min;
      existing.active = true;
      audit('Product updated ' + name);
      save();
      render();
      toast('Product updated — ' + name);
      return;
    }

    const id = Date.now();
    db.products.push({
      id,
      name,
      sku: 'SKU' + String(id).slice(-7),
      cat: category,
      cost,
      price,
      stock,
      min,
      unit: 'pc',
      tax: 0,
      active: true
    });
    db.stockMoves.push(today() + ' • ' + name + ' +' + stock + ' (Opening stock)');
    audit('Product added ' + name);
    save();
    render();
    toast('Product added — ' + name);
  };

  const installFormRepair = () => {
    if (!document.querySelector('#app h2')?.textContent.includes('Products')) return;

    document.querySelectorAll('#app input').forEach(input => {
      input.disabled = false;
      input.readOnly = false;
      input.style.pointerEvents = 'auto';
      input.style.opacity = '1';
    });

    const nameInput = document.getElementById('pn');
    if (nameInput) {
      nameInput.autocomplete = 'off';
      nameInput.spellcheck = true;
      nameInput.removeAttribute('readonly');
    }
  };

  const observer = new MutationObserver(installFormRepair);
  observer.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  installFormRepair();

  const originalRender = window.render;
  window.render = function () {
    originalRender();

    if (typeof page !== 'undefined' && page === 'reports') {
      document.querySelectorAll('#app .product-report-card').forEach(card => card.remove());

      const totalsByProduct = new Map();
      (db.sales || []).filter(sale => sale.status === 'Completed').forEach(sale => {
        (sale.items || []).forEach(item => {
          const row = totalsByProduct.get(item.name) || { quantity: 0, revenue: 0, cost: 0 };
          row.quantity += Number(item.qty || 0);
          row.revenue += Number(item.qty || 0) * Number(item.price || 0);
          row.cost += Number(item.qty || 0) * Number(item.cost || 0);
          totalsByProduct.set(item.name, row);
        });
      });

      const rows = [...totalsByProduct.entries()].sort((a, b) => b[1].revenue - a[1].revenue);
      const reportCard = document.createElement('div');
      reportCard.className = 'card product-report-card';
      reportCard.innerHTML = '<h3>Product-wise Sales</h3>' + (rows.length
        ? rows.map(([name, row]) => `<p>${escapeHtml(name)}: <b>${row.quantity} units</b>, revenue ${fmt(row.revenue)}, profit ${fmt(row.revenue - row.cost)}</p>`).join('')
        : '<p class="muted">No completed product sales yet.</p>');

      document.querySelector('#app')?.appendChild(reportCard);
    }

    installFormRepair();
  };
})();
