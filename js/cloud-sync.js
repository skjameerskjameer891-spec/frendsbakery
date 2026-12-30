(() => {
  const CONFIGURED = window.CONFIG?.SUPABASE_URL && window.CONFIG?.SUPABASE_ANON_KEY;
  if (!CONFIGURED) return;

  const REST = CONFIGURED + '/rest/v1';
  const headers = {
    apikey: window.CONFIG.SUPABASE_ANON_KEY,
    Authorization: 'Bearer ' + window.CONFIG.SUPABASE_ANON_KEY,
    'Content-Type': 'application/json'
  };
  const stateKey = 'friends-bakery-live';

  const uniqueBy = (items, keys) => {
    const seen = new Set();
    return (items || []).filter(item => {
      const key = keys.map(k => item?.[k] ?? '').join('|');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const cleanData = data => {
    if (!data || typeof data !== 'object') return null;
    const clean = JSON.parse(JSON.stringify(data));
    clean.customers = uniqueBy(clean.customers, ['id', 'phone', 'name']);
    clean.products = uniqueBy(clean.products, ['id', 'sku', 'name']);
    clean.sales = uniqueBy(clean.sales, ['inv', 'idempotency_key', 'id']);
    clean.expenses = uniqueBy(clean.expenses, ['id']);
    clean.branches = uniqueBy(clean.branches, ['id', 'name']);
    clean.staff = uniqueBy(clean.staff, ['name', 'role', 'branch']);
    clean.payments = uniqueBy(clean.payments, ['ref', 'date', 'plan']);
    clean.deletedProductIds = [...new Set(clean.deletedProductIds || [])].map(String);
    clean.deletedCustomerIds = [...new Set(clean.deletedCustomerIds || [])].map(String);
    clean.deletedSaleIds = [...new Set(clean.deletedSaleIds || [])].map(String);
    clean.deletedExpenseIds = [...new Set(clean.deletedExpenseIds || [])].map(String);
    clean.stockMoves = [...new Set(clean.stockMoves || [])];
    clean.audit = [...new Set(clean.audit || [])];
    return clean;
  };

  const mergeArrays = (a, b, keys) => {
    const map = new Map();
    for (const item of [...(a || []), ...(b || [])]) {
      const identity = keys.map(k => item?.[k] ?? '').join('|');
      if (!identity || identity === '|') continue;
      map.set(identity, item);
    }
    return [...map.values()];
  };

  const mergeData = (local, cloud) => {
    const a = cleanData(local) || {};
    const b = cleanData(cloud) || {};
    const deletedProductIds = [...new Set([...(b.deletedProductIds || []), ...(a.deletedProductIds || [])])].map(String);
    const deletedCustomerIds = [...new Set([...(b.deletedCustomerIds || []), ...(a.deletedCustomerIds || [])])].map(String);
    const deletedSaleIds = [...new Set([...(b.deletedSaleIds || []), ...(a.deletedSaleIds || [])])].map(String);
    const deletedExpenseIds = [...new Set([...(b.deletedExpenseIds || []), ...(a.deletedExpenseIds || [])])].map(String);
    const merged = cleanData({
      ...b,
      ...a,
      business: { ...(b.business || {}), ...(a.business || {}) },
      plans: mergeArrays(b.plans, a.plans, ['name']),
      branches: mergeArrays(b.branches, a.branches, ['id', 'name']),
      staff: mergeArrays(b.staff, a.staff, ['name', 'role', 'branch']),
      products: mergeArrays(b.products, a.products, ['id', 'sku', 'name']).filter(p => !deletedProductIds.includes(String(p.id))),
      customers: mergeArrays(b.customers, a.customers, ['id', 'phone', 'name']).filter(c => !deletedCustomerIds.includes(String(c.id))),
      sales: mergeArrays(b.sales, a.sales, ['inv', 'idempotency_key', 'id']).filter(s => !deletedSaleIds.includes(String(s.id)) && !deletedSaleIds.includes(String(s.inv))),
      expenses: mergeArrays(b.expenses, a.expenses, ['id']).filter(e => !deletedExpenseIds.includes(String(e.id))),
      payments: mergeArrays(b.payments, a.payments, ['ref', 'date', 'plan']),
      stockMoves: [...new Set([...(b.stockMoves || []), ...(a.stockMoves || [])])],
      audit: [...new Set([...(b.audit || []), ...(a.audit || [])])],
      tickets: mergeArrays(b.tickets, a.tickets, ['subject', 'msg']),
      license: { ...(b.license || {}), ...(a.license || {}) },
      deletedProductIds,
      deletedCustomerIds,
      deletedSaleIds,
      deletedExpenseIds
    });
    return merged;
  };

  async function readCloud() {
    const response = await fetch(`${REST}/app_state?state_key=eq.${encodeURIComponent(stateKey)}&select=payload`, { headers });
    if (!response.ok) throw new Error('Cloud read failed');
    const rows = await response.json();
    return rows[0]?.payload || null;
  }

  async function writeCloud() {
    if (typeof db === 'undefined') return;
    const payload = cleanData(db);
    if (!payload) return;

    await fetch(`${REST}/app_state`, {
      method: 'POST',
      headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ state_key: stateKey, payload, updated_at: new Date().toISOString() }])
    }).catch(() => {});

    const customers = payload.customers || [];
    for (const customer of customers) {
      const recordKey = `${stateKey}:${customer.id || customer.phone || customer.name}`;
      await fetch(`${REST}/customer_records`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ record_key: recordKey, state_key: stateKey, customer_id: customer.id || null, name: customer.name || null, phone: customer.phone || null, payload: customer, updated_at: new Date().toISOString() }])
      }).catch(() => {});
    }
  }

  async function connect() {
    try {
      const cloud = await readCloud();
      if (typeof db !== 'undefined') {
        const merged = cloud ? mergeData(db, cloud) : cleanData(db);
        db = merged;
        localStorage.setItem('fb_sales_db_v2', JSON.stringify(merged));
      }
      await writeCloud();
      const mode = document.getElementById('mode');
      if (mode) mode.textContent = 'Mode: Supabase cloud synced';
    } catch (error) {
      const mode = document.getElementById('mode');
      if (mode) mode.textContent = 'Mode: Local saved — cloud reconnect pending';
    }
  }

  const originalSave = window.save;
  window.save = function () {
    if (originalSave) originalSave();
    clearTimeout(window.__fbCloudTimer);
    window.__fbCloudTimer = setTimeout(writeCloud, 350);
  };

  window.addEventListener('beforeunload', () => {
    try { writeCloud(); } catch (_) {}
  });

  window.__fbCloudSync = async function () {
    try {
      const cloud = await readCloud();
      if (cloud && typeof db !== 'undefined') {
        db = mergeData(db, cloud);
        localStorage.setItem('fb_sales_db_v2', JSON.stringify(db));
        if (typeof render === 'function') render();
      }
      await writeCloud();
    } catch (_) {}
  };

  setInterval(() => window.__fbCloudSync?.(), 10000);

  connect();
})();
