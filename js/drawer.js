const drawerItems = [
  ['home','Home'],['dashboard','Dashboard'],['add-sale','Add Sale'],['sales','Sales'],['products','Products'],
  ['inventory','Inventory'],['customers','Customers'],['expenses','Expenses'],['reports','Reports'],
  ['import','Import/Export'],['ai','AI Assistant'],['branches','Branches'],
  ['license','License'],['pricing','Pricing'],['settings','Settings'],['admin','Super Admin']
];

let bodyOverflowBeforeDrawer = '';

function openMenu(){
  const drawer=document.getElementById('drawer');
  const overlay=document.getElementById('drawerOverlay');
  const btn=document.getElementById('menuBtn');
  if(!drawer||!overlay||!btn||drawer.classList.contains('open'))return;
  const navigation=drawer.querySelector('nav');
  if(navigation)navigation.scrollTop=0;
  bodyOverflowBeforeDrawer=document.body.style.overflow;
  drawer.removeAttribute('inert');
  drawer.classList.add('open'); overlay.classList.add('open');
  drawer.setAttribute('aria-hidden','false'); btn.setAttribute('aria-expanded','true');
  document.body.style.overflow='hidden';
  document.querySelector('.drawer-head button')?.focus();
}
function closeMenu(){
  const drawer=document.getElementById('drawer');
  const overlay=document.getElementById('drawerOverlay');
  const btn=document.getElementById('menuBtn');
  if(!drawer||!overlay||!btn||!drawer.classList.contains('open'))return;
  drawer.classList.remove('open'); overlay.classList.remove('open');
  drawer.setAttribute('aria-hidden','true'); btn.setAttribute('aria-expanded','false');
  drawer.setAttribute('inert','');
  document.body.style.overflow=bodyOverflowBeforeDrawer;
  btn.focus();
}
function updateDrawerActive(){
  const activePage=typeof page==='undefined'?'home':page;
  document.querySelectorAll('#drawerNav button[data-page]').forEach(button=>{
    const active=button.dataset.page===activePage;
    button.classList.toggle('active',active);
    if(active)button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
}
function drawerShow(nextPage){closeMenu(); if(typeof show==='function')show(nextPage); updateDrawerActive();}

function initDrawer(){
  const menuBtn=document.getElementById('menuBtn');
  const overlay=document.getElementById('drawerOverlay');
  const drawerNav=document.getElementById('drawerNav');
  if(!menuBtn||!overlay||!drawerNav)return;

  menuBtn.onclick=(event)=>{event.preventDefault(); event.stopPropagation(); const drawer=document.getElementById('drawer'); drawer?.classList.contains('open')?closeMenu():openMenu();};
  overlay.onclick=closeMenu;
  drawerNav.innerHTML=drawerItems.map(([nextPage,label])=>`<button type="button" data-page="${nextPage}" onclick="drawerShow('${nextPage}')">${label}</button>`).join('');
  updateDrawerActive();
}

document.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.getElementById('drawer')?.classList.contains('open'))closeMenu()});
document.addEventListener('pointerdown',event=>{const drawer=document.getElementById('drawer');if(event.target instanceof Element&&drawer?.classList.contains('open')&&!drawer.contains(event.target)&&!event.target.closest('#menuBtn'))closeMenu();});
initDrawer();
