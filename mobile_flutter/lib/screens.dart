import 'package:flutter/material.dart';
import 'api.dart';
import 'models.dart';
import 'store.dart';

void notice(BuildContext context, String text) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()..showSnackBar(SnackBar(content: Text(text)));

class ShopShell extends StatefulWidget {
  const ShopShell({super.key, required this.store, this.loadOnStart = true});
  final ShopStore store;
  final bool loadOnStart;
  @override
  State<ShopShell> createState() => _ShopShellState();
}

class _ShopShellState extends State<ShopShell> {
  int page = 0;
  ShopStore get store => widget.store;
  @override
  void initState() { super.initState(); if (widget.loadOnStart) store.load(); }
  void openLogin() => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => LoginScreen(store: store)));
  @override
  Widget build(BuildContext context) => AnimatedBuilder(animation: store, builder: (context, _) => Scaffold(
    appBar: AppBar(title: const Row(children: [Icon(Icons.local_florist_outlined), SizedBox(width: 9), Text('FlowerShop', style: TextStyle(fontWeight: FontWeight.w800))]),
      actions: [IconButton(tooltip: 'Каталогты жаңарту', onPressed: store.loading ? null : store.load, icon: const Icon(Icons.refresh)),
        if (store.user?.isAdmin == true) IconButton(tooltip: 'Гүл қосу', onPressed: () => Navigator.push(context,
          MaterialPageRoute<void>(builder: (_) => ProductEditor(store: store))), icon: const Icon(Icons.add_circle_outline))]),
    body: Column(children: [
      if (store.offline) MaterialBanner(content: const Text('Офлайн режим: сақталған каталог көрсетіліп тұр.'),
        leading: const Icon(Icons.wifi_off), actions: [TextButton(onPressed: store.load, child: const Text('Қайталау'))]),
      if (store.loading) const LinearProgressIndicator(minHeight: 2),
      Expanded(child: IndexedStack(index: page, children: [
        HomeScreen(store: store, catalog: () => setState(() => page = 1)),
        CatalogScreen(store: store),
        BasketScreen(store: store, login: openLogin),
        ProfileScreen(store: store, login: openLogin),
      ])),
    ]),
    bottomNavigationBar: NavigationBar(selectedIndex: page, onDestinationSelected: (value) => setState(() => page = value),
      destinations: [
        const NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Басты'),
        const NavigationDestination(icon: Icon(Icons.local_florist_outlined), selectedIcon: Icon(Icons.local_florist), label: 'Каталог'),
        NavigationDestination(icon: Badge(label: Text('${store.cartCount}'), isLabelVisible: store.cartCount > 0,
          child: const Icon(Icons.shopping_bag_outlined)), label: 'Себет'),
        const NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Профиль'),
      ])));
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.store, required this.catalog});
  final ShopStore store;
  final VoidCallback catalog;
  @override
  Widget build(BuildContext context) => RefreshIndicator(onRefresh: store.load, child: ListView(padding: const EdgeInsets.all(20), children: [
    const Text('Жақындарыңызға', style: TextStyle(fontSize: 17, color: Color(0xFF806C78))),
    const Text('Гүлмен сезім\nсыйлаңыз.', style: TextStyle(fontSize: 40, height: 1.15, fontWeight: FontWeight.w800, color: Color(0xFF442238))),
    const SizedBox(height: 16),
    ClipRRect(borderRadius: BorderRadius.circular(26), child: Stack(children: [
      AspectRatio(aspectRatio: 1.5, child: Image.network('https://images.unsplash.com/photo-1561181286-d3fee7d55364?auto=format&fit=crop&w=1000&q=85',
        fit: BoxFit.cover, errorBuilder: (_, error, trace) => const ColoredBox(color: Color(0xFFF1DEE8), child: Icon(Icons.local_florist, size: 90, color: Color(0xFF713656))))),
      const Positioned(left: 16, top: 16, child: Chip(label: Text('GUL10 · −10%'), avatar: Icon(Icons.card_giftcard, size: 18))),
    ])),
    const SizedBox(height: 16),
    const Text('Талғаммен жиналған гүл шоқтары. Қуанышты сәтті бірге жасайық.', style: TextStyle(fontSize: 17, height: 1.5)),
    const SizedBox(height: 20),
    ElevatedButton(onPressed: catalog, child: const Text('Гүл шоғын таңдау')),
    const SizedBox(height: 24),
    const Row(children: [Icon(Icons.local_shipping_outlined), SizedBox(width: 10), Expanded(child: Text('25 000 ₸ бастап тегін жеткізу'))]),
    const SizedBox(height: 12),
    const Row(children: [Icon(Icons.favorite_border), SizedBox(width: 10), Expanded(child: Text('Әр тапсырысқа ұқыпты күтім'))]),
    const SizedBox(height: 26),
    const Text('Бүгінгі таңдаулар', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w700)),
    const SizedBox(height: 14),
    if (store.products.isEmpty && !store.loading) EmptyState(icon: Icons.local_florist_outlined,
      title: store.error ?? 'Каталог әзірше бос', action: store.load, actionText: 'Қайта жүктеу'),
    ...store.products.take(3).map((p) => ProductTile(product: p, store: store)),
  ]));
}

class CatalogScreen extends StatefulWidget {
  const CatalogScreen({super.key, required this.store});
  final ShopStore store;
  @override
  State<CatalogScreen> createState() => _CatalogScreenState();
}
class _CatalogScreenState extends State<CatalogScreen> {
  String search = '', sort = 'popular';
  int? category;
  bool favoritesOnly = false;
  @override
  Widget build(BuildContext context) {
    final store = widget.store;
    final items = store.products.where((p) => p.name.toLowerCase().contains(search.toLowerCase()) &&
      (category == null || p.categoryId == category) && (!favoritesOnly || store.favorites.contains(p.id))).toList();
    if (sort == 'price_asc') items.sort((a, b) => a.price.compareTo(b.price));
    if (sort == 'price_desc') items.sort((a, b) => b.price.compareTo(a.price));
    if (sort == 'new') items.sort((a, b) => b.id.compareTo(a.id));
    return Column(children: [Padding(padding: const EdgeInsets.fromLTRB(20, 8, 20, 8), child: Column(children: [
      TextField(key: const Key('catalog-search'), onChanged: (value) => setState(() => search = value),
        decoration: const InputDecoration(labelText: 'Гүлді іздеу', prefixIcon: Icon(Icons.search))),
      const SizedBox(height: 12),
      Row(children: [Expanded(child: DropdownButtonFormField<String>(initialValue: sort,
        decoration: const InputDecoration(labelText: 'Сұрыптау'), items: const [
          DropdownMenuItem(value: 'popular', child: Text('Танымал')),
          DropdownMenuItem(value: 'price_asc', child: Text('Бағасы: өсуі')),
          DropdownMenuItem(value: 'price_desc', child: Text('Бағасы: кемуі')),
          DropdownMenuItem(value: 'new', child: Text('Жаңалары'))],
        onChanged: (value) => setState(() => sort = value!))),
        const SizedBox(width: 8), IconButton.filledTonal(tooltip: 'Таңдаулылар',
          onPressed: () => setState(() => favoritesOnly = !favoritesOnly), icon: Icon(favoritesOnly ? Icons.favorite : Icons.favorite_border)),
      ]),
      const SizedBox(height: 10),
      SingleChildScrollView(scrollDirection: Axis.horizontal, child: Row(children: [
        ChoiceChip(label: const Text('Барлығы'), selected: category == null, onSelected: (_) => setState(() => category = null)),
        ...store.categories.map((c) => Padding(padding: const EdgeInsets.only(left: 8), child: ChoiceChip(
          label: Text(c.name), selected: category == c.id, onSelected: (_) => setState(() => category = c.id)))),
      ])),
    ])),
    Expanded(child: items.isEmpty ? EmptyState(icon: Icons.search_off, title: 'Гүл табылмады',
      subtitle: 'Іздеу сөзін немесе сүзгіні өзгертіңіз.') : RefreshIndicator(onRefresh: store.load,
      child: ListView.builder(padding: const EdgeInsets.fromLTRB(20, 0, 20, 20), itemCount: items.length,
        itemBuilder: (_, index) => ProductTile(product: items[index], store: store)))),
    ]);
  }
}

class ProductTile extends StatelessWidget {
  const ProductTile({super.key, required this.product, required this.store});
  final Product product;
  final ShopStore store;
  @override
  Widget build(BuildContext context) => Card(margin: const EdgeInsets.only(bottom: 16), clipBehavior: Clip.antiAlias,
    child: InkWell(onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ProductScreen(product: product, store: store))),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Stack(children: [AspectRatio(aspectRatio: 1.65, child: FlowerImage(url: product.imageUrl)),
          if (product.badge.isNotEmpty) Positioned(top: 12, left: 12, child: Chip(label: Text(product.badge))),
          Positioned(right: 8, top: 8, child: IconButton.filledTonal(tooltip: 'Таңдаулыға қосу',
            onPressed: () => store.favorite(product), icon: Icon(store.favorites.contains(product.id) ? Icons.favorite : Icons.favorite_border))),
        ]),
        Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(product.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 21)),
          const SizedBox(height: 5), Text(product.occasion, style: const TextStyle(color: Color(0xFF806C78))),
          const SizedBox(height: 12), Row(children: [Expanded(child: Text(tenge(product.price), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800))),
            IconButton.filled(tooltip: 'Себетке қосу', onPressed: product.stock < 1 ? null : () {
              store.add(product); notice(context, '«${product.name}» себетке қосылды');
            }, icon: const Icon(Icons.add))]),
        ])),
      ])));
}

class FlowerImage extends StatelessWidget {
  const FlowerImage({super.key, required this.url});
  final String url;
  @override
  Widget build(BuildContext context) => Image.network(url, fit: BoxFit.cover,
    errorBuilder: (_, error, trace) => const ColoredBox(color: Color(0xFFF1DEE8),
      child: Center(child: Icon(Icons.local_florist_outlined, size: 70, color: Color(0xFF713656)))));
}

class ProductScreen extends StatelessWidget {
  const ProductScreen({super.key, required this.product, required this.store});
  final Product product;
  final ShopStore store;
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('Гүл шоғы')),
    body: ListView(padding: const EdgeInsets.all(20), children: [
      ClipRRect(borderRadius: BorderRadius.circular(24), child: AspectRatio(aspectRatio: 1, child: FlowerImage(url: product.imageUrl))),
      const SizedBox(height: 20), Text(product.name, style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w800)),
      const SizedBox(height: 10), Text(tenge(product.price), style: const TextStyle(fontSize: 26, color: Color(0xFF713656), fontWeight: FontWeight.w700)),
      const SizedBox(height: 16), Text(product.description, style: const TextStyle(fontSize: 17, height: 1.6)),
      const SizedBox(height: 12), Text(product.stock > 0 ? 'Қоймада: ${product.stock} дана' : 'Қазір қолжетімсіз'),
      const SizedBox(height: 24), ElevatedButton.icon(onPressed: product.stock < 1 ? null : () {
        store.add(product); notice(context, 'Себетке қосылды');
      }, icon: const Icon(Icons.shopping_bag_outlined), label: const Text('Себетке қосу')),
      if (store.user?.isAdmin == true) ...[
        const SizedBox(height: 14), OutlinedButton.icon(onPressed: () => Navigator.pushReplacement(context,
          MaterialPageRoute<void>(builder: (_) => ProductEditor(store: store, product: product))), icon: const Icon(Icons.edit_outlined), label: const Text('Тауарды өңдеу')),
      ],
    ]));
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.store});
  final ShopStore store;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}
class _LoginScreenState extends State<LoginScreen> {
  final form = GlobalKey<FormState>();
  final name = TextEditingController(), email = TextEditingController(), password = TextEditingController();
  bool register = false, busy = false, hidden = true;
  @override
  void dispose() { name.dispose(); email.dispose(); password.dispose(); super.dispose(); }
  Future<void> submit() async {
    if (busy) return;
    if (!form.currentState!.validate()) return;
    setState(() => busy = true);
    try {
      await widget.store.authenticate(email.text, password.text, name: register ? name.text : null);
      if (mounted) { notice(context, register ? 'Аккаунт құрылды' : 'Қош келдіңіз!'); Navigator.pop(context); }
    } on ApiException catch (error) { if (mounted) notice(context, error.message); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(register ? 'Тіркелу' : 'Жүйеге кіру')),
    body: Form(key: form, child: SingleChildScrollView(padding: const EdgeInsets.all(24), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const SizedBox(height: 24), const Icon(Icons.local_florist_outlined, size: 72, color: Color(0xFF713656)),
      const SizedBox(height: 20), const Text('Қуаныш осы жерден\nбасталады.', textAlign: TextAlign.center,
        style: TextStyle(fontSize: 30, fontWeight: FontWeight.w800)),
      const SizedBox(height: 30),
      if (register) ...[TextFormField(key: const Key('auth-name'), controller: name, validator: Validators.requiredText,
        decoration: const InputDecoration(labelText: 'Атыңыз')), const SizedBox(height: 16)],
      TextFormField(key: const Key('auth-email'), controller: email, keyboardType: TextInputType.emailAddress,
        autofillHints: const [AutofillHints.email], validator: Validators.email, decoration: const InputDecoration(labelText: 'Электрондық пошта')),
      const SizedBox(height: 16), TextFormField(key: const Key('auth-password'), controller: password, obscureText: hidden,
        validator: register ? Validators.password : (value) => (value ?? '').isEmpty ? 'Құпиясөзді енгізіңіз' : null,
        decoration: InputDecoration(labelText: 'Құпиясөз', suffixIcon: IconButton(tooltip: hidden ? 'Құпиясөзді көрсету' : 'Құпиясөзді жасыру',
          onPressed: () => setState(() => hidden = !hidden), icon: Icon(hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined)))),
      const SizedBox(height: 24), ElevatedButton(key: const Key('auth-submit'), onPressed: busy ? null : submit,
        child: Text(busy ? 'Күте тұрыңыз...' : register ? 'Аккаунт құру' : 'Кіру')),
      const SizedBox(height: 12), TextButton(onPressed: busy ? null : () => setState(() => register = !register),
        child: Text(register ? 'Аккаунтым бар — кіру' : 'Жаңа аккаунт құру')),
    ]))));
}

class ProductEditor extends StatefulWidget {
  const ProductEditor({super.key, required this.store, this.product});
  final ShopStore store;
  final Product? product;
  @override
  State<ProductEditor> createState() => _ProductEditorState();
}
class _ProductEditorState extends State<ProductEditor> {
  final form = GlobalKey<FormState>();
  late final TextEditingController name, description, price, stock, image;
  int? category;
  bool busy = false;
  @override
  void initState() {
    super.initState(); final p = widget.product;
    name = TextEditingController(text: p?.name ?? ''); description = TextEditingController(text: p?.description ?? '');
    price = TextEditingController(text: p == null ? '' : '${p.price}'); stock = TextEditingController(text: '${p?.stock ?? 20}');
    image = TextEditingController(text: p?.imageUrl ?? 'https://images.unsplash.com/photo-1561181286-d3fee7d55364?w=800&q=85');
    category = p?.categoryId ?? (widget.store.categories.isEmpty ? null : widget.store.categories.first.id);
  }
  @override
  void dispose() { for (final controller in [name, description, price, stock, image]) { controller.dispose(); } super.dispose(); }
  Future<void> save() async {
    if (busy) return;
    if (!form.currentState!.validate() || category == null) return;
    setState(() => busy = true);
    try {
      await widget.store.api.saveProduct({'name': name.text.trim(), 'description': description.text.trim(),
        'price': int.parse(price.text.trim()), 'stock': int.parse(stock.text.trim()), 'category_id': category,
        'image_url': image.text.trim()}, id: widget.product?.id);
      await widget.store.load();
      if (mounted) { notice(context, 'Тауар сақталды'); Navigator.pop(context); }
    } on ApiException catch (error) { if (mounted) notice(context, error.message); }
    finally { if (mounted) setState(() => busy = false); }
  }
  Future<void> remove() async {
    final accepted = await showDialog<bool>(context: context, builder: (ctx) => AlertDialog(
      title: const Text('Тауарды жою керек пе?'), content: Text('«${widget.product!.name}» каталогтан жойылады.'),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Болдырмау')),
        FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Жою'))]));
    if (accepted != true || !mounted) return;
    setState(() => busy = true);
    try {
      await widget.store.api.deleteProduct(widget.product!.id); await widget.store.load();
      if (mounted) { notice(context, 'Тауар жойылды'); Navigator.pop(context); }
    } on ApiException catch (error) { if (mounted) notice(context, error.message); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(widget.product == null ? 'Гүл қосу' : 'Тауарды өңдеу')),
    body: widget.store.user?.isAdmin != true ? const EmptyState(icon: Icons.lock_outline, title: 'Әкімші рұқсаты қажет') :
    Form(key: form, child: SingleChildScrollView(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      TextFormField(key: const Key('product-name'), controller: name, validator: Validators.requiredText, decoration: const InputDecoration(labelText: 'Атауы')),
      const SizedBox(height: 16), TextFormField(controller: description, minLines: 3, maxLines: 5,
        validator: (value) => Validators.requiredText(value, min: 5), decoration: const InputDecoration(labelText: 'Сипаттамасы')),
      const SizedBox(height: 16), TextFormField(key: const Key('product-price'), controller: price, keyboardType: TextInputType.number,
        validator: Validators.positivePrice, decoration: const InputDecoration(labelText: 'Бағасы, ₸')),
      const SizedBox(height: 16), TextFormField(controller: stock, keyboardType: TextInputType.number,
        validator: Validators.stock, decoration: const InputDecoration(labelText: 'Қоймадағы саны')),
      const SizedBox(height: 16), DropdownButtonFormField<int>(initialValue: category, decoration: const InputDecoration(labelText: 'Санат'),
        items: widget.store.categories.map((c) => DropdownMenuItem(value: c.id, child: Text(c.name))).toList(),
        onChanged: (value) => setState(() => category = value)),
      const SizedBox(height: 16), TextFormField(controller: image, validator: Validators.imageUrl, decoration: const InputDecoration(labelText: 'Сурет сілтемесі')),
      const SizedBox(height: 24), ElevatedButton(key: const Key('product-save'), onPressed: busy || widget.store.offline ? null : save,
        child: Text(busy ? 'Сақталуда...' : 'Сақтау')),
      if (widget.product != null) TextButton.icon(onPressed: busy || widget.store.offline ? null : remove,
        icon: const Icon(Icons.delete_outline), label: const Text('Тауарды жою')),
    ]))));
}

class BasketScreen extends StatelessWidget {
  const BasketScreen({super.key, required this.store, required this.login});
  final ShopStore store;
  final VoidCallback login;
  @override
  Widget build(BuildContext context) {
    if (store.cart.isEmpty) return const EmptyState(icon: Icons.shopping_bag_outlined, title: 'Себетіңіз бос', subtitle: 'Жақын адамыңызға ұнайтын гүл шоғын таңдаңыз.');
    return ListView(padding: const EdgeInsets.all(20), children: [
      const Text('Сіздің себетіңіз', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800)),
      const SizedBox(height: 16),
      ...store.cart.entries.map((entry) {
        final p = store.product(entry.key);
        if (p == null) return const SizedBox.shrink();
        return Card(child: Padding(padding: const EdgeInsets.all(12), child: Column(children: [
          Row(children: [ClipRRect(borderRadius: BorderRadius.circular(14), child: SizedBox(width: 76, height: 84, child: FlowerImage(url: p.imageUrl))),
            const SizedBox(width: 12), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(p.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17)), const SizedBox(height: 6), Text(tenge(p.price))])),
            IconButton(tooltip: 'Себеттен жою', onPressed: () => store.quantity(p, 0), icon: const Icon(Icons.close))]),
          Row(mainAxisAlignment: MainAxisAlignment.end, children: [
            IconButton(tooltip: 'Санын азайту', onPressed: () => store.quantity(p, entry.value - 1), icon: const Icon(Icons.remove_circle_outline)),
            Text('${entry.value}', style: const TextStyle(fontWeight: FontWeight.w700)),
            IconButton(tooltip: 'Санын көбейту', onPressed: entry.value >= p.stock || entry.value >= 20 ? null : () => store.quantity(p, entry.value + 1), icon: const Icon(Icons.add_circle_outline)),
          ]),
        ])));
      }),
      const SizedBox(height: 20), ListTile(contentPadding: EdgeInsets.zero, title: const Text('Тауарлар сомасы'), trailing: Text(tenge(store.subtotal), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 21))),
      const Text('Жеткізу құны мен промокод келесі қадамда есептеледі.'),
      const SizedBox(height: 20), ElevatedButton(onPressed: store.user == null ? login : () => Navigator.push(context,
        MaterialPageRoute<void>(builder: (_) => CheckoutScreen(store: store))), child: Text(store.user == null ? 'Кіріп, тапсырыс беру' : 'Тапсырысты рәсімдеу')),
    ]);
  }
}

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key, required this.store});
  final ShopStore store;
  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}
class _CheckoutScreenState extends State<CheckoutScreen> {
  final form = GlobalKey<FormState>();
  final name = TextEditingController(), phone = TextEditingController(), address = TextEditingController(), message = TextEditingController(), promo = TextEditingController();
  DateTime deliveryDate = DateTime.now().toUtc().add(const Duration(hours: 5));
  bool pickup = false, busy = false;
  @override
  void initState() { super.initState(); name.text = widget.store.user?.name ?? ''; }
  @override
  void dispose() { for (final c in [name, phone, address, message, promo]) { c.dispose(); } super.dispose(); }
  Future<void> submit() async {
    if (busy) return;
    if (!form.currentState!.validate()) return;
    setState(() => busy = true);
    try {
      final order = await widget.store.checkout({'recipient_name': name.text.trim(), 'phone': phone.text.trim(),
        'address': pickup ? '' : address.text.trim(), 'delivery_method': pickup ? 'pickup' : 'courier',
        'delivery_date': '${deliveryDate.year}-${deliveryDate.month.toString().padLeft(2, '0')}-${deliveryDate.day.toString().padLeft(2, '0')}',
        'card_message': message.text.trim(), 'promo_code': promo.text.trim().toUpperCase(), 'payment_method': 'on_delivery'});
      if (mounted) {
        await showDialog<void>(context: context, builder: (ctx) => AlertDialog(title: const Text('Тапсырыс қабылданды!'),
          content: Text('${order['number']}\nЖалпы сома: ${tenge(order['total'] as int)}\nКүйін профильден көре аласыз.'),
          actions: [FilledButton(onPressed: () => Navigator.pop(ctx), child: const Text('Түсінікті'))]));
        if (mounted) Navigator.pop(context);
      }
    } on ApiException catch (error) { if (mounted) notice(context, error.message); }
    finally { if (mounted) setState(() => busy = false); }
  }
  @override
  Widget build(BuildContext context) {
    final code = promo.text.trim().toUpperCase();
    final totals = CartTotals.calculate(widget.store.subtotal, pickup: pickup, promo: code == 'GUL10' ? code : '');
    return Scaffold(appBar: AppBar(title: const Text('Тапсырыс беру')), body: Form(key: form, child: SingleChildScrollView(padding: const EdgeInsets.all(20), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      TextFormField(controller: name, validator: Validators.requiredText, decoration: const InputDecoration(labelText: 'Алушының аты')),
      const SizedBox(height: 16), TextFormField(controller: phone, keyboardType: TextInputType.phone, validator: Validators.phone, decoration: const InputDecoration(labelText: 'Телефон')),
      const SizedBox(height: 16), SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Өзім алып кетемін'), value: pickup, onChanged: (v) => setState(() => pickup = v)),
      if (!pickup) TextFormField(controller: address, validator: (v) => Validators.requiredText(v, min: 5), decoration: const InputDecoration(labelText: 'Жеткізу мекенжайы')),
      const SizedBox(height: 16), OutlinedButton.icon(onPressed: () async {
        final now = DateTime.now().toUtc().add(const Duration(hours: 5));
        final date = await showDatePicker(context: context, initialDate: deliveryDate, firstDate: DateTime(now.year, now.month, now.day), lastDate: now.add(const Duration(days: 60)),
          helpText: 'Жеткізу күнін таңдаңыз', cancelText: 'Болдырмау', confirmText: 'Таңдау');
        if (date != null && mounted) setState(() => deliveryDate = date);
      }, icon: const Icon(Icons.calendar_month_outlined), label: Text('Жеткізу күні: ${deliveryDate.day}.${deliveryDate.month}.${deliveryDate.year}')),
      const SizedBox(height: 16), TextFormField(controller: message, maxLength: 500, maxLines: 3, decoration: const InputDecoration(labelText: 'Ашықхат мәтіні (міндетті емес)')),
      const SizedBox(height: 8), TextFormField(controller: promo, onChanged: (_) => setState(() {}),
        validator: (v) => (v ?? '').trim().isEmpty || v!.trim().toUpperCase() == 'GUL10' ? null : 'Промокод табылмады',
        decoration: const InputDecoration(labelText: 'Промокод', hintText: 'GUL10')),
      const SizedBox(height: 16), ListTile(title: const Text('Тауарлар'), trailing: Text(tenge(totals.subtotal))),
      ListTile(title: const Text('Жеңілдік'), trailing: Text('−${tenge(totals.discount)}')),
      ListTile(title: const Text('Жеткізу'), trailing: Text(totals.deliveryFee == 0 ? 'Тегін' : tenge(totals.deliveryFee))),
      ListTile(title: const Text('Жалпы', style: TextStyle(fontWeight: FontWeight.w800)), trailing: Text(tenge(totals.total), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 22))),
      const Text('Төлем: тапсырысты алған кезде. Карта деректері сұралмайды.'),
      const SizedBox(height: 20), ElevatedButton(onPressed: busy ? null : submit, child: Text(busy ? 'Жіберілуде...' : 'Тапсырысты растау')),
    ]))));
  }
}

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key, required this.store, required this.login});
  final ShopStore store;
  final VoidCallback login;
  @override
  Widget build(BuildContext context) {
    final user = store.user;
    if (user == null) return EmptyState(icon: Icons.person_outline, title: 'Жеке кабинет',
      subtitle: 'Тапсырыс беріп, оның күйін бақылау үшін кіріңіз.', action: login, actionText: 'Кіру немесе тіркелу');
    return ListView(padding: const EdgeInsets.all(24), children: [
      const CircleAvatar(radius: 42, child: Icon(Icons.person_outline, size: 44)), const SizedBox(height: 18),
      Text(user.name, textAlign: TextAlign.center, style: const TextStyle(fontSize: 27, fontWeight: FontWeight.w800)),
      const SizedBox(height: 6), Text(user.email, textAlign: TextAlign.center),
      if (user.isAdmin) const Center(child: Chip(label: Text('Әкімші'))), const SizedBox(height: 28),
      ListTile(leading: const Icon(Icons.receipt_long_outlined), title: const Text('Менің тапсырыстарым'), trailing: const Icon(Icons.chevron_right),
        onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => OrdersScreen(store: store)))),
      if (user.isAdmin) ListTile(leading: const Icon(Icons.add_circle_outline), title: const Text('Жаңа гүл қосу'), trailing: const Icon(Icons.chevron_right),
        onTap: () => Navigator.push(context, MaterialPageRoute<void>(builder: (_) => ProductEditor(store: store)))),
      ListTile(leading: const Icon(Icons.favorite_border), title: const Text('Таңдаулылар'), subtitle: Text('${store.favorites.length} гүл шоғы')),
      const SizedBox(height: 24), OutlinedButton.icon(onPressed: () async {
        try { await store.logout(); } on ApiException catch (_) { /* Local session is always cleared. */ }
        if (context.mounted) notice(context, 'Аккаунттан шықтыңыз');
      }, icon: const Icon(Icons.logout), label: const Text('Шығу')),
    ]);
  }
}

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key, required this.store});
  final ShopStore store;
  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}
class _OrdersScreenState extends State<OrdersScreen> {
  late Future<List<Map<String, dynamic>>> result;
  @override
  void initState() { super.initState(); result = widget.store.api.orders(); }
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: const Text('Менің тапсырыстарым'),
    actions: [IconButton(tooltip: 'Жаңарту', onPressed: () => setState(() => result = widget.store.api.orders()), icon: const Icon(Icons.refresh))]),
    body: FutureBuilder<List<Map<String, dynamic>>>(future: result, builder: (context, snapshot) {
      if (snapshot.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
      if (snapshot.hasError) return EmptyState(icon: Icons.cloud_off, title: '${snapshot.error}',
        action: () => setState(() => result = widget.store.api.orders()), actionText: 'Қайталау');
      if (snapshot.data!.isEmpty) return const EmptyState(icon: Icons.receipt_long_outlined, title: 'Әзірше тапсырыс жоқ');
      return ListView(padding: const EdgeInsets.all(20), children: snapshot.data!.map((order) => Card(child: Padding(
        padding: const EdgeInsets.all(18), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(order['number'] as String, style: const TextStyle(fontSize: 21, fontWeight: FontWeight.w800)),
          const SizedBox(height: 8), Chip(label: Text(orderStatus(order['status'] as String))),
          Text('Жеткізу: ${order['delivery_date']}'), const SizedBox(height: 8),
          Text(tenge(order['total'] as int), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 20)),
          const SizedBox(height: 8), ...((order['items'] as List).map((item) => Text('${item['product_name']} × ${item['quantity']}'))),
        ])))).toList());
    }));
}

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.title, this.subtitle, this.action, this.actionText});
  final IconData icon;
  final String title;
  final String? subtitle, actionText;
  final VoidCallback? action;
  @override
  Widget build(BuildContext context) => Center(child: Padding(padding: const EdgeInsets.all(28), child: Column(
    mainAxisSize: MainAxisSize.min, children: [Icon(icon, size: 66, color: const Color(0xFF9B748A)), const SizedBox(height: 18),
      Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w700)),
      if (subtitle != null) ...[const SizedBox(height: 10), Text(subtitle!, textAlign: TextAlign.center)],
      if (action != null) ...[const SizedBox(height: 20), ElevatedButton(onPressed: action, child: Text(actionText ?? 'Қайталау'))],
    ])));
}
