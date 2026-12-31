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

  window.deleteProduct = async function (id) {
    const product = db.products.find(item => String(item.id) === String(id));
    if (!product) return toast('Product not found');
    return appDialog.runConfirmed('delete-product:' + id, {
      title: 'Delete Product?',
      message: 'Delete this product permanently? Past sales will remain in history.',
      confirmText: 'Delete'
    }, () => {
      const currentProduct = db.products.find(item => String(item.id) === String(id));
      if (!currentProduct) return toast('Product not found');
      commitDbChange(['products', 'deletedProductIds', 'audit'], () => {
        db.products = db.products.filter(item => String(item.id) !== String(id));
        db.deletedProductIds = [...new Set([...(db.deletedProductIds || []).map(String), String(id)])];
        audit('Product permanently deleted');
      });
      render();
      toast('Product deleted successfully.');
    }, 'Product deletion failed. Please try again.');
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
