class Product {
  const Product({required this.id, required this.name, required this.description,
    required this.price, required this.categoryId, required this.imageUrl,
    required this.stock, this.oldPrice, this.badge = '', this.occasion = ''});
  final int id, price, categoryId, stock;
  final int? oldPrice;
  final String name, description, imageUrl, badge, occasion;

  factory Product.fromJson(Map<String, dynamic> json) => Product(
    id: json['id'] as int, name: json['name'] as String,
    description: json['description'] as String, price: json['price'] as int,
    categoryId: json['category_id'] as int, imageUrl: json['image_url'] as String,
    stock: json['stock'] as int, oldPrice: json['old_price'] as int?,
    badge: json['badge'] as String? ?? '', occasion: json['occasion'] as String? ?? '');

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'description': description,
    'price': price, 'category_id': categoryId, 'image_url': imageUrl, 'stock': stock,
    'old_price': oldPrice, 'badge': badge, 'occasion': occasion};
}

class Category {
  const Category(this.id, this.name);
  final int id;
  final String name;
  factory Category.fromJson(Map<String, dynamic> json) => Category(json['id'] as int, json['name'] as String);
  Map<String, dynamic> toJson() => {'id': id, 'name': name};
}

class ShopUser {
  const ShopUser({required this.id, required this.name, required this.email, required this.role});
  final int id;
  final String name, email, role;
  bool get isAdmin => role == 'admin';
  factory ShopUser.fromJson(Map<String, dynamic> json) => ShopUser(id: json['id'] as int,
    name: json['name'] as String, email: json['email'] as String, role: json['role'] as String);
}

class CartTotals {
  const CartTotals(this.subtotal, this.discount, this.deliveryFee);
  final int subtotal, discount, deliveryFee;
  int get total => subtotal - discount + deliveryFee;
  factory CartTotals.calculate(int subtotal, {bool pickup = false, String promo = ''}) {
    if (subtotal < 0) throw ArgumentError('Сома теріс болмауы қажет');
    if (promo.isNotEmpty && promo.toUpperCase() != 'GUL10') {
      throw ArgumentError('Промокод табылмады');
    }
    final discount = promo.toUpperCase() == 'GUL10' ? subtotal ~/ 10 : 0;
    final delivery = pickup || subtotal - discount >= 25000 || subtotal == 0 ? 0 : 1500;
    return CartTotals(subtotal, discount, delivery);
  }
}

class Validators {
  static String? requiredText(String? value, {int min = 2}) =>
    (value ?? '').trim().length < min ? 'Кемінде $min таңба енгізіңіз' : null;
  static String? email(String? value) => RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
    .hasMatch((value ?? '').trim()) ? null : 'Электрондық пошта дұрыс емес';
  static String? password(String? value) {
    final text = value ?? '';
    if (text.length < 8 || !RegExp(r'[A-Za-zА-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІі]').hasMatch(text) ||
        !RegExp(r'\d').hasMatch(text)) return '8 таңба, кемінде бір әріп пен сан қажет';
    return null;
  }
  static String? positivePrice(String? value) {
    final price = int.tryParse((value ?? '').trim());
    return price == null || price <= 0 || price > 10000000 ? 'Баға 1–10 000 000 ₸ аралығында болуы қажет' : null;
  }
  static String? stock(String? value) {
    final amount = int.tryParse((value ?? '').trim());
    return amount == null || amount < 0 || amount > 100000 ? 'Саны 0–100 000 аралығында болуы қажет' : null;
  }
  static String? phone(String? value) => RegExp(r'^\d{10,15}$')
    .hasMatch((value ?? '').replaceAll(RegExp(r'[\s()+-]'), '')) ? null : 'Телефон нөмірін дұрыс енгізіңіз';
  static String? imageUrl(String? value) {
    final uri = Uri.tryParse((value ?? '').trim());
    return uri != null && uri.scheme == 'https' && uri.host.isNotEmpty ? null : 'HTTPS сурет сілтемесін енгізіңіз';
  }
}

String tenge(int value) => '${value.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]} ')} ₸';

String orderStatus(String status) => const {'new': 'Жаңа', 'confirmed': 'Расталды',
  'preparing': 'Дайындалуда', 'delivering': 'Жеткізілуде', 'completed': 'Аяқталды',
  'cancelled': 'Бас тартылды'}[status] ?? status;
