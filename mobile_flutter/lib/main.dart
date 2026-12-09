import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api.dart';
import 'screens.dart';
import 'store.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final preferences = await SharedPreferences.getInstance();
  runApp(FlowerShopApp(store: ShopStore(api: FlowerShopApi(), preferences: preferences)));
}

class FlowerShopApp extends StatelessWidget {
  const FlowerShopApp({super.key, required this.store, this.loadOnStart = true});
  final ShopStore store;
  final bool loadOnStart;
  @override
  Widget build(BuildContext context) => MaterialApp(
    debugShowCheckedModeBanner: false,
    title: 'FlowerShop · Гүлдер әлемі',
    locale: const Locale('kk'),
    supportedLocales: const [Locale('kk')],
    localizationsDelegates: const [GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate, GlobalCupertinoLocalizations.delegate],
    theme: ThemeData(useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF713656),
        primary: const Color(0xFF713656), surface: const Color(0xFFFFFAFC)),
      scaffoldBackgroundColor: const Color(0xFFFFFAFC),
      appBarTheme: const AppBarTheme(backgroundColor: Color(0xFFFFFAFC), centerTitle: false),
      inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: const BorderSide(color: Color(0xFFE8DCE3)))),
      elevatedButtonTheme: ElevatedButtonThemeData(style: ElevatedButton.styleFrom(
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 17),
        backgroundColor: const Color(0xFF713656), foregroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)))),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating)),
    home: ShopShell(store: store, loadOnStart: loadOnStart));
}
