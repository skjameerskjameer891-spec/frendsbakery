(() => {
  const overlay = document.getElementById('app-dialog-overlay');
  const title = document.getElementById('app-dialog-title');
  const message = document.getElementById('app-dialog-message');
  const inputLabel = document.getElementById('app-dialog-input-label');
  const input = document.getElementById('app-dialog-input');
  const cancelButton = document.getElementById('app-dialog-cancel');
  const confirmButton = document.getElementById('app-dialog-confirm');
  const dialog = overlay?.querySelector('[role="dialog"]');
  const activeActions = new Set();
  let resolveDialog = null;
  let previousFocus = null;
  let inputMode = false;

  if (!overlay || !title || !message || !inputLabel || !input || !cancelButton || !confirmButton || !dialog) {
    throw new Error('The application dialog markup is missing.');
  }

  function finish(value) {
    if (!resolveDialog) return;
    const resolve = resolveDialog;
    resolveDialog = null;
    overlay.hidden = true;
    input.hidden = true;
    inputLabel.hidden = true;
    if (previousFocus?.isConnected) previousFocus.focus();
    previousFocus = null;
    resolve(value);
  }

  function show(options, useInput) {
    if (resolveDialog) return Promise.resolve(useInput ? null : false);
    inputMode = useInput;
    previousFocus = document.activeElement;
    title.textContent = options.title || (useInput ? 'Enter a value' : 'Confirm action');
    message.textContent = options.message || '';
    cancelButton.textContent = options.cancelText || 'Cancel';
    confirmButton.textContent = options.confirmText || (useInput ? 'Save' : 'Confirm');
    input.hidden = !useInput;
    inputLabel.hidden = !useInput;
    inputLabel.textContent = options.inputLabel || 'Value';
    input.type = options.inputType || 'text';
    input.value = options.value === undefined ? '' : String(options.value);
    input.placeholder = options.placeholder || '';
    input.min = options.min || '';
    input.step = options.step || '';
    overlay.hidden = false;

    return new Promise(resolve => {
      resolveDialog = resolve;
      (useInput ? input : cancelButton).focus();
      if (useInput && input.type !== 'number') input.select();
    });
  }

  cancelButton.addEventListener('click', () => finish(inputMode ? null : false));
  confirmButton.addEventListener('click', () => finish(inputMode ? input.value : true));
  overlay.addEventListener('click', event => {
    if (event.target === overlay) finish(inputMode ? null : false);
  });
  document.addEventListener('keydown', event => {
    if (!resolveDialog) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      finish(inputMode ? null : false);
      return;
    }
    if (event.key === 'Enter' && inputMode && document.activeElement === input) {
      event.preventDefault();
      finish(input.value);
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [cancelButton, confirmButton];
    if (inputMode) focusable.splice(1, 0, input);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  window.appDialog = {
    confirm(options) {
      return show(options || {}, false);
    },
    prompt(options) {
      return show(options || {}, true);
    },
    async runConfirmed(key, options, action, failureMessage) {
      const actionKey = String(key);
      if (activeActions.has(actionKey)) return false;
      activeActions.add(actionKey);
      try {
        if (!await this.confirm(options)) return false;
        await action();
        return true;
      } catch (error) {
        console.error('Confirmed action failed.', error);
        window.toast(failureMessage || 'Action failed. Please try again.');
        return false;
      } finally {
        activeActions.delete(actionKey);
      }
    }
  };
})();
