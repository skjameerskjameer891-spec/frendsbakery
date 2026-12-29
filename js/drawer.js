const drawerItems = [
  ['home','Home'],['dashboard','Dashboard'],['add-sale','Add Sale'],['sales','Sales'],['products','Products'],
  ['inventory','Inventory'],['customers','Customers'],['expenses','Expenses'],['reports','Reports'],
  ['import','Import/Export'],['ai','AI Assistant'],['branches','Branches'],['license','License'],
  ['pricing','Pricing'],['settings','Settings'],['admin','Super Admin']
];

function openMenu(){
  const drawer=document.getElementById('drawer');
  const overlay=document.getElementById('drawerOverlay');
  const btn=document.getElementById('menuBtn');
  if(!drawer||!overlay||!btn)return;
  drawer.classList.add('open'); overlay.classList.add('open');
  drawer.setAttribute('aria-hidden','false'); btn.setAttribute('aria-expanded','true');
  document.body.style.overflow='hidden';
}
function closeMenu(){
  const drawer=document.getElementById('drawer');
  const overlay=document.getElementById('drawerOverlay');
  const btn=document.getElementById('menuBtn');
  if(!drawer||!overlay||!btn)return;
  drawer.classList.remove('open'); overlay.classList.remove('open');
  drawer.setAttribute('aria-hidden','true'); btn.setAttribute('aria-expanded','false');
  document.body.style.overflow='';
}
function drawerShow(nextPage){closeMenu(); if(typeof show==='function')show(nextPage);}

function initDrawer(){
  const menuBtn=document.getElementById('menuBtn');
  const overlay=document.getElementById('drawerOverlay');
  const drawerNav=document.getElementById('drawerNav');
  if(!menuBtn||!overlay||!drawerNav)return;

  menuBtn.onclick=(event)=>{event.preventEvent?.(); event.stopPropagation(); const drawer=document.getElementById('drawer'); drawer?.classList.contains('open')?closeMenu():openMenu();};
  menuBtn.addEventListener('touchstart',()=>{}, {passive:true});
  overlay.onclick=closeMenu;
  drawerNav.innerHTML=drawerItems.map(([nextPage,label])=>`<button type="button" onclick="drawerShow('${nextPage}')">${label}</button>`).join('');
  document.queryListener?.remove?.();
}

document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu()});
document.addEventListener('pointerdown',event=>{const drawer=document.getElementById('drawer'); if(drawer?.classList.contains('open')&&!drawer.contains(event.target)&&!event.target.closest('#menuBtn'))closeMenu();});
initDrawer();
