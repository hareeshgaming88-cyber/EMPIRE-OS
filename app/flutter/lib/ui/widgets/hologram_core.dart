// File: lib/ui/widgets/hologram_core.dart
import 'dart:math' as math;
import 'package:flutter/material.dart';

/// 🧠 Holographic Core Animation for AI Brain
/// High-performance GPU CustomPainter rendering concentric glowing rings,
/// segmented orbital tracks, rotating coordinate reticles, and pulse waves.
class HologramCore extends StatefulWidget {
  final double size;
  final Color primaryColor;
  final Color secondaryColor;
  final Color accentColor;
  final String statusText;
  final VoidCallback? onTap;

  const HologramCore({
    super.key,
    this.size = 280.0,
    this.primaryColor = const Color(0xFF00E5FF),   // Neon Cyan
    this.secondaryColor = const Color(0xFFBD00FF), // Neon Purple
    this.accentColor = const Color(0xFFFF9D00),    // Neon Orange
    this.statusText = 'NEURAL CORE ACTIVE',
    this.onTap,
  });

  @override
  State<HologramCore> createState() => _HologramCoreState();
}

class _HologramCoreState extends State<HologramCore>
    with TickerProviderStateMixin {
  late AnimationController _rotationController;
  late AnimationController _pulseController;
  late AnimationController _waveController;

  @override
  void initState() {
    super.initState();

    // Smooth continuous orbital rotation (12s cycle)
    _rotationController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 12),
    )..repeat();

    // Ambient breathing pulse (2.4s cycle with cubic-bezier easeInOut)
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2400),
    )..repeat(reverse: true);

    // Fast particle / harmonic wave oscillation
    _waveController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1600),
    )..repeat();
  }

  @override
  void dispose() {
    _rotationController.dispose();
    _pulseController.dispose();
    _waveController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: widget.onTap,
      child: RepaintBoundary(
        child: SizedBox(
          width: widget.size,
          height: widget.size,
          child: AnimatedBuilder(
            animation: Listenable.merge([
              _rotationController,
              _pulseController,
              _waveController,
            ]),
            builder: (context, child) {
              return CustomPaint(
                size: Size(widget.size, widget.size),
                painter: _HologramCorePainter(
                  rotation: _rotationController.value * 2 * math.pi,
                  pulse: CurvedAnimation(
                    parent: _pulseController,
                    curve: Curves.easeInOutCubic,
                  ).value,
                  wave: _waveController.value,
                  primaryColor: widget.primaryColor,
                  secondaryColor: widget.secondaryColor,
                  accentColor: widget.accentColor,
                  statusText: widget.statusText,
                ),
              );
            },
          ),
        ),
      ),
    );
  }
}

class _HologramCorePainter extends CustomPainter {
  final double rotation;
  final double pulse;
  final double wave;
  final Color primaryColor;
  final Color secondaryColor;
  final Color accentColor;
  final String statusText;

  _HologramCorePainter({
    required this.rotation,
    required this.pulse,
    required this.wave,
    required this.primaryColor,
    required this.secondaryColor,
    required this.accentColor,
    required this.statusText,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final maxRadius = size.width / 2;

    // 1. Core Background Ambient Glow
    final glowRadius = maxRadius * (0.65 + 0.12 * pulse);
    final glowPaint = Paint()
      ..shader = RadialGradient(
        colors: [
          primaryColor.withOpacity(0.35 * (0.8 + 0.2 * pulse)),
          secondaryColor.withOpacity(0.18 * (0.8 + 0.2 * pulse)),
          Colors.transparent,
        ],
        stops: const [0.0, 0.55, 1.0],
      ).createShader(Rect.fromCircle(center: center, radius: glowRadius));
    canvas.drawCircle(center, glowRadius, glowPaint);

    // 2. Outermost Segmented Calibration Ring (Clockwise)
    _drawSegmentedRing(
      canvas,
      center,
      radius: maxRadius - 12,
      segments: 12,
      gapAngle: 0.12,
      angleOffset: rotation * 0.5,
      strokeWidth: 1.5,
      color: primaryColor.withOpacity(0.4),
    );

    // 3. Middle Counter-Rotating Track with Orange Highlights
    _drawSegmentedRing(
      canvas,
      center,
      radius: maxRadius - 28,
      segments: 6,
      gapAngle: 0.28,
      angleOffset: -rotation * 0.8,
      strokeWidth: 2.0,
      color: accentColor.withOpacity(0.7),
    );

    // 4. Dashed Optical Sensor Arcs
    _drawDashedArc(
      canvas,
      center,
      radius: maxRadius - 44,
      startAngle: rotation * 1.2,
      sweepAngle: math.pi * 0.75,
      dashCount: 16,
      color: secondaryColor.withOpacity(0.85),
      strokeWidth: 2.2,
    );
    _drawDashedArc(
      canvas,
      center,
      radius: maxRadius - 44,
      startAngle: rotation * 1.2 + math.pi,
      sweepAngle: math.pi * 0.75,
      dashCount: 16,
      color: primaryColor.withOpacity(0.85),
      strokeWidth: 2.2,
    );

    // 5. Holographic Target Reticles (Crosshairs & Brackets)
    _drawHologramReticles(canvas, center, maxRadius - 20, rotation * 0.3);

    // 6. Orbital Satellite Nodes (Glowing energy blips)
    _drawOrbitalNodes(canvas, center, maxRadius - 28, -rotation * 0.8);
    _drawOrbitalNodes(canvas, center, maxRadius - 58, rotation * 1.4);

    // 7. Inner Plasma Core Sphere
    final innerCoreRadius = 36.0 + 4.0 * pulse;
    final innerCorePaint = Paint()
      ..shader = RadialGradient(
        colors: [
          primaryColor,
          secondaryColor.withOpacity(0.8),
          const Color(0xFF050A0F),
        ],
        stops: const [0.1, 0.6, 1.0],
      ).createShader(Rect.fromCircle(center: center, radius: innerCoreRadius));
    canvas.drawCircle(center, innerCoreRadius, innerCorePaint);

    // Inner Core Border Ring
    final innerBorderPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0
      ..color = primaryColor.withOpacity(0.9);
    canvas.drawCircle(center, innerCoreRadius, innerBorderPaint);

    // Core Icon / Holographic Symbol
    _drawCoreGlyph(canvas, center, innerCoreRadius);
  }

  void _drawSegmentedRing(
    Canvas canvas,
    Offset center, {
    required double radius,
    required int segments,
    required double gapAngle,
    required double angleOffset,
    required double strokeWidth,
    required Color color,
  }) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round
      ..color = color;

    final segmentAngle = (2 * math.pi) / segments;
    final sweep = segmentAngle - gapAngle;

    for (int i = 0; i < segments; i++) {
      final start = angleOffset + (i * segmentAngle);
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        start,
        sweep,
        false,
        paint,
      );
    }
  }

  void _drawDashedArc(
    Canvas canvas,
    Offset center, {
    required double radius,
    required double startAngle,
    required double sweepAngle,
    required int dashCount,
    required Color color,
    required double strokeWidth,
  }) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round
      ..color = color;

    final dashLength = sweepAngle / (dashCount * 2);
    for (int i = 0; i < dashCount; i++) {
      final start = startAngle + (i * 2 * dashLength);
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        start,
        dashLength,
        false,
        paint,
      );
    }
  }

  void _drawHologramReticles(
    Canvas canvas,
    Offset center,
    double radius,
    double angle,
  ) {
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..color = primaryColor.withOpacity(0.35);

    // 4 cardinal corner brackets
    for (int i = 0; i < 4; i++) {
      final a = angle + (i * math.pi / 2);
      final p1 = Offset(center.dx + radius * math.cos(a), center.dy + radius * math.sin(a));
      final p2 = Offset(center.dx + (radius - 8) * math.cos(a), center.dy + (radius - 8) * math.sin(a));
      canvas.drawLine(p1, p2, paint);
    }
  }

  void _drawOrbitalNodes(Canvas canvas, Offset center, double radius, double angle) {
    const nodeCount = 3;
    for (int i = 0; i < nodeCount; i++) {
      final a = angle + (i * 2 * math.pi / nodeCount);
      final nodePos = Offset(center.dx + radius * math.cos(a), center.dy + radius * math.sin(a));

      // Glow halo
      final haloPaint = Paint()
        ..color = (i == 0 ? accentColor : primaryColor).withOpacity(0.4)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4);
      canvas.drawCircle(nodePos, 5, haloPaint);

      // Bright node center
      final dotPaint = Paint()..color = (i == 0 ? accentColor : Colors.white);
      canvas.drawCircle(nodePos, 2.5, dotPaint);
    }
  }

  void _drawCoreGlyph(Canvas canvas, Offset center, double radius) {
    final glyphPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0
      ..strokeCap = StrokeCap.round
      ..color = Colors.white;

    // Futuristic diamond node
    final path = Path();
    final d = radius * 0.45;
    path.moveTo(center.dx, center.dy - d);
    path.lineTo(center.dx + d, center.dy);
    path.lineTo(center.dx, center.dy + d);
    path.lineTo(center.dx - d, center.dy);
    path.close();
    canvas.drawPath(path, glyphPaint);

    final innerDot = Paint()..color = accentColor;
    canvas.drawCircle(center, 3.5, innerDot);
  }

  @override
  bool shouldRepaint(covariant _HologramCorePainter oldDelegate) {
    return oldDelegate.rotation != rotation ||
        oldDelegate.pulse != pulse ||
        oldDelegate.wave != wave;
  }
}
