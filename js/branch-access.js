(() => {
  const activeBranchKey = 'fb_active_branch_id';

  function normalizeName(value) {
    return String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase();
  }

  async function editBranch(id) {
    const branch = (db.branches || []).find(item => String(item.id) === String(id));
    if (!branch) return;

    const initialName = branch.name;
    const newName = await appDialog.prompt({
      title: 'Modify Branch Name',
      message: 'Enter the updated branch name.',
      inputLabel: 'Branch name',
      value: initialName
    });
    if (newName === null) return;

    const currentBranch = (db.branches || []).find(item => String(item.id) === String(id));
    if (!currentBranch) return toast('Branch not found');
    const oldName = currentBranch.name;
    const trimmedName = newName.trim().replace(/\s+/g, ' ');
    if (!trimmedName) return toast('Branch name cannot be empty');
    if (trimmedName.length > 80) return toast('Branch name must be 80 characters or fewer');
    if (normalizeName(oldName) === normalizeName(trimmedName) && oldName === trimmedName) return;
    if (db.branches.some(item => String(item.id) !== String(id) && normalizeName(item.name) === normalizeName(trimmedName))) {
      return toast('Branch already exists');
    }

    commitDbChange(['branches', 'staff', 'audit'], () => {
      db.branches = db.branches.map(item => String(item.id) === String(id)
        ? { ...item, name: trimmedName, updatedAt: new Date().toISOString() }
        : item);
      db.staff = (db.staff || []).map(staff => normalizeName(staff.branch) === normalizeName(oldName)
        ? { ...staff, branch: trimmedName }
        : staff);
      audit('Branch renamed ' + oldName + ' to ' + trimmedName);
    });
    initNav();
    render();
    toast('Branch name saved locally; cloud sync pending');
  }

  async function deleteBranch(id) {
    const branch = (db.branches || []).find(item => String(item.id) === String(id));
    if (!branch) return;
    if (db.branches.length <= 1) return toast('Keep at least one branch');

    return appDialog.runConfirmed('delete-branch:' + id, {
      title: 'Delete Branch?',
      message: 'Delete this branch and its sales and expenses?',
      confirmText: 'Delete'
    }, () => {
      const currentBranch = (db.branches || []).find(item => String(item.id) === String(id));
      if (!currentBranch) return toast('Branch not found');
      if (db.branches.length <= 1) return toast('Keep at least one branch');
      const sales = (db.sales || []).filter(sale => String(sale.branch) === String(id));
      const expenses = (db.expenses || []).filter(expense => String(expense.branch) === String(id));
      const previousActiveBranch = localStorage.getItem(activeBranchKey);
      try {
        commitDbChange(['branches', 'sales', 'expenses', 'staff', 'audit'], () => {
          db.branches = db.branches.filter(item => String(item.id) !== String(id));
          db.sales = (db.sales || []).filter(sale => String(sale.branch) !== String(id));
          db.expenses = (db.expenses || []).filter(expense => String(expense.branch) !== String(id));
          db.staff = (db.staff || []).filter(staff => normalizeName(staff.branch) !== normalizeName(currentBranch.name));
          audit('Branch permanently deleted ' + currentBranch.name + ' (' + sales.length + ' sales, ' + expenses.length + ' expenses)');
          if (previousActiveBranch === String(id)) localStorage.setItem(activeBranchKey, '0');
        });
      } catch (error) {
        try {
          if (previousActiveBranch === null) localStorage.removeItem(activeBranchKey);
          else localStorage.setItem(activeBranchKey, previousActiveBranch);
        } catch (restoreError) {
          console.error('Branch selection could not be restored after deletion failed.', restoreError);
        }
        throw error;
      }
      initNav();
      render();
      toast('Branch and its sales and expenses permanently deleted');
    }, 'Branch deletion failed. Please try again.');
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

  function addBranchControls() {
    const app = document.getElementById('app');
    const listCard = [...(app?.querySelectorAll('.card') || [])].find(card => card.querySelector('#bn'));
    if (!listCard) return;

    (db.branches || []).forEach(branch => {
      const row = [...listCard.querySelectorAll('p')].find(item => item.querySelector('b')?.textContent === branch.name);
      if (!row || row.querySelector('.branch-actions')) return;

      [['createdAt', 'Added'], ['updatedAt', 'Updated']].forEach(([key, label]) => {
        if (!branch[key]) return;
        const date = new Date(branch[key]);
        if (Number.isNaN(date.getTime())) return;
        const timestamp = document.createElement('span');
        timestamp.className = 'muted branch-created-at';
        timestamp.textContent = ' · ' + label + ' ' + date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
        row.appendChild(timestamp);
      });

      const actions = document.createElement('span');
      actions.className = 'branch-actions';

      const modifyButton = document.createElement('button');
      modifyButton.type = 'button';
      modifyButton.className = 'ghost';
      modifyButton.textContent = 'Modify';
      modifyButton.addEventListener('click', () => editBranch(branch.id));

      const deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'ghost';
      deleteButton.textContent = 'Delete';
      deleteButton.addEventListener('click', () => deleteBranch(branch.id));

      actions.append(modifyButton, deleteButton);
      row.appendChild(actions);
    });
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
      addBranchControls();
      const input = document.getElementById('branch-access-name');
      if (input) input.value = lookupName;
    }
    return result;
  };

  document.getElementById('branchSel')?.addEventListener('change', event => {
    localStorage.setItem(activeBranchKey, event.target.value);
    render();
  });
  window.modifyBranch = editBranch;
  window.deleteBranch = deleteBranch;
  refreshBranchOptions();
})();
