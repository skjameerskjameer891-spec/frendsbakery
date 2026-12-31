(() => {
  'use strict';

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
    const exp = scoped(db.expenses || []).filter(e => !e.deleted).reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const gp = net - cogs;
    return { gross, disc, tax, net, cogs, gp, exp, np: gp - exp, orders: list.length };
  };

  window.delExpense = async function (id) {
    const expense = db.expenses.find(e => String(e.id) === String(id));
    if (!expense) return;
    return appDialog.runConfirmed('delete-expense:' + id, {
      title: 'Delete Expense?',
      message: 'Are you sure you want to delete this expense?',
      confirmText: 'Delete'
    }, () => {
      commitDbChange(['expenses', 'audit'], () => {
        db.expenses = db.expenses.filter(item => String(item.id) !== String(id));
        const archivedAuditEntry = `Expense archived ${expense.cat} ${fmt(expense.amount)}`;
        db.audit = (db.audit || []).filter(entry => !String(entry).includes(archivedAuditEntry));
        audit('Expense permanently deleted');
      });
      render();
      toast('Expense deleted successfully.');
    }, 'Expense deletion failed. Please try again.');
  };

  window.delProduct = async function (id) {
    const product = db.products.find(p => String(p.id) === String(id));
    if (!product || product.active === false) return;
    return appDialog.runConfirmed('archive-product:' + id, {
      title: 'Archive Product?',
      message: 'Archive this product? Past sales and stock history will be preserved.',
      confirmText: 'Archive'
    }, () => {
      commitDbChange(['products', 'audit'], () => {
        db.products = db.products.map(item => item === product ? { ...item, active: false } : item);
        audit('Product archived ' + product.name);
      });
      render();
      toast('Product archived; historical data preserved');
    }, 'Archive failed. Please try again.');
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

  window.deleteCustomerData = async function (customerId) {
    const customer = db.customers.find(item => String(item.id) === String(customerId));
    if (!customer) return toast('Select a customer to delete');

    return appDialog.runConfirmed('delete-customer:' + customer.id, {
      title: 'Delete Customer?',
      message: 'Permanently delete this customer and all linked sales across branches? Product stock will not change.',
      confirmText: 'Delete'
    }, () => {
      const currentCustomer = db.customers.find(item => String(item.id) === String(customerId));
      if (!currentCustomer) return toast('Customer not found');
      const linkedSales = salesForCustomer(currentCustomer);
      const saleIds = linkedSales.filter(sale => sale.id !== undefined && sale.id !== null).map(sale => String(sale.id));
      const saleSet = new Set(linkedSales);
      commitDbChange(['customers', 'sales', 'deletedCustomerIds', 'deletedSaleIds', 'audit'], () => {
        db.customers = db.customers.filter(item => String(item.id) !== String(currentCustomer.id));
        db.sales = db.sales.filter(sale => !saleSet.has(sale));
        db.deletedCustomerIds = [...new Set([...(db.deletedCustomerIds || []).map(String), String(currentCustomer.id)])];
        db.deletedSaleIds = [...new Set([...(db.deletedSaleIds || []).map(String), ...saleIds])];

        const auditMarkers = ['Customer added ' + currentCustomer.id, 'Customer ' + currentCustomer.id];
        db.audit = (db.audit || []).filter(entry => !auditMarkers.some(marker => String(entry).includes(marker)));
        audit('Customer data deleted; linked sales removed: ' + linkedSales.length);
      });
      render();
      toast('Customer data and linked sales deleted');
    }, 'Customer deletion failed. Please try again.');
  };

  window.deleteSale = async function (invoice) {
    const sale = db.sales.find(item => String(item.inv) === String(invoice));
    if (!sale) return toast('Sale not found');
    return appDialog.runConfirmed('delete-sale:' + sale.inv, {
      title: 'Delete Sale?',
      message: sale.status === 'Completed' ? 'Delete this sale and restore its stock?' : 'Are you sure you want to delete this sale?',
      confirmText: 'Delete'
    }, () => {
      const currentSale = db.sales.find(item => String(item.inv) === String(invoice));
      if (!currentSale) return toast('Sale not found');
      const restoreStock = currentSale.status === 'Completed';
      const restockItems = restoreStock ? (currentSale.items || []).filter(item => {
        const productExists = db.products.some(candidate => String(candidate.id) === String(item.pid));
        return productExists && Number.isFinite(Number(item.qty)) && Number(item.qty) > 0;
      }) : [];
      const quantities = new Map();
      restockItems.forEach(item => quantities.set(String(item.pid), (quantities.get(String(item.pid)) || 0) + Number(item.qty)));
      const deletedSaleId = currentSale.id !== undefined && currentSale.id !== null ? currentSale.id : currentSale.inv;
      commitDbChange(['sales', 'products', 'stockMoves', 'deletedSaleIds', 'audit'], () => {
        db.sales = db.sales.filter(item => item !== currentSale);
        db.products = db.products.map(product => quantities.has(String(product.id))
          ? { ...product, stock: Number(product.stock || 0) + quantities.get(String(product.id)) }
          : product);
        db.stockMoves = [...db.stockMoves, ...restockItems.map(item => {
          const product = db.products.find(candidate => String(candidate.id) === String(item.pid));
          return today() + ' • ' + product.name + ' +' + item.qty + ' (Deleted sale ' + currentSale.inv + ')';
        })];
        db.deletedSaleIds = [...new Set([...(db.deletedSaleIds || []).map(String), String(deletedSaleId)])];
        audit('Sale deleted ' + currentSale.inv);
      });
      render();
      toast('Sale deleted' + (restoreStock ? '; stock restored' : ''));
    }, 'Sale deletion failed. Please try again.');
  };

  window.deleteAuditEntry = async function (index) {
    const auditIndex = Number(index);
    if (!Number.isInteger(auditIndex) || auditIndex < 0 || auditIndex >= db.audit.length) return toast('Audit entry not found');
    const entry = db.audit[auditIndex];
    const occurrence = db.audit.slice(0, auditIndex).filter(item => item === entry).length;
    return appDialog.runConfirmed('delete-audit:' + entry + ':' + occurrence, {
      title: 'Delete Audit Entry?',
      message: 'Are you sure you want to delete this audit entry?',
      confirmText: 'Delete'
    }, () => {
      let matches = 0;
      const currentIndex = db.audit.findIndex(item => {
        if (item !== entry) return false;
        if (matches === occurrence) return true;
        matches++;
        return false;
      });
      if (currentIndex < 0) return toast('Audit entry not found');
      commitDbChange(['audit'], () => { db.audit = db.audit.filter((item, index) => index !== currentIndex); });
      render();
      toast('Audit log entry deleted');
    }, 'Audit entry deletion failed. Please try again.');
  };

  let saleInProgress = false;
  window.addSale = function () {
    if (saleInProgress) return;
    saleInProgress = true;
    const submitButton = document.getElementById('saveSaleBtn');
    if (submitButton) submitButton.disabled = true;
    try {
      const productId = document.getElementById('pid')?.value;
      const product = db.products.find(p => String(p.id) === String(productId) && p.active !== false);
      const qty = Number(document.getElementById('qty')?.value);
      const discount = Number(document.getElementById('disc')?.value || 0);
      const tax = Number(document.getElementById('tax')?.value || 0);
      if (!product) return toast('Select an active product');
      if (!Number.isFinite(qty) || qty <= 0) return toast('Enter a valid quantity');
      if (!Number.isFinite(product.stock) || qty > Number(product.stock)) return toast('Not enough stock. Only ' + product.stock + ' left');
      if (!Number.isFinite(discount) || discount < 0 || !Number.isFinite(tax) || tax < 0) return toast('Enter valid discount and tax amounts');

      const customerName = document.getElementById('custName')?.value.trim();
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
      const invoices = new Set(db.sales.map(sale => String(sale.inv)));
      let number = db.sales.length + 1;
      let inv = 'FB-INV-' + String(number).padStart(4, '0');
      while (invoices.has(inv)) {
        number++;
        inv = 'FB-INV-' + String(number).padStart(4, '0');
      }
      let id = Date.now();
      while (db.sales.some(sale => Number(sale.id) === id)) id++;
      db.sales.push({
        id, inv, date: document.getElementById('sdate')?.value || today(),
        branch: Number(document.getElementById('br')?.value || 1), customer: customerId,
        items: [{ pid: product.id, name: product.name, qty, price: product.price, cost: product.cost }],
        discount, tax, pay: document.getElementById('pay')?.value || 'Cash', status: 'Completed', staff: 'Owner'
      });
      product.stock = Math.max(0, Number(product.stock) - qty);
      db.stockMoves.push(today() + ' • ' + product.name + ' -' + qty + ' (Sale ' + inv + ')');
      audit('Sale ' + inv + ' • Customer ' + customerId);
      save();
      toast('Sale saved locally: ' + inv);
      show('sales');
    } finally {
      saleInProgress = false;
      if (submitButton?.isConnected) submitButton.disabled = false;
    }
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
