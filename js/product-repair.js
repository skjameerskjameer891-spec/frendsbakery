(() => {
  const repairProductForm = () => {
    if (!document.querySelector('#app h2')?.textContent.includes('Products')) return;

    ['pn','pcat','pc','pp','ps','pmin'].forEach(id => {
      const input = document.getElementById(id);
      if (!input) return;
      input.disabled = false;
      input.readOnly = false;
      input.style.pointerEvents = 'auto';
      input.style.opacity = '1';
      input.autocomplete = 'off';
    });

    const nameInput = document.getElementById('pn');
    if (nameInput && !nameInput.dataset.repaired) {
      nameInput.dataset.repaired = 'true';
      nameInput.addEventListener('input', () => nameInput.setAttribute('value', nameInput.value));
    }
  };

  const observer = new MutationObserver(repairProductForm);
  observer.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  repairProductForm();
})();
