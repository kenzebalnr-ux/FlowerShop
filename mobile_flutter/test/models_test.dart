import 'package:flutter_test/flutter_test.dart';
import 'package:flowershop_mobile/models.dart';

void main() {
  group('Енгізу валидациясы', () {
    test('электрондық пошта дұрыс және қате пішімдері', () {
      expect(Validators.email('aidana@example.com'), isNull);
      expect(Validators.email('wrong-email'), isNotNull);
      expect(Validators.email(''), isNotNull);
    });
    test('құпиясөз әріп пен санды және 8 таңбаны талап етеді', () {
      expect(Validators.password('Flower123!'), isNull);
      expect(Validators.password('12345678'), isNotNull);
      expect(Validators.password('floweronly'), isNotNull);
      expect(Validators.password('Ab1'), isNotNull);
    });
    test('атаудың бос және шекаралық мәндері', () {
      expect(Validators.requiredText('  '), isNotNull);
      expect(Validators.requiredText('А'), isNotNull);
      expect(Validators.requiredText('Гүл'), isNull);
    });
    test('баға оң бүтін сан болуы қажет', () {
      expect(Validators.positivePrice('18000'), isNull);
      expect(Validators.positivePrice('0'), isNotNull);
      expect(Validators.positivePrice('-100'), isNotNull);
      expect(Validators.positivePrice('12.5'), isNotNull);
      expect(Validators.positivePrice('10000001'), isNotNull);
    });
    test('қойма саны теріс болмауы қажет', () {
      expect(Validators.stock('0'), isNull);
      expect(Validators.stock('-1'), isNotNull);
      expect(Validators.stock('x'), isNotNull);
    });
    test('телефон тек 10–15 саннан тұрады', () {
      expect(Validators.phone('+7 (701) 123-45-67'), isNull);
      expect(Validators.phone('123'), isNotNull);
      expect(Validators.phone('abcdefghijk'), isNotNull);
    });
    test('сурет URL тек HTTPS қабылдайды', () {
      expect(Validators.imageUrl('https://images.example.com/flower.jpg'), isNull);
      expect(Validators.imageUrl('javascript:alert(1)'), isNotNull);
      expect(Validators.imageUrl('http://example.com/a.jpg'), isNotNull);
    });
  });
  group('Тапсырыс сомасы', () {
    test('GUL10 жеңілдігі және ақылы жеткізу', () {
      final total = CartTotals.calculate(18900, promo: 'GUL10');
      expect(total.discount, 1890); expect(total.deliveryFee, 1500); expect(total.total, 18510);
    });
    test('тегін жеткізу шекарасы жеңілдіктен кейін есептеледі', () {
      expect(CartTotals.calculate(25000).deliveryFee, 0);
      expect(CartTotals.calculate(24999).deliveryFee, 1500);
      expect(CartTotals.calculate(25000, promo: 'GUL10').deliveryFee, 1500);
    });
    test('алып кету тегін және сома бүтін теңгемен есептеледі', () {
      final total = CartTotals.calculate(19999, pickup: true, promo: 'gul10');
      expect(total.total, 18000); expect(total.deliveryFee, 0);
    });
    test('теріс баға және жалған промокод қабылданбайды', () {
      expect(() => CartTotals.calculate(-1), throwsArgumentError);
      expect(() => CartTotals.calculate(10000, promo: 'FREE'), throwsArgumentError);
    });
  });
  test('Product JSON round trip деректерді сақтайды', () {
    const original = Product(id: 1, name: 'Нәзік сезім', description: 'Раушандар', price: 18900,
      categoryId: 1, imageUrl: 'https://example.com/a.jpg', stock: 10, oldPrice: 21900);
    final restored = Product.fromJson(original.toJson());
    expect(restored.name, original.name); expect(restored.price, 18900); expect(restored.stock, 10);
  });
}
