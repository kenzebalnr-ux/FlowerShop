import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flowershop_mobile/api.dart';
import 'package:flowershop_mobile/models.dart';
import 'package:flowershop_mobile/store.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const product = Product(id: 1, name: 'Гүл', description: 'Гүл шоғы', price: 10000,
    categoryId: 1, imageUrl: 'https://example.com/flower.jpg', stock: 3);
  setUp(() => SharedPreferences.setMockInitialValues({}));
  Future<ShopStore> store() async => ShopStore(api: FlowerShopApi(baseUrl: 'https://example.com',
    client: MockClient((_) async => http.Response('[]', 200))), preferences: await SharedPreferences.getInstance());
  test('себет қойма санынан аспайды және қайта ашқанда сақталады', () async {
    final first = await store(); first.products = [product];
    await first.quantity(product, 100);
    expect(first.cart[1], 3); expect(first.subtotal, 30000);
    final restored = await store(); expect(restored.cart[1], 3);
    await first.quantity(product, 0); expect(first.cartCount, 0);
    first.dispose(); restored.dispose();
  });
  test('таңдаулылар сақталып, қайта басқанда жойылады', () async {
    final first = await store(); await first.favorite(product);
    final restored = await store(); expect(restored.favorites, contains(1));
    await first.favorite(product); expect(first.favorites, isEmpty);
    first.dispose(); restored.dispose();
  });
  test('бос себет және авторизациясыз тапсырыс жіберілмейді', () async {
    final state = await store(); await expectLater(state.checkout({}), throwsA(isA<ApiException>()));
    state.user = const ShopUser(id: 1, name: 'Тест', email: 't@example.com', role: 'customer');
    await expectLater(state.checkout({}), throwsA(isA<ApiException>())); state.dispose();
  });
  test('құпиясөз бен токен SharedPreferences-ке жазылмайды', () async {
    final state = await store(); await state.add(product);
    expect(state.preferences.getKeys().every((key) => !key.contains('token') && !key.contains('password')), isTrue);
    state.dispose();
  });
}
