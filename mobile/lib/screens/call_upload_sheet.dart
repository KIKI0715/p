import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../models/call.dart';
import '../providers/calls_provider.dart';

Future<void> showCallUploadSheet(BuildContext context) async {
  // FileType.audio opens the music library on iOS, where call recordings never are.
  final picked = await FilePicker.pickFiles();
  final file = picked?.files.single;
  if (file?.path == null || !context.mounted) return;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (_) => CallUploadSheet(filePath: file!.path!, fileName: file.name),
  );
}

class CallUploadSheet extends ConsumerStatefulWidget {
  final String filePath;
  final String fileName;

  const CallUploadSheet({super.key, required this.filePath, required this.fileName});

  @override
  ConsumerState<CallUploadSheet> createState() => _CallUploadSheetState();
}

class _CallUploadSheetState extends ConsumerState<CallUploadSheet> {
  final _title = TextEditingController();
  late DateTime _callDate = callDateFromFileName(widget.fileName) ?? DateTime.now();
  bool _uploading = false;
  String? _error;

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final date = await showDatePicker(
      context: context,
      initialDate: _callDate,
      firstDate: DateTime(2000),
      lastDate: DateTime.now(),
    );
    if (date != null && mounted) setState(() => _callDate = date);
  }

  Future<void> _upload() async {
    setState(() {
      _uploading = true;
      _error = null;
    });
    try {
      await ref.read(callsProvider.notifier).upload(
            filePath: widget.filePath,
            callDate: _callDate,
            title: _title.text.trim(),
          );
      if (mounted) Navigator.pop(context);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _uploading = false;
        _error = e is CallException ? e.message : '업로드하지 못했어요. 네트워크를 확인해 주세요.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(24, 24, 24, 24 + MediaQuery.viewInsetsOf(context).bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(widget.fileName, style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 16),
            TextField(
              controller: _title,
              enabled: !_uploading,
              decoration: const InputDecoration(
                labelText: '제목 (선택)',
                hintText: '비워 두면 내용을 보고 지어 드려요',
              ),
            ),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.event),
              title: Text('통화한 날: ${DateFormat('yyyy-MM-dd').format(_callDate)}'),
              subtitle: const Text("'내일', '다음 주' 같은 말을 이 날짜 기준으로 계산해요"),
              onTap: _uploading ? null : _pickDate,
            ),
            const SizedBox(height: 8),
            Text(
              '녹음은 글로 옮기고 요약하기 위해 OpenAI로 전송되고, 처리가 끝나면 서버에서 삭제돼요.',
              style: Theme.of(context).textTheme.bodySmall,
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
              ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _uploading ? null : _upload,
              child: Text(_uploading ? '올리는 중…' : '올리고 요약하기'),
            ),
          ],
        ),
      ),
    );
  }
}
