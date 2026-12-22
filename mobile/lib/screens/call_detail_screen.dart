import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/call.dart';
import '../providers/calls_provider.dart';

class CallDetailScreen extends ConsumerWidget {
  final String callId;
  const CallDetailScreen({super.key, required this.callId});

  /// Runs [action] and shows a message if it fails. Returns whether it worked.
  Future<bool> _try(BuildContext context, Future<void> Function() action) async {
    try {
      await action();
      return true;
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(e is CallException ? e.message : '문제가 생겼어요. 네트워크를 확인해 주세요.'),
        ));
      }
      return false;
    }
  }

  Future<void> _delete(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('이 통화를 삭제할까요?'),
        content: const Text('요약과 전체 내용이 모두 삭제되고 되돌릴 수 없어요.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('취소')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('삭제')),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;
    final navigator = Navigator.of(context);
    if (await _try(context, () => ref.read(callsProvider.notifier).delete(callId))) {
      navigator.pop();
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(callProvider(callId));
    final call = state.valueOrNull;

    return Scaffold(
      appBar: AppBar(
        title: Text(call?.displayTitle ?? '통화'),
        actions: [
          if (call?.status == 'done')
            IconButton(
              icon: const Icon(Icons.copy),
              tooltip: '요약 복사',
              onPressed: () async {
                final messenger = ScaffoldMessenger.of(context);
                await Clipboard.setData(ClipboardData(text: call!.toShareText()));
                messenger.showSnackBar(const SnackBar(content: Text('요약을 복사했어요.')));
              },
            ),
          IconButton(
            icon: const Icon(Icons.delete_outline),
            tooltip: '삭제',
            onPressed: () => _delete(context, ref),
          ),
        ],
      ),
      body: state.when(
        // Keep the content on screen while it is fetched again.
        skipLoadingOnReload: true,
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (_, __) => Center(
          child: TextButton(
            onPressed: () => ref.invalidate(callProvider(callId)),
            child: const Text('불러오지 못했어요. 다시 시도'),
          ),
        ),
        data: (call) => ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text(
              '${call.callDate}${call.durationSec == null ? '' : ' · ${_duration(call.durationSec!)}'}',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: 8),
            if (call.isProcessing) ...[
              const LinearProgressIndicator(),
              const SizedBox(height: 12),
              Text('${call.statusLabel}\n화면을 나가도 계속 처리돼요.'),
            ],
            if (call.isFailed) ...[
              Text(call.error ?? call.statusLabel,
                  style: TextStyle(color: Theme.of(context).colorScheme.error)),
              if (call.transcript.isNotEmpty)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    icon: const Icon(Icons.refresh),
                    label: const Text('다시 요약하기'),
                    onPressed: () =>
                        _try(context, () => ref.read(callsProvider.notifier).retry(callId)),
                  ),
                ),
            ],
            if (call.status == 'done') ..._summary(context, ref, call),
            if (call.transcript.isNotEmpty)
              ExpansionTile(
                tilePadding: EdgeInsets.zero,
                title: const Text('전체 내용'),
                children: [SelectableText(call.transcript)],
              ),
          ],
        ),
      ),
    );
  }

  List<Widget> _summary(BuildContext context, WidgetRef ref, Call call) {
    Widget heading(String text) => Padding(
          padding: const EdgeInsets.only(top: 24, bottom: 4),
          child: Text(text, style: Theme.of(context).textTheme.titleMedium),
        );
    Widget bullet(String text) => Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Text('• $text'),
        );

    return [
      SelectableText(call.summary, style: Theme.of(context).textTheme.bodyLarge),
      if (call.appointments.isNotEmpty) ...[
        heading('약속'),
        for (final a in call.appointments)
          ListTile(
            contentPadding: EdgeInsets.zero,
            leading: const Icon(Icons.event),
            title: Text('${a.when}  ${a.what}'),
            subtitle: a.quote.isEmpty ? null : Text('“${a.quote}”'),
          ),
      ],
      if (call.actionItems.isNotEmpty) ...[
        heading('할 일'),
        for (final (i, item) in call.actionItems.indexed)
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            value: item.done,
            title: Text(item.task),
            subtitle: Text(
                '${item.ownerLabel}${item.dueDate == null ? '' : ' · ${item.dueDate}까지'}'),
            onChanged: (done) async {
              await _try(context,
                  () => ref.read(callsProvider.notifier).setActionItemDone(callId, i, done!));
              if (context.mounted) ref.invalidate(callProvider(callId));
            },
          ),
      ],
      if (call.decisions.isNotEmpty) ...[
        heading('결정 사항'),
        for (final d in call.decisions) bullet(d),
      ],
      if (call.keyPoints.isNotEmpty) ...[
        heading('핵심 내용'),
        for (final k in call.keyPoints) bullet(k),
      ],
      const SizedBox(height: 16),
    ];
  }

  static String _duration(int seconds) =>
      seconds < 60 ? '$seconds초' : '${seconds ~/ 60}분 ${seconds % 60}초';
}
