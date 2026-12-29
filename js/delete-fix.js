(() => {
  window.delProduct = function (id) {
    const product = db.products.find(p => String(p.id) === String(id));
    if (!product) return;
    if (!confirm('Permanently delete "' + product.name + '"?')) return;

    db.products = db.products.filter(p => String(p.id) !== String(id));
    db.stockMoves = (db.stockMoves || []).filter(m => !String(m).includes(product.name));
    db.deletedProductIds = [...new Set([...(db.deletedProductIds || []), String(product.id)])];
    db.audit.push(new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' — Product deleted ' + product.name);
    save();
    render();
    toast('Product deleted permanently');
  };

  const originalAppRender = window.render;
  window.render = function () {
    if (typeof db !== 'undefined') {
      db.products = (db.products || []).filter(p => p.active !== false);
    }
    originalAppRender();

    document.querySelectorAll('#app button').forEach(button => {
      if (button.textContent.includes('Archive/Delete') || button.textContent.includes('Archive')) {
        button.textContent = 'Delete';
      }
    });
  };
})();
