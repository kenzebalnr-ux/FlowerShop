(function (root) {
  'use strict';
  const MAX_QUANTITY = 20;
  const DELIVERY_FEE = 1500;
  const FREE_DELIVERY_THRESHOLD = 25000;
  const clean = value => String(value ?? '').trim();
  function totals(subtotal, deliveryMethod = 'courier', promoCode = '') {
    if (!Number.isSafeInteger(subtotal) || subtotal < 0) throw new Error('Сома теріс емес бүтін сан болуы керек.');
    if (!['courier', 'pickup'].includes(deliveryMethod)) throw new Error('Жеткізу тәсілін таңдаңыз.');
    const code = clean(promoCode).toUpperCase();
    if (code && code !== 'GUL10') throw new Error('Промокод табылмады. GUL10 кодын қолданып көріңіз.');
    const discount = code ? Math.floor(subtotal / 10) : 0;
    const delivery_fee = deliveryMethod === 'pickup' || subtotal - discount >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
    return {subtotal, discount, delivery_fee, total: subtotal - discount + delivery_fee};
  }
  function normalizeCart(value) {
    if (!Array.isArray(value)) return [];
    const unique = new Map();
    value.forEach(item => {
      if (Number.isSafeInteger(item?.id) && item.id > 0 && Number.isInteger(item.quantity) && item.quantity > 0) unique.set(item.id, {id:item.id, quantity:Math.min(item.quantity, MAX_QUANTITY)});
    });
    return [...unique.values()].slice(0, 30);
  }
  function changeCart(cart, product, delta) {
    if (!product || !Number.isInteger(delta) || !Number.isInteger(product.stock)) throw new Error('Гүл туралы дерек дұрыс емес.');
    const result = normalizeCart(cart);
    const item = result.find(row => row.id === product.id);
    const quantity = (item?.quantity || 0) + delta;
    if (quantity > Math.min(product.stock, MAX_QUANTITY)) throw new Error(`Қолжетімді саны: ${Math.min(product.stock, MAX_QUANTITY)} дана.`);
    if (quantity <= 0) return result.filter(row => row.id !== product.id);
    if (item) item.quantity = quantity;
    else if (result.length >= 30) throw new Error('Себетке ең көбі 30 түрлі гүл қосуға болады.');
    else result.push({id:product.id, quantity});
    return result;
  }
  function filterProducts(products, {search = '', category = '', sort = 'popular', min = '', max = ''} = {}) {
    const query = clean(search).toLocaleLowerCase('kk-KZ');
    const result = products.filter(product => (!query || product.name.toLocaleLowerCase('kk-KZ').includes(query)) && (!category || product.category_id === Number(category)) && (min === '' || product.price >= Number(min)) && (max === '' || product.price <= Number(max)));
    return [...result].sort((a,b) => sort === 'price_asc' ? a.price - b.price : sort === 'price_desc' ? b.price - a.price : sort === 'new' ? b.id - a.id : a.id - b.id);
  }
  function validatePriceRange(min, max) {
    if ((min !== '' && (!Number.isSafeInteger(Number(min)) || Number(min) < 0)) || (max !== '' && (!Number.isSafeInteger(Number(max)) || Number(max) < 0))) return 'Баға теріс емес бүтін сан болуы керек.';
    if (min !== '' && max !== '' && Number(min) > Number(max)) return 'Бастапқы баға соңғы бағадан аспауы керек.';
    return '';
  }
  function validateProduct(product) {
    if (clean(product.name).length < 2) return 'Гүл атауы кемінде 2 таңбадан тұруы керек.';
    if (clean(product.name).length > 120) return 'Гүл атауы 120 таңбадан аспауы керек.';
    if (clean(product.description).length < 5 || clean(product.description).length > 2000) return 'Сипаттама 5–2000 таңба аралығында болуы керек.';
    if (!Number.isSafeInteger(product.price) || product.price <= 0 || product.price > 10000000) return 'Баға 1–10 000 000 ₸ аралығындағы бүтін сан болуы керек.';
    if (!Number.isSafeInteger(product.stock) || product.stock < 0 || product.stock > 100000) return 'Қойма саны 0–100 000 аралығындағы бүтін сан болуы керек.';
    if (!Number.isInteger(product.category_id) || product.category_id < 1) return 'Гүл санатын таңдаңыз.';
    try { const url = new URL(product.image_url); if (url.protocol !== 'https:' || !url.hostname) return 'Суреттің HTTPS сілтемесін енгізіңіз.'; } catch { return 'Суреттің дұрыс HTTPS сілтемесін енгізіңіз.'; }
    return '';
  }
  function validateRegistration(user) {
    if (clean(user.name).length < 2 || clean(user.name).length > 80) return 'Есіміңіз 2–80 таңбадан тұруы керек.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean(user.email))) return 'Электрондық поштаны дұрыс енгізіңіз.';
    if (String(user.password || '').length < 8 || !/\p{L}/u.test(user.password) || !/\d/.test(user.password)) return 'Құпиясөз кемінде 8 таңбадан тұрып, әріп пен санды қамтуы керек.';
    return '';
  }
  function localDate(date = new Date()) {
    const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Almaty', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(date);
    const value = key => parts.find(part => part.type === key).value;
    return `${value('year')}-${value('month')}-${value('day')}`;
  }
  function validateCheckout(order, today = localDate()) {
    if (!Array.isArray(order.items) || !order.items.length) return 'Себетке гүл қосыңыз.';
    if (order.items.length > 30 || new Set(order.items.map(item => item.product_id)).size !== order.items.length) return 'Себет құрамын тексеріңіз.';
    if (order.items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY)) return 'Әр гүл шоғынан 1–20 дана таңдаңыз.';
    if (clean(order.recipient_name).length < 2) return 'Алушының аты кемінде 2 таңбадан тұруы керек.';
    const phone = clean(order.phone).replace(/[\s()+-]/g, '');
    if (!/^\d{10,15}$/.test(phone)) return 'Телефонда 10–15 сан болуы керек.';
    if (!['courier','pickup'].includes(order.delivery_method)) return 'Жеткізу тәсілін таңдаңыз.';
    if (order.delivery_method === 'courier' && clean(order.address).length < 5) return 'Қала мен толық мекенжайды енгізіңіз.';
    const day = Date.parse(`${order.delivery_date}T00:00:00Z`), now = Date.parse(`${today}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(order.delivery_date || '') || !Number.isFinite(day) || day < now || day > now + 60 * 86400000 || new Date(day).toISOString().slice(0,10) !== order.delivery_date) return 'Жеткізу күнін бүгіннен бастап 60 күн ішінен таңдаңыз.';
    if (clean(order.card_message).length > 500) return 'Ашықхаттағы тілек 500 таңбадан аспауы керек.';
    if (!['','GUL10'].includes(clean(order.promo_code).toUpperCase())) return 'Промокод табылмады. GUL10 кодын қолданып көріңіз.';
    return '';
  }
  const api = {MAX_QUANTITY, DELIVERY_FEE, FREE_DELIVERY_THRESHOLD, totals, normalizeCart, changeCart, filterProducts, validatePriceRange, validateProduct, validateRegistration, localDate, validateCheckout};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FlowerBusiness = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
