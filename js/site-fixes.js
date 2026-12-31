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

  function nextCustomerId() {
    const max = db.customers.reduce((n, c) => {
      const match = String(c.id || '').match(/(\d+)$/);
      return Math.max(n, match ? Number(match[1]) : 0);
    }, 0);
    return 'FB-' + String(max + 1).padStart(5, '0');
  }

  window.addCustomer = function () {
    const name = document.getElementById('cn')?.value.trim();
    const phone = document.getElementById('cp')?.value.trim() || '';
    if (!name) return toast('Enter customer name');
    const existing = db.customers.find(c => c.name.toLowerCase() === name.toLowerCase() && c.phone === phone);
    if (existing) return toast('Customer already exists: ' + existing.id);
    const id = nextCustomerId();
    db.customers.push({ id, name, phone });
    audit('Customer added ' + id + ' ' + name);
    save(); render(); toast('Customer created ' + id);
  };

  window.deleteCustomerData = function (customerId) {
    const customer = db.customers.find(item => String(item.id) === String(customerId));
    if (!customer) return toast('Select a customer to delete');

    const linkedSales = salesForCustomer(customer);
    if (!confirm(`Permanently delete customer "${customer.name}" and ${linkedSales.length} linked sales from all branches? This cannot be undone. Product stock will not be changed.`)) return;

    const saleIds = linkedSales.filter(sale => sale.id !== undefined && sale.id !== null).map(sale => String(sale.id));
    const saleSet = new Set(linkedSales);
    db.customers = db.customers.filter(item => String(item.id) !== String(customer.id));
    db.sales = db.sales.filter(sale => !saleSet.has(sale));
    db.deletedCustomerIds = [...new Set([...(db.deletedCustomerIds || []).map(String), String(customer.id)])];
    db.deletedSaleIds = [...new Set([...(db.deletedSaleIds || []).map(String), ...saleIds])];

    const auditMarkers = ['Customer added ' + customer.id, 'Customer ' + customer.id];
    db.audit = (db.audit || []).filter(entry => !auditMarkers.some(marker => String(entry).includes(marker)));
    audit('Customer data deleted; linked sales removed: ' + linkedSales.length);
    save();
    render();
    toast('Customer data and linked sales deleted');
  };

  window.deleteSale = function (invoice) {
    const sale = db.sales.find(item => String(item.inv) === String(invoice));
    if (!sale) return toast('Sale not found');
    const restoreStock = sale.status === 'Completed';
    if (!confirm(`Permanently delete sale "${sale.inv}"?${restoreStock ? ' Stock will be restored.' : ''} This cannot be undone.`)) return;

    if (restoreStock) {
      (sale.items || []).forEach(item => {
        const product = db.products.find(candidate => String(candidate.id) === String(item.pid));
        const quantity = Number(item.qty);
        if (!product || !Number.isFinite(quantity) || quantity <= 0) return;
        product.stock = Number(product.stock || 0) + quantity;
        db.stockMoves.push(today() + ' • ' + product.name + ' +' + quantity + ' (Deleted sale ' + sale.inv + ')');
      });
    }

    db.sales = db.sales.filter(item => item !== sale);
    const deletedSaleId = sale.id !== undefined && sale.id !== null ? sale.id : sale.inv;
    db.deletedSaleIds = [...new Set([...(db.deletedSaleIds || []).map(String), String(deletedSaleId)])];
    audit('Sale deleted ' + sale.inv);
    save();
    render();
    toast('Sale deleted' + (restoreStock ? '; stock restored' : ''));
  };

  window.deleteAuditEntry = function (index) {
    const auditIndex = Number(index);
    if (!Number.isInteger(auditIndex) || auditIndex < 0 || auditIndex >= db.audit.length) return toast('Audit entry not found');
    const entry = db.audit[auditIndex];
    if (!confirm(`Delete this audit log entry?\n\n${entry}`)) return;
    db.audit.splice(auditIndex, 1);
    save();
    render();
    toast('Audit log entry deleted');
  };

  window.addSale = function () {
    const productId = document.getElementById('pid')?.value;
    const product = db.products.find(p => String(p.id) === String(productId) && p.active);
    const qty = Number(document.getElementById('qty')?.value);
    if (!product) return toast('Select an active product');
    if (!Number.isFinite(qty) || qty < 1) return toast('Enter a valid quantity');
    if (qty > Number(product.stock)) return toast('Not enough stock. Only ' + product.stock + ' left');

    const nameInput = document.getElementById('custName');
    const customerName = nameInput?.value.trim();
    let customerId = document.getElementById('cust')?.value;
    if (customerName) {
      let customer = db.customers.find(c => c.name.toLowerCase() === customerName.toLowerCase());
      if (!customer) {
        customerId = nextCustomerId();
        customer = { id: customerId, name: customerName, phone: document.getElementById('custPhone')?.value.trim() || '' };
        db.customers.push(customer);
      } else {
        customerId = customer.id;
      }
    }

    if (!customerId) customerId = 'Walk-in';
    const inv = 'FB-INV-' + String(db.sales.length + 1).padStart(4, '0');
    db.sales.push({
      id: Date.now(), inv, date: document.getElementById('sdate')?.value || today(),
      branch: Number(document.getElementById('br')?.value || 1), customer: customerId,
      items: [{ pid: product.id, name: product.name, qty, price: product.price, cost: product.cost }],
      discount: Number(document.getElementById('disc')?.value || 0), tax: Number(document.getElementById('tax')?.value || 0),
      pay: document.getElementById('pay')?.value || 'Cash', status: 'Completed', staff: 'Owner'
    });
    product.stock = Math.max(0, Number(product.stock) - qty);
    db.stockMoves.push(today() + ' • ' + product.name + ' -' + qty + ' (Sale ' + inv + ')');
    audit('Sale ' + inv + ' • Customer ' + customerId);
    save(); toast('Sale saved ' + inv + ' for ' + customerId); show('sales');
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
      document.querySelectorAll('#app button').forEach(button => {
        if (button.textContent.includes('Add Customer')) button.textContent = 'Add Customer — ID Generated Automatically';
      });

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

    if (page === 'add-sale') {
      const customerSelect = document.getElementById('cust');
      if (customerSelect) {
        const holder = customerSelect.closest('div');
        if (holder) {
          holder.innerHTML = '<label>Customer Name</label><input id="custName" placeholder="Enter customer name"><label>Customer ID (automatic)</label><input id="custIdPreview" value="Generated when sale is saved" readonly><label>Phone (optional)</label><input id="custPhone" placeholder="Phone number">';
          document.getElementById('custName')?.addEventListener('input', event => {
            const name = event.target.value.trim();
            const found = db.customers.find(c => c.name.toLowerCase() === name.toLowerCase());
            document.getElementById('custIdPreview').value = found ? found.id : (name ? nextCustomerId() : 'Generated when sale is saved');
          });
        }
      }
    }
  };

  window.show = function (nextPage) {
    page = nextPage;
    const drawerNav = document.getElementById('drawerNav');
    if (drawerNav) drawerNav.querySelectorAll('button[data-page]').forEach(button => {
      const active = button.dataset.page === page;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    const branch = document.getElementById('branchSel');
    if (branch && branch.options.length === 0) branch.innerHTML = '<option value="0">All Branches</option>' + db.branches.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
    window.render();
    window.scrollTo(0, 0);
  };

  document.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('[data-delete-customer-id], [data-delete-sale-invoice], [data-delete-audit-index]') : null;
    if (!button) return;
    if (button.hasAttribute('data-delete-sale-invoice')) window.deleteSale(button.dataset.deleteSaleInvoice);
    else if (button.hasAttribute('data-delete-audit-index')) window.deleteAuditEntry(button.dataset.deleteAuditIndex);
    else window.deleteCustomerData(button.dataset.deleteCustomerId);
  });
})();
