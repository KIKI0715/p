import 'dart:async';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';
import '../core/api_client.dart';
import '../models/call.dart';
import 'auth_provider.dart';

class CallException implements Exception {
  final String message;
  const CallException(this.message);
  @override
  String toString() => message;
}

void _expect(http.Response response, int status) {
  if (response.statusCode == status) return;
  String? message;
  try {
    message = ApiClient.parseJson(response)['error'] as String?;
  } on FormatException {
    // Not our JSON, for example a proxy's error page.
  }
  throw CallException(message ?? '요청에 실패했어요. (${response.statusCode})');
}

class CallsNotifier extends StateNotifier<AsyncValue<List<Call>>> {
  static const _pollInterval = Duration(seconds: 3);
  Timer? _poll;

  CallsNotifier() : super(const AsyncValue.loading()) {
    load();
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final response = await ApiClient.get('/calls');
      _expect(response, 200);
      final calls = ApiClient.parseJsonList(response)
          .map((e) => Call.fromJson(e as Map<String, dynamic>))
          .toList();
      if (mounted) state = AsyncValue.data(calls);
    } catch (e, st) {
      // Keep showing the list if only a refresh failed.
      if (mounted && !state.hasValue) state = AsyncValue.error(e, st);
    }
    _schedulePoll();
  }

  /// Refreshes only while the server is still working on something.
  void _schedulePoll() {
    _poll?.cancel();
    if (!mounted) return;
    if (state.valueOrNull?.any((c) => c.isProcessing) ?? false) {
      _poll = Timer(_pollInterval, load);
    }
  }

  Future<void> upload({required String filePath, required DateTime callDate, String title = ''}) async {
    final response = await ApiClient.upload(
      '/calls',
      fileField: 'audio',
      filePath: filePath,
      fields: {'callDate': DateFormat('yyyy-MM-dd').format(callDate), 'title': title},
    );
    _expect(response, 202);
    await load();
  }

  Future<void> retry(String id) async {
    _expect(await ApiClient.post('/calls/$id/retry', {}), 202);
    await load();
  }

  Future<void> delete(String id) async {
    _expect(await ApiClient.delete('/calls/$id'), 200);
    await load();
  }

  Future<void> setActionItemDone(String id, int index, bool done) async {
    _expect(await ApiClient.patch('/calls/$id/action-items/$index', {'done': done}), 200);
    await load();
  }
}

final callsProvider = StateNotifierProvider<CallsNotifier, AsyncValue<List<Call>>>((ref) {
  // Start over when the account changes, so one user never sees another's calls.
  ref.watch(authProvider.select((auth) => auth.user?.id));
  return CallsNotifier();
});

/// The full call with its transcript. Fetched again whenever its status changes.
final callProvider = FutureProvider.autoDispose.family<Call, String>((ref, id) async {
  ref.watch(callsProvider.select(
    (calls) => calls.valueOrNull?.where((c) => c.id == id).firstOrNull?.status,
  ));
  final response = await ApiClient.get('/calls/$id');
  _expect(response, 200);
  return Call.fromJson(ApiClient.parseJson(response));
});
