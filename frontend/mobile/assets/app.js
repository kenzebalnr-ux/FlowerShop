'use strict';
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const B = FlowerBusiness;
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon = name => `<svg aria-hidden="true"><use href="#m-${name}"/></svg>`;
const money = value => `${new Intl.NumberFormat('kk-KZ').format(Number(value) || 0)} ₸`;
const image = value => { try { const url = new URL(value, location.origin); return ['https:','http:'].includes(url.protocol) ? escapeHTML(url.href) : '/static/favicon.svg'; } catch { return '/static/favicon.svg'; } };
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Data stays in memory if browser storage is disabled. */ } };
let mode = new URLSearchParams(location.search).get('demo') === '1' ? 'demo' : 'api';
const storageKey = name => mode === 'demo' ? `flowershop-mobile-demo-${name}` : name === 'filters' ? 'flowershop-mobile-filters' : `flowershop-${name}`;
let token = ''; try { token = sessionStorage.getItem('flowershop-token') || ''; } catch {}
const state = {route:'home',products:[],categories:[],cache:new Map(),cart:[],favorites:new Set(),user:null,filters:{search:'',category:'',sort:'popular',min:'',max:''},authMode:'login',afterAuth:false,detailId:null,editId:null,deleteId:null,orders:[],loading:true};
let toastTimer, searchTimer, requestNumber = 0;
const statusNames = {new:'Жаңа',confirmed:'Расталды',preparing:'Дайындалуда',delivering:'Жеткізілуде',completed:'Аяқталды',cancelled:'Бас тартылды'};

async function api(path, options = {}) {
  if (mode === 'demo') return FlowerDemo.request(path, options);
  const headers = {Accept:'application/json',...options.headers};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body) headers['Content-Type'] = 'application/json';
  const controller = new AbortController(), timer = setTimeout(()=>controller.abort(),15000);
  try {
    let response;
    try { response = await fetch(`/api${path}`,{...options,headers,signal:controller.signal}); }
    catch { throw new Error('Байланыс жоқ. Интернетті тексеріп, қайта көріңіз. Себетіңіз сақталды.'); }
    let payload = null; try { if (response.status !== 204) payload = await response.json(); } catch {}
    if (!response.ok) {
      const message = typeof payload?.detail === 'string' ? payload.detail : 'Сұраныс орындалмады. Деректерді тексеріп, қайталаңыз.';
      const error = new Error(message); error.status = response.status;
      if (response.status === 401 && token) clearSession();
      throw error;
    }
    if (response.status !== 204 && payload === null) throw new Error('Сервер дұрыс жауап бермеді. Қайта көріңіз.');
    return payload;
  } finally { clearTimeout(timer); }
}
function toast(message) { $('#toast').textContent=message; $('#toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),3800); }
function openSheet(id) { $$('dialog[open]').forEach(dialog=>dialog.close()); const dialog=$(`#${id}`); dialog.showModal(); dialog.scrollTop=0; }
function persist() { write(storageKey('cart'),state.cart); write(storageKey('favorites'),[...state.favorites]); updateChrome(); }
function loadLocalState() {
  state.cart=B.normalizeCart(read(storageKey('cart'),[]));
  const favorites=read(storageKey('favorites'),[]); state.favorites=new Set(Array.isArray(favorites)?favorites.filter(Number.isInteger):[]);
  const filters=read(storageKey('filters'),{});
  state.filters={search:String(filters.search||'').slice(0,120),category:String(filters.category||''),sort:['popular','price_asc','price_desc','new'].includes(filters.sort)?filters.sort:'popular',min:filters.min??'',max:filters.max??''};
  if(B.validatePriceRange(state.filters.min,state.filters.max)){state.filters.min='';state.filters.max='';}
  $('#catalog-search').value=state.filters.search;
}
function updateChrome() {
  const count=state.cart.reduce((sum,item)=>sum+item.quantity,0);
  $('#cart-badge').textContent=count;$('#cart-badge').hidden=!count;$('#favorites-badge').textContent=state.favorites.size;$('#favorites-badge').hidden=!state.favorites.size;
  $('#cart-title-count').textContent=count?`(${count})`:'';
  $('#profile-shortcut').innerHTML=state.user?escapeHTML(state.user.name.slice(0,1).toUpperCase()):icon('user');
  $('#profile-shortcut').setAttribute('aria-label',state.user?`${state.user.name}: жеке кабинет`:'Жеке кабинет');
  $('#welcome-text').textContent=state.user?`Сәлем, ${state.user.name}!`:'Әдемі күн, әдемі сезім';
}
function navigate(route) {
  const next=['home','catalog','favorites','cart','profile'].includes(route)?route:'home';
  if(location.hash!==`#${next}`){location.hash=next;return;}
  renderRoute(next);
}
function renderRoute(route) {
  state.route=route;
  $$('.screen').forEach(screen=>screen.hidden=screen.id!==`screen-${route}`);
  $$('.bottom-nav button').forEach(button=>{if(button.dataset.route===route)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
  $('#app-main').scrollTop=0;
  if(route==='favorites')renderFavorites();
  if(route==='cart')renderCart();
  if(route==='profile')renderProfile();
  if(route==='catalog'&&!state.loading)loadCatalog();
}
function empty(iconName,title,description,action='Каталогты ашу') { return `<div class="empty-state"><span class="empty-icon">${icon(iconName)}</span><h3>${escapeHTML(title)}</h3><p>${escapeHTML(description)}</p><button class="button button-dark" data-route="catalog">${escapeHTML(action)}</button></div>`; }
function loadingCards() { return Array.from({length:4},()=>'<div aria-hidden="true"><div class="skeleton skeleton-image"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line short"></div></div>').join(''); }
function categoryName(id) { return state.categories.find(item=>item.id===id)?.name||'Гүл шоғы'; }
function productCards(products) {
  return products.map(product=>`<article class="product-card"><button class="product-photo" data-detail="${product.id}" aria-label="${escapeHTML(product.name)} туралы"><img src="${image(product.image_url)}" alt="${escapeHTML(product.name)}" loading="lazy"></button>${product.badge?`<span class="product-badge">${escapeHTML(product.badge)}</span>`:''}<button class="product-favorite${state.favorites.has(product.id)?' selected':''}" data-favorite="${product.id}" aria-pressed="${state.favorites.has(product.id)}" aria-label="${escapeHTML(product.name)}: ${state.favorites.has(product.id)?'таңдаулыдан алу':'таңдаулыға қосу'}">${icon('heart')}</button><p class="product-category">${escapeHTML(categoryName(product.category_id))}</p><button class="product-title" data-detail="${product.id}">${escapeHTML(product.name)}</button><div class="product-price-row"><div><span class="product-price">${money(product.price)}</span>${product.old_price>product.price?`<span class="old-price">${money(product.old_price)}</span>`:''}</div><button class="product-add" data-add="${product.id}" aria-label="${escapeHTML(product.name)}: себетке қосу" ${product.stock<=0?'disabled':''}>${icon('plus')}</button></div></article>`).join('');
}
function renderHome() {
  $('#home-categories').innerHTML=state.categories.map(category=>{const product=[...state.cache.values()].find(item=>item.category_id===category.id);return `<button class="category-round" data-category="${category.id}"><span class="circle"><img src="${image(product?.image_url||'https://images.unsplash.com/photo-1563241527-3004b7be0ffd?w=200')}" alt="" loading="lazy"></span><span>${escapeHTML(category.name)}</span></button>`;}).join('');
  const products=[...state.cache.values()].slice(0,4);$('#home-products').innerHTML=products.length?productCards(products):empty('flower','Каталог әзірге бос','Әкімші алғашқы гүл шоқтарын қосқан кезде олар осы жерде көрінеді.');
  addImageFallbacks($('#screen-home'));
}
function renderCategories() { $('#catalog-categories').innerHTML=[{id:'',name:'Барлығы'},...state.categories].map(category=>`<button class="category-tab${String(category.id)===state.filters.category?' active':''}" data-category="${category.id}" aria-pressed="${String(category.id)===state.filters.category}">${escapeHTML(category.name)}</button>`).join(''); }
async function loadCatalog() {
  const request=++requestNumber;const f=state.filters;
  write(storageKey('filters'),f);renderCategories();
  $('#filter-dot').hidden=!(f.min!==''||f.max!==''||f.sort!=='popular');$('#clear-filters').hidden=!(f.search||f.category||f.min!==''||f.max!=='');
  $('#catalog-products').setAttribute('aria-busy','true');$('#catalog-count').textContent='Гүлдер жүктелуде…';
  const params=new URLSearchParams({sort:f.sort});if(f.search)params.set('search',f.search);if(f.category)params.set('category_id',f.category);if(f.min!=='')params.set('min_price',f.min);if(f.max!=='')params.set('max_price',f.max);
  try {
    const products=await api(`/products?${params}`);if(request!==requestNumber)return;state.products=products;products.forEach(product=>state.cache.set(product.id,product));
    $('#catalog-products').innerHTML=products.length?productCards(products):`<div class="empty-state"><span class="empty-icon">${icon('search')}</span><h3>Гүл табылмады</h3><p>Басқа атауды немесе баға аралығын қолданып көріңіз.</p><button class="button button-light" data-reset-filters>Сүзгілерді тазалау</button></div>`;
    $('#catalog-count').textContent=`${products.length} гүл шоғы`;addImageFallbacks($('#catalog-products'));
  } catch(error) { if(request!==requestNumber)return;$('#catalog-count').textContent='Байланыс жоқ';$('#catalog-products').innerHTML=`<div class="empty-state"><span class="empty-icon">${icon('flower')}</span><h3>Гүлдеріңізді іздеп жатырмыз</h3><p>${escapeHTML(error.message)}</p><button class="button button-dark" data-retry>Қайта жүктеу</button></div>`; }
  finally {if(request===requestNumber)$('#catalog-products').setAttribute('aria-busy','false');}
}
async function refreshProducts() {const products=await api('/products');state.cache=new Map(products.map(product=>[product.id,product]));renderHome();await loadCatalog();}
function addImageFallbacks(parent) { $$('img',parent).forEach(img=>img.addEventListener('error',()=>{img.src='/static/favicon.svg';img.style.objectFit='contain';img.style.padding='20px';},{once:true})); }
function renderFavorites() {const products=[...state.cache.values()].filter(product=>state.favorites.has(product.id));$('#favorite-products').innerHTML=products.length?productCards(products):empty('heart','Жүрегіңіз қалаған гүлдер','Гүл карточкасындағы жүректі басыңыз. Ұнатқан гүлдеріңіз осында сақталады.');addImageFallbacks($('#favorite-products'));}
function toggleFavorite(id) {if(state.favorites.has(id)){state.favorites.delete(id);toast('Таңдаулылардан алынды');}else{state.favorites.add(id);toast('Таңдаулыларға сақталды');}persist();renderHome();renderFavorites();$('#catalog-products').innerHTML=state.products.length?productCards(state.products):$('#catalog-products').innerHTML;if($('#detail-dialog').open)renderDetail(id);}
function addToCart(id,delta=1) {try{state.cart=B.changeCart(state.cart,state.cache.get(id),delta);persist();if(state.route==='cart')renderCart();if(delta>0)toast('Гүл себетке қосылды');}catch(error){toast(error.message);}}
function cartDetails() {return state.cart.map(item=>({...item,product:state.cache.get(item.id)})).filter(item=>item.product);}
function subtotal() {return cartDetails().reduce((sum,item)=>sum+item.quantity*item.product.price,0);}
function renderCart() {
  updateChrome();const items=cartDetails();
  if(state.cart.length&&items.length!==state.cart.length){$('#cart-content').innerHTML=`<div class="empty-state"><span class="empty-icon">${icon('bag')}</span><h3>Себетіңіз сақталған</h3><p>Гүлдердің бағасын жүктеу үшін байланыс қажет. Ешбір таңдауыңыз жоғалған жоқ.</p><button class="button button-dark" data-retry>Қайта жүктеу</button></div>`;return;}
  if(!items.length){$('#cart-content').innerHTML=empty('bag','Қуаныш бір гүлден басталады','Себетіңіз әзірге бос. Біреудің күнін ерекше ететін гүлді таңдаңыз.','Гүл таңдау');return;}
  $('#cart-content').innerHTML=items.map(({id,quantity,product})=>`<article class="cart-row"><img src="${image(product.image_url)}" alt="${escapeHTML(product.name)}"><div><div class="cart-row-top"><div><h3>${escapeHTML(product.name)}</h3><p class="cart-row-category">${escapeHTML(categoryName(product.category_id))}</p></div><button class="cart-delete" data-remove="${id}" aria-label="${escapeHTML(product.name)}: себеттен алу">${icon('close')}</button></div><div class="cart-row-bottom"><div class="quantity-control"><button data-quantity="${id}" data-delta="-1" aria-label="${escapeHTML(product.name)}: санын азайту">${icon('minus')}</button><span>${quantity}</span><button data-quantity="${id}" data-delta="1" aria-label="${escapeHTML(product.name)}: санын көбейту" ${quantity>=Math.min(20,product.stock)?'disabled':''}>${icon('plus')}</button></div><span class="cart-row-price">${money(product.price*quantity)}</span></div></div></article>`).join('')+`<div class="cart-tip">${icon('gift')}<span>Тапсырысқа <strong>тегін ашықхат</strong> қоса аласыз.</span></div><div class="totals-card"><div class="total-line"><span>Гүлдер саны</span><span>${state.cart.reduce((sum,item)=>sum+item.quantity,0)} дана</span></div><div class="total-line grand-total"><span>Гүлдер сомасы</span><span>${money(subtotal())}</span></div></div><p class="cart-summary-note">Жеткізу құны және GUL10 жеңілдігі келесі қадамда есептеледі.</p><button class="button button-dark full-width" id="start-checkout">Тапсырыс беру ${icon('bag')}</button><p class="cart-more"><button class="text-button" data-route="catalog">Тағы гүл таңдау</button></p>`;
  addImageFallbacks($('#cart-content'));
}
function renderDetail(id) {
  const product=state.cache.get(id);if(!product)return;state.detailId=id;
  $('#detail-content').innerHTML=`<div class="detail-hero"><img src="${image(product.image_url)}" alt="${escapeHTML(product.name)}"><div class="detail-controls"><button class="icon-button" data-close aria-label="Артқа">${icon('back')}</button><button class="icon-button${state.favorites.has(id)?' selected':''}" data-favorite="${id}" aria-pressed="${state.favorites.has(id)}" aria-label="Таңдаулыға қосу немесе алу">${icon('heart')}</button></div></div><div class="detail-body"><span class="eyebrow">${escapeHTML(categoryName(product.category_id))}</span><h2>${escapeHTML(product.name)}</h2><div class="detail-price"><span class="product-price">${money(product.price)}</span>${product.old_price>product.price?`<span class="old-price">${money(product.old_price)}</span>`:''}</div><p class="detail-description">${escapeHTML(product.description)}</p><div class="detail-benefits"><div>${icon('leaf')}<span>${product.stock>0?`Қоймада ${product.stock} дана`:'Уақытша таусылды'}</span></div><div>${icon('gift')}<span>Тілегіңіз жазылған ашықхат — тегін</span></div><div>${icon('truck')}<span>25 000 ₸ бастап жеткізу — тегін</span></div></div></div><div class="detail-footer"><button class="button button-dark full-width" data-add="${id}" ${product.stock<=0?'disabled':''}>${icon('bag')}Себетке қосу · ${money(product.price)}</button></div>`;addImageFallbacks($('#detail-content'));
}
function openDetail(id){renderDetail(id);openSheet('detail-dialog');}
function setAuthMode(mode){for(const field of $('#auth-form').elements)if(typeof field.setCustomValidity==='function')field.setCustomValidity('');state.authMode=mode;$$('[data-auth-mode]').forEach(button=>button.classList.toggle('active',button.dataset.authMode===mode));$('#auth-name-label').hidden=mode!=='register';$('#auth-help').hidden=mode!=='register';const form=$('#auth-form');form.elements.name.required=mode==='register';form.elements.password.minLength=mode==='register'||windowModeDemo()?8:1;form.elements.password.autocomplete=mode==='register'?'new-password':'current-password';$('#auth-submit').textContent=mode==='register'?'Тіркелу':'Кіру';$('#auth-error').textContent='';}
function windowModeDemo(){return mode==='demo';}
function openAuth(after=false){state.afterAuth=after;setAuthMode('login');openSheet('auth-dialog');}
function clearSession(){token='';state.user=null;try{sessionStorage.removeItem('flowershop-token');}catch{}updateChrome();}
async function submitAuth(event){event.preventDefault();const form=event.currentTarget;const body={email:form.elements.email.value.trim(),password:form.elements.password.value};if(state.authMode==='register')body.name=form.elements.name.value.trim();const validation=state.authMode==='register'?B.validateRegistration(body):'';if(validation){$('#auth-error').textContent=validation;return;}$('#auth-submit').disabled=true;$('#auth-error').textContent='';try{const response=await api(`/auth/${state.authMode}`,{method:'POST',body:JSON.stringify(body)});state.user=response.user;token=response.access_token;if(mode==='api'){try{sessionStorage.setItem('flowershop-token',token);}catch{}}form.reset();updateChrome();$('#auth-dialog').close();toast(`Қош келдіңіз, ${state.user.name}!`);if(state.afterAuth){state.afterAuth=false;await beginCheckout();}else navigate('profile');}catch(error){$('#auth-error').textContent=error.message;}finally{$('#auth-submit').disabled=false;}}
function profileMenu(){return `<div class="profile-menu"><button class="menu-row" id="delivery-info">${icon('truck')}<span>Жеткізу және төлем</span>${icon('chevron')}</button><button class="menu-row" data-route="favorites">${icon('heart')}<span>Таңдаулы гүлдерім</span>${icon('chevron')}</button><a class="menu-row" href="/">${icon('grid')}<span>Сайттың толық нұсқасы</span>${icon('chevron')}</a>${state.user?`<button class="menu-row" id="logout">${icon('logout')}<span>Аккаунттан шығу</span>${icon('chevron')}</button>`:''}</div>`;}
async function renderProfile(){
  const demoControls=mode==='demo'?'<p class="demo-note">Демо нұсқа. Тіркелгі мен тапсырыстар тек осы браузерде сақталады. Нақты жеке деректерді енгізбеңіз.</p><div class="demo-role-buttons"><button class="button button-light" data-demo-role="customer">Клиент ретінде көру</button><button class="button button-light" data-demo-role="admin">Әкімші ретінде көру</button></div>':'';
  if(!state.user){$('#profile-content').innerHTML=`<div class="profile-guest"><span class="profile-avatar">${icon('user')}</span><h3>Әр тапсырысыңыз —<br>бір әдемі естелік.</h3><p>Жеке кабинетке кіріп, тапсырыстарыңыздың күйін бақылаңыз.</p><button class="button button-dark full-width" id="profile-login">Кіру немесе тіркелу</button></div>${demoControls}${profileMenu()}<p class="profile-footnote">FlowerShop · Қазақша мобильді дүкен</p>`;return;}
  const user=state.user;
  $('#profile-content').innerHTML=`<div class="profile-user"><span class="profile-avatar">${escapeHTML(user.name.slice(0,1).toUpperCase())}</span><div><h3>${escapeHTML(user.name)}</h3><p>${escapeHTML(user.email)}</p><small>${user.role==='admin'?'Әкімші':'Гүл сүйер жан'}</small></div></div>${demoControls}<div class="orders-heading"><h3>Менің тапсырыстарым</h3><button class="text-button" id="refresh-orders">Жаңарту</button></div><div id="orders-list" aria-live="polite"><p class="field-help">Тапсырыстар жүктелуде…</p></div>${user.role==='admin'?'<section class="admin-panel" id="admin-panel"><h3>Каталогты басқару</h3><p>Гүл қосу, бағасы мен санын өзгерту, каталогтан жою.</p><div class="admin-toolbar"><button class="button button-dark" id="new-product">Жаңа гүл қосу</button><button class="button button-light" id="refresh-admin">Жаңарту</button></div><div id="admin-products"></div></section>':''}${profileMenu()}<p class="profile-footnote">FlowerShop · Сезіміңізді жеткізетін гүлдер</p>`;
  if(user.role==='admin')renderAdmin();await loadOrders();
}
async function loadOrders(){const target=$('#orders-list');if(!target)return;try{state.orders=await api('/orders');if(!$('#orders-list'))return;target.innerHTML=state.orders.length?state.orders.map(order=>`<article class="order-card"><div class="order-header"><strong>№ ${escapeHTML(order.number||order.id)}</strong><span class="order-status ${Object.hasOwn(statusNames,order.status)?order.status:'new'}">${escapeHTML(statusNames[order.status]||order.status)}</span></div><p>${escapeHTML(order.recipient_name)} · ${escapeHTML(order.delivery_date)}<br>${order.delivery_method==='pickup'?'Өзіңіз алып кету':'Курьермен жеткізу'}</p><div class="order-images">${(order.items||[]).map(item=>`<img src="${image(item.image_url)}" alt="${escapeHTML(item.product_name)}">`).join('')}</div><ul class="order-list">${(order.items||[]).map(item=>`<li>${escapeHTML(item.product_name)} × ${item.quantity}</li>`).join('')}</ul>${order.card_message?`<p>Ашықхат: ${escapeHTML(order.card_message)}</p>`:''}<div class="order-total">${money(order.total)}</div></article>`).join(''):empty('receipt','Алғашқы тапсырысыңыз алда','Гүл таңдаңыз, жылы тілек жазыңыз. Тапсырысыңыз осы жерде сақталады.');addImageFallbacks(target);}catch(error){target.innerHTML=`<p class="connection-error">${escapeHTML(error.message)}</p><button class="button button-light full-width" id="retry-orders">Қайта көру</button>`;}}
async function beginCheckout(){
  if(!state.cart.length)return toast('Алдымен себетке гүл қосыңыз.');if(!state.user)return openAuth(true);
  try{const removed=[];await Promise.all(state.cart.map(async item=>{try{state.cache.set(item.id,await api(`/products/${item.id}`));}catch(error){if(error.status===404)removed.push(item.id);else throw error;}}));if(removed.length){state.cart=state.cart.filter(item=>!removed.includes(item.id));persist();renderCart();return toast('Каталогтан алынған гүл себеттен жойылды. Себетті тексеріңіз.');}}
  catch(error){return toast(error.message);}
  const shortage=cartDetails().find(item=>item.quantity>item.product.stock);if(shortage){$$('dialog[open]').forEach(d=>d.close());navigate('cart');return toast(`«${shortage.product.name}»: ${shortage.product.stock} дана қалды. Себеттегі санын азайтыңыз.`);}
  const form=$('#checkout-form');form.elements.recipient_name.value||=state.user.name;form.elements.delivery_date.min=B.localDate();form.elements.delivery_date.max=B.localDate(new Date(Date.now()+60*86400000));if(!form.elements.delivery_date.value||form.elements.delivery_date.value<form.elements.delivery_date.min)form.elements.delivery_date.value=form.elements.delivery_date.min;
  $('#checkout-error').textContent='';$('#checkout-basket').innerHTML=cartDetails().map(({product,quantity})=>`<div class="checkout-mini"><img src="${image(product.image_url)}" alt="${escapeHTML(product.name)}"><span>×${quantity}</span></div>`).join('');renderTotals();openSheet('checkout-dialog');
}
function renderTotals(){const form=$('#checkout-form'),method=form.elements.delivery_method.value,code=form.elements.promo_code.value.trim().toUpperCase();$('#checkout-address-label').hidden=method==='pickup';form.elements.address.required=method==='courier';let total;try{total=B.totals(subtotal(),method,code);$('#checkout-promo-help').textContent=code?'10% жеңілдік есептелді. Соңғы соманы сервер растайды.':'GUL10 промокодымен 10% жеңілдік.';}catch(error){total=B.totals(subtotal(),method);$('#checkout-promo-help').textContent=error.message;}$('#checkout-totals').innerHTML=`<div class="total-line"><span>Гүлдер сомасы</span><span>${money(total.subtotal)}</span></div>${total.discount?`<div class="total-line discount"><span>Жеңілдік · GUL10</span><span>−${money(total.discount)}</span></div>`:''}<div class="total-line"><span>${method==='pickup'?'Өзіңіз алып кету':'Жеткізу'}</span><span>${total.delivery_fee?money(total.delivery_fee):'Тегін'}</span></div><div class="total-line grand-total"><span>Барлығы</span><span>${money(total.total)}</span></div>`;}
async function submitCheckout(event){event.preventDefault();const form=event.currentTarget;const body={items:state.cart.map(({id,quantity})=>({product_id:id,quantity})),recipient_name:form.elements.recipient_name.value.trim(),phone:form.elements.phone.value.trim(),delivery_method:form.elements.delivery_method.value,address:form.elements.delivery_method.value==='pickup'?'':form.elements.address.value.trim(),delivery_date:form.elements.delivery_date.value,time_slot:form.elements.time_slot.value,card_message:form.elements.card_message.value.trim(),promo_code:form.elements.promo_code.value.trim().toUpperCase(),payment_method:'on_delivery'};const validation=B.validateCheckout(body);if(validation){$('#checkout-error').textContent=validation;return;}$('#checkout-submit').disabled=true;$('#checkout-error').textContent='';try{const order=await api('/orders',{method:'POST',body:JSON.stringify(body)});state.cart=[];persist();form.reset();$('#success-order').textContent=`№ ${order.number} · ${money(order.total)}`;openSheet('success-dialog');renderCart();await refreshProducts();}catch(error){$('#checkout-error').textContent=error.message;if(error.status===401){$('#checkout-dialog').close();openAuth(true);}}finally{$('#checkout-submit').disabled=false;}}

document.body.insertAdjacentHTML('beforeend',`<dialog class="sheet editor-sheet" id="editor-dialog" aria-labelledby="editor-title"><div class="sheet-handle" aria-hidden="true"></div><div class="sheet-heading"><h2 id="editor-title">Жаңа гүл қосу</h2><button class="icon-button" data-close aria-label="Жабу">${icon('close')}</button></div><form id="editor-form"><label>Гүл атауы<input name="name" required minlength="2" maxlength="120" placeholder="Мысалы, Нәзік сезім"></label><label>Сипаттама<textarea name="description" required minlength="5" maxlength="2000" rows="3" placeholder="Гүл шоғы туралы жазыңыз"></textarea></label><div class="form-row"><label>Бағасы, ₸<input name="price" type="number" min="1" max="10000000" step="1" required inputmode="numeric" placeholder="18900"></label><label>Қоймадағы саны<input name="stock" type="number" min="0" max="100000" step="1" required inputmode="numeric" placeholder="20"></label></div><label>Санат<select name="category_id" required></select></label><label>Сурет сілтемесі<input name="image_url" type="url" required maxlength="1000" placeholder="https://images.unsplash.com/..."></label><label>Белгі <span class="optional">(міндетті емес)</span><input name="badge" maxlength="40" placeholder="Жаңа топтама"></label><p class="field-help">Суреттің HTTPS сілтемесін пайдаланыңыз. Баға мен сан бүтін болуы керек.</p><p class="form-error" id="editor-error" role="alert"></p><button class="button button-dark full-width" id="editor-submit" type="submit">Сақтау</button></form></dialog><dialog class="sheet compact-sheet" id="delete-dialog" aria-labelledby="delete-title"><div class="sheet-handle" aria-hidden="true"></div><div class="sheet-heading"><h2 id="delete-title">Гүлді жою керек пе?</h2><button class="icon-button" data-close aria-label="Жабу">${icon('close')}</button></div><p class="delete-copy" id="delete-description"></p><p class="form-error" id="delete-error" role="alert"></p><div class="delete-actions"><button class="button button-light" data-close>Қалдыру</button><button class="button button-danger" id="confirm-delete">Иә, жою</button></div></dialog>`);
function renderAdmin(){const target=$('#admin-products');if(!target)return;target.innerHTML=[...state.cache.values()].map(product=>`<article class="admin-row"><img src="${image(product.image_url)}" alt=""><div class="admin-row-info"><strong>${escapeHTML(product.name)}</strong><small>${money(product.price)} · ${product.stock} дана</small></div><div class="admin-row-actions"><button data-edit="${product.id}" aria-label="${escapeHTML(product.name)}: өзгерту">Өзгерту</button><button data-delete="${product.id}" aria-label="${escapeHTML(product.name)}: жою">Жою</button></div></article>`).join('')||'<p class="field-help">Каталог бос. Алғашқы гүлді қосыңыз.</p>';addImageFallbacks(target);}
function openEditor(id=null){if(state.user?.role!=='admin')return toast('Бұл әрекет тек әкімшіге қолжетімді.');state.editId=id;const product=id?state.cache.get(id):null,form=$('#editor-form');form.reset();$('#editor-title').textContent=id?'Гүлді өзгерту':'Жаңа гүл қосу';form.elements.category_id.innerHTML=state.categories.map(category=>`<option value="${category.id}">${escapeHTML(category.name)}</option>`).join('');for(const field of ['name','description','price','stock','category_id','image_url','badge'])if(product)form.elements[field].value=product[field]??'';if(!product){form.elements.stock.value=20;form.elements.image_url.value='https://images.unsplash.com/photo-1563241527-3004b7be0ffd?auto=format&fit=crop&w=700&q=85';}$('#editor-error').textContent='';openSheet('editor-dialog');}
async function submitEditor(event){event.preventDefault();const form=event.currentTarget,body={name:form.elements.name.value.trim(),description:form.elements.description.value.trim(),price:Number(form.elements.price.value),stock:Number(form.elements.stock.value),category_id:Number(form.elements.category_id.value),image_url:form.elements.image_url.value.trim(),badge:form.elements.badge.value.trim()};const validation=B.validateProduct(body);if(validation){$('#editor-error').textContent=validation;return;}$('#editor-submit').disabled=true;$('#editor-error').textContent='';try{await api(state.editId?`/products/${state.editId}`:'/products',{method:state.editId?'PATCH':'POST',body:JSON.stringify(body)});$('#editor-dialog').close();await refreshProducts();renderAdmin();toast(state.editId?'Гүл жаңартылды':'Жаңа гүл қосылды');}catch(error){$('#editor-error').textContent=error.message;}finally{$('#editor-submit').disabled=false;}}
function confirmDelete(id){const product=state.cache.get(id);if(!product)return;state.deleteId=id;$('#delete-description').textContent=`«${product.name}» каталогтан жойылады. Бұрынғы тапсырыстардағы мәліметтер сақталады.`;$('#delete-error').textContent='';openSheet('delete-dialog');}
async function deleteProduct(){const id=state.deleteId;if(!id)return;$('#confirm-delete').disabled=true;try{await api(`/products/${id}`,{method:'DELETE'});state.cart=state.cart.filter(item=>item.id!==id);state.favorites.delete(id);persist();$('#delete-dialog').close();await refreshProducts();renderAdmin();toast('Гүл каталогтан жойылды');}catch(error){$('#delete-error').textContent=error.message;}finally{$('#confirm-delete').disabled=false;}}
function resetFilters(){state.filters={search:'',category:'',sort:'popular',min:'',max:''};$('#catalog-search').value='';loadCatalog();}
document.addEventListener('click',event=>{const button=event.target.closest('button,a');if(!button)return;
  if(button.hasAttribute('data-close')){button.closest('dialog')?.close();return;}
  if(button.dataset.route){$$('dialog[open]').forEach(d=>d.close());navigate(button.dataset.route);return;}
  if(button.hasAttribute('data-category')){state.filters.category=button.dataset.category;navigate('catalog');loadCatalog();return;}
  if(button.dataset.detail){openDetail(Number(button.dataset.detail));return;}
  if(button.dataset.favorite){toggleFavorite(Number(button.dataset.favorite));return;}
  if(button.dataset.add){addToCart(Number(button.dataset.add));return;}
  if(button.dataset.quantity){addToCart(Number(button.dataset.quantity),Number(button.dataset.delta));return;}
  if(button.dataset.remove){state.cart=state.cart.filter(item=>item.id!==Number(button.dataset.remove));persist();renderCart();return;}
  if(button.dataset.authMode){setAuthMode(button.dataset.authMode);return;}
  if(button.hasAttribute('data-reset-filters')){resetFilters();return;}
  if(button.hasAttribute('data-retry')){initializeCatalog();return;}
  if(button.dataset.edit){openEditor(Number(button.dataset.edit));return;}
  if(button.dataset.delete){confirmDelete(Number(button.dataset.delete));return;}
  if(button.dataset.demoRole&&mode==='demo'){state.user=FlowerDemo.enterAs(button.dataset.demoRole);token='demo-session';updateChrome();renderProfile();toast('Демо рөлі өзгертілді');return;}
  const actions={'profile-shortcut':()=>navigate('profile'),'profile-login':()=>openAuth(),'start-checkout':beginCheckout,'delivery-info':()=>openSheet('info-dialog'),'refresh-orders':loadOrders,'retry-orders':loadOrders,'new-product':()=>openEditor(),'confirm-delete':deleteProduct,'refresh-admin':async()=>{try{await refreshProducts();renderAdmin();toast('Каталог жаңартылды');}catch(error){toast(error.message);}},'logout':async()=>{try{await api('/auth/logout',{method:'POST'});}catch{}clearSession();renderProfile();toast('Аккаунттан шықтыңыз');},'success-orders':()=>{$('#success-dialog').close();navigate('profile');if(state.route==='profile')renderProfile();},'filter-button':()=>{const form=$('#filter-form');form.elements.sort.value=state.filters.sort;form.elements.min.value=state.filters.min;form.elements.max.value=state.filters.max;$('#filter-error').textContent='';openSheet('filter-dialog');},'clear-filters':resetFilters,'promo-copy':()=>{const form=$('#checkout-form');form.elements.promo_code.value='GUL10';toast('GUL10 промокоды тапсырысқа дайын тұр');}};
  if(actions[button.id])actions[button.id]();
});
$$('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}));
$('#catalog-search').addEventListener('input',event=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.filters.search=event.target.value.trim();loadCatalog();},240);});
$('#filter-form').addEventListener('submit',event=>{event.preventDefault();const form=event.currentTarget;const message=B.validatePriceRange(form.elements.min.value,form.elements.max.value);if(message){$('#filter-error').textContent=message;return;}state.filters.sort=form.elements.sort.value;state.filters.min=form.elements.min.value;state.filters.max=form.elements.max.value;$('#filter-dialog').close();loadCatalog();});
$('#auth-form').addEventListener('submit',submitAuth);$('#checkout-form').addEventListener('submit',submitCheckout);$('#checkout-form').addEventListener('input',renderTotals);$('#checkout-form').addEventListener('change',renderTotals);$('#editor-form').addEventListener('submit',submitEditor);
// Native browser validity remains enabled; its messages are localized to Kazakh.
document.addEventListener('invalid',event=>{
  const field=event.target;if(typeof field.setCustomValidity!=='function')return;
  const validity=field.validity;let message='Енгізілген мәнді тексеріңіз.';
  if(validity.valueMissing)message=field.tagName==='SELECT'?'Тізімнен мәнді таңдаңыз.':'Бұл міндетті өрісті толтырыңыз.';
  else if(validity.typeMismatch)message=field.type==='email'?'Электрондық поштаны дұрыс енгізіңіз, мысалы: siz@example.com.':'Толық сілтемені енгізіңіз, мысалы: https://example.com/image.jpg.';
  else if(validity.tooShort)message=`Кемінде ${field.minLength} таңба енгізіңіз.`;
  else if(validity.tooLong)message=`Мәтін ${field.maxLength} таңбадан аспауы керек.`;
  else if(validity.rangeUnderflow)message=field.type==='date'?`Күн ${field.min} күнінен ерте болмауы керек.`:`Мән ${field.min} санынан кем болмауы керек.`;
  else if(validity.rangeOverflow)message=field.type==='date'?`Күн ${field.max} күнінен кеш болмауы керек.`:`Мән ${field.max} санынан аспауы керек.`;
  else if(validity.stepMismatch||validity.badInput)message='Дұрыс бүтін сан енгізіңіз.';
  else if(validity.patternMismatch)message='Мәнді көрсетілген үлгіге сәйкес енгізіңіз.';
  field.setCustomValidity(message);
},true);
const clearNativeError=event=>{if(typeof event.target.setCustomValidity==='function')event.target.setCustomValidity('');};
document.addEventListener('input',clearNativeError);document.addEventListener('change',clearNativeError);
document.addEventListener('reset',event=>{for(const field of event.target.elements||[])if(typeof field.setCustomValidity==='function')field.setCustomValidity('');});
window.addEventListener('hashchange',()=>renderRoute(['home','catalog','favorites','cart','profile'].includes(location.hash.slice(1))?location.hash.slice(1):'home'));
window.addEventListener('offline',()=>toast('Интернет байланысы үзілді. Себетіңіз осы браузерде сақталды.'));
async function initializeCatalog(){state.loading=true;$('#home-products').innerHTML=loadingCards();$('#catalog-products').innerHTML=loadingCards();try{const[categories,products]=await Promise.all([api('/categories'),api('/products')]);state.categories=categories;state.cache=new Map(products.map(product=>[product.id,product]));state.products=products;const missing=state.cart.filter(item=>!state.cache.has(item.id));for(const item of missing){try{state.cache.set(item.id,await api(`/products/${item.id}`));}catch(error){if(error.status===404)state.cart=state.cart.filter(row=>row.id!==item.id);}}persist();renderHome();renderCategories();await loadCatalog();if(state.route==='favorites')renderFavorites();if(state.route==='cart')renderCart();if(state.route==='profile')renderProfile();}catch(error){const markup=`<div class="empty-state"><span class="empty-icon">${icon('flower')}</span><h3>Байланысты тексеріңіз</h3><p>${escapeHTML(error.message)}</p><button class="button button-dark" data-retry>Қайта жүктеу</button></div>`;$('#home-products').innerHTML=markup;$('#catalog-products').innerHTML=markup;$('#catalog-count').textContent='Каталог жүктелмеді';}finally{state.loading=false;}}
async function initialize(){
  if(mode==='api'&&!['localhost','127.0.0.1','::1'].includes(location.hostname)){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
    try{const response=await fetch('/api/health',{signal:controller.signal,headers:{Accept:'application/json'}});const isJson=response.headers.get('content-type')?.includes('application/json');if(response.status===404||(!isJson&&response.ok))mode='demo';}catch{/* Real API connection failures stay visible instead of silently replacing data with demo. */}finally{clearTimeout(timer);}
  }
  if(mode==='demo'){
    token='demo-session';state.user=FlowerDemo.getUser();$('.app-header').insertAdjacentHTML('afterend',`<div class="demo-status">${icon('leaf')}<span>Демо · деректер тек осы браузерде сақталады</span></div>`);
    $('.auth-heading').insertAdjacentHTML('afterend','<p class="demo-note">Бұл — демо тіркелгі. Үлгі email мен 8+ таңбалы құпиясөз қолданыңыз. Құпиясөз сақталмайды.</p>');
  }
  loadLocalState();updateChrome();renderRoute(['home','catalog','favorites','cart','profile'].includes(location.hash.slice(1))?location.hash.slice(1):'home');
  if(mode==='api'&&token){try{state.user=await api('/auth/me');updateChrome();if(state.route==='profile')renderProfile();}catch(error){if(error.status===401)clearSession();}}
  await initializeCatalog();
}
initialize();

