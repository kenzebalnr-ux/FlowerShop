(function (root) {
  'use strict';
  const photo = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=700&q=85`;
  const images = ['photo-1561181286-d3fee7d55364','photo-1520763185298-1b434c919102','photo-1525310072745-f49212b5ac6d','photo-1457089328109-e5d9bd499191','photo-1490750967868-88aa4486c946','photo-1563241527-3004b7be0ffd'];
  const categories = [{id:1,name:'Раушандар',slug:'roses'},{id:2,name:'Қызғалдақтар',slug:'tulips'},{id:3,name:'Авторлық гүлшоқтар',slug:'bouquets'},{id:4,name:'Қораптағы гүлдер',slug:'boxes'}];
  const rows = [
    ['Нәзік сезім','Ақ және алқызыл раушаннан жиналған әсем гүлшоғы. Жақын адамыңызға жылы сезім сыйлаңыз.',18900,21900,1,0,'Нәзік таңдау'],
    ['Көктем шуағы','Жаңа жиналған қызғалдақтар. Көктемнің жарқын түстері мен жеңіл көңіл күйі.',12900,null,2,1,'Маусым таңдауы'],
    ['Махаббат хаты','Қанық қызыл раушан гүлдері мен талғампаз қаптама. Ең маңызды сөздерге лайық сыйлық.',24900,27900,1,2,'Романтика'],
    ['Ақ арман','Ақ раушан мен нәзік жасыл жапырақтар үйлесімі. Классикалық әрі ерекше композиция.',21900,null,1,3,''],
    ['Күн сәулесі','Күншуақты реңктердегі авторлық гүлшоғы. Күнделікті сәтті ерекше қуанышқа айналдырады.',15900,null,3,4,'Жаңа'],
    ['Гүлдер әуені','Маусым гүлдерінің пастельді композициясы. Флорист ұқыппен жинаған ерекше сыйлық.',28900,32900,3,5,'Флорист таңдауы'],
    ['Қызғылт бұлт','Нәзік қызғылт гүлдерден құралған көлемді гүлшоғы. Әр жапырағында ерекше жылылық бар.',19900,null,3,0,''],
    ['Шексіз қуаныш','Сәнді қораптағы үйлесімді гүлдер. Сыйлыққа дайын, күтімі жеңіл композиция.',32900,36900,4,1,'Премиум'],
    ['Көктем лебі','Түрлі түсті қызғалдақтардың жарқын шоғы. Жақындарыңызға жақсы көңіл күй сыйлаңыз.',14900,null,2,4,''],
    ['Сырлы бақ','Табиғи пішіндегі авторлық композиция. Маусымдық гүлдер мен жасыл жапырақтар үйлесімі.',26900,null,3,3,'Авторлық'],
    ['Жүрек жылуы','Ықшам қораптағы әсем раушандар. Шағын әрі есте қалатын сыйлық.',23900,null,4,2,''],
    ['Ерекше сәт','Салтанатты мерекеге арналған үлкен гүл композициясы. Талғампаз түстер, әдемі қаптама.',39900,null,4,5,'Премиум'],
  ];
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Demo remains available for this browser session. */ } };
  let products = read('flowershop-mobile-demo-products', null);
  if (!Array.isArray(products) || !products.every(item => item && Number.isInteger(item.id) && item.id > 0 && root.FlowerBusiness.validateProduct(item) === '')) products = rows.map((row,index) => ({id:index+1,name:row[0],description:row[1],price:row[2],old_price:row[3],category_id:row[4],image_url:photo(images[row[5]]),stock:30,badge:row[6],occasion:'Кез келген күн'}));
  let orders = read('flowershop-mobile-demo-orders', []);
  if (!Array.isArray(orders)) orders = [];
  let user = read('flowershop-mobile-demo-user', null);
  const save = () => { write('flowershop-mobile-demo-products', products); write('flowershop-mobile-demo-orders', orders); write('flowershop-mobile-demo-user', user); };
  const error = (message,status = 400) => { const e = new Error(message); e.status = status; throw e; };
  const requireUser = () => { if (!user) error('Демо парақшаға кіріңіз.',401); };
  const requireAdmin = () => { requireUser(); if (user.role !== 'admin') error('Бұл әрекет тек әкімшіге қолжетімді.',403); };
  async function request(path, options = {}) {
    const B = root.FlowerBusiness, method = options.method || 'GET', body = options.body ? JSON.parse(options.body) : {};
    const url = new URL(`https://demo.invalid${path}`), route = url.pathname;
    if (route === '/health') return {status:'ok',demo:true};
    if (route === '/categories') return structuredClone(categories);
    if (route === '/auth/me') { requireUser(); return {...user}; }
    if (route === '/auth/logout') { user = null; save(); return null; }
    if (route === '/auth/register' || route === '/auth/login') {
      if (route.endsWith('register')) { const message = B.validateRegistration(body); if (message) error(message); }
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email || '') || String(body.password || '').length < 8) error('Үлгі email мен кемінде 8 таңбалы құпиясөз енгізіңіз.');
      user = {id:1,name:body.name || 'Гүл сүйер жан',email:body.email,role:'customer'}; save();
      return {access_token:'demo-session',token_type:'bearer',user:{...user}};
    }
    if (route === '/products' && method === 'GET') return B.filterProducts(products,{search:url.searchParams.get('search') || '',category:url.searchParams.get('category_id') || '',sort:url.searchParams.get('sort') || 'popular',min:url.searchParams.get('min_price') ?? '',max:url.searchParams.get('max_price') ?? ''});
    if (route === '/products' && method === 'POST') { requireAdmin(); const message = B.validateProduct(body); if (message) error(message); const product = {...body,id:Math.max(0,...products.map(p=>p.id))+1}; products.push(product); save(); return {...product}; }
    if (/^\/products\/\d+$/.test(route)) {
      const id = Number(route.split('/').pop()), product = products.find(item=>item.id === id);
      if (!product) error('Гүл шоғы табылмады.',404);
      if (method === 'GET') return {...product};
      requireAdmin();
      if (method === 'DELETE') { products = products.filter(item=>item.id !== id); save(); return null; }
      if (['PATCH','PUT'].includes(method)) { const updated = {...product,...body}; const message = B.validateProduct(updated); if (message) error(message); Object.assign(product,updated); save(); return {...product}; }
    }
    if (route === '/orders') {
      requireUser();
      if (method === 'GET') return structuredClone(orders.filter(order=>order.user_email === user.email)).reverse();
      if (method === 'POST') {
        const message = B.validateCheckout(body); if (message) error(message);
        const items = body.items.map(item=>{const p=products.find(row=>row.id === item.product_id); if (!p) error('Гүл шоғы каталогтан алынды.',404); if(p.stock<item.quantity) error(`«${p.name}»: қоймадағы сан жеткіліксіз.`,409); return {product_id:p.id,product_name:p.name,image_url:p.image_url,quantity:item.quantity,unit_price:p.price};});
        const subtotal = items.reduce((sum,item)=>sum+item.quantity*item.unit_price,0);
        const order = {...body,id:orders.length+1,number:`DEMO-${String(orders.length+1).padStart(4,'0')}`,user_email:user.email,status:'new',items,...B.totals(subtotal,body.delivery_method,body.promo_code)};
        items.forEach(item=>{products.find(p=>p.id===item.product_id).stock-=item.quantity;}); orders.push(order); save(); return structuredClone(order);
      }
    }
    error('Демо әрекет табылмады.',404);
  }
  function enterAs(role) { user={id:1,name:role==='admin'?'Демо әкімші':'Гүл сүйер жан',email:role==='admin'?'admin@example.invalid':'guest@example.invalid',role}; save(); return {...user}; }
  root.FlowerDemo = {request, enterAs, getUser:()=>user ? {...user} : null};
})(globalThis);
