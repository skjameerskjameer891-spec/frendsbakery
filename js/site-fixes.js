(() => {
  'use strict';

  const originalAddProduct = window.addProduct;
  window.addProduct = function () {
    const name = document.getElementById('pn')?.value.trim();
    const cat = document.getElementById('pcat')?.value.trim() || 'General';
    const cost = Number(document.getElementById('pc')?.value);
    const price = Number(document.getElementById('pp')?.value);
    const stock = Number(document.getElementById('ps')?.value);
    const min = Number(document.getElementById('pmin')?.value ?? 5);

    if (!name) return toast('Enter product name');
    if (!Number.isFinite(cost) || cost < 0) return toast('Enter a valid cost price');
    if (!Number.isFinite(price) || price < 0) return toast('Enter a valid selling price');
    if (!Number.isFinite(stock) || stock < 0) return toast('Enter a valid opening stock');
    if (!Number.isFinite(min) || min < 0) return toast('Enter a valid minimum stock');
    if (db.products.some(p => p.name.toLowerCase() === name.toLowerCase())) return toast('A product with this name already exists');

    const id = Date.now();
    db.products.push({ id, name, sku: 'SKU' + String(id).slice(-7), cat, cost, price, stock, min, unit: 'pc', tax: 0, active: true });
    db.stockMoves.push(today() + ' • ' + name + ' +' + stock + ' (Opening stock)');
    audit('Product added ' + name);
    save();
    render();
    toast('Product added — visible in sales and reports');
  };

  window.totals = function (list) {
    list = (list || []).filter(s => s.status === 'Completed');
    let gross = 0, disc = 0, cogs = 0, tax = 0;
    list.forEach(s => {
      (s.items || []).forEach(i => { gross += Number(i.qty || 0) * Number(i.price || 0); cogs += Number(i.qty || 0) * Number(i.cost || 0); });
      disc += Number(s.discount || 0);
      tax += Number(s.tax || 0);
    });
    const net = gross - disc;
    const exp = scoped(db.expenses).filter(e => !e.deleted).reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const gp = net - cogs;
    return { gross, disc, tax, net, cogs, gp, exp, np: gp - exp, orders: list.length };
  };

  window.delExpense = function (id) {
    const expense = db.expenses.find(e => String(e.id) === String(id));
    if (!expense) return;
    if (!confirm('Archive this expense? The historical record will be kept.')) return;
    expense.deleted = true;
    audit('Expense archived ' + expense.cat + ' ' + fmt(expense.amount));
    save(); render(); toast('Expense archived; history preserved');
  };

  window.delProduct = function (id) {
    if (!confirm('Archive this product? Past sales and analytics remain available.')) return;
    const product = db.products.find(p => String(p.id) === String(id));
    if (!product) return;
    product.active = false;
    audit('Product archived ' + product.name);
    save(); render(); toast('Product archived; historical data preserved');
  };

  window.addSale = function () {
    const productId = document.getElementById('pid')?.value;
    const product = db.products.find(p => String(p.id) === String(productId) && p.active);
    const qty = Number(document.getElementById('qty')?.value);
    if (!product) return toast('Select an active product');
    if (!Number.isFinite(qty) || qty < 1) return toast('Enter a valid quantity');
    if (qty > Number(product.stock)) return toast('Not enough stock. Only ' + product.stock + ' left');

    const inv = 'FB-INV-' + String(db.sales.length + 1).padStart(4, '0');
    db.sales.push({
      id: Date.now(), inv, date: document.getElementById('sdate')?.value || today(),
      branch: Number(document.getElementById('br')?.value || 1), customer: document.getElementById('cust')?.value,
      items: [{ pid: product.id, name: product.name, qty, price: product.price, cost: product.cost }],
      discount: Number(document.getElementById('disc')?.value || 0), tax: Number(document.getElementById('tax')?.value || 0),
      pay: document.getElementById('pay')?.value || 'Cash', status: 'Completed', staff: 'Owner'
    });
    product.stock = Math.max(0, Number(product.stock) - qty);
    db.stockMoves.push(today() + ' • ' + product.name + ' -' + qty + ' (Sale ' + inv + ')');
    audit('Sale ' + inv + ' ' + fmt(qty * product.price));
    save(); toast('Sale saved ' + inv); show('sales');
  };

  const originalRender = window.render;
  window.render = function () {
    originalRender();

    if (page === 'reports') {
      const report = document.getElementById('rep');
      if (!report) {
        const map = new Map();
        db.sales.filter(s => s.status === 'Completed').forEach(s => (s.items || []).forEach(i => {
          const row = map.get(i.name) || { qty: 0, revenue: 0, cost: 0 };
          row.qty += Number(i.qty || 0);
          row.revenue += Number(i.qty || 0) * Number(i.price || 0);
          row.cost += Number(i.qty || 0) * Number(i.cost || 0);
          map.set(i.name, row);
        }));
        const cards = [...map.entries()].sort((a,b) => b[1].revenue-a[1].revenue).map(([name,v]) => `<p>${name}: <b>${v.qty} units</b>, revenue ${fmt(v.revenue)}, profit ${fmt(v.revenue-v.cost)}</p>`).join('');
        const host = document.querySelector('#app .row');
        if (host) host.insertAdjacentHTML('afterend', `<div class="card"><h3>Product-wise Sales</h3>${cards || '<p class="muted">No completed product sales yet.</p>'}</div>`);
      }
    }

    if (page === 'customers') {
      document.querySelectorAll('#app .card').forEach(card => {
        if (card.textContent.includes('SILVER ELIGIBLE') || card.textContent.includes('GOLD ELIGIBLE') || card.textContent.includes('PLATINUM ELIGIBLE')) {
          const nameMatch = card.querySelector('b')?.textContent.match(/(FB-\d+)/);
          if (!nameMatch) return;
          const sales = db.sales.filter(s => s.customer === nameMatch[1] && s.status === 'Completed');
          const totalsByAmount = {};
          sales.forEach(s => { const amount = Math.round(saleNet(s)); totalsByAmount[amount] = (totalsByAmount[amount] || 0) + 1; });
          const common = Object.entries(totalsByAmount).sort((a,b) => b[1]-a[1])[0];
          card.querySelectorAll('p').forEach(p => { if (/ELIGIBLE|₹300|₹500|₹700/.test(p.textContent)) p.remove(); });
          card.querySelectorAll('.bar').forEach(bar => bar.remove());
          card.insertAdjacentHTML('beforeend', `<p><b>Lifetime purchases:</b> ${sales.length}</p><p><b>Most common purchase amount:</b> ${common ? fmt(common[0]) + ' (' + common[1] + ' purchases)' : 'No purchases yet'}</p>`);
        }
      });
    }

    if (page === 'expenses') {
      document.querySelectorAll('#app .card').forEach(card => {
        if (card.textContent.includes('Archive')) card.remove();
      });
    }
  };
})();
