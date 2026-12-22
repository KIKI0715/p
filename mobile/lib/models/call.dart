class ActionItem {
  final String task;
  final String owner; // me | other | unknown
  final String? dueDate;
  final bool done;

  const ActionItem({required this.task, required this.owner, this.dueDate, required this.done});

  factory ActionItem.fromJson(Map<String, dynamic> json) => ActionItem(
        task: json['task'] as String,
        owner: json['owner'] as String? ?? 'unknown',
        dueDate: json['dueDate'] as String?,
        done: json['done'] as bool? ?? false,
      );

  String get ownerLabel => switch (owner) {
        'me' => '나',
        'other' => '상대방',
        _ => '담당 불명확',
      };
}

class Appointment {
  final String what;
  final String? date;
  final String? time;
  final String quote;

  const Appointment({required this.what, this.date, this.time, required this.quote});

  factory Appointment.fromJson(Map<String, dynamic> json) => Appointment(
        what: json['what'] as String,
        date: json['date'] as String?,
        time: json['time'] as String?,
        quote: json['quote'] as String? ?? '',
      );

  String get when => date == null && time == null ? '날짜 미정' : '${date ?? ''} ${time ?? ''}'.trim();
}

class Call {
  final String id;
  final String title;
  final String callDate;
  final String status; // transcribing | summarizing | done | failed
  final String? error;
  final int? durationSec;
  final String transcript; // empty in list responses
  final String summary;
  final List<String> keyPoints;
  final List<String> decisions;
  final List<ActionItem> actionItems;
  final List<Appointment> appointments;

  const Call({
    required this.id,
    required this.title,
    required this.callDate,
    required this.status,
    this.error,
    this.durationSec,
    this.transcript = '',
    this.summary = '',
    this.keyPoints = const [],
    this.decisions = const [],
    this.actionItems = const [],
    this.appointments = const [],
  });

  factory Call.fromJson(Map<String, dynamic> json) {
    List<T> list<T>(String key, T Function(Map<String, dynamic>) parse) =>
        (json[key] as List<dynamic>? ?? []).map((e) => parse(e as Map<String, dynamic>)).toList();

    return Call(
      id: json['_id'] as String,
      title: json['title'] as String? ?? '',
      callDate: json['callDate'] as String,
      status: json['status'] as String,
      error: json['error'] as String?,
      durationSec: json['durationSec'] as int?,
      transcript: json['transcript'] as String? ?? '',
      summary: json['summary'] as String? ?? '',
      keyPoints: (json['keyPoints'] as List<dynamic>?)?.cast<String>() ?? [],
      decisions: (json['decisions'] as List<dynamic>?)?.cast<String>() ?? [],
      actionItems: list('actionItems', ActionItem.fromJson),
      appointments: list('appointments', Appointment.fromJson),
    );
  }

  bool get isProcessing => status == 'transcribing' || status == 'summarizing';
  bool get isFailed => status == 'failed';

  String get displayTitle => title.isNotEmpty ? title : '$callDate 통화';

  String get statusLabel => switch (status) {
        'transcribing' => '음성을 글로 옮기는 중…',
        'summarizing' => '요약하는 중…',
        'failed' => '처리 실패',
        _ => '완료',
      };

  /// Plain text for pasting into a message or a note.
  String toShareText() {
    String section(String title, Iterable<String> lines) =>
        lines.isEmpty ? '' : '\n[$title]\n${lines.map((l) => '- $l').join('\n')}\n';

    return '$displayTitle ($callDate)\n\n$summary\n'
            '${section('약속', appointments.map((a) => '${a.when} ${a.what}'))}'
            '${section('할 일', actionItems.map((a) => '${a.task} (${a.ownerLabel}${a.dueDate == null ? '' : ', ${a.dueDate}까지'})'))}'
            '${section('결정 사항', decisions)}'
            '${section('핵심 내용', keyPoints)}'
        .trim();
  }
}

/// Finds the call date in names phones give recordings, such as
/// `통화 녹음 홍길동_261222_153000.m4a` or `20261222-153000.m4a`.
DateTime? callDateFromFileName(String name) {
  final match = RegExp(r'(?<!\d)(?:20)?(\d{2})(\d{2})(\d{2})[_\-]\d{4,6}(?!\d)').firstMatch(name);
  if (match == null) return null;
  final year = 2000 + int.parse(match.group(1)!);
  final month = int.parse(match.group(2)!);
  final day = int.parse(match.group(3)!);
  final date = DateTime(year, month, day);
  // DateTime rolls over invalid values such as month 13.
  final valid = date.month == month && date.day == day && !date.isAfter(DateTime.now());
  return valid ? date : null;
}
