// File: lib/ui/widgets/circular_metric_card.dart
import 'dart:math' as math;
import 'dart:ui';
import 'package:flutter/material.dart';

/// 📊 Modular Neon Circular Metric Card
/// Displays CPU, RAM, Network, and Battery with custom radial progress indicators,
/// smooth cubic-bezier transitions, glassmorphic backdrop, and 8px grid compliance.
class CircularMetricCard extends StatelessWidget {
  final String title;
  final String value;
  final double progress; // 0.0 to 1.0
  final IconData icon;
  final Color neonColor;
  final Color secondaryGlow;
  final VoidCallback? onTap;

  const CircularMetricCard({
    super.key,
    required this.title,
    required this.value,
    required this.progress,
    required this.icon,
    this.neonColor = const Color(0xFF00E5FF),
    this.secondaryGlow = const Color(0xFFBD00FF),
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(16.0),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 24.0, sigmaY: 24.0),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap: onTap,
            borderRadius: BorderRadius.circular(16.0),
            splashColor: neonColor.withOpacity(0.2),
            highlightColor: neonColor.withOpacity(0.08),
            child: Container(
              padding: const EdgeInsets.all(16.0), // 8px grid (2 x 8px)
              decoration: BoxDecoration(
                color: const Color(0xFF050A0F).withOpacity(0.65),
                borderRadius: BorderRadius.circular(16.0),
                border: Border.all(
                  color: neonColor.withOpacity(0.35),
                  width: 1.2,
                ),
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    Colors.white.withOpacity(0.06),
                    const Color(0xFF050A0F).withOpacity(0.85),
                    neonColor.withOpacity(0.04),
                  ],
                  stops: const [0.0, 0.65, 1.0],
                ),
                boxShadow: [
                  BoxShadow(
                    color: neonColor.withOpacity(0.12),
                    blurRadius: 20.0,
                    spreadRadius: 1.0,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  // Header: Icon + Metric Label
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Icon(icon, color: neonColor, size: 18),
                      Text(
                        title.toUpperCase(),
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.7),
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 1.2,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16.0), // 8px grid (2 x 8px)

                  // Circular Neon Progress Indicator
                  SizedBox(
                    width: 76.0,
                    height: 76.0,
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        CustomPaint(
                          size: const Size(76.0, 76.0),
                          painter: _NeonRadialGaugePainter(
                            progress: progress.clamp(0.0, 1.0),
                            neonColor: neonColor,
                            secondaryGlow: secondaryGlow,
                          ),
                        ),
                        // Value Display inside the circle
                        Text(
                          value,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            letterSpacing: 0.5,
                            fontFamily: 'monospace',
                            shadows: [
                              Shadow(
                                color: neonColor.withOpacity(0.8),
                                blurRadius: 8.0,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12.0),

                  // Bottom mini status bar
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        width: 5,
                        height: 5,
                        decoration: BoxDecoration(
                          color: neonColor,
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: neonColor,
                              blurRadius: 4,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        'OPTIMAL',
                        style: TextStyle(
                          color: neonColor,
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.0,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NeonRadialGaugePainter extends CustomPainter {
  final double progress;
  final Color neonColor;
  final Color secondaryGlow;

  _NeonRadialGaugePainter({
    required this.progress,
    required this.neonColor,
    required this.secondaryGlow,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width / 2) - 6;

    // 1. Inactive Track
    final trackPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5.0
      ..color = Colors.white.withOpacity(0.08);
    canvas.drawCircle(center, radius, trackPaint);

    // 2. Active Arc with Sweep Gradient & Glow
    if (progress > 0.01) {
      final sweepAngle = 2 * math.pi * progress;
      const startAngle = -math.pi / 2;

      // Glow Shadow Layer
      final glowPaint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 8.0
        ..strokeCap = StrokeCap.round
        ..color = neonColor.withOpacity(0.4)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6);
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        startAngle,
        sweepAngle,
        false,
        glowPaint,
      );

      // Foreground Crisp Neon Arc
      final activePaint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 5.0
        ..strokeCap = StrokeCap.round
        ..shader = SweepGradient(
          startAngle: 0.0,
          endAngle: math.pi * 2,
          colors: [
            secondaryGlow,
            neonColor,
            neonColor,
          ],
          transform: const GradientRotation(startAngle),
        ).createShader(Rect.fromCircle(center: center, radius: radius));

      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        startAngle,
        sweepAngle,
        false,
        activePaint,
      );

      // Leading Blip dot
      final leadAngle = startAngle + sweepAngle;
      final leadOffset = Offset(
        center.dx + radius * math.cos(leadAngle),
        center.dy + radius * math.sin(leadAngle),
      );

      final leadPaint = Paint()..color = Colors.white;
      canvas.drawCircle(leadOffset, 3.2, leadPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _NeonRadialGaugePainter oldDelegate) {
    return oldDelegate.progress != progress || oldDelegate.neonColor != neonColor;
  }
}
