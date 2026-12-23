// File: lib/ui/widgets/radar_sweep_gauge.dart
import 'dart:math' as math;
import 'package:flutter/material.dart';

// 🎨 Sci-Fi HUD Command Center Color Palette
const Color kDeepNavy = Color(0xFF050810);
const Color kNeonCyan = Color(0xFF00F0FF);
const Color kAccentAmber = Color(0xFFFF9D00);

/// High-performance GPU CustomPainter Radar Sweep Gauge
/// Optimized for low-RAM mobile devices with continuous SweepGradient rotation
/// and Amber blip glow highlights.
class RadarSweepGauge extends StatefulWidget {
  final double size;
  const RadarSweepGauge({super.key, this.size = 160.0});

  @override
  State<RadarSweepGauge> createState() => _RadarSweepGaugeState();
}

class _RadarSweepGaugeState extends State<RadarSweepGauge> with SingleTickerProviderStateMixin {
  late AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      duration: const Duration(seconds: 4),
      vsync: this,
    )..repeat(); // Continuous smooth rotation
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, child) {
          return CustomPaint(
            painter: _RadarPainter(rotation: _controller.value * 2 * math.pi),
          );
        },
      ),
    );
  }
}

class _RadarPainter extends CustomPainter {
  final double rotation;

  _RadarPainter({required this.rotation});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2;

    // 1. Draw Base Circle (Dark Background)
    final bgPaint = Paint()
      ..color = kDeepNavy.withOpacity(0.8)
      ..style = PaintingStyle.fill;
    canvas.drawCircle(center, radius, bgPaint);

    // 2. Draw Grid Rings (Amber)
    final gridPaint = Paint()
      ..color = kAccentAmber.withOpacity(0.3)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;
    
    canvas.drawCircle(center, radius * 0.33, gridPaint);
    canvas.drawCircle(center, radius * 0.66, gridPaint);
    canvas.drawCircle(center, radius - 2, gridPaint);

    // 3. Draw Crosshairs (Amber)
    canvas.drawLine(Offset(center.dx, center.dy - radius), Offset(center.dx, center.dy + radius), gridPaint);
    canvas.drawLine(Offset(center.dx - radius, center.dy), Offset(center.dx + radius, center.dy), gridPaint);

    // 4. Draw The Sweep (Cyan Gradient)
    final sweepPaint = Paint()
      ..shader = SweepGradient(
        startAngle: rotation - 1.5, // Tail of the sweep
        endAngle: rotation,         // Leading edge
        colors: [
          kNeonCyan.withOpacity(0.0),
          kNeonCyan.withOpacity(0.1),
          kNeonCyan.withOpacity(0.6),
          kNeonCyan, // Bright leading edge
        ],
        stops: const [0.0, 0.7, 0.9, 1.0],
      ).createShader(Rect.fromCircle(center: center, radius: radius))
      ..style = PaintingStyle.fill;

    canvas.drawCircle(center, radius, sweepPaint);

    // 5. Draw a "Target Blip" (Amber Dot)
    final blipPaint = Paint()
      ..color = kAccentAmber
      ..style = PaintingStyle.fill;
    
    // Static blip position for demo (can be dynamic later)
    final blipOffset = Offset(center.dx + radius * 0.5, center.dy - radius * 0.4);
    canvas.drawCircle(blipOffset, 4.0, blipPaint);
    
    // Blip glow
    final blipGlowPaint = Paint()
      ..color = kAccentAmber.withOpacity(0.4)
      ..style = PaintingStyle.fill
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6);
    canvas.drawCircle(blipOffset, 8.0, blipGlowPaint);
  }

  @override
  bool shouldRepaint(covariant _RadarPainter oldDelegate) {
    return oldDelegate.rotation != rotation;
  }
}
