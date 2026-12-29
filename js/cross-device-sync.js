(() => {
  if (!window.CONFIG?.SUPABASE_URL || !window.CONFIG?.SUPABASE_ANON_KEY) return;

  const restUrl = CONFIG.SUPABASE_URL + '/rest/v1/app_state';
  const headers = {
    apikey: CONFIG.SUPABASE_ANON_KEY,
    Authorization: 'Bearer ' + CONFIG.SUPABASE_ANON_KEY,
    'Content-Type': 'application/json'
  };

  let syncing = false;

  async function readSharedData() {
    const response = await fetch(restUrl + '?state_key=eq.friends-bakery-live&select=payload,updated_at', { headers, cache: 'no-store' });
    if (!response.ok) return null;
    const rows = await response.json();
    return rows[0]?.payload || null;
  }

  async function writeSharedData() {
    if (syncing || typeof db === 'undefined') return;
    syncing = true;
    try {
      await fetch(restUrl, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ state_key: 'friends-bakery-live', payload: db, updated_at: new Date().toISOString() }])
      });
    } catch (_) {}
    syncing = false;
  }

  async function syncNow() {
    if (syncing || typeof db === 'undefined') return;
    syncing = true;
    try {
      const shared = await readSharedData();
      if (shared) {
        db = shared;
        localStorage.setItem('fb_sales_db_v2', JSON.stringify(db));
        if (typeof render === 'function') render();
      }
    } catch (_) {}
    syncing = false;
  }

  const originalSave = window.save;
  window.save = function () {
    if (typeof originalSave === 'function') originalSave();
    clearTimeout(window.__crossDeviceTimer);
    window.__crossDeviceTimer = setTimeout(writeSharedData, 300);
  };

  window.__syncCrossDevice = syncNow;
  window.__saveCrossDevice = writeSharedData;

  window.addEventListener('beforeunload', () => {
    if (typeof db !== 'undefined') {
      const headersToSend = { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' };
      navigator.sendBeacon && navigator.sendBeacon(restUrl, new Blob([JSON.stringify([{ state_key: 'friends-bakery-live', payload: db, updated_at: new Date().toISOString() }])], { type: 'application/json' }));
    }
  });

  syncNow();
  setInterval(syncNow, 5000);
})();
