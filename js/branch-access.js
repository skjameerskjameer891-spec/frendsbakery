(() => {
  const activeBranchKey = 'fb_active_branch_id';

  function normalizeName(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  }

  function refreshBranchOptions(preferredId) {
    const select = document.getElementById('branchSel');
    if (!select || typeof db === 'undefined') return;

    const savedId = localStorage.getItem(activeBranchKey);
    const selectedId = String(preferredId ?? savedId ?? select.value ?? '0');
    const options = [new Option('All Branches', '0')];
    (db.branches || []).forEach(branch => options.push(new Option(branch.name, String(branch.id))));
    select.replaceChildren(...options);

    const hasSelectedBranch = options.some(option => option.value === selectedId);
    select.value = hasSelectedBranch ? selectedId : '0';
    if (!hasSelectedBranch) localStorage.setItem(activeBranchKey, '0');
  }

  function addBranchAccessForm() {
    const app = document.getElementById('app');
    if (!app || document.getElementById('branch-access-form')) return;

    const form = document.createElement('form');
    form.id = 'branch-access-form';
    form.className = 'card';
    form.innerHTML = `
      <h3>Open a saved branch on this device</h3>
      <div class="row">
        <div>
          <label for="branch-access-name">Branch name</label>
          <input id="branch-access-name" list="saved-branch-names" autocomplete="off" placeholder="Enter the saved branch name" required>
          <datalist id="saved-branch-names"></datalist>
        </div>
      </div>
      <button type="submit">Open branch</button>
      <p class="muted">Branch names are shared identifiers, not passwords. Anyone who knows a name can access this public shared data.</p>`;

    const datalist = form.querySelector('#saved-branch-names');
    (db.branches || []).forEach(branch => {
      const option = document.createElement('option');
      option.value = branch.name;
      datalist.appendChild(option);
    });

    form.addEventListener('submit', event => {
      event.preventDefault();
      const name = normalizeName(form.querySelector('#branch-access-name').value);
      const branch = (db.branches || []).find(item => normalizeName(item.name) === name);
      if (!branch) return toast('No saved branch found. Check the name or create it first.');

      const branchId = String(branch.id);
      localStorage.setItem(activeBranchKey, branchId);
      refreshBranchOptions(branchId);
      form.querySelector('#branch-access-name').value = '';
      toast('Opened branch: ' + branch.name);
      render();
    });

    const firstCard = app.querySelector('.card');
    if (firstCard) app.insertBefore(form, firstCard);
    else app.appendChild(form);
  }

  const originalRender = window.render;
  if (typeof originalRender !== 'function') return;

  window.render = function (...args) {
    const select = document.getElementById('branchSel');
    const savedId = localStorage.getItem(activeBranchKey);
    const selectedId = savedId !== null ? savedId : select?.value || '0';
    const lookupName = document.getElementById('branch-access-name')?.value || '';
    refreshBranchOptions(selectedId);
    const result = originalRender.apply(this, args);
    if (typeof page !== 'undefined' && page === 'branches') {
      addBranchAccessForm();
      const input = document.getElementById('branch-access-name');
      if (input) input.value = lookupName;
    }
    return result;
  };

  document.getElementById('branchSel')?.addEventListener('change', event => {
    localStorage.setItem(activeBranchKey, event.target.value);
  });
  refreshBranchOptions();
})();
