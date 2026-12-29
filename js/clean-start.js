(() => {
  const key = 'fb_clean_start_v1';
  if (localStorage.getItem(key) !== 'done') {
    localStorage.removeItem('fb_sales_db_v2');
    localStorage.setItem(key, 'done');
  }
})();
