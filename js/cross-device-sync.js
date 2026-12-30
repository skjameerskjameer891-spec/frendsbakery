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

  function setSyncStatus(message, state) {
    const status = document.getElementById('syncStatus');
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state;
    status.title = message;
  }

  function formatTimestamp(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? 'time unavailable'
      : date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  }

  async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  }

  async function readSharedData() {
    const response = await fetchWithTimeout(restUrl + '?state_key=eq.friends-bakery-live&select=payload,updated_at', { headers, cache: 'no-store' });
    if (!response.ok) throw new Error('Shared data request failed: ' + response.status);
    const rows = await response.json();
    const row = rows[0];
    return row?.payload ? { payload: row.payload, updatedAt: row.updated_at } : null;
  }

  async function writeSharedData() {
    if (typeof db === 'undefined' || writeInProgress) return;
    writeInProgress = true;
    const revision = writeRevision;
    setSyncStatus('Saving to cloud…', 'pending');
    try {
      const updatedAt = new Date().toISOString();
      const response = await fetchWithTimeout(restUrl, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ state_key: 'friends-bakery-live', payload: db, updated_at: updatedAt }])
      });
      if (!response.ok) throw new Error('Shared data save failed: ' + response.status);
      if (revision === writeRevision) {
        localWritePending = false;
        setSyncStatus('Cloud saved · ' + formatTimestamp(updatedAt), 'online');
      }
    } catch (error) {
      console.error('Cross-device save failed.', error);
      setSyncStatus('Cloud save failed · retrying', 'offline');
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
          setSyncStatus('Cloud saved · ' + formatTimestamp(shared.updatedAt), 'online');
          if (version !== lastAppliedVersion && !hasUnsubmittedChanges && !localWritePending) {
            lastAppliedVersion = version;
            db = shared.payload;
            localStorage.setItem('fb_sales_db_v2', JSON.stringify(db));
            if (typeof render === 'function') render();
          }
        } else {
          setSyncStatus('Cloud ready · no shared data yet', 'online');
        }
      }
    } catch (error) {
      console.error('Cross-device sync failed.', error);
      setSyncStatus('Cloud unavailable · local data is kept', 'offline');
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
    setSyncStatus('Saving to cloud…', 'pending');
    clearTimeout(window.__crossDeviceTimer);
    window.__crossDeviceTimer = setTimeout(writeSharedData, 300);
  };

  document.addEventListener('input', event => {
    if (event.target?.closest?.('#app') && !event.target.closest('#branch-access-form')) hasUnsubmittedChanges = true;
  }, true);
  document.addEventListener('change', event => {
    if (event.target?.closest?.('#app') && !event.target.closest('#branch-access-form')) hasUnsubmittedChanges = true;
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
