(() => {
  if (!window.CONFIG?.SUPABASE_URL || !window.CONFIG?.SUPABASE_ANON_KEY) return;

  const restUrl = CONFIG.SUPABASE_URL + '/rest/v1/app_state';
  const headers = {
    apikey: CONFIG.SUPABASE_ANON_KEY,
    Authorization: 'Bearer ' + CONFIG.SUPABASE_ANON_KEY,
    'Content-Type': 'application/json'
  };

  let syncing = false;
  let hasUnsubmittedChanges = false;
  let localWritePending = false;
  let writeInProgress = false;
  let writeRevision = 0;
  let lastAppliedVersion = null;

  async function readSharedData() {
    const response = await fetch(restUrl + '?state_key=eq.friends-bakery-live&select=payload,updated_at', { headers, cache: 'no-store' });
    if (!response.ok) throw new Error('Shared data request failed: ' + response.status);
    const rows = await response.json();
    const row = rows[0];
    return row?.payload ? { payload: row.payload, updatedAt: row.updated_at } : null;
  }

  async function writeSharedData() {
    if (typeof db === 'undefined' || writeInProgress) return;
    writeInProgress = true;
    const revision = writeRevision;
    try {
      const response = await fetch(restUrl, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ state_key: 'friends-bakery-live', payload: db, updated_at: new Date().toISOString() }])
      });
      if (!response.ok) throw new Error('Shared data save failed: ' + response.status);
      if (revision === writeRevision) localWritePending = false;
    } catch (error) {
      console.error('Cross-device save failed.', error);
    } finally {
      writeInProgress = false;
    }
  }

  async function syncNow() {
    if (syncing || typeof db === 'undefined') return;
    syncing = true;
    try {
      if (localWritePending) {
        await writeSharedData();
      } else {
        const shared = await readSharedData();
        if (shared) {
          const version = shared.updatedAt || JSON.stringify(shared.payload);
          if (version !== lastAppliedVersion && !hasUnsubmittedChanges && !localWritePending) {
            lastAppliedVersion = version;
            db = shared.payload;
            localStorage.setItem('fb_sales_db_v2', JSON.stringify(db));
            if (typeof render === 'function') render();
          }
        }
      }
    } catch (error) {
      console.error('Cross-device sync failed.', error);
    } finally {
      syncing = false;
    }
  }

  const originalSave = window.save;
  window.save = function () {
    if (typeof originalSave === 'function') originalSave();
    hasUnsubmittedChanges = false;
    localWritePending = true;
    writeRevision++;
    clearTimeout(window.__crossDeviceTimer);
    window.__crossDeviceTimer = setTimeout(writeSharedData, 300);
  };

  document.addEventListener('input', event => {
    if (event.target?.closest?.('#app')) hasUnsubmittedChanges = true;
  }, true);
  document.addEventListener('change', event => {
    if (event.target?.closest?.('#app')) hasUnsubmittedChanges = true;
  }, true);

  const originalShow = window.show;
  if (typeof originalShow === 'function') {
    window.show = function (...args) {
      hasUnsubmittedChanges = false;
      return originalShow.apply(this, args);
    };
  }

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
