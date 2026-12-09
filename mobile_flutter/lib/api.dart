import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:http/http.dart' as http;
import 'models.dart';

class ApiException implements Exception {
  const ApiException(this.message, {this.status});
  final String message;
  final int? status;
  @override
  String toString() => message;
}

class FlowerShopApi {
  FlowerShopApi({String? baseUrl, http.Client? client})
      : baseUrl = (baseUrl ?? defaultBaseUrl()).replaceFirst(RegExp(r'/$'), ''),
        client = client ?? http.Client();
  final String baseUrl;
  final http.Client client;
  String? token;

  static String defaultBaseUrl() {
    const configured = String.fromEnvironment('API_BASE_URL');
    if (configured.isNotEmpty) return configured;
    if (kIsWeb && Uri.base.hasScheme) return Uri.base.origin;
    return 'http://10.0.2.2:8000';
  }

  Future<dynamic> request(String method, String path, {Map<String, dynamic>? body}) async {
    try {
      final outgoing = http.Request(method, Uri.parse('$baseUrl$path'));
      outgoing.headers['Content-Type'] = 'application/json';
      if (token != null) outgoing.headers['Authorization'] = 'Bearer $token';
      if (body != null) outgoing.body = jsonEncode(body);
      final response = await http.Response.fromStream(await client.send(outgoing)
        .timeout(const Duration(seconds: 12))).timeout(const Duration(seconds: 12));
      dynamic data;
      if (response.body.isNotEmpty) {
        try { data = jsonDecode(utf8.decode(response.bodyBytes)); }
        on FormatException { throw const ApiException('Сервер жауабы дұрыс форматта емес.'); }
      }
      if (response.statusCode >= 400) {
        final detail = data is Map ? data['detail'] : null;
        throw ApiException(detail is String ? detail : 'Сұрау орындалмады. Қайталап көріңіз.', status: response.statusCode);
      }
      return data;
    } on TimeoutException { throw const ApiException('Сервер жауап бермеді. Байланысты тексеріп, қайталаңыз.'); }
    on http.ClientException { throw const ApiException('Сервермен байланыс жоқ. Интернетті тексеріңіз.'); }
  }

  Future<List<Product>> products() async => ((await request('GET', '/api/products?limit=200')) as List)
    .map((item) => Product.fromJson(Map<String, dynamic>.from(item as Map))).toList();
  Future<List<Category>> categories() async => ((await request('GET', '/api/categories')) as List)
    .map((item) => Category.fromJson(Map<String, dynamic>.from(item as Map))).toList();
  Future<ShopUser> authenticate(String email, String password, {String? name}) async {
    final data = await request('POST', name == null ? '/api/auth/login' : '/api/auth/register',
      body: {'email': email.trim(), 'password': password, if (name != null) 'name': name.trim()}) as Map;
    token = data['access_token'] as String;
    return ShopUser.fromJson(Map<String, dynamic>.from(data['user'] as Map));
  }
  Future<void> logout() async {
    try { if (token != null) await request('POST', '/api/auth/logout'); }
    finally { token = null; }
  }
  Future<void> saveProduct(Map<String, dynamic> data, {int? id}) async {
    await request(id == null ? 'POST' : 'PATCH', id == null ? '/api/products' : '/api/products/$id', body: data);
  }
  Future<void> deleteProduct(int id) async { await request('DELETE', '/api/products/$id'); }
  Future<List<Map<String, dynamic>>> orders() async => ((await request('GET', '/api/orders')) as List)
    .map((item) => Map<String, dynamic>.from(item as Map)).toList();
  Future<Map<String, dynamic>> order(Map<String, dynamic> data) async =>
    Map<String, dynamic>.from(await request('POST', '/api/orders', body: data) as Map);
  void close() => client.close();
}
