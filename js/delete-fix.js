(() => {
  window.delProduct = function (id) {
    const product = db.products.find(p => String(p.id) === String(id));
    if (!product) return;
    if (product.active === false) return;
    if (!confirm('Archive "' + product.name + '"? Past sales and stock history will be preserved.')) return;

    product.active = false;
    audit('Product archived ' + product.name);
    save();
    render();
    toast('Product archived; history preserved');
  };

  window.restoreProduct = function (id) {
    const product = db.products.find(p => String(p.id) === String(id));
    if (!product || product.active !== false) return;
    product.active = true;
    audit('Product restored ' + product.name);
    save();
    render();
    toast('Product restored and available for sales');
  };
})();
