(() => {
  if (!window.CONFIG?.SUPABASE_URL || !window.CONFIG?.SUPABASE_ANON_KEY) return;

  const restUrl = CONFIG.SUPABASE_URL + '/rest/v1';
  const stateKey = 'friends-bakery-live';
  const legacyUrl = restUrl + '/app_state';
  const recordsUrl = restUrl + '/app_data_records';
  const arrayCollections = new Set([
    'plans', 'branches', 'staff', 'products', 'customers', 'sales', 'expenses',
    'payments', 'stockMoves', 'audit', 'deletedProductIds', 'deletedCustomerIds',
    'deletedSaleIds', 'deletedExpenseIds', 'tickets'
  ]);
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
  let storageMode = 'unknown';
  let lastSyncAt = null;
  let lastSyncedRecords = new Map();
  let deletedRecordKeys = new Set();
  let pollTimer = null;
  let retryDelay = 15000;

  function setSyncStatus(message, state) {
    const status = document.getElementById('syncStatus');
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state;
    status.title = message;
  }

  function scheduleSync(delay = retryDelay) {
    clearTimeout(pollTimer);
    pollTimer = null;
    if (document.visibilityState === 'hidden') return;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      syncNow();
    }, delay);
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

  function recordKeyFor(collection, item, index) {
    if (typeof item === 'string' || typeof item === 'number') return String(item);
    if (item && item.id !== undefined && item.id !== null) return String(item.id);
    if (collection === 'sales' && item?.inv) return String(item.inv);
    if (collection === 'plans') return String(item?.name || 'position:' + index);
    if (collection === 'staff') return [item?.name || '', item?.role || '', item?.branch || ''].join('|');
    if (collection === 'payments') return [item?.ref || '', item?.date || '', item?.plan || '', item?.amount || ''].join('|');
    if (collection === 'tickets') return [item?.subject || '', item?.msg || ''].join('|');
    return 'position:' + index;
  }

  function recordsFromState(state) {
    const records = new Map();
    Object.entries(state || {}).forEach(([collection, value]) => {
      if (Array.isArray(value)) {
        const keys = value.map((item, index) => recordKeyFor(collection, item, index));
        const counts = new Map();
        keys.forEach(key => counts.set(key, (counts.get(key) || 0) + 1));
        const occurrences = new Map();
        value.forEach((item, index) => {
          const baseKey = keys[index];
          const occurrence = occurrences.get(baseKey) || 0;
          occurrences.set(baseKey, occurrence + 1);
          const recordKey = counts.get(baseKey) > 1 ? baseKey + '#' + occurrence : baseKey;
          const key = collection + '\u0000' + recordKey;
          records.set(key, {
            state_key: stateKey,
            collection,
            record_key: recordKey,
            payload: item,
            position: index,
            deleted_at: null
          });
        });
      } else {
        records.set(collection + '\u0000__singleton__', {
          state_key: stateKey,
          collection,
          record_key: '__singleton__',
          payload: value,
          position: 0,
          deleted_at: null
        });
      }
    });
    return records;
  }

  function rowsToState(rows, base) {
    const state = { ...(base || {}) };
    arrayCollections.forEach(collection => { state[collection] = []; });
    const activeRows = rows.filter(row => !row.deleted_at)
      .sort((a, b) => a.collection.localeCompare(b.collection) || a.position - b.position || a.record_key.localeCompare(b.record_key));
    activeRows.forEach(row => {
      if (arrayCollections.has(row.collection)) state[row.collection].push(row.payload);
      else state[row.collection] = row.payload;
    });
    return state;
  }

  function sameRecord(a, b) {
    return a.position === b.position && JSON.stringify(a.payload) === JSON.stringify(b.payload);
  }

  function updateCollectionFromSnapshot(collection) {
    const records = [...lastSyncedRecords.values()].filter(row => row.collection === collection)
      .sort((a, b) => a.position - b.position || a.record_key.localeCompare(b.record_key));
    if (arrayCollections.has(collection)) {
      db[collection] = records.map(row => row.payload);
    } else if (records.length) {
      db[collection] = records[0].payload;
    } else {
      delete db[collection];
    }
  }

  function applyRemoteRows(rows) {
    const changedCollections = new Set();
    let newest = lastSyncAt;
    rows.forEach(row => {
      const key = row.collection + '\u0000' + row.record_key;
      if (row.updated_at && (!newest || row.updated_at > newest)) newest = row.updated_at;
      if (row.deleted_at) {
        const wasActive = lastSyncedRecords.has(key);
        deletedRecordKeys.add(key);
        lastSyncedRecords.delete(key);
        if (wasActive) changedCollections.add(row.collection);
      } else if (!deletedRecordKeys.has(key)) {
        const previous = lastSyncedRecords.get(key);
        lastSyncedRecords.set(key, row);
        if (!previous || !sameRecord(previous, row)) changedCollections.add(row.collection);
      }
    });
    lastSyncAt = newest;
    changedCollections.forEach(updateCollectionFromSnapshot);
    return changedCollections.size > 0;
  }

  function rowsUrl(since) {
    let url = recordsUrl + '?state_key=eq.' + encodeURIComponent(stateKey) +
      '&select=state_key,collection,record_key,payload,position,updated_at,deleted_at' +
      '&order=updated_at.asc,collection.asc,record_key.asc';
    if (since) url += '&updated_at=gte.' + encodeURIComponent(since);
    return url;
  }

  async function readRecordRows(since) {
    const rows = [];
    for (let start = 0; ; start += 1000) {
      const response = await fetchWithTimeout(rowsUrl(since), {
        headers: { ...headers, 'Range-Unit': 'items', Range: start + '-' + (start + 999), Prefer: 'count=exact' },
        cache: 'no-store'
      });
      if (!response.ok) throw new Error('Record storage read failed: ' + response.status);
      const page = await response.json();
      rows.push(...page);
      if (page.length < 1000) break;
    }
    return rows;
  }

  async function readSharedData() {
    const response = await fetchWithTimeout(legacyUrl + '?state_key=eq.' + encodeURIComponent(stateKey) + '&select=payload,updated_at', {
      headers,
      cache: 'no-store'
    });
    if (!response.ok) throw new Error('Shared data request failed: ' + response.status);
    const rows = await response.json();
    const row = rows[0];
    return row?.payload ? { payload: row.payload, updatedAt: row.updated_at } : null;
  }

  async function upsertRecordRows(rows) {
    for (let start = 0; start < rows.length; start += 100) {
      const batch = rows.slice(start, start + 100);
      const response = await fetchWithTimeout(recordsUrl, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(batch)
      });
      if (!response.ok) throw new Error('Record storage save failed: ' + response.status);
    }
  }

  async function tombstoneRecord(row, timestamp) {
    const query = new URLSearchParams({
      state_key: 'eq.' + stateKey,
      collection: 'eq.' + row.collection,
      record_key: 'eq.' + row.record_key,
      deleted_at: 'is.null'
    });
    const response = await fetchWithTimeout(recordsUrl + '?' + query.toString(), {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ payload: {}, deleted_at: timestamp, updated_at: timestamp })
    });
    if (!response.ok) throw new Error('Record deletion sync failed: ' + response.status);
  }

  async function initializeRecordStore() {
    const probe = await fetchWithTimeout(recordsUrl + '?select=state_key&limit=1', { headers, cache: 'no-store' });
    if (probe.status === 404) return false;
    if (!probe.ok) throw new Error('Record storage unavailable: ' + probe.status);

    let rows = await readRecordRows();
    if (!rows.length) {
      const shared = await readSharedData();
      const localHadSavedData = Boolean(window.__fbHadSavedDb);
      const source = shared?.payload && Object.keys(shared.payload).length
        ? shared.payload
        : (localHadSavedData ? db : (shared?.payload || db));
      const seedRows = [...recordsFromState(source).values()].map(row => ({
        ...row,
        updated_at: new Date().toISOString(),
        deleted_at: null
      }));
      await upsertRecordRows(seedRows);
      rows = await readRecordRows();
    }

    deletedRecordKeys = new Set(rows.filter(row => row.deleted_at)
      .map(row => row.collection + '\u0000' + row.record_key));
    lastSyncedRecords = new Map(rows.filter(row => !row.deleted_at)
      .map(row => [row.collection + '\u0000' + row.record_key, row]));

    const remoteState = rowsToState(rows, db);
    if (window.__fbHadSavedDb && db) {
      const combined = new Map(lastSyncedRecords);
      recordsFromState(db).forEach((row, key) => {
        if (!deletedRecordKeys.has(key) && (!combined.has(key) || window.__fbHadPendingSave)) combined.set(key, row);
      });
      db = rowsToState([...combined.values()], remoteState);
    } else {
      db = remoteState;
    }

    storageMode = 'records';
    localStorage.setItem('fb_sales_db_v2', JSON.stringify(db));
    const localRecords = recordsFromState(db);
    if ([...localRecords].some(([key, row]) => !lastSyncedRecords.has(key) || !sameRecord(row, lastSyncedRecords.get(key)))) {
      localWritePending = true;
      writeRevision++;
    }
    lastSyncAt = rows.reduce((latest, row) => row.updated_at && (!latest || row.updated_at > latest) ? row.updated_at : latest, null);
    if (!hasUnsubmittedChanges && typeof render === 'function') render();
    return true;
  }

  async function writeRecordChanges() {
    if (typeof db === 'undefined' || writeInProgress) return;
    writeInProgress = true;
    const revision = writeRevision;
    const currentRecords = recordsFromState(db);
    const timestamp = new Date().toISOString();
    const changed = [];
    const removed = [];

    currentRecords.forEach((row, key) => {
      if (deletedRecordKeys.has(key)) return;
      const previous = lastSyncedRecords.get(key);
      if (!previous || !sameRecord(row, previous)) changed.push({ ...row, updated_at: timestamp, deleted_at: null });
    });
    lastSyncedRecords.forEach((row, key) => {
      if (!currentRecords.has(key)) removed.push(row);
    });

    setSyncStatus('Saving records to cloud…', 'pending');
    try {
      await upsertRecordRows(changed);
      for (const row of removed) await tombstoneRecord(row, timestamp);

      changed.forEach(row => {
        const key = row.collection + '\u0000' + row.record_key;
        if (!deletedRecordKeys.has(key)) lastSyncedRecords.set(key, row);
      });
      removed.forEach(row => {
        const key = row.collection + '\u0000' + row.record_key;
        lastSyncedRecords.delete(key);
        deletedRecordKeys.add(key);
      });
      if (revision === writeRevision) {
        localWritePending = false;
        localStorage.removeItem('fb_cloud_save_pending');
        setSyncStatus('Cloud saved · ' + formatTimestamp(timestamp), 'online');
      }
    } catch (error) {
      console.error('Cross-device record save failed.', error);
      setSyncStatus('Cloud save failed · retrying', 'offline');
    } finally {
      writeInProgress = false;
    }
  }

  async function syncRecordStore() {
    if (localWritePending) {
      await writeRecordChanges();
      return;
    }
    if (hasUnsubmittedChanges) return;

    const since = lastSyncAt
      ? new Date(Math.max(0, Date.parse(lastSyncAt) - 5000)).toISOString()
      : null;
    const rows = await readRecordRows(since);
    if (rows.length) {
      const changed = applyRemoteRows(rows);
      if (changed) {
        localStorage.setItem('fb_sales_db_v2', JSON.stringify(db));
        if (typeof render === 'function') render();
      }
      setSyncStatus('Cloud saved · ' + formatTimestamp(lastSyncAt), 'online');
    } else if (lastSyncAt) {
      setSyncStatus('Cloud saved · ' + formatTimestamp(lastSyncAt), 'online');
    }
  }

  async function writeSharedData() {
    if (typeof db === 'undefined' || writeInProgress) return;
    writeInProgress = true;
    const revision = writeRevision;
    setSyncStatus('Saving to cloud…', 'pending');
    try {
      const updatedAt = new Date().toISOString();
      const response = await fetchWithTimeout(legacyUrl, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ state_key: stateKey, payload: db, updated_at: updatedAt }])
      });
      if (!response.ok) throw new Error('Shared data save failed: ' + response.status);
      if (revision === writeRevision) {
        localWritePending = false;
        localStorage.removeItem('fb_cloud_save_pending');
        setSyncStatus('Cloud saved · ' + formatTimestamp(updatedAt), 'online');
      }
    } catch (error) {
      console.error('Cross-device save failed.', error);
      setSyncStatus('Cloud save failed · retrying', 'offline');
    } finally {
      writeInProgress = false;
    }
  }

  async function syncLegacyStore() {
    if (localWritePending) {
      await writeSharedData();
      return;
    }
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

  async function syncNow() {
    if (syncing || typeof db === 'undefined') return;
    syncing = true;
    if (storageMode === 'unknown') setSyncStatus('Connecting to cloud…', 'pending');
    try {
      if (storageMode === 'unknown') {
        storageMode = await initializeRecordStore() ? 'records' : 'legacy';
      }
      if (storageMode === 'records') await syncRecordStore();
      else await syncLegacyStore();
      retryDelay = 15000;
    } catch (error) {
      console.error('Cross-device sync failed.', error);
      setSyncStatus('Cloud unavailable · local data is kept', 'offline');
      retryDelay = Math.min(retryDelay * 2, 60000);
    } finally {
      syncing = false;
      scheduleSync();
    }
  }

  const originalSave = window.save;
  window.save = function () {
    if (typeof originalSave === 'function') originalSave();
    hasUnsubmittedChanges = false;
    localWritePending = true;
    writeRevision++;
    localStorage.setItem('fb_cloud_save_pending', '1');
    setSyncStatus('Saving to cloud…', 'pending');
    clearTimeout(window.__crossDeviceTimer);
    clearTimeout(pollTimer);
    pollTimer = null;
    window.__crossDeviceTimer = setTimeout(() => {
      window.__crossDeviceTimer = null;
      syncNow();
    }, 300);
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
  window.__saveCrossDevice = syncNow;

  window.addEventListener('beforeunload', () => {
    if (storageMode !== 'records' && localWritePending && typeof db !== 'undefined') {
      fetch(legacyUrl, {
        method: 'POST',
        headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ state_key: stateKey, payload: db, updated_at: new Date().toISOString() }]),
        keepalive: true,
        credentials: 'omit'
      }).then(response => {
        if (!response.ok) throw new Error('Shared data save failed: ' + response.status);
      }).catch(error => console.error('Cross-device unload save failed.', error));
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      clearTimeout(pollTimer);
      pollTimer = null;
    } else {
      syncNow();
    }
  });
  window.addEventListener('online', () => syncNow());

  syncNow();
})();
