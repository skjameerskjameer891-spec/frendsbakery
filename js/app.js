const $=s=>document.querySelector(s);
const fmt=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
let page='home', db, dashboardRange='month', dashboardYear=null, dashboardMonth=null;
window.__fbHadSavedDb=Boolean(localStorage.getItem('fb_sales_db_v2'));
window.__fbHadPendingSave=localStorage.getItem('fb_cloud_save_pending')==='1';
try{db=JSON.parse(localStorage.getItem('fb_sales_db_v2'))}catch(e){}
function save(){localStorage.setItem('fb_sales_db_v2',JSON.stringify(db))}
function commitDbChange(collections,update){
 const previous=Object.fromEntries(collections.map(name=>[name,db[name]]));
 try{update();save()}catch(error){collections.forEach(name=>{db[name]=previous[name]});throw error}
}
window.commitDbChange=commitDbChange;
function dAgo(i){let x=new Date();x.setDate(x.getDate()-i);return x.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})}
function seed(){
 db={business:{name:CONFIG.BUSINESS_NAME,type:'Bakery',address:'',phone:'',gstin:''},
 plans:[{name:'Basic',price:299,branches:1,users:2,feat:'1 business, daily/weekly/monthly reports, manual sales, basic products'},
        {name:'Business',price:399,branches:5,users:10,feat:'Multiple branches, all reports, CSV/Excel import, inventory, expenses, profit analytics'},
        {name:'Premium',price:599,branches:20,users:50,feat:'All Business + AI assistant, predictions, advanced analytics, alerts'}],
 branches:[{id:1,name:'Main Branch'}],staff:[{name:'Owner',role:'Business Owner',branch:'All'}],
 products:[],customers:[],sales:[],expenses:[],payments:[],stockMoves:[],audit:[],deletedProductIds:[],deletedCustomerIds:[],deletedSaleIds:[],deletedExpenseIds:[],
 tickets:[],license:{plan:'Trial / Demo',status:'Active'}};
 save();
}
if(!db||!Array.isArray(db.products))seed();
['plans','branches','staff','customers','sales','expenses','payments','stockMoves','audit','deletedProductIds','deletedCustomerIds','deletedSaleIds','deletedExpenseIds','tickets'].forEach(key=>{
 if(!Array.isArray(db[key]))db[key]=[];
});
db.products.forEach(product=>{if(product.active===undefined)product.active=true});
db.business={name:CONFIG.BUSINESS_NAME,type:'Bakery',address:'',phone:'',gstin:'',...(db.business||{})};
db.license={plan:'Trial / Demo',status:'Active',...(db.license||{})};
const PAGES=[['home','🏠 Home'],['dashboard','📊 Dashboard'],['add-sale','➕ Add Sale'],['sales','🧾 Sales'],['products','🎂 Products'],['inventory','📦 Inventory'],['customers','👥 Customers'],['expenses','💸 Expenses & P&L'],['reports','📈 Reports'],['import','📥 Import / Export'],['ai','🤖 AI Assistant'],['branches','🏪 Branches & Staff'],['pricing','🏷️ Pricing'],['settings','⚙️ Settings'],['admin','🛡️ Super Admin']];
function initNav(){
 const branchSelect=$('#branchSel');
 if(branchSelect)branchSelect.innerHTML='<option value="0">All Branches</option>'+db.branches.map(b=>`<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join('');
}
function toggleTheme(){
 document.body.classList.toggle('light');
 localStorage.setItem('fb_theme',document.body.classList.contains('light')?'light':'dark');
 if($('#themeBtn'))$('#themeBtn').setAttribute('aria-pressed',document.body.classList.contains('light')?'true':'false');
}
function applySavedTheme(){if(localStorage.getItem('fb_theme')==='light')document.body.classList.add('light');if($('#themeBtn'))$('#themeBtn').setAttribute('aria-pressed',document.body.classList.contains('light')?'true':'false')}
applySavedTheme();
let toastTimer;
function toast(m){let t=$('#toast');if(!t)return;clearTimeout(toastTimer);t.textContent=m;t.style.display='block';toastTimer=setTimeout(()=>{t.style.display='none'},2800)}
function branchId(){return +($('#branchSel')?.value||0)}
function scoped(list){let b=branchId();list=Array.isArray(list)?list:[];return b?list.filter(x=>x.branch==b):list}
function saleNet(s){return (s.items||[]).reduce((a,i)=>a+Number(i.qty||0)*Number(i.price||0),0)-(+s.discount||0)+(+s.tax||0)}
function totals(list){list=list.filter(s=>s.status=='Completed');let gross=0,disc=0,cogs=0,tax=0;
 list.forEach(s=>{s.items.forEach(i=>{gross+=i.qty*i.price;cogs+=i.qty*i.cost});disc+=+s.discount||0;tax+=+s.tax||0});
 let net=gross-disc+tax,exp=scoped(db.expenses).filter(e=>!e.deleted).reduce((a,e)=>a+ +e.amount,0);
 return{gross,disc,tax,net,cogs,gp:net-tax-cogs,exp,np:net-tax-cogs-exp,orders:list.length}}
function show(p){if(p==='license')p='pricing';page=p;initNav();render();window.scrollTo(0,0)}
function setDashboardRange(range){const selected=String(range);if(!['7','month','year'].includes(selected))return;dashboardRange=selected;render()}
function setDashboardYear(year){const selected=Number(year);if(!Number.isInteger(selected)||selected<2000||selected>9999)return;dashboardYear=selected;render()}
function setDashboardMonth(month){const selected=Number(month);if(!Number.isInteger(selected)||selected<1||selected>12)return;dashboardMonth=selected;render()}
function render(){
 let t,tt;
 if(page==='home'){const sales=scoped(db.sales);t=totals(sales);tt=totals(sales.filter(s=>s.date===today()))}
 else if(page==='expenses')t=totals(scoped(db.sales));
 const card=(a,b,c='')=>`<div class="card"><div class="muted">${a}</div><div class="big">${b}</div><div class="muted">${c}</div></div>`;
 if(page=='home'){$('#app').innerHTML=`<div class="hero"><h1>${db.business.name} Sales Analytics</h1>
  <p>Multi-business sales, profit, inventory, customers, expenses and reports — for bakeries, restaurants, retail, grocery, clothing and small businesses in India.</p>
  <button onclick="show('dashboard')">Open Dashboard</button> <button class="ghost" onclick="show('add-sale')">Add Today's Sale</button> <button class="ghost" onclick="show('pricing')">See Pricing ₹299+</button></div>
  <div class="grid">${card('Today Sales',fmt(tt.net),tt.orders+' orders')}${card('Total Net Sales',fmt(t.net))}${card('Net Profit',fmt(t.np))}${card('Low Stock Items',db.products.filter(x=>x.stock<=x.min).length,'need restock')}</div>
  <div class="card"><h3>Features</h3><p>✔ Daily / Weekly / Monthly / Yearly / Custom reports &nbsp; ✔ Multi-branch &nbsp; ✔ GST summary &nbsp; ✔ CSV import/export &nbsp; ✔ AI assistant & predictions &nbsp; ✔ Manual UPI license verification &nbsp; ✔ Customer loyalty tiers</p></div>`}
 else if(page=='dashboard'){
  const range=['7','month','year'].includes(String(dashboardRange))?String(dashboardRange):'month';
  const todayDate=today(),currentYear=Number(todayDate.slice(0,4));
  const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const salesDates=scoped(db.sales).map(sale=>String(sale.date||'')).filter(date=>/^\d{4}-\d{2}-\d{2}$/.test(date));
  const latestSaleDate=salesDates.slice().sort().pop()||todayDate;
  if(!Number.isInteger(dashboardYear))dashboardYear=Number(latestSaleDate.slice(0,4));
  if(!Number.isInteger(dashboardMonth))dashboardMonth=Number(latestSaleDate.slice(5,7));
  const selectedYear=dashboardYear,selectedMonth=dashboardMonth;
  const yearOptions=[...new Set([currentYear,selectedYear,...salesDates.map(date=>Number(date.slice(0,4)))])].sort((a,b)=>b-a);
  const selectedMonthName=monthNames[selectedMonth-1];
  const monthStart=(year,month)=>String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-01';
  const monthEnd=(year,month)=>String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-'+String(new Date(Date.UTC(year,month,0)).getUTCDate()).padStart(2,'0');
  let periodLabel,startDate,endDate,previousStart,previousEnd;
  if(range==='7'){
   periodLabel='Last 7 days';startDate=dAgo(6);endDate=todayDate;
   previousStart=dAgo(13);previousEnd=dAgo(7)
  }else if(range==='month'){
   periodLabel=selectedMonthName+' '+selectedYear;startDate=monthStart(selectedYear,selectedMonth);endDate=monthEnd(selectedYear,selectedMonth);
   const priorMonth=selectedMonth===1?12:selectedMonth-1,priorYear=selectedMonth===1?selectedYear-1:selectedYear;
   previousStart=monthStart(priorYear,priorMonth);previousEnd=monthEnd(priorYear,priorMonth)
  }else{
   periodLabel=String(selectedYear);startDate=selectedYear+'-01-01';endDate=selectedYear+'-12-31';
   previousStart=(selectedYear-1)+'-01-01';previousEnd=(selectedYear-1)+'-12-31'
  }
  const inRange=(item,start,end)=>item.date>=start&&item.date<=end;
  const sales=scoped(db.sales).filter(sale=>sale.status==='Completed');
  const periodSales=sales.filter(sale=>inRange(sale,startDate,endDate));
  const previousSales=sales.filter(sale=>inRange(sale,previousStart,previousEnd));
  const periodTotals=totals(periodSales),previousTotals=totals(previousSales);
  const periodExpenses=scoped(db.expenses).filter(expense=>!expense.deleted&&inRange(expense,startDate,endDate)).reduce((sum,expense)=>sum+Number(expense.amount||0),0);
  const netProfit=periodTotals.gp-periodExpenses;
  const grossMargin=periodTotals.net?(periodTotals.gp/periodTotals.net*100):0;
  const changeText=previousTotals.net
   ?((periodTotals.net-previousTotals.net)/Math.abs(previousTotals.net)*100>=0?'↑ ':'↓ ')+Math.abs((periodTotals.net-previousTotals.net)/Math.abs(previousTotals.net)*100).toFixed(1)+'% vs previous period'
   :periodTotals.net?'New sales in this period':'No sales in previous period';
  const paymentMethods=['Cash','UPI','Card','Bank Transfer','Credit'];
  const paymentTotals=paymentMethods.map(method=>({method,total:periodSales.filter(sale=>sale.pay===method).reduce((sum,sale)=>sum+saleNet(sale),0)}));
  const maxPayment=Math.max(...paymentTotals.map(item=>item.total),1);
  const productsBySales=new Map();
  periodSales.forEach(sale=>(sale.items||[]).forEach(item=>{
   const key=String(item.name||'Product'),summary=productsBySales.get(key)||{quantity:0,revenue:0};
   summary.quantity+=Number(item.qty||0);summary.revenue+=Number(item.qty||0)*Number(item.price||0);
   productsBySales.set(key,summary)
  }));
  const topPeriodProducts=[...productsBySales.entries()].sort((a,b)=>b[1].quantity-a[1].quantity).slice(0,5);
  let buckets;
  if(range==='year'){
   buckets=monthNames.map((name,index)=>({key:String(selectedYear)+'-'+String(index+1).padStart(2,'0'),label:name.slice(0,3)}))
  }else{
   const dayCount=range==='7'?7:new Date(Date.UTC(selectedYear,selectedMonth,0)).getUTCDate();
   buckets=[...Array(dayCount)].map((_,index)=>{
    const date=range==='7'?dAgo(6-index):monthStart(selectedYear,selectedMonth).slice(0,8)+String(index+1).padStart(2,'0');
    return{key:date,label:range==='7'?'Day '+(index+1):String(index+1).padStart(2,'0')}
   })
  }
  const bucketTotals=new Map(buckets.map(bucket=>[bucket.key,0]));
  periodSales.forEach(sale=>{
   const bucketKey=range==='year'?sale.date.slice(0,7):sale.date;
   if(bucketTotals.has(bucketKey))bucketTotals.set(bucketKey,bucketTotals.get(bucketKey)+saleNet(sale))
  });
  const chartValues=buckets.map(bucket=>bucketTotals.get(bucket.key)||0);
  const chartMax=Math.max(...chartValues.map(Math.abs),1);
  const lowStockProducts=db.products.filter(product=>product.active!==false&&Number(product.stock||0)<=Number(product.min||0));
  const metricCard=(label,value,detail)=>`<div class="card dashboard-metric"><span class="muted">${label}</span><b>${value}</b><span class="muted">${detail}</span></div>`;
  const trendDescription=range==='year'?'Month-wise sales for '+selectedYear:range==='month'?'Daily sales for '+selectedMonthName+' '+selectedYear:'Daily sales across the last 7 days';
  $('#app').innerHTML=`<div class="dashboard-header"><div><p class="section-kicker">Sales analytics</p><h2>📊 Dashboard</h2>
  <p class="muted">Review sales by day, month, or selected year.</p></div></div>
  <div class="card dashboard-period-card"><div class="dashboard-period-options"><div class="dashboard-period-controls" role="group" aria-label="Sales analysis period">
  ${[['7','7 days'],['month','Month'],['year','Year']].map(([value,label])=>`<button type="button" class="dashboard-range-btn ${range===value?'selected':''}" aria-pressed="${range===value}" onclick="setDashboardRange('${value}')">${label}</button>`).join('')}
  </div>${range==='7'?'':`<div class="dashboard-period-filters"><label class="dashboard-filter-control">Year<select aria-label="Select sales year" onchange="setDashboardYear(this.value)">${yearOptions.map(year=>`<option value="${year}" ${selectedYear===year?'selected':''}>${year}</option>`).join('')}</select></label>
  ${range==='month'?`<label class="dashboard-filter-control">Month<select aria-label="Select sales month" onchange="setDashboardMonth(this.value)">${monthNames.map((name,index)=>`<option value="${index+1}" ${selectedMonth===index+1?'selected':''}>${name}</option>`).join('')}</select></label>`:''}</div>`}</div>
  <p class="muted dashboard-period-caption">${periodLabel}: ${startDate} – ${endDate} <span>•</span> Compared with ${previousStart} – ${previousEnd}</p></div>
  <div class="grid dashboard-metrics">${metricCard('Net sales',fmt(periodTotals.net),changeText)}
  ${metricCard('Completed orders',periodTotals.orders,fmt(periodTotals.orders?periodTotals.net/periodTotals.orders:0)+' average order')}
  ${metricCard('Gross profit',fmt(periodTotals.gp),grossMargin.toFixed(1)+'% gross margin')}
  ${metricCard('Net profit',fmt(netProfit),fmt(periodExpenses)+' operating expenses')}</div>
  <div class="grid dashboard-secondary-metrics">${metricCard('Discounts given',fmt(periodTotals.disc),periodLabel)}
  ${metricCard('Tax collected',fmt(periodTotals.tax),periodLabel)}
  ${metricCard('Cost of goods sold',fmt(periodTotals.cogs),periodLabel)}
  ${metricCard('Low-stock items',lowStockProducts.length,'Need restocking')}</div>
  <div class="card dashboard-trend-card"><div class="dashboard-card-heading"><div><h3>Sales trend</h3><p class="muted">${trendDescription}</p></div>
  <span class="dashboard-trend-total">${fmt(periodTotals.net)}</span></div>
  <div class="sales-trend-chart ${range==='month'?'daily-month':''}" role="img" aria-label="${periodLabel} sales trend">
  ${buckets.map((bucket,index)=>{
   const amount=chartValues[index],height=Math.max(3,Math.abs(amount)/chartMax*142);
   return `<div class="sales-trend-column" title="${bucket.key}: ${fmt(amount)}"><div class="sales-trend-bar ${amount<0?'negative':''}" style="height:${height}px"></div><span>${bucket.label}</span></div>`
  }).join('')}</div>
  <p class="muted dashboard-trend-note">${periodSales.length?periodSales.length+' completed sales included.':'No completed sales found for this period.'}</p></div>
  <div class="grid dashboard-insights"><div class="card"><h3>🏆 Top products</h3>
  ${topPeriodProducts.length?topPeriodProducts.map(([name,summary],index)=>`<div class="dashboard-list-row"><span><span class="dashboard-rank">${index+1}</span> ${escapeHtml(name)}</span><b>${summary.quantity} units · ${fmt(summary.revenue)}</b></div>`).join(''):'<p class="muted">No product sales in this period.</p>'}</div>
  <div class="card"><h3>💳 Payment methods</h3>
  ${paymentTotals.map(item=>`<div class="dashboard-payment-row"><div><span>${item.method}</span><b>${fmt(item.total)}</b></div><div class="bar"><i style="width:${Math.max(0,Math.min(100,item.total/maxPayment*100))}%"></i></div></div>`).join('')}</div>
  <div class="card"><h3>⚠️ Stock alerts</h3>
  ${lowStockProducts.slice(0,6).map(product=>`<div class="dashboard-list-row"><span>${escapeHtml(product.name)}</span><b class="warn">${Number(product.stock||0)} ${escapeHtml(product.unit||'pc')} left</b></div>`).join('')||'<p class="ok">All stock levels are healthy.</p>'}
  ${lowStockProducts.length>6?`<button class="ghost" type="button" onclick="show('inventory')">View all ${lowStockProducts.length} alerts</button>`:''}</div></div>`
 }
 else if(page=='add-sale'){$('#app').innerHTML=`<h2>➕ Add Sale</h2><div class="card"><div class="row">
  <div><label>Product</label><select id="pid">${db.products.filter(p=>p.active).map(p=>`<option value="${p.id}">${p.name} — ${fmt(p.price)} (Stock ${p.stock})</option>`).join('')}</select></div>
  <div><label>Quantity</label><input id="qty" type="number" value="1" min="1"></div>
  <div><label>Customer</label><select id="cust">${db.customers.map(c=>`<option value="${c.id}">${c.id} - ${c.name}</option>`).join('')}</select></div>
  <div><label>Branch</label><select id="br">${db.branches.map(b=>`<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join('')}</select></div>
  <div><label>Date</label><input id="sdate" type="date" value="${today()}"></div>
  <div><label>Discount ₹</label><input id="disc" type="number" value="0" min="0"></div>
  <div><label>Tax / GST ₹</label><input id="tax" type="number" value="0" min="0"></div>
  <div><label>Payment Method</label><select id="pay"><option>Cash</option><option>UPI</option><option>Card</option><option>Bank Transfer</option><option>Credit</option></select></div></div>
  <button id="saveSaleBtn" onclick="addSale()">💾 Save Sale (stock auto-deduct)</button></div>
  <div class="card"><h3>Quick tip</h3><p class="muted">For loyalty: ₹300–499 counts Silver only, ₹500–699 Gold only, ₹700+ Platinum only. A ₹749 cake alone makes Platinum progress.</p></div>`}
 else if(page=='sales'){$('#app').innerHTML=`<h2>🧾 Sales Transactions</h2>
  <div class="row"><input id="salesSearch" placeholder="🔍 Search invoice / customer / product" oninput="filterSales()">
  <select id="salesCustomer" aria-label="Filter by customer" onchange="filterSales()"><option value="">All Customers</option>
  ${db.customers.filter(c=>scoped(salesForCustomer(c)).length>0).map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} — ${escapeHtml(c.id)}</option>`).join('')}</select>
  <select id="salesPayment" aria-label="Filter by payment" onchange="filterSales()"><option value="">All Payments</option><option>Cash</option><option>UPI</option><option>Card</option><option>Credit</option></select></div>
  <div id="selectedCustomerInfo"></div>
  <div class="card"><table><tr><th>Invoice</th><th>Date</th><th>Product</th><th>Customer</th><th>Amount</th><th>Pay</th><th>Status</th><th>Action</th></tr>
  <tbody id="st">${salesRows(scoped(db.sales))}</tbody></table></div>`}
 else if(page=='products'){const salesByProduct=new Map();
  db.sales.filter(s=>s.status=='Completed').forEach(s=>(s.items||[]).forEach(i=>{
   const key=String(i.pid),summary=salesByProduct.get(key)||{qty:0,revenue:0};
   summary.qty+=Number(i.qty||0);summary.revenue+=Number(i.qty||0)*Number(i.price||0);salesByProduct.set(key,summary);
  }));
  $('#app').innerHTML=`<h2>🎂 Products</h2><div class="card"><h3>Add Product</h3><div class="row">
  <input id="pn" placeholder="Product name"><input id="pcat" placeholder="Category (Cakes/Bread...)">
  <input id="pc" type="number" placeholder="Cost price ₹"><input id="pp" type="number" placeholder="Selling price ₹">
  <input id="ps" type="number" placeholder="Opening stock"><input id="pmin" type="number" placeholder="Min stock alert" value="5"></div>
  <button onclick="addProduct()">Add Product</button></div>
  <div class="grid">${db.products.map(p=>{const summary=salesByProduct.get(String(p.id))||{qty:0,revenue:0};
   return `<div class="card"><b>${p.name}</b> <span class="badge">${p.sku}</span> ${p.active===false?'<span class="badge">Archived</span>':''}<p class="muted">${p.cat} • GST ${p.tax}%</p>
   <p>Cost ${fmt(p.cost)} | Price <b>${fmt(p.price)}</b> | Margin ${fmt(p.price-p.cost)}</p>
   <p>Stock: <b class="${p.stock<=p.min?'warn':''}">${p.stock} ${p.unit}</b> • Sold: ${summary.qty} • Revenue: ${fmt(summary.revenue)}</p>
   <button class="ghost" onclick="editPrice(${p.id})">Edit Price</button> <button class="ghost" onclick="${p.active===false?'restoreProduct':'delProduct'}(${p.id})">${p.active===false?'Restore':'Archive'}</button> <button class="ghost" type="button" onclick="deleteProduct(${p.id})">Delete</button></div>`}).join('')}</div>`}
 else if(page=='inventory'){
  const activeProducts=db.products.filter(p=>p.active!==false);
  const lowProducts=activeProducts.filter(p=>Number(p.stock||0)<=Number(p.min||0));
  const units=activeProducts.reduce((sum,p)=>sum+Number(p.stock||0),0);
  const value=activeProducts.reduce((sum,p)=>sum+Number(p.stock||0)*Number(p.cost||0),0);
  const recentStockMoves=db.stockMoves.map((movement,index)=>({movement,index})).slice(-20).reverse();
  const inventoryCard=(label,value,detail='')=>`<div class="card inventory-stat"><span class="muted">${label}</span><b>${value}</b><span class="muted">${detail}</span></div>`;
  $('#app').innerHTML=`<div class="inventory-heading"><div><p class="section-kicker">Stock control</p><h2>📦 Inventory</h2><p class="muted">Add items, track stock, manage low-stock alerts and safely remove products.</p></div>
  <button class="ghost" type="button" onclick="exportProducts()">⬇ Export inventory</button></div>
  <div class="grid inventory-summary">${inventoryCard('Active items',activeProducts.length)}${inventoryCard('Units in stock',units)}${inventoryCard('Low stock',lowProducts.length,lowProducts.length?'Needs attention':'Everything is stocked')}${inventoryCard('Stock cost value',fmt(value),'Based on product cost')}</div>
  <div class="card inventory-add"><h3>Add inventory item</h3><div class="row">
  <div><label for="pn">Item name</label><input id="pn" placeholder="e.g. Chocolate cake"></div>
  <div><label for="pcat">Category</label><input id="pcat" placeholder="Cakes, bread, puffs..."></div>
  <div><label for="pc">Cost per item (₹)</label><input id="pc" type="number" min="0" step="0.01" placeholder="0.00"></div>
  <div><label for="pp">Selling price (₹)</label><input id="pp" type="number" min="0" step="0.01" placeholder="0.00"></div>
  <div><label for="ps">Opening quantity</label><input id="ps" type="number" min="0" step="0.01" placeholder="0"></div>
  <div><label for="pmin">Low-stock alert at</label><input id="pmin" type="number" min="0" step="0.01" value="5"></div></div>
  <button type="button" onclick="addProduct()">Add item to inventory</button></div>
  <div class="card inventory-controls"><div><h3>Inventory items</h3><p class="muted">${db.products.length} total items, including archived</p></div>
  <div class="row"><input id="inventorySearch" type="search" placeholder="Search name or category" aria-label="Search inventory" oninput="filterInventory()">
  <select id="inventoryFilter" aria-label="Filter inventory" onchange="filterInventory()"><option value="all">All items</option><option value="low">Low stock</option><option value="active">In stock</option><option value="archived">Archived</option></select></div></div>
  <div class="inventory-grid">${db.products.map(p=>{
   const stockLevel=Number(p.stock||0),minimum=Number(p.min||0);
   const archived=p.active===false,low=!archived&&stockLevel<=minimum;
   const status=archived?'archived':low?'low':'active';
   const statusLabel=archived?'Archived':stockLevel<=0?'Out of stock':low?'Low stock':'In stock';
   const width=Math.max(0,Math.min(100,stockLevel/Math.max(minimum*2,1)*100));
   return `<article class="card inventory-item" data-inventory-card data-status="${status}" data-name="${escapeHtml((p.name+' '+(p.cat||'')).toLowerCase())}">
    <div class="inventory-item-head"><div><span class="badge ${low?'inventory-low-badge':''}">${statusLabel}</span><h3>${escapeHtml(p.name)}</h3><p class="muted">${escapeHtml(p.cat||'General')} • ${escapeHtml(p.sku||'No SKU')}</p></div>
    <button class="ghost inventory-delete" type="button" onclick="deleteProduct(${p.id})" aria-label="Permanently delete ${escapeHtml(p.name)}">Delete</button></div>
    <div class="inventory-quantity"><span>On hand</span><b>${stockLevel} ${escapeHtml(p.unit||'pc')}</b></div>
    <div class="bar" aria-label="${stockLevel} in stock; minimum ${minimum}"><i style="width:${width}%"></i></div>
    <p class="muted">Alert at ${minimum} • Cost ${fmt(p.cost)} • Price ${fmt(p.price)}</p>
    <div class="inventory-actions"><div><label for="inventory-qty-${p.id}">Quantity</label><input id="inventory-qty-${p.id}" type="number" min="0.01" step="0.01" value="1" aria-label="Quantity for ${escapeHtml(p.name)}"></div>
    <button type="button" onclick="adjustInventoryStock(${p.id},1,'Stock purchase')">Restock</button>
    <button class="ghost" type="button" onclick="adjustInventoryStock(${p.id},-1,'Damage / Wastage')">Record wastage</button></div>
    <div class="inventory-footer"><button class="ghost" type="button" onclick="editMinimumStock(${p.id})">Edit low-stock alert</button>
    <button class="ghost" type="button" onclick="${archived?'restoreProduct':'delProduct'}(${p.id})">${archived?'Restore item':'Archive item'}</button></div>
   </article>`;
  }).join('')||'<div class="card muted">No inventory items yet. Add your first item above.</div>'}</div>
  <div class="card"><div class="inventory-controls"><div><h3>Stock activity</h3><p class="muted">Delete individual entries or clear the ledger. These actions do not change product quantities or sales.</p></div>
  <button class="ghost inventory-delete" type="button" onclick="clearStockLedger()" ${db.stockMoves.length?'':'disabled'}>Clear activity</button></div>
  ${recentStockMoves.map(({movement,index})=>`<div class="inventory-movement"><span>${escapeHtml(movement)}</span><button class="ghost inventory-delete" type="button" onclick="deleteStockMovement(${index})" aria-label="Delete stock activity: ${escapeHtml(movement)}">Delete</button></div>`).join('')||'<p class="muted">No movements yet. Sales and stock changes will appear here.</p>'}</div>`;
  filterInventory();
 }
 else if(page=='customers'){$('#app').innerHTML=`<h2>👥 Customers & Loyalty</h2>
  <div class="card"><div class="row"><input id="cn" placeholder="Customer name"><input id="cp" placeholder="Phone (optional)"></div>
  <button onclick="addCustomer()">Add Customer (auto FB-00001 ID)</button></div>
  <p class="muted">${db.customers.length} customers. Customer records remain saved when they have no sales.</p>
  ${db.customers.map(c=>{let s=salesForCustomer(c).filter(x=>x.status=='Completed');let tot=totals(s).net;
   let sil=s.filter(x=>saleNet(x)>=300&&saleNet(x)<500).length,gold=s.filter(x=>saleNet(x)>=500&&saleNet(x)<700).length,plat=s.filter(x=>saleNet(x)>=700).length;
   return `<div class="card"><b>${c.id} — ${c.name}</b> <span class="muted">${c.phone||''}</span>
   <button class="ghost" type="button" data-delete-customer-id="${escapeHtml(c.id)}" aria-label="Delete customer ${escapeHtml(c.id)}">Delete Customer</button>
   <p>Total spent <b>${fmt(tot)}</b> • Visits ${s.length} • Avg bill ${fmt(s.length?tot/s.length:0)}</p>
   <p>SILVER ELIGIBLE (${sil} bills of ₹300–499)</p><div class="bar"><i style="width:${Math.min(100,sil*20)}%"></i></div>
   <p>GOLD ELIGIBLE (${gold} bills of ₹500–699)</p><div class="bar"><i style="width:${Math.min(100,gold*20)}%"></i></div>
   <p>PLATINUM ELIGIBLE (${plat} bills of ₹700+)</p><div class="bar"><i style="width:${Math.min(100,plat*20)}%"></i></div></div>`}).join('')}`}
 else if(page=='expenses'){$('#app').innerHTML=`<h2>💸 Expenses & Profit / Loss</h2>
  <div class="card"><div class="row"><select id="ec"><option>Rent</option><option>Electricity</option><option>Salaries</option><option>Raw Materials</option><option>Transport</option><option>Maintenance</option><option>Marketing</option><option>Other</option></select>
  <input id="ea" type="number" placeholder="Amount ₹"><input id="en" placeholder="Note"></div>
  <button onclick="addExpense()">Add Expense</button></div>
  <div class="card"><h3>Profit & Loss (all time, selected branch)</h3>
  <div class="pnl-summary"><p>Gross Sales: ${fmt(t.gross)}</p><p>Less Discounts: -${fmt(t.disc)}</p><p>Tax Collected: ${fmt(t.tax)}</p>
  <p><b>Net Sales: ${fmt(t.net)}</b></p><p>Cost of Goods Sold: -${fmt(t.cogs)}</p><p><b>Gross Profit: ${fmt(t.gp)}</b></p>
  <p>Operating Expenses: -${fmt(t.exp)}</p><p><b>Net Profit: ${fmt(t.np)} (${t.net?(t.np/t.net*100).toFixed(1):0}% margin)</b></p></div>
  <p class="muted">GST summary: tax collected ${fmt(t.tax)}. Internal report only, not official GST filing.</p></div>
  ${scoped(db.expenses).slice().reverse().map(e=>`<div class="card">${e.date} • <b>${e.cat}</b> • ${fmt(e.amount)} <span class="muted">${e.note||''}</span>
  <button class="ghost" onclick="delExpense(${e.id})">Delete</button></div>`).join('')}`}
 else if(page=='reports'){let byDay={};scoped(db.sales).forEach(s=>{(byDay[s.date]=byDay[s.date]||[]).push(s)});
  let byMonth={};scoped(db.sales).forEach(s=>{let m=s.date.slice(0,7);(byMonth[m]=byMonth[m]||[]).push(s)});
  $('#app').innerHTML=`<h2>📈 Reports</h2>
  <div class="card"><h3>Custom Date Range</h3><div class="row"><div><label>From</label><input type="date" id="from"></div>
  <div><label>To</label><input type="date" id="to"></div></div>
  <button onclick="customReport()">Generate Report</button> <button class="ghost" onclick="exportCSV()">⬇ Export CSV / Excel</button>
  <div id="rep"></div></div>
  <div class="row"><div class="card"><h3>Day-wise Sales</h3>${Object.keys(byDay).sort().reverse().slice(0,14).map(d=>{let x=totals(byDay[d]);return `<p>${d}: <b>${fmt(x.net)}</b> (${x.orders} orders, profit ${fmt(x.gp)})</p>`}).join('')}</div>
  <div class="card"><h3>Month-wise Sales</h3>${Object.keys(byMonth).sort().reverse().map(m=>{let x=totals(byMonth[m]);return `<p>${m}: <b>${fmt(x.net)}</b> (${x.orders} orders, profit ${fmt(x.gp)})</p>`}).join('')}
  <h3>Branch-wise</h3>${db.branches.map(b=>`<p>${escapeHtml(b.name)}: <b>${fmt(totals(db.sales.filter(s=>s.branch==b.id)).net)}</b></p>`).join('')}</div></div>`}
 else if(page=='import'){$('#app').innerHTML=`<h2>📥 Import / Export</h2><div class="card">
  <h3>Import Sales CSV</h3><p class="muted">Columns: date,product,qty,price,cost,payment,customer<br>
  Excel users: Save As → CSV, then import here. Invalid rows are reported, never silently dropped.</p>
  <button onclick="downloadTemplate()">⬇ Download Template</button><br><br>
  <input type="file" accept=".csv" onchange="importCSV(event)"><div id="imp"></div></div>
  <div class="card"><h3>Export data</h3><p class="muted">Leave dates blank to include all dates. Sales and expenses use the date and branch filters; customer and product exports include all records.</p>
  <div class="row export-filters"><div><label for="exportFrom">From date</label><input id="exportFrom" type="date"></div>
  <div><label for="exportTo">To date</label><input id="exportTo" type="date"></div>
  <div><label for="exportBranch">Branch</label><select id="exportBranch"><option value="all">All branches</option>${db.branches.map(branch=>`<option value="${escapeHtml(branch.id)}">${escapeHtml(branch.name)}</option>`).join('')}</select></div></div>
  <button onclick="exportFilteredSales()">⬇ Filtered sales CSV</button>
  <button class="ghost" onclick="exportExpensesCSV()">⬇ Filtered expenses CSV</button>
  <button class="ghost" onclick="exportCustomersCSV()">⬇ Customers CSV</button>
  <button class="ghost" onclick="exportProducts()">⬇ Products CSV</button>
  <button class="ghost" onclick="backup()">⬇ Full Backup (JSON)</button></div>`}
 else if(page=='ai'){$('#app').innerHTML=`<h2>🤖 AI Sales Assistant</h2><div class="card">
  <p class="muted">Ask: sales today • profit this month • best product • highest profit product • best day • compare branches • biggest expense • restock • predict next month • suggestions</p>
  <input id="q" placeholder="How much did I sell today?" onkeydown="if(event.key=='Enter')askAI()">
  <button onclick="askAI()">Ask</button><div id="ans"></div></div>
  <div class="card"><h3>💡 Recommendations (from your data)</h3>${recommendations().map(r=>`<p>• ${r}</p>`).join('')}</div>`}
 else if(page=='branches'){$('#app').innerHTML=`<h2>🏪 Branches & Staff</h2>
  <div class="card"><div class="row"><input id="bn" placeholder="New branch name"></div><button onclick="addBranch()">Add Branch</button>
  ${db.branches.map(b=>`<p><b>${escapeHtml(b.name)}</b> — Sales ${fmt(totals(db.sales.filter(s=>s.branch==b.id)).net)}</p>`).join('')}</div>
  <div class="card"><h3>Staff</h3><div class="row"><input id="sn" placeholder="Staff name">
  <select id="sr"><option>Staff</option><option>Business Owner</option></select></div>
  <button onclick="addStaff()">Add Staff</button>
  ${db.staff.map(s=>`<p>${s.name} — <span class="badge">${s.role}</span> <span class="muted">${s.branch}</span></p>`).join('')}
  <p class="muted">This shared branch demo syncs across devices. Branch names are not passwords; use Supabase Auth + RLS to restrict access.</p></div>`}
 else if(page=='license'){$('#app').innerHTML=`<h2>💳 License & UPI Payment</h2>
  <div class="card"><p>Current: <b>${db.license.plan}</b> — <span class="ok">${db.license.status}</span></p>
  <p class="muted">One-time payment, not a recurring subscription. License activates only after admin manually verifies your UPI payment.</p></div>
  <div class="grid">${db.plans.map(pl=>`<div class="card"><h3>${pl.name}</h3><div class="big">${fmt(pl.price)}</div><p class="muted">${pl.feat}</p>
  <button onclick="selectPlan('${pl.name}',${pl.price})">Select ${pl.name}</button></div>`).join('')}</div>
  <div class="card" id="paybox">Select a plan above. Pay to UPI ID: <b>${CONFIG.UPI_ID}</b> (change in js/config.js)</div>
  <div class="card"><h3>My Payment Submissions</h3>${db.payments.map(p=>`<p>${p.date} • ${p.plan} ${fmt(p.amount)} • Ref ${p.ref} • <b>${p.status}</b></p>`).join('')||'<p class="muted">None yet</p>'}</div>`}
 else if(page=='pricing'){$('#app').innerHTML=`<div class="hero"><h1>Simple One-Time Pricing</h1><p>No monthly subscription. Pay once, use your license.</p></div>
  <div class="grid">${db.plans.map(pl=>`<div class="card"><h3>${pl.name}</h3><div class="big">${fmt(pl.price)}</div>
  <p class="muted">One-time • Up to ${pl.branches} branch(es) • ${pl.users} users</p><p>${pl.feat}</p>
  <button onclick="show('license')">Choose ${pl.name}</button></div>`).join('')}</div>`}
 else if(page=='settings'){$('#app').innerHTML=`<h2>⚙️ Business Settings</h2><div class="card">
  <label>Business Name</label><input id="bizn" value="${db.business.name}">
  <label>Business Type</label><input id="bizt" value="${db.business.type}">
  <label>Address</label><input id="biza" value="${db.business.address}">
  <label>Phone</label><input id="bizp" value="${db.business.phone||''}">
  <label>GSTIN (optional)</label><input id="bizg" value="${db.business.gstin||''}">
  <button onclick="saveSettings()">Save Settings</button></div>
  <div class="card"><h3>Data Protection</h3><button class="ghost" onclick="backup()">Backup Database Data (JSON)</button><p class="muted">Data is preserved in browser storage and synchronized to Supabase. Reset actions are disabled to prevent accidental loss.</p></div>`}
 else if(page=='admin'){$('#app').innerHTML=`<h2>🛡️ Super Admin</h2>
  <div class="grid">${card('Businesses',1,db.business.name)}${card('Transactions',db.sales.length)}${card('Pending Payments',db.payments.filter(p=>p.status=='Pending Verification').length)}${card('Customers',db.customers.length)}</div>
  <div class="card"><h3>💳 Payment Verification (manual UPI check)</h3>
  ${db.payments.map((p,i)=>`<p>${p.date} • ${p.plan} ${fmt(p.amount)} • UPI Ref: <b>${p.ref}</b> • ${p.status}
  ${p.status=='Pending Verification'?`<button onclick="verifyPay(${i},true)">✔ Approve & Activate</button> <button class="ghost" onclick="verifyPay(${i},false)">Reject</button>`:''}</p>`).join('')||'<p class="muted">No payment submissions yet. Submit one from License page.</p>'}</div>
  <div class="card"><h3>🏷️ Edit Plan Prices</h3>${db.plans.map((pl,i)=>`<p>${pl.name} ₹ <input type="number" value="${pl.price}" style="width:130px;display:inline-block" onchange="db.plans[${i}].price=+this.value;save();toast('${pl.name} price updated')"></p>`).join('')}</div>
  <div class="card"><h3>🎫 Support Tickets</h3>${db.tickets.map(tk=>`<p><b>${tk.subject}</b> — ${tk.msg} <span class="badge">${tk.status}</span></p>`).join('')}</div>
  <div class="card"><h3>📜 Audit Log</h3>${db.audit.map((entry,index)=>({entry,index})).slice(-12).reverse().map(({entry,index})=>`<p class="audit-entry muted"><span class="audit-message">${escapeHtml(entry)}</span><button class="ghost" type="button" data-delete-audit-index="${index}" aria-label="Delete audit log entry">Delete</button></p>`).join('')||'<p class="muted">Actions will be logged here.</p>'}</div>`}
}
function audit(m){db.audit.push(new Date().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' — '+m)}
function topProducts(){let m={};db.sales.filter(s=>s.status=='Completed').forEach(s=>s.items.forEach(i=>m[i.name]=(m[i.name]||0)+i.qty));return Object.entries(m).sort((a,b)=>b[1]-a[1])}
function salesForCustomer(customer){let name=String(customer.name||'').trim().toLocaleLowerCase(),uniqueName=db.customers.filter(item=>String(item.name||'').trim().toLocaleLowerCase()===name).length===1;return db.sales.filter(s=>String(s.customer)===String(customer.id)||(uniqueName&&String(s.customer||'').trim().toLocaleLowerCase()===name))}
function customerForSale(sale){if(!sale||!sale.customer||String(sale.customer)==='Walk-in')return null;let byId=db.customers.find(customer=>String(customer.id)===String(sale.customer));if(byId)return byId;let name=String(sale.customer).trim().toLocaleLowerCase(),matches=db.customers.filter(customer=>String(customer.name||'').trim().toLocaleLowerCase()===name);return matches.length===1?matches[0]:null}
function salesRows(list){return list.slice().reverse().map(s=>{let customer=customerForSale(s),actions=s.status=='Completed'?`<button class="ghost" onclick="refund(${s.id})">Refund</button> <button class="ghost" onclick="receipt(${s.id})">Receipt</button>`:'',deleteButton=customer?`<button class="ghost" type="button" data-delete-customer-id="${escapeHtml(customer.id)}" title="Delete this customer and all linked sales">Delete Customer</button>`:'';return `<tr><td>${s.inv}</td><td>${s.date}</td><td>${s.items.map(i=>i.name+' x'+i.qty).join(', ')}</td><td>${s.customer}</td><td><b>${fmt(saleNet(s))}</b></td><td>${s.pay}</td><td>${s.status}</td>
 <td>${actions}${actions&&deleteButton?' ':''}${deleteButton}${(actions||deleteButton)?' ':''}<button class="ghost" type="button" data-delete-sale-invoice="${escapeHtml(s.inv)}" aria-label="Delete sale ${escapeHtml(s.inv)}">Delete Sale</button></td></tr>`}).join('')||'<tr><td>No sales found</td></tr>'}
function filterSales(){let q=($('#salesSearch')?.value||'').trim().toLowerCase(),pay=$('#salesPayment')?.value||'',customer=db.customers.find(c=>String(c.id)===String($('#salesCustomer')?.value||'')),linkedSales=customer?scoped(salesForCustomer(customer)):[];let info=$('#selectedCustomerInfo');if(info)info.innerHTML=customer?`<div class="card"><b>${escapeHtml(customer.name)}</b> <span class="badge">${escapeHtml(customer.id)}</span><p class="muted">${customer.phone?'Phone: '+escapeHtml(customer.phone):'No phone on file'} · ${linkedSales.length} linked sales</p></div>`:'';let list=scoped(db.sales).filter(s=>{let saleCustomer=customerForSale(s);return(!q||(s.inv+s.customer+s.items.map(i=>i.name).join()).toLowerCase().includes(q))&&(!pay||s.pay==pay)&&(!customer||(saleCustomer&&String(saleCustomer.id)===String(customer.id)))});$('#st').innerHTML=salesRows(list)}
function addSale(){let p=db.products.find(x=>x.id==$('#pid').value),qty=+$('#qty').value;
 if(!p||qty<1)return toast('Enter valid quantity');if(qty>p.stock)return toast('❌ Not enough stock. Only '+p.stock+' left');
 p.stock-=qty;let inv='FB-INV-'+String(db.sales.length+1).padStart(4,'0');
 db.sales.push({id:Date.now(),inv,date:$('#sdate').value||today(),branch:+$('#br').value,customer:$('#cust').value,
  items:[{pid:p.id,name:p.name,qty,price:p.price,cost:p.cost}],discount:+$('#disc').value||0,tax:+$('#tax').value||0,pay:$('#pay').value,status:'Completed',staff:'Owner'});
 db.stockMoves.push(today()+' • '+p.name+' -'+qty+' (Sale '+inv+')');audit('Sale '+inv+' '+fmt(qty*p.price));save();toast('✔ Sale saved '+inv);show('sales')}
async function refund(id){let s=db.sales.find(x=>String(x.id)===String(id));if(!s||s.status!=='Completed')return;
 return appDialog.runConfirmed('refund:'+s.id,{title:'Refund Sale?',message:'Refund this sale and restore its stock?',confirmText:'Refund'},()=>{
  const quantities=new Map();
  (s.items||[]).forEach(item=>{const product=db.products.find(candidate=>String(candidate.id)===String(item.pid)),quantity=Number(item.qty);if(product&&Number.isFinite(quantity)&&quantity>0)quantities.set(String(item.pid),(quantities.get(String(item.pid))||0)+quantity)});
  commitDbChange(['sales','products','audit'],()=>{
   db.sales=db.sales.map(sale=>sale===s?{...sale,status:'Refunded'}:sale);
   db.products=db.products.map(product=>quantities.has(String(product.id))?{...product,stock:Number(product.stock||0)+quantities.get(String(product.id))}:product);
   audit('Refund '+s.inv);
  });
  render();toast('Refunded. Stock restored');
 },'Refund failed. Please try again.')}
function receipt(id){let s=db.sales.find(x=>x.id==id);if(!s)return;let w=window.open('','_blank','width=420,height=700');if(!w)return toast('Allow popups to print receipts');let lines=s.items.map(i=>'<tr><td>'+escapeHtml(i.name)+' × '+i.qty+'</td><td style="text-align:right">'+fmt(i.qty*i.price)+'</td></tr>').join('');w.document.write('<html><head><title>Receipt '+s.inv+'</title><style>body{font-family:Arial;max-width:360px;margin:auto;padding:16px}h2,.muted{text-align:center}table{width:100%;border-collapse:collapse}td{padding:7px 2px;border-bottom:1px dashed #bbb}.total{font-size:18px;font-weight:bold}@media print{button{display:none}}</style></head><body><h2>'+escapeHtml(db.business.name)+'</h2><p class="muted">'+escapeHtml(db.business.address||'')+'<br>'+escapeHtml(db.business.phone||'')+'</p><p><b>'+s.inv+'</b><br>'+s.date+'<br>Payment: '+escapeHtml(s.pay)+'</p><table>'+lines+'<tr><td>Discount</td><td style="text-align:right">-'+fmt(s.discount)+'</td></tr><tr><td>Tax</td><td style="text-align:right">'+fmt(s.tax)+'</td></tr><tr><td class="total">TOTAL</td><td class="total" style="text-align:right">'+fmt(saleNet(s))+'</td></tr></table><p class="muted">Thank you for your purchase!</p><button onclick="window.print()">Print Receipt</button></body></html>');w.document.close()}
function addProduct(){const name=$('#pn')?.value.trim();
 const cat=$('#pcat')?.value.trim()||'General';
 const cost=Number($('#pc')?.value||0);
 const price=Number($('#pp')?.value||0);
 const stock=Number($('#ps')?.value||0);
 const min=Number($('#pmin')?.value||5);
 if(!name)return toast('Enter product name');
 if(!Number.isFinite(cost)||cost<0)return toast('Enter a valid cost price');
 if(!Number.isFinite(price)||price<0)return toast('Enter a valid selling price');
 if(!Number.isFinite(stock)||stock<0)return toast('Enter valid opening stock');
 if(!Number.isFinite(min)||min<0)return toast('Enter valid minimum stock');
 if(db.products.some(p=>p.name.toLowerCase()===name.toLowerCase()))return toast('A product with this name already exists');
 const id=Date.now();
 db.products.push({id,name,sku:'SKU'+String(id).slice(-7),cat,cost,price,stock,min,unit:'pc',tax:0,active:true});
 db.stockMoves.push(today()+' • '+name+' +'+stock+' (Opening stock)');
 audit('Product added '+name);
 save();render();toast('Product added — visible in sales and reports');
}
async function editPrice(id){let p=db.products.find(x=>String(x.id)===String(id));if(!p)return toast('Product not found');let v=await appDialog.prompt({title:'Edit selling price',message:'Enter the new selling price.',inputLabel:'Selling price (₹)',inputType:'number',value:p.price,min:'0',step:'0.01'});if(v===null)return;if(v.trim()===''||!Number.isFinite(Number(v))||Number(v)<0)return toast('Enter a valid selling price');p=db.products.find(x=>String(x.id)===String(id));if(!p)return toast('Product not found');commitDbChange(['products'],()=>{db.products=db.products.map(product=>String(product.id)===String(id)?{...product,price:Number(v)}:product)});render();toast('Price updated (old sales keep old price)')}
async function delProduct(id){let p=db.products.find(x=>String(x.id)===String(id));if(!p||p.active===false)return;
 return appDialog.runConfirmed('archive-product:'+p.id,{title:'Archive Product?',message:'Archive this product? Past sales and stock history will be preserved.',confirmText:'Archive'},()=>{
  commitDbChange(['products','audit'],()=>{db.products=db.products.map(product=>product===p?{...product,active:false}:product);audit('Product archived '+p.name)});
  render();toast('Product archived; historical data preserved');
 },'Archive failed. Please try again.')}
function stock(id,n,reason){
 let p=db.products.find(x=>String(x.id)===String(id));
 const change=Number(n),current=Number(p?.stock||0);
 if(!p)return toast('Inventory item not found');
 if(!Number.isFinite(change)||change===0)return toast('Enter a valid stock adjustment');
 if(!Number.isFinite(current)||current+change<0)return toast('Wastage cannot exceed available stock');
 commitDbChange(['products','stockMoves','audit'],()=>{
  db.products=db.products.map(item=>String(item.id)===String(id)?{...item,stock:current+change}:item);
  db.stockMoves.push(today()+' • '+p.name+' '+(change>0?'+':'')+change+' ('+reason+')');
  audit('Inventory adjusted '+p.name+' '+(change>0?'+':'')+change+' ('+reason+')');
 });
 render();toast(p.name+' stock: '+(current+change))
}
function adjustInventoryStock(id,direction,reason){
 const input=$('#inventory-qty-'+id),quantity=Number(input?.value);
 if(!Number.isFinite(quantity)||quantity<=0)return toast('Enter a quantity greater than zero');
 stock(id,quantity*direction,reason)
}
async function editMinimumStock(id){
 const product=db.products.find(item=>String(item.id)===String(id));
 if(!product)return toast('Inventory item not found');
 const value=await appDialog.prompt({title:'Edit low-stock alert',message:'Choose the quantity that should trigger a low-stock warning.',inputLabel:'Alert quantity',inputType:'number',value:product.min??5,min:'0',step:'0.01'});
 if(value===null)return;
 if(value.trim()===''||!Number.isFinite(Number(value))||Number(value)<0)return toast('Enter a valid alert quantity');
 commitDbChange(['products','audit'],()=>{
  db.products=db.products.map(item=>String(item.id)===String(id)?{...item,min:Number(value)}:item);
  audit('Inventory alert updated '+product.name+' to '+Number(value));
 });
 render();toast('Low-stock alert updated')
}
function filterInventory(){
 const term=($('#inventorySearch')?.value||'').trim().toLowerCase(),filter=$('#inventoryFilter')?.value||'all';
 document.querySelectorAll('[data-inventory-card]').forEach(card=>{
  const matchesTerm=card.dataset.name.includes(term),status=card.dataset.status;
  const matchesFilter=filter==='all'||(filter==='low'?status==='low':filter===status);
  card.hidden=!(matchesTerm&&matchesFilter)
 })
}
async function deleteStockMovement(index){
 if(!Number.isInteger(index)||index<0||index>=db.stockMoves.length)return toast('Stock activity not found');
 const movement=db.stockMoves[index];
 const occurrence=db.stockMoves.slice(0,index).filter(item=>item===movement).length;
 return appDialog.runConfirmed('delete-stock-movement:'+index,{
  title:'Delete stock activity?',
  message:'Permanently delete this activity entry? Product stock quantities and sales will not change.',
  confirmText:'Delete'
 },()=>{
  let matches=0;
  const currentIndex=db.stockMoves.findIndex(item=>{
   if(item!==movement)return false;
   if(matches===occurrence)return true;
   matches++;
   return false
  });
  if(currentIndex<0)return toast('Stock activity not found');
  commitDbChange(['stockMoves','audit'],()=>{
   db.stockMoves=db.stockMoves.filter((item,itemIndex)=>itemIndex!==currentIndex);
   audit('Stock activity deleted')
  });
  render();toast('Stock activity deleted')
 },'Stock activity deletion failed. Please try again.')
}
async function clearStockLedger(){
 if(!db.stockMoves.length)return toast('No stock activity to clear');
 return appDialog.runConfirmed('clear-stock-ledger',{
  title:'Clear stock activity?',
  message:'Permanently remove all '+db.stockMoves.length+' stock activity entries? Product quantities, products, and sales will remain unchanged.',
  confirmText:'Clear activity'
 },()=>{
  commitDbChange(['stockMoves','audit'],()=>{
   db.stockMoves=[];
   audit('Stock activity ledger cleared')
  });
  render();toast('Stock activity cleared; product quantities are unchanged')
 },'Could not clear stock activity. Please try again.')
}
function addCustomer(){let name=$('#cn').value.trim();if(!name)return toast('Enter customer name');
 let id='FB-'+String(db.customers.length+1).padStart(5,'0');db.customers.push({id,name,phone:$('#cp').value});save();render();toast('✔ Customer created '+id)}
function addExpense(){let amt=Number($('#ea')?.value);if(!Number.isFinite(amt)||amt<=0)return toast('Enter a valid expense amount');
 db.expenses.push({id:Date.now(),date:today(),cat:$('#ec').value,amount:amt,branch:branchId()||1,note:$('#en').value});save();render();toast('Expense added')}
async function delExpense(id){let e=db.expenses.find(x=>String(x.id)===String(id));if(!e)return;
 return appDialog.runConfirmed('delete-expense:'+id,{title:'Delete Expense?',message:'Are you sure you want to delete this expense?',confirmText:'Delete'},()=>{
  commitDbChange(['expenses','audit'],()=>{
   db.expenses=db.expenses.filter(x=>String(x.id)!==String(id));
   const archivedAuditEntry=`Expense archived ${e.cat} ${fmt(e.amount)}`;
   db.audit=(db.audit||[]).filter(entry=>!String(entry).includes(archivedAuditEntry));
   audit('Expense permanently deleted');
  });
  render();toast('Expense deleted successfully.');
 },'Expense deletion failed. Please try again.')}
function addBranch(){let n=$('#bn').value.trim();if(!n)return toast('Enter branch name');
 n=n.replace(/\s+/g,' ');if(n.length>80)return toast('Branch name must be 80 characters or fewer');
 if(db.branches.some(b=>b.name.trim().toLowerCase()===n.toLowerCase()))return toast('Branch already exists');
 db.branches.push({id:Date.now(),name:n,createdAt:new Date().toISOString()});audit('Branch added '+n);save();initNav();render();toast('Branch saved locally; cloud sync pending')}
function addStaff(){let n=$('#sn').value.trim();if(!n)return toast('Enter staff name');
 const branch=db.branches.find(item=>String(item.id)===String(branchId()));
 const staffBranch=branch?.name||'All';
 db.staff.push({name:n,role:$('#sr').value,branch:staffBranch,createdAt:new Date().toISOString()});audit('Staff added '+n+' to '+staffBranch);save();render();toast('Staff saved locally; cloud sync pending')}
function customReport(){let f=$('#from').value,to=$('#to').value;
 let list=scoped(db.sales).filter(s=>(!f||s.date>=f)&&(!to||s.date<=to));let x=totals(list);
 $('#rep').innerHTML=`<div class="card"><p>Period: ${f||'Start'} → ${to||'Today'}<br>Orders: ${x.orders}<br>Gross: ${fmt(x.gross)} | Discounts: ${fmt(x.disc)}<br><b>Net Sales: ${fmt(x.net)}</b><br>COGS: ${fmt(x.cogs)} | <b>Gross Profit: ${fmt(x.gp)}</b></p></div>`}
function csvCell(value){const text=String(value??'');return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text}
function download(c,n,type='text/csv'){let a=document.createElement('a'),url=URL.createObjectURL(new Blob([c],{type}));a.href=url;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function exportCSV(){download([['Invoice','Date','Branch','Customer','Product','Qty','Amount','Discount','Payment','Status'],...db.sales.map(s=>[s.inv,s.date,s.branch,s.customer,(s.items||[]).map(i=>i.name).join(';'),(s.items||[]).reduce((a,i)=>a+Number(i.qty||0),0),saleNet(s),s.discount,s.pay,s.status])].map(row=>row.map(csvCell).join(',')).join('\r\n'),'friends-bakery-sales.csv');toast('Sales exported')}
function exportFilters(){
 const from=$('#exportFrom')?.value||'',to=$('#exportTo')?.value||'',branch=$('#exportBranch')?.value||'all';
 if(from&&to&&from>to){toast('From date must be on or before To date');return null}
 return{from,to,branch}
}
function matchesExportFilters(item,filters){
 return(!filters.from||item.date>=filters.from)&&(!filters.to||item.date<=filters.to)&&(filters.branch==='all'||String(item.branch)===filters.branch)
}
function exportFilteredSales(){
 const filters=exportFilters();if(!filters)return;
 const branches=new Map(db.branches.map(branch=>[String(branch.id),branch.name]));
 const sales=db.sales.filter(sale=>matchesExportFilters(sale,filters));
 const rows=[['Invoice','Date','Branch','Customer','Products','Qty','Amount','Discount','Payment','Status'],
  ...sales.map(sale=>[sale.inv,sale.date,branches.get(String(sale.branch))||sale.branch,sale.customer,(sale.items||[]).map(item=>item.name).join(';'),
   (sale.items||[]).reduce((sum,item)=>sum+Number(item.qty||0),0),saleNet(sale),sale.discount,sale.pay,sale.status])];
 download(rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'friends-bakery-sales.csv');
 toast('Exported '+sales.length+' sales')
}
function exportExpensesCSV(){
 const filters=exportFilters();if(!filters)return;
 const branches=new Map(db.branches.map(branch=>[String(branch.id),branch.name]));
 const expenses=db.expenses.filter(expense=>!expense.deleted&&matchesExportFilters(expense,filters));
 const rows=[['Date','Branch','Category','Amount','Note'],
  ...expenses.map(expense=>[expense.date,branches.get(String(expense.branch))||expense.branch,expense.cat,expense.amount,expense.note||''])];
 download(rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'friends-bakery-expenses.csv');
 toast('Exported '+expenses.length+' expenses')
}
function exportCustomersCSV(){
 const rows=[['Customer ID','Name','Phone','Completed Sales','Net Sales'],
  ...db.customers.map(customer=>{
   const completedSales=salesForCustomer(customer).filter(sale=>sale.status==='Completed');
   return[customer.id,customer.name,customer.phone||'',completedSales.length,totals(completedSales).net]
  })];
 download(rows.map(row=>row.map(csvCell).join(',')).join('\r\n'),'friends-bakery-customers.csv');
 toast('Exported '+db.customers.length+' customers')
}
function exportProducts(){download([['Name','SKU','Category','Cost','Price','Stock','MinStock'],...db.products.map(p=>[p.name,p.sku,p.cat,p.cost,p.price,p.stock,p.min])].map(row=>row.map(csvCell).join(',')).join('\r\n'),'products.csv')}
function backup(){download(JSON.stringify(db,null,2),'friends-bakery-backup.json','application/json')}
function downloadTemplate(){download('date,product,qty,price,cost,payment,customer\n'+today()+',Veg Puff,10,25,12,UPI,FB-00001\n'+today()+',Chocolate Cake 500g,1,399,220,Cash,FB-00002','sales-import-template.csv')}
function parseCSV(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(quoted){if(char==='"'&&text[i+1]==='"'){cell+='"';i++}else if(char==='"')quoted=false;else cell+=char;continue}
  if(char==='"'&&cell===''){quoted=true;continue}
  if(char===','){row.push(cell.trim());cell='';continue}
  if(char==='\n'||char==='\r'){if(char==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(value=>value!==''))rows.push(row);row=[];cell='';continue}
  cell+=char;
 }
 if(quoted)throw new Error('CSV contains an unclosed quoted field');
 row.push(cell.trim());if(row.some(value=>value!==''))rows.push(row);
 return rows;
}
async function importCSV(e){
 const input=e.currentTarget,file=input.files?.[0];if(!file)return;
 const output=$('#imp');input.disabled=true;if(output)output.textContent='Reading CSV…';
 try{
  const rows=parseCSV(await file.text()).slice(1),errors=[],now=Date.now();let imported=0;
  rows.forEach((columns,index)=>{
   const [date,name,qtyText,priceText,costText,payment,customer]=columns;
   const qty=Number(qtyText),price=Number(priceText),cost=Number(costText||0),rowNumber=index+2;
   if(columns.length<7||!date||!name||!Number.isFinite(qty)||qty<=0||!Number.isFinite(price)||price<0||!Number.isFinite(cost)||cost<0){errors.push('Row '+rowNumber+': invalid date, product, quantity, price, or cost');return}
   const inv='IMP-'+now+'-'+index;
   if(db.sales.some(s=>s.inv===inv)){errors.push('Row '+rowNumber+': duplicate invoice');return}
   db.sales.push({id:now+index,inv,date,branch:1,customer:customer||'Walk-in',items:[{pid:0,name,qty,price,cost}],discount:0,tax:0,pay:payment||'Cash',status:'Completed'});imported++;
  });
  if(imported){audit('CSV import: '+imported+' rows');save()}
  if(output)output.innerHTML=`<div class="card"><p class="${imported?'ok':'muted'}">${imported?'Imported '+imported+' rows':'No valid sales were imported'}</p>${errors.length?'<p class="bad">'+errors.map(escapeHtml).join('<br>')+'</p>':'<p>No errors</p>'}</div>`;
 }catch(error){
  console.error('CSV import failed.',error);
  if(output)output.innerHTML='<div class="card"><p class="bad">CSV import failed. Check the file format and try again.</p></div>';
  toast('CSV import failed; no rows were saved');
 }finally{input.disabled=false;input.value=''}
}
function recommendations(){let r=[],low=db.products.filter(p=>p.stock<=p.min);
 if(low.length)r.push('Restock soon: '+low.map(p=>p.name+' ('+p.stock+' left)').join(', ')+'.');
 let top=topProducts()[0];if(top)r.push(top[0]+' is your best seller ('+top[1]+' sold). Keep extra stock for weekends.');
 let t=totals(db.sales);if(t.net&&t.exp/t.net>0.35)r.push('Expenses are '+(t.exp/t.net*100).toFixed(0)+'% of sales — check rent/raw material costs.');
 let upi=totals(db.sales.filter(s=>s.pay=='UPI')).net;if(t.net)r.push('UPI is '+(upi/t.net*100).toFixed(0)+'% of sales. Keep UPI QR visible at counter.');
 if(!r.length)r.push('Add more sales data to get sharper recommendations.');return r}
function askAI(){let q=$('#q').value.toLowerCase(),t=totals(db.sales),ans='';
 let month=today().slice(0,7),mt=totals(db.sales.filter(s=>s.date.startsWith(month)));
 if(q.includes('today'))ans='Today sales: <b>'+fmt(totals(db.sales.filter(s=>s.date==today())).net)+'</b>';
 else if(q.includes('profit'))ans='This month gross profit: <b>'+fmt(mt.gp)+'</b> • All-time net profit: <b>'+fmt(t.np)+'</b>';
 else if(q.includes('best')||q.includes('most')||q.includes('sell')){let b=topProducts()[0];ans=b?'Best selling product: <b>'+escapeHtml(b[0])+'</b> ('+b[1]+' units)':'No completed product sales yet.'}
 else if(q.includes('restock')||q.includes('stock'))ans='Restock needed: <b>'+(db.products.filter(p=>p.stock<=p.min).map(p=>p.name).join(', ')||'Nothing — all stock OK')+'</b>';
 else if(q.includes('predict')||q.includes('next month')){let days=new Set(db.sales.map(s=>s.date)).size||1;ans='Next month estimate: <b>'+fmt(t.net/days*30)+'</b> (average of '+days+' selling days × 30). Estimate only, not guaranteed.'}
 else if(q.includes('branch'))ans=db.branches.map(b=>escapeHtml(b.name)+': <b>'+fmt(totals(db.sales.filter(s=>s.branch==b.id)).net)+'</b>').join('<br>');
 else if(q.includes('expense')){let m={};db.expenses.forEach(e=>m[e.cat]=(m[e.cat]||0)+ +e.amount);let b=Object.entries(m).sort((a,b)=>b[1]-a[1])[0];ans=b?'Biggest expense: <b>'+escapeHtml(b[0])+' '+fmt(b[1])+'</b>':'No expenses recorded yet.'}
 else if(q.includes('suggest')||q.includes('increase'))ans=recommendations().join('<br>• ');
 else if(q.includes('best day')||q.includes('highest')){let m={};db.sales.forEach(s=>m[s.date]=(m[s.date]||0)+saleNet(s));let b=Object.entries(m).sort((a,b)=>b[1]-a[1])[0];ans=b?'Highest sales day: <b>'+escapeHtml(b[0])+' — '+fmt(b[1])+'</b>':'No sales have been recorded yet.'}
 else ans='Total net sales <b>'+fmt(t.net)+'</b>, orders '+t.orders+', net profit <b>'+fmt(t.np)+'</b>. Try asking: "sales today", "best product", "predict next month".';
 $('#ans').innerHTML='<div class="card">'+ans+'</div>'}
function selectPlan(name,amt){$('#paybox').innerHTML=`<h3>${name} — ${fmt(amt)} one-time</h3>
 <p>Step 1: Pay <b>${fmt(amt)}</b> to UPI ID <b>${CONFIG.UPI_ID}</b> from any UPI app.<br>
 Step 2: Enter your UPI transaction reference below.<br>Step 3: Admin verifies manually, then license activates.</p>
 <input id="ref" placeholder="UPI Transaction Reference / UTR number">
 <button onclick="submitPay('${name}',${amt})">Submit for Verification</button>`}
function submitPay(plan,amount){let ref=$('#ref').value.trim();if(!ref)return toast('Enter UPI reference number');
 db.payments.push({date:today(),plan,amount,ref,status:'Pending Verification'});audit('Payment submitted '+plan+' ref '+ref);save();render();toast('✔ Submitted. Waiting for admin verification.')}
function verifyPay(i,ok){db.payments[i].status=ok?'Approved':'Rejected';
 if(ok)db.license={plan:db.payments[i].plan,status:'Active'};audit('Payment '+(ok?'approved':'rejected')+' '+db.payments[i].ref);save();render();toast(ok?'License activated ✔':'Payment rejected')}
function saveSettings(){db.business={name:$('#bizn').value,type:$('#bizt').value,address:$('#biza').value,phone:$('#bizp').value,gstin:$('#bizg').value};save();toast('Settings saved ✔')}
initNav();render();
