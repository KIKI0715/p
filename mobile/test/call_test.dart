import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ai_blog_mobile/models/call.dart';
import 'package:ai_blog_mobile/providers/calls_provider.dart';
import 'package:ai_blog_mobile/screens/call_detail_screen.dart';
import 'package:ai_blog_mobile/screens/call_upload_sheet.dart';

final doneCall = Call.fromJson({
  '_id': 'c1',
  'title': '납품 일정 조율',
  'callDate': '2026-12-22',
  'status': 'done',
  'durationSec': 125,
  'transcript': '다음 주 화요일 세 시에 뵙죠.',
  'summary': '납품 일정을 조율했다.',
  'keyPoints': ['수량 300개'],
  'decisions': <String>[],
  'actionItems': [
    {'task': '견적서 발송', 'owner': 'me', 'dueDate': '2026-12-24', 'done': false},
  ],
  'appointments': [
    {'what': '미팅', 'date': '2026-12-29', 'time': '15:00', 'quote': '다음 주 화요일 세 시에 뵙죠'},
  ],
});

class _StubCalls extends CallsNotifier {
  @override
  Future<void> load() async => state = const AsyncValue.data([]);
}

Widget detail(Call call) => ProviderScope(
      overrides: [
        callsProvider.overrideWith((ref) => _StubCalls()),
        callProvider.overrideWith((ref, id) async => call),
      ],
      child: const MaterialApp(home: CallDetailScreen(callId: 'c1')),
    );

void main() {
  test('reads the call date from recording file names', () {
    expect(callDateFromFileName('통화 녹음 홍길동_261201_153000.m4a'), DateTime(2026, 12, 1));
    expect(callDateFromFileName('20251203-153000.m4a'), DateTime(2025, 12, 3));
    expect(callDateFromFileName('01012345678_251203_1530.amr'), DateTime(2025, 12, 3));
    expect(callDateFromFileName('통화_251341_153000.m4a'), isNull);
    expect(callDateFromFileName('홍길동.m4a'), isNull);
  });

  testWidgets('shows a finished call and copies it as text', (tester) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform,
        (call) async {
      if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String;
      return null;
    });
    await tester.pumpWidget(detail(doneCall));
    await tester.pumpAndSettle();

    expect(find.text('2026-12-29 15:00  미팅'), findsOneWidget);
    expect(find.text('나 · 2026-12-24까지'), findsOneWidget);
    expect(find.text('2026-12-22 · 2분 5초'), findsOneWidget);
    expect(find.text('결정 사항'), findsNothing);

    await tester.tap(find.byIcon(Icons.copy));
    await tester.pump();
    expect(copied, contains('- 견적서 발송 (나, 2026-12-24까지)'));
    expect(copied, isNot(contains('[결정 사항]')));
  });

  testWidgets('offers a retry only when the transcript was kept', (tester) async {
    Call failed(String transcript) => Call(
        id: 'c1', title: '', callDate: '2026-12-22', status: 'failed', error: '실패했어요', transcript: transcript);

    await tester.pumpWidget(detail(failed('내용')));
    await tester.pumpAndSettle();
    expect(find.text('다시 요약하기'), findsOneWidget);

    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(detail(failed('')));
    await tester.pumpAndSettle();
    expect(find.text('실패했어요'), findsOneWidget);
    expect(find.text('다시 요약하기'), findsNothing);
  });

  testWidgets('upload sheet fills in the date from the file name', (tester) async {
    await tester.pumpWidget(ProviderScope(
      overrides: [callsProvider.overrideWith((ref) => _StubCalls())],
      child: const MaterialApp(
        home: Scaffold(
          body: CallUploadSheet(filePath: '/x.m4a', fileName: '통화 녹음 홍길동_261201_153000.m4a'),
        ),
      ),
    ));
    expect(find.text('통화한 날: 2026-12-01'), findsOneWidget);
  });
}
