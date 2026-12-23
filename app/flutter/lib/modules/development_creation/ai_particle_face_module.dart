// File: lib/modules/development_creation/ai_particle_face_module.dart
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../providers/os_state_provider.dart';
import '../../ui/widgets/cyber_widgets.dart';

/// Reactive voice-interaction particle core module.
/// Note: Intentionally self-contained (does not import widgets/neural_matrix_visualizer.dart
/// because that file depends on missing models/event_bus_models.dart).
class AiParticleFaceModule extends StatefulWidget {
  final bool isHud;

  const AiParticleFaceModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<AiParticleFaceModule> createState() => _AiParticleFaceModuleState();
}

class _AiParticleFaceModuleState extends State<AiParticleFaceModule>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  String _stateLabel = "IDLE";

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 6),
    )..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final os = Provider.of<OSStateProvider>(context);
    final isHud = widget.isHud;
    final activeState = os.isVoiceListening ? "LISTENING" : _stateLabel;
    final accent = activeState == "LISTENING"
        ? CyberpunkTheme.neonPink
        : activeState == "THINKING"
            ? CyberpunkTheme.neonAmber
            : activeState == "SPEAKING"
                ? CyberpunkTheme.neonGreen
                : (isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary);
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud
        ? accent.withOpacity(0.35)
        : CyberpunkTheme.normalBorder;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        children: [
          Row(
            children: [
              Icon(Icons.blur_circular, color: accent, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "AI PARTICLE FACE // VOICE CORE",
                      style: TextStyle(
                        color: accent,
                        fontSize: 13.5,
                        fontWeight: FontWeight.bold,
                        fontFamily: isHud ? 'monospace' : null,
                        letterSpacing: 1.0,
                      ),
                    ),
                    Text(
                      "Multimodal acoustic avatar & reactive particle matrix",
                      style: TextStyle(
                        color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
              CyberBadge(label: activeState, color: accent),
            ],
          ),
          const SizedBox(height: 12),
          Expanded(
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(
                color: isHud ? Colors.black.withOpacity(0.55) : CyberpunkTheme.normalBg,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: accent.withOpacity(0.28)),
              ),
              child: AnimatedBuilder(
                animation: _controller,
                builder: (context, _) {
                  return CustomPaint(
                    painter: _ParticleFacePainter(
                      progress: _controller.value,
                      color: accent,
                      energy: activeState == "LISTENING"
                          ? 1.5
                          : activeState == "SPEAKING"
                              ? 1.35
                              : activeState == "THINKING"
                                  ? 1.15
                                  : 0.85,
                    ),
                  );
                },
              ),
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            alignment: WrapAlignment.center,
            children: [
              CyberButton(
                label: os.isVoiceListening ? "STOP MIC" : "VOICE INPUT",
                icon: os.isVoiceListening ? Icons.stop : Icons.mic,
                color: os.isVoiceListening ? CyberpunkTheme.neonPink : accent,
                isSmall: true,
                onPressed: () => os.toggleVoiceListening(),
              ),
              ...["IDLE", "THINKING", "SPEAKING"].map((mode) {
                final isSelected = !os.isVoiceListening && _stateLabel == mode;
                return CyberButton(
                  label: mode,
                  isPrimary: isSelected,
                  isSmall: true,
                  color: mode == "THINKING"
                      ? CyberpunkTheme.neonAmber
                      : mode == "SPEAKING"
                          ? CyberpunkTheme.neonGreen
                          : accent,
                  onPressed: () => setState(() => _stateLabel = mode),
                );
              }),
            ],
          ),
        ],
      ),
    );
  }
}

class _ParticleFacePainter extends CustomPainter {
  final double progress;
  final Color color;
  final double energy;

  _ParticleFacePainter({
    required this.progress,
    required this.color,
    required this.energy,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width / 2;
    final cy = size.height / 2;
    final baseR = min(size.width, size.height) * 0.28;
    final t = progress * 2 * pi;

    final haloPaint = Paint()
      ..shader = RadialGradient(
        colors: [color.withOpacity(0.28), color.withOpacity(0.05), Colors.transparent],
      ).createShader(Rect.fromCircle(center: Offset(cx, cy), radius: baseR * 1.65));
    canvas.drawCircle(Offset(cx, cy), baseR * 1.65, haloPaint);

    final ringPaint = Paint()
      ..color = color.withOpacity(0.32)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;
    canvas.drawCircle(Offset(cx, cy), baseR * (1.0 + 0.04 * sin(t * 2)), ringPaint);
    canvas.drawCircle(Offset(cx, cy), baseR * 1.24, ringPaint);

    const int count = 72;
    final dotPaint = Paint()..style = PaintingStyle.fill;
    for (int i = 0; i < count; i++) {
      final angle = (i / count) * 2 * pi + t * (i.isEven ? 0.5 : -0.35);
      final ring = i % 3 == 0 ? 0.68 : (i % 3 == 1 ? 0.96 : 1.18);
      final wave = sin(angle * 4 + t * 2.0) * 10.0 * energy;
      final r = baseR * ring + wave;
      final x = cx + cos(angle) * r;
      final y = cy + sin(angle) * r;
      final alpha = (0.35 + 0.55 * ((sin(t * 2 + i) + 1) / 2)).clamp(0.15, 0.95);
      dotPaint.color = color.withOpacity(alpha);
      canvas.drawCircle(Offset(x, y), i % 4 == 0 ? 3.0 : 1.9, dotPaint);
    }

    final corePaint = Paint()..color = color.withOpacity(0.88);
    canvas.drawCircle(Offset(cx, cy), 10 + 3 * sin(t * 3) * energy, corePaint);
  }

  @override
  bool shouldRepaint(covariant _ParticleFacePainter oldDelegate) => true;
}
