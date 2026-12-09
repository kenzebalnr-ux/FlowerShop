import 'dart:convert';
import 'dart:math';
import 'package:flutter/foundation.dart' show ChangeNotifier;
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';
import 'models.dart';

class ShopStore extends ChangeNotifier {
  ShopStore({required this.api, required this.preferences}) { _restore(); }
  final FlowerShopApi api;
  final SharedPreferences preferences;
  List<Product> products = [];
  List<Category> categories = [];
  ShopUser? user;
  final Map<int, int> cart = {};
  final Set<int> favorites = {};
  bool loading = false, offline = false;
  String? error;

  void _restore() {
    try {
      final saved = jsonDecode(preferences.getString('flowershop.cart') ?? '{}') as Map;
      for (final entry in saved.entries) {
        final id = int.tryParse(entry.key.toString());
        final qty = entry.value;
        if (id != null && qty is int && qty > 0 && qty <= 20) cart[id] = qty;
      }
      favorites.addAll((preferences.getStringList('flowershop.favorites') ?? [])
        .map(int.tryParse).whereType<int>());
    } on FormatException { cart.clear(); }
    on TypeError { cart.clear(); favorites.clear(); }
  }

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final loadedProducts = await api.products();
      final loadedCategories = await api.categories();
      products = loadedProducts;
      categories = loadedCategories;
      offline = false;
      await preferences.setString('flowershop.catalog', jsonEncode(products.map((p) => p.toJson()).toList()));
      await preferences.setString('flowershop.categories', jsonEncode(categories.map((c) => c.toJson()).toList()));
      cart.removeWhere((id, _) => !products.any((p) => p.id == id && p.stock > 0));
      for (final id in cart.keys.toList()) {
        cart[id] = min(cart[id]!, min(product(id)!.stock, 20));
      }
      await _saveCart();
    } on ApiException catch (exception) {
      error = exception.message;
      offline = true;
      try {
        products = ((jsonDecode(preferences.getString('flowershop.catalog') ?? '[]')) as List)
          .map((p) => Product.fromJson(Map<String, dynamic>.from(p as Map))).toList();
        categories = ((jsonDecode(preferences.getString('flowershop.categories') ?? '[]')) as List)
          .map((c) => Category.fromJson(Map<String, dynamic>.from(c as Map))).toList();
      } on FormatException { products = []; categories = []; }
      on TypeError { products = []; categories = []; }
    } finally { loading = false; notifyListeners(); }
  }

  Product? product(int id) {
    for (final item in products) { if (item.id == id) return item; }
    return null;
  }
  int get cartCount => cart.values.fold(0, (sum, qty) => sum + qty);
  int get subtotal => cart.entries.fold(0, (sum, line) => sum + (product(line.key)?.price ?? 0) * line.value);

  Future<void> quantity(Product product, int amount) async {
    if (amount <= 0) { cart.remove(product.id); }
    else { cart[product.id] = min(amount, min(product.stock, 20)); }
    if (cart[product.id] == 0) cart.remove(product.id);
    notifyListeners();
    await _saveCart();
  }
  Future<void> add(Product product) => quantity(product, (cart[product.id] ?? 0) + 1);
  Future<void> favorite(Product product) async {
    if (!favorites.add(product.id)) favorites.remove(product.id);
    notifyListeners();
    await preferences.setStringList('flowershop.favorites', favorites.map((id) => '$id').toList());
  }
  Future<void> _saveCart() async {
    await preferences.setString('flowershop.cart', jsonEncode(cart.map((id, qty) => MapEntry('$id', qty))));
  }

  Future<void> authenticate(String email, String password, {String? name}) async {
    user = await api.authenticate(email, password, name: name);
    notifyListeners();
  }
  Future<void> logout() async {
    try { await api.logout(); }
    finally { user = null; notifyListeners(); }
  }
  Future<Map<String, dynamic>> checkout(Map<String, dynamic> details) async {
    if (user == null) throw const ApiException('Тапсырыс беру үшін жүйеге кіріңіз.');
    if (offline) throw const ApiException('Тапсырыс үшін интернет байланысы қажет. Каталогты жаңартыңыз.');
    if (cart.isEmpty) throw const ApiException('Себет бос.');
    final result = await api.order({...details,
      'items': cart.entries.map((line) => {'product_id': line.key, 'quantity': line.value}).toList()});
    cart.clear();
    await _saveCart();
    await load();
    return result;
  }
  @override
  void dispose() { api.close(); super.dispose(); }
}
