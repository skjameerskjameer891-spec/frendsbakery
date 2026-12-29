(() => {
  const realQuery = Document.prototype.querySelector;
  Document.prototype.querySelector = function (selector) {
    const found = realQuery.call(this, selector);
    if (found) return found;
    if (selector === '#nav' || selector === '#mode') {
      const fallback = document.createElement('div');
      fallback.style.display = 'none';
      document.body.appendChild(fallback);
      return fallback;
    }
    return null;
  };
})();
