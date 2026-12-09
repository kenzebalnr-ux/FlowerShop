import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:flowershop_mobile/api.dart';

void main() {
  test('REST каталог JSON моделіне айналады', () async {
    final api = FlowerShopApi(baseUrl: 'https://shop.example', client: MockClient((request) async {
      expect(request.method, 'GET'); expect(request.url.path, '/api/products');
      return http.Response(jsonEncode([{'id': 1, 'name': 'Гүл', 'description': 'Гүл шоғы', 'price': 10000,
        'category_id': 1, 'stock': 4, 'image_url': 'https://example.com/flower.jpg'}]), 200,
        headers: {'content-type': 'application/json; charset=utf-8'});
    }));
    final products = await api.products(); expect(products.single.price, 10000); api.close();
  });
  test('авторизация токені тек жадта және HTTP тақырыбында', () async {
    final api = FlowerShopApi(baseUrl: 'https://shop.example', client: MockClient((request) async {
      if (request.url.path.endsWith('/login')) {
        return http.Response(jsonEncode({'access_token': 'test-session', 'user': {
          'id': 1, 'name': 'Айдана', 'email': 'a@example.com', 'role': 'customer'}}), 200,
          headers: {'content-type': 'application/json; charset=utf-8'});
      }
      expect(request.headers['Authorization'], 'Bearer test-session');
      return http.Response('', 204);
    }));
    final user = await api.authenticate('a@example.com', 'Flower123');
    expect(user.isAdmin, isFalse); expect(api.token, 'test-session');
    await api.logout(); expect(api.token, isNull); api.close();
  });
  for (final status in [400, 401, 403, 404, 500]) {
    test('HTTP $status қолданушыға түсінікті қате береді', () async {
      final api = FlowerShopApi(baseUrl: 'https://shop.example', client: MockClient((_) async =>
        http.Response(jsonEncode({'detail': 'Сұрауды тексеріңіз'}), status,
          headers: {'content-type': 'application/json; charset=utf-8'})));
      await expectLater(api.request('GET', '/api/products'), throwsA(isA<ApiException>().having((e) => e.status, 'status', status)));
      api.close();
    });
  }
  test('желілік қате өңделеді', () async {
    final api = FlowerShopApi(baseUrl: 'https://shop.example', client: MockClient((_) async => throw http.ClientException('offline')));
    await expectLater(api.products(), throwsA(isA<ApiException>())); api.close();
  });
}
