// File: lib/ui/widgets/realtime_logs_panel.dart
import 'dart:ui';
import 'package:flutter/material.dart';

class SystemLogEntry {
  final String timestamp;
  final String tag;
  final String message;
  final LogSeverity severity;

  const SystemLogEntry({
    required this.timestamp,
    required this.tag,
    required this.message,
    this.severity = LogSeverity.info,
  });
}

enum LogSeverity {
  info,
  success,
  warning,
  error,
  stream,
}

/// 📟 Real-Time Logs Panel Widget
/// High-contrast monospace terminal log viewer with animated pulse beacon,
/// glassmorphism background, category color-coding, and auto-scroll hooks.
class RealtimeLogsPanel extends StatefulWidget {
  final List<SystemLogEntry> logs;
  final ScrollController? scrollController;
  final double height;
  final VoidCallback? onClearLogs;

  const RealtimeLogsPanel({
    super.key,
    required this.logs,
    this.scrollController,
    this.height = 200.0,
    this.onClearLogs,
  });

  @override
  State<RealtimeLogsPanel> createState() => _RealtimeLogsPanelState();
}

class _RealtimeLogsPanelState extends State<RealtimeLogsPanel>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }

  Color _getSeverityColor(LogSeverity severity) {
    switch (severity) {
      case LogSeverity.info:
        return const Color(0xFF00E5FF); // Neon Cyan
      case LogSeverity.success:
        return const Color(0xFF00FF88); // Neon Green
      case LogSeverity.warning:
        return const Color(0xFFFF9D00); // Neon Orange
      case LogSeverity.error:
        return const Color(0xFFFF0055); // Neon Pink / Red
      case LogSeverity.stream:
        return const Color(0xFFBD00FF); // Neon Purple
    }
  }

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(16.0),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 24.0, sigmaY: 24.0),
        child: Container(
          padding: const EdgeInsets.all(16.0), // 8px grid (2 x 8px)
          decoration: BoxDecoration(
            color: const Color(0xFF050A0F).withOpacity(0.65),
            borderRadius: BorderRadius.circular(16.0),
            border: Border.all(
              color: const Color(0xFF00E5FF).withOpacity(0.3),
              width: 1.2,
            ),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF00E5FF).withOpacity(0.08),
                blurRadius: 24.0,
                spreadRadius: 1.0,
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              // Header with Animated Pulse Indicator
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: const Color(0xFF00E5FF).withOpacity(0.12),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: const Icon(
                          Icons.terminal,
                          color: Color(0xFF00E5FF),
                          size: 16,
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Text(
                        'SYSTEM LOGS',
                        style: TextStyle(
                          color: Color(0xFF00E5FF),
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.5,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  Row(
                    children: [
                      // Animated Pulse Dot
                      AnimatedBuilder(
                        animation: _pulseController,
                        builder: (context, _) {
                          return Container(
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(
                              color: const Color(0xFF00FF88),
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0xFF00FF88).withOpacity(
                                    0.4 + 0.6 * _pulseController.value,
                                  ),
                                  blurRadius: 6.0 + 4.0 * _pulseController.value,
                                  spreadRadius: 1.5,
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                      const SizedBox(width: 6),
                      const Text(
                        'LIVE STREAM',
                        style: TextStyle(
                          color: Color(0xFF00FF88),
                          fontSize: 9.5,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.0,
                          fontFamily: 'monospace',
                        ),
                      ),
                      if (widget.onClearLogs != null) ...[
                        const SizedBox(width: 8),
                        InkWell(
                          onTap: widget.onClearLogs,
                          borderRadius: BorderRadius.circular(4),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
                            child: Icon(
                              Icons.delete_sweep_outlined,
                              size: 14,
                              color: Colors.white.withOpacity(0.4),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12.0), // 8px grid

              // Log Stream View
              Container(
                height: widget.height,
                decoration: BoxDecoration(
                  color: Colors.black.withOpacity(0.3),
                  borderRadius: BorderRadius.circular(10.0),
                  border: Border.all(
                    color: Colors.white.withOpacity(0.06),
                    width: 0.8,
                  ),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 8.0),
                child: widget.logs.isEmpty
                    ? Center(
                        child: Text(
                          '> Awaiting neural telemetry...',
                          style: TextStyle(
                            color: Colors.white.withOpacity(0.3),
                            fontSize: 11,
                            fontFamily: 'monospace',
                          ),
                        ),
                      )
                    : ListView.builder(
                        controller: widget.scrollController,
                        physics: const ClampingScrollPhysics(),
                        itemCount: widget.logs.length,
                        itemBuilder: (context, index) {
                          final entry = widget.logs[index];
                          final color = _getSeverityColor(entry.severity);

                          return Padding(
                            padding: const EdgeInsets.only(bottom: 5.0),
                            child: RichText(
                              text: TextSpan(
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  fontFamily: 'monospace',
                                  height: 1.35,
                                ),
                                children: [
                                  TextSpan(
                                    text: '[${entry.timestamp}] ',
                                    style: TextStyle(
                                      color: Colors.white.withOpacity(0.4),
                                    ),
                                  ),
                                  TextSpan(
                                    text: '[${entry.tag}] ',
                                    style: TextStyle(
                                      color: color,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                  TextSpan(
                                    text: entry.message,
                                    style: TextStyle(
                                      color: color.withOpacity(0.9),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
