import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/call.dart';
import '../providers/calls_provider.dart';
import 'call_detail_screen.dart';

class CallsTab extends ConsumerWidget {
  const CallsTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return ref.watch(callsProvider).when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Text('통화 목록을 불러오지 못했어요.'),
                TextButton(
                  onPressed: () => ref.invalidate(callsProvider),
                  child: const Text('다시 시도'),
                ),
              ],
            ),
          ),
          data: (calls) => calls.isEmpty
              ? const Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.phone_in_talk_outlined, size: 64, color: Colors.grey),
                      SizedBox(height: 16),
                      Text(
                        '아직 정리한 통화가 없어요.\n통화 녹음 파일을 올려 보세요.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.grey),
                      ),
                    ],
                  ),
                )
              : RefreshIndicator(
                  onRefresh: () => ref.read(callsProvider.notifier).load(),
                  child: ListView.builder(
                    // Leaves room for the floating button under the last row.
                    padding: const EdgeInsets.only(top: 8, bottom: 88),
                    itemCount: calls.length,
                    itemBuilder: (_, i) => _CallTile(call: calls[i]),
                  ),
                ),
        );
  }
}

class _CallTile extends StatelessWidget {
  final Call call;
  const _CallTile({required this.call});

  @override
  Widget build(BuildContext context) {
    final openTasks = call.actionItems.where((a) => a.owner != 'other' && !a.done).length;
    final detail = call.isProcessing || call.isFailed ? call.statusLabel : call.summary;

    return Card(
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: ListTile(
        leading: CircleAvatar(
          child: call.isProcessing
              ? const SizedBox.square(
                  dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
              : Icon(call.isFailed ? Icons.error_outline : Icons.phone_in_talk_outlined),
        ),
        title: Text(call.displayTitle, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Text(
          '${call.callDate}${openTasks > 0 ? ' · 남은 할 일 $openTasks개' : ''}\n$detail',
          maxLines: 3,
          overflow: TextOverflow.ellipsis,
        ),
        onTap: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => CallDetailScreen(callId: call.id)),
        ),
      ),
    );
  }
}
