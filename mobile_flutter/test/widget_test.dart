import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flowershop_mobile/api.dart';
import 'package:flowershop_mobile/main.dart';
import 'package:flowershop_mobile/models.dart';
import 'package:flowershop_mobile/screens.dart';
import 'package:flowershop_mobile/store.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));
  Future<ShopStore> createStore() async => ShopStore(api: FlowerShopApi(baseUrl: 'https://example.com',
    client: MockClient((_) async => http.Response('[]', 200))), preferences: await SharedPreferences.getInstance());

  testWidgets('негізгі навигация төрт бөлімді ашады', (tester) async {
    final state = await createStore();
    await tester.pumpWidget(FlowerShopApp(store: state, loadOnStart: false));
    expect(find.byType(NavigationBar), findsOneWidget);
    expect(find.text('Гүлмен сезім\nсыйлаңыз.'), findsOneWidget);
    await tester.tap(find.text('Каталог').last); await tester.pumpAndSettle();
    expect(find.byKey(const Key('catalog-search')), findsOneWidget);
    await tester.tap(find.text('Себет').last); await tester.pumpAndSettle();
    expect(find.text('Себетіңіз бос'), findsOneWidget);
    await tester.tap(find.text('Профиль').last); await tester.pumpAndSettle();
    expect(find.text('Кіру немесе тіркелу'), findsOneWidget);
    await tester.pumpWidget(const SizedBox()); state.dispose();
  });
  testWidgets('кіру формасы бос деректерді қабылдамайды', (tester) async {
    final state = await createStore();
    await tester.pumpWidget(MaterialApp(home: LoginScreen(store: state)));
    await tester.ensureVisible(find.byKey(const Key('auth-submit')));
    await tester.tap(find.byKey(const Key('auth-submit'))); await tester.pumpAndSettle();
    expect(find.text('Электрондық пошта дұрыс емес'), findsOneWidget);
    expect(find.text('Құпиясөзді енгізіңіз'), findsOneWidget);
    await tester.pumpWidget(const SizedBox()); state.dispose();
  });
  testWidgets('клиент әкімші формасын қолдана алмайды', (tester) async {
    final state = await createStore();
    state.user = const ShopUser(id: 1, name: 'Тест', email: 't@example.com', role: 'customer');
    await tester.pumpWidget(MaterialApp(home: ProductEditor(store: state)));
    expect(find.text('Әкімші рұқсаты қажет'), findsOneWidget);
    expect(find.byKey(const Key('product-save')), findsNothing);
    await tester.pumpWidget(const SizedBox()); state.dispose();
  });
  testWidgets('әкімші формасы атау және баға қатесін көрсетеді', (tester) async {
    final state = await createStore();
    state.user = const ShopUser(id: 1, name: 'Әкімші', email: 'a@example.com', role: 'admin');
    state.categories = [const Category(1, 'Раушандар')];
    await tester.pumpWidget(MaterialApp(home: ProductEditor(store: state)));
    await tester.ensureVisible(find.byKey(const Key('product-save')));
    await tester.tap(find.byKey(const Key('product-save'))); await tester.pumpAndSettle();
    expect(find.text('Кемінде 2 таңба енгізіңіз'), findsOneWidget);
    expect(find.text('Баға 1–10 000 000 ₸ аралығында болуы қажет'), findsOneWidget);
    await tester.pumpWidget(const SizedBox()); state.dispose();
  });
}
