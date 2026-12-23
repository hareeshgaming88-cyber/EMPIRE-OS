// File: lib/modules/development_creation/avionics_hud_module.dart
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../providers/telemetry_provider.dart';
import '../../ui/widgets/cyber_widgets.dart';

class AvionicsHudModule extends StatefulWidget {
  final bool isHud;

  const AvionicsHudModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<AvionicsHudModule> createState() => _AvionicsHudModuleState();
}

class _AvionicsHudModuleState extends State<AvionicsHudModule>
    with SingleTickerProviderStateMixin {
  late AnimationController _horizonController;

  @override
  void initState() {
    super.initState();
    _horizonController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 8),
    )..repeat();
  }

  @override
  void dispose() {
    _horizonController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final telemetryProvider = Provider.of<TelemetryProvider>(context);
    final t = telemetryProvider.telemetry;
    final isHud = widget.isHud;
    final primary =
        isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud
        ? CyberpunkTheme.neonCyan.withOpacity(0.32)
        : CyberpunkTheme.normalBorder;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.radar, color: primary, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "AVIONICS HUD // TACTICAL DISPLAY",
                      style: TextStyle(
                        color: primary,
                        fontSize: 13.5,
                        fontWeight: FontWeight.bold,
                        fontFamily: isHud ? 'monospace' : null,
                        letterSpacing: 1.0,
                      ),
                    ),
                    Text(
                      "Artificial horizon, vector lock & visual telemetry monitor",
                      style: TextStyle(
                        color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
              CyberBadge(
                label: "LOCK: ${t.lockTarget}",
                color: CyberpunkTheme.neonGreen,
              ),
            ],
          ),
          const SizedBox(height: 14),
          Expanded(
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(
                color: isHud ? Colors.black.withOpacity(0.55) : CyberpunkTheme.normalBg,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: borderColor.withOpacity(0.5)),
              ),
              child: AnimatedBuilder(
                animation: _horizonController,
                builder: (context, _) {
                  return CustomPaint(
                    painter: _AvionicsHorizonPainter(
                      progress: _horizonController.value,
                      primary: primary,
                      speed: t.speed,
                      altitude: t.altitude,
                    ),
                  );
                },
              ),
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 10,
            runSpacing: 8,
            children: [
              _statTile("AIRSPEED", "${t.speed.toStringAsFixed(0)} KT", primary, isHud),
              _statTile("ALTITUDE", "${t.altitude.toStringAsFixed(0)} FT", CyberpunkTheme.neonGreen, isHud),
              _statTile("G-LOAD", "${t.gLoad.toStringAsFixed(2)} G", CyberpunkTheme.neonAmber, isHud),
              _statTile("SHIELD", "${t.shield}%", CyberpunkTheme.neonCyan, isHud),
              _statTile("ETA", t.lockEta, CyberpunkTheme.neonPink, isHud),
            ],
          ),
        ],
      ),
    );
  }

  Widget _statTile(String label, String value, Color color, bool isHud) {
    return Container(
      width: 124,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withOpacity(0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: isHud ? Colors.white54 : CyberpunkTheme.normalTextSub,
              fontSize: 9,
              fontFamily: 'monospace',
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: TextStyle(
              color: color,
              fontSize: 13,
              fontWeight: FontWeight.bold,
              fontFamily: 'monospace',
            ),
          ),
        ],
      ),
    );
  }
}

class _AvionicsHorizonPainter extends CustomPainter {
  final double progress;
  final Color primary;
  final double speed;
  final double altitude;

  _AvionicsHorizonPainter({
    required this.progress,
    required this.primary,
    required this.speed,
    required this.altitude,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width / 2;
    final cy = size.height / 2;
    final roll = sin(progress * 2 * pi) * 0.08;
    final pitch = cos(progress * 2 * pi) * 10.0;

    final linePaint = Paint()
      ..color = primary.withOpacity(0.65)
      ..strokeWidth = 1.4
      ..style = PaintingStyle.stroke;

    canvas.save();
    canvas.translate(cx, cy + pitch);
    canvas.rotate(roll);

    // Horizon baseline
    canvas.drawLine(const Offset(-160, 0), const Offset(-38, 0), linePaint);
    canvas.drawLine(const Offset(38, 0), const Offset(160, 0), linePaint);

    // Pitch ladder ticks
    final ladderPaint = Paint()
      ..color = primary.withOpacity(0.32)
      ..strokeWidth = 1.0;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      final y = i * 24.0;
      canvas.drawLine(Offset(-58, y), Offset(-24, y), ladderPaint);
      canvas.drawLine(Offset(24, y), Offset(58, y), ladderPaint);
    }
    canvas.restore();

    // Center reticle
    final reticlePaint = Paint()
      ..color = CyberpunkTheme.neonGreen
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6;
    canvas.drawCircle(Offset(cx, cy), 14, reticlePaint);
    canvas.drawLine(Offset(cx - 26, cy), Offset(cx - 14, cy), reticlePaint);
    canvas.drawLine(Offset(cx + 14, cy), Offset(cx + 26, cy), reticlePaint);

    // Compass arc
    canvas.drawCircle(
      Offset(cx, cy),
      min(size.width, size.height) * 0.36,
      Paint()
        ..color = primary.withOpacity(0.16)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.0,
    );
  }

  @override
  bool shouldRepaint(covariant _AvionicsHorizonPainter oldDelegate) => true;
}
