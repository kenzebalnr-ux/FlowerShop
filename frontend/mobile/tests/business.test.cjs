'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const B = require('../assets/business.js');
const validProduct = {id:1,name:'Нәзік сезім',description:'Әсем гүл шоғы',price:18900,stock:30,category_id:1,image_url:'https://images.unsplash.com/photo-1563241527-3004b7be0ffd'};
const validOrder = {items:[{product_id:1,quantity:1}],recipient_name:'Үлгі алушы',phone:'+7 700 000 00 00',delivery_method:'courier',address:'Үлгі қала, Үлгі көше, 1',delivery_date:'2026-12-09',card_message:'Ізгі тілек',promo_code:''};

test('Курьер төлемі 25 000 ₸ шегіне дейін қосылады',()=>assert.deepEqual(B.totals(24999,'courier'),{subtotal:24999,discount:0,delivery_fee:1500,total:26499}));
test('25 000 ₸ кезінде жеткізу тегін',()=>assert.equal(B.totals(25000,'courier').delivery_fee,0));
test('Промокодтан кейінгі сома жеткізу шегін анықтайды',()=>assert.deepEqual(B.totals(27000,'courier','GUL10'),{subtotal:27000,discount:2700,delivery_fee:1500,total:25800}));
test('Өзіңіз алып кету әрқашан тегін',()=>assert.equal(B.totals(100,'pickup').total,100));
test('Жеңілдік бүтін теңгемен төмен қарай дөңгелектенеді',()=>assert.equal(B.totals(19999,'pickup',' gul10 ').discount,1999));
test('Белгісіз промокод және теріс/бөлшек сома қабылданбайды',()=>{assert.throws(()=>B.totals(100,'courier','WRONG'));assert.throws(()=>B.totals(-1));assert.throws(()=>B.totals(1.5));});
test('Сақталған себет қате элементтерден тазартылады',()=>assert.deepEqual(B.normalizeCart([{id:1,quantity:50},{id:2,quantity:-1},{id:'3',quantity:1},{id:1,quantity:2}]),[{id:1,quantity:2}]));
test('Гүлді қосу бастапқы себетті өзгертпейді',()=>{const cart=[];assert.deepEqual(B.changeCart(cart,validProduct,1),[{id:1,quantity:1}]);assert.deepEqual(cart,[]);});
test('Сан нөлге түскенде гүл себеттен алынады',()=>assert.deepEqual(B.changeCart([{id:1,quantity:1}],validProduct,-1),[]));
test('Қойма қалдығы мен 20 дана шегі сақталады',()=>{assert.throws(()=>B.changeCart([{id:1,quantity:20}],validProduct,1));assert.throws(()=>B.changeCart([], {...validProduct,stock:0},1));});
test('Қазақша іздеу әріп регистріне тәуелсіз',()=>assert.equal(B.filterProducts([validProduct],{search:'НӘЗІК'}).length,1));
test('Баға сүзгісі және сұрыптау бастапқы массивті өзгертпейді',()=>{const products=[{...validProduct,id:1,price:20000},{...validProduct,id:2,price:10000},{...validProduct,id:3,price:30000}];assert.deepEqual(B.filterProducts(products,{min:'15000',max:'30000',sort:'price_desc'}).map(p=>p.id),[3,1]);assert.deepEqual(products.map(p=>p.id),[1,2,3]);});
test('Баға аралығының теріс, бөлшек және кері мәндері тексеріледі',()=>{assert.ok(B.validatePriceRange('-1','100'));assert.ok(B.validatePriceRange('1.5','100'));assert.ok(B.validatePriceRange('200','100'));assert.equal(B.validatePriceRange('',''),'');});
test('Гүл атауы бос немесе тым қысқа болғанда қате қайтады',()=>{assert.ok(B.validateProduct({...validProduct,name:''}));assert.ok(B.validateProduct({...validProduct,name:'а'}));});
test('Гүл бағасы мен қойма санының сандық шектеулері тексеріледі',()=>{assert.ok(B.validateProduct({...validProduct,price:0}));assert.ok(B.validateProduct({...validProduct,price:2.2}));assert.ok(B.validateProduct({...validProduct,stock:-1}));assert.equal(B.validateProduct(validProduct),'');});
test('Қауіпті сурет сілтемелері қабылданбайды',()=>{assert.ok(B.validateProduct({...validProduct,image_url:'javascript:alert(1)'}));assert.ok(B.validateProduct({...validProduct,image_url:'http://example.com/image.jpg'}));});
test('Тіркелуде email, аты және құпиясөз тексеріледі',()=>{assert.equal(B.validateRegistration({name:'Үлгі',email:'qa@example.invalid',password:'Test12345'}),'');assert.ok(B.validateRegistration({name:'Ү',email:'broken',password:'123'}));assert.ok(B.validateRegistration({name:'Үлгі',email:'qa@example.invalid',password:'OnlyLetters'}));});
test('Қалыпты тапсырыс пен бүгінгі күн қабылданады',()=>assert.equal(B.validateCheckout(validOrder,'2026-12-09'),''));
test('Кеше, 60 күннен асқан және мүмкін емес күн қабылданбайды',()=>{for(const date of ['2026-12-08','2027-02-08','2026-02-30'])assert.ok(B.validateCheckout({...validOrder,delivery_date:date},'2026-12-09'));});
test('Телефон, мекенжай, қайталанатын тауар және сан тексеріледі',()=>{assert.ok(B.validateCheckout({...validOrder,phone:'123'},'2026-12-09'));assert.ok(B.validateCheckout({...validOrder,address:''},'2026-12-09'));assert.ok(B.validateCheckout({...validOrder,items:[{product_id:1,quantity:21}]},'2026-12-09'));assert.ok(B.validateCheckout({...validOrder,items:[{product_id:1,quantity:1},{product_id:1,quantity:1}]},'2026-12-09'));});
test('Өзіңіз алып кетуге мекенжай талап етілмейді',()=>assert.equal(B.validateCheckout({...validOrder,delivery_method:'pickup',address:''},'2026-12-09'),''));
test('Қазақстан күні UTC түн шекарасында дұрыс анықталады',()=>assert.equal(B.localDate(new Date('2026-12-08T20:00:00Z')),'2026-12-09'));

function makeDemo() {const storage=new Map();const context={FlowerBusiness:B,URL,structuredClone,localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)}};vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/demo.js'),'utf8'),context);return context.FlowerDemo;}
test('Демо клиент әкімші әрекетін орындай алмайды',async()=>{const demo=makeDemo();demo.enterAs('customer');await assert.rejects(demo.request('/products',{method:'POST',body:JSON.stringify(validProduct)}),error=>error.status===403);});
test('Демо әкімші қосу → өзгерту → жою тізбегі орындалады',async()=>{const demo=makeDemo();demo.enterAs('admin');const created=await demo.request('/products',{method:'POST',body:JSON.stringify(validProduct)});assert.ok(created.id>12);const updated=await demo.request(`/products/${created.id}`,{method:'PATCH',body:JSON.stringify({price:21000})});assert.equal(updated.price,21000);await demo.request(`/products/${created.id}`,{method:'DELETE'});await assert.rejects(demo.request(`/products/${created.id}`),error=>error.status===404);});
test('Демо тапсырысы сақталып, басқа рөлдің поштасына көрсетілмейді',async()=>{const demo=makeDemo();demo.enterAs('customer');const order=await demo.request('/orders',{method:'POST',body:JSON.stringify({...validOrder,delivery_date:B.localDate()})});assert.equal(order.total,20400);assert.equal((await demo.request('/orders')).length,1);demo.enterAs('admin');assert.equal((await demo.request('/orders')).length,0);});
