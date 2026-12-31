(() => {
  window.delProduct = async function (id) {
    const product = db.products.find(p => String(p.id) === String(id));
    if (!product) return;
    if (product.active === false) return;
    return appDialog.runConfirmed('archive-product:' + id, {
      title: 'Archive Product?',
      message: 'Archive this product? Past sales and stock history will be preserved.',
      confirmText: 'Archive'
    }, () => {
      commitDbChange(['products', 'audit'], () => {
        db.products = db.products.map(item => item === product ? { ...item, active: false } : item);
        audit('Product archived ' + product.name);
      });
      render();
      toast('Product archived; history preserved');
    }, 'Archive failed. Please try again.');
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
