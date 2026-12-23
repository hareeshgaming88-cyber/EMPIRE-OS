// File: lib/modules/development_creation/game_canvas_engine_module.dart
import 'dart:math';
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class CanvasParticle {
  double x;
  double y;
  double vx;
  double vy;
  double radius;
  Color color;

  CanvasParticle({
    required this.x,
    required this.y,
    required this.vx,
    required this.vy,
    required this.radius,
    required this.color,
  });
}

class GameCanvasEngineModule extends StatefulWidget {
  final bool isHud;

  const GameCanvasEngineModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<GameCanvasEngineModule> createState() => _GameCanvasEngineModuleState();
}

class _GameCanvasEngineModuleState extends State<GameCanvasEngineModule>
    with SingleTickerProviderStateMixin {
  late AnimationController _engineController;
  final List<CanvasParticle> _particles = [];
  double _speedMultiplier = 1.0;
  bool _gravityEnabled = false;

  @override
  void initState() {
    super.initState();
    _initParticles();
    _engineController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 1),
    )..addListener(_tickPhysics)..repeat();
  }

  void _initParticles() {
    final rand = Random();
    final colors = [
      CyberpunkTheme.neonCyan,
      CyberpunkTheme.neonPink,
      CyberpunkTheme.neonGreen,
      CyberpunkTheme.neonAmber,
    ];

    for (int i = 0; i < 48; i++) {
      _particles.add(
        CanvasParticle(
          x: rand.nextDouble() * 500 + 40,
          y: rand.nextDouble() * 260 + 20,
          vx: (rand.nextDouble() * 2 - 1) * 2.2,
          vy: (rand.nextDouble() * 2 - 1) * 2.2,
          radius: rand.nextDouble() * 3 + 2,
          color: colors[i % colors.length],
        ),
      );
    }
  }

  void _tickPhysics() {
    for (var p in _particles) {
      if (_gravityEnabled) {
        p.vy += 0.08 * _speedMultiplier;
      }
      p.x += p.vx * _speedMultiplier;
      p.y += p.vy * _speedMultiplier;

      // Bounce on boundaries
      if (p.x < 10) {
        p.x = 10;
        p.vx = -p.vx;
      } else if (p.x > 580) {
        p.x = 580;
        p.vx = -p.vx;
      }

      if (p.y < 10) {
        p.y = 10;
        p.vy = -p.vy;
      } else if (p.y > 320) {
        p.y = 320;
        p.vy = -p.vy * (_gravityEnabled ? 0.85 : 1.0);
      }
    }
  }

  @override
  void dispose() {
    _engineController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isHud = widget.isHud;
    final primaryColor = isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud ? CyberpunkTheme.neonCyan.withOpacity(0.3) : CyberpunkTheme.normalBorder;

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
          // Header
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: primaryColor.withOpacity(0.15),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: primaryColor.withOpacity(0.6)),
                    ),
                    child: Icon(Icons.videogame_asset, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "GAME & CANVAS ENGINE // 60 FPS PHYSICS SANDBOX",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Hardware Accelerated Flutter Canvas Particle & Collision Simulation",
                        style: TextStyle(
                          color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ],
              ),

              // Control Actions
              Row(
                children: [
                  CyberButton(
                    label: _gravityEnabled ? "GRAVITY: ON" : "GRAVITY: OFF",
                    color: _gravityEnabled ? CyberpunkTheme.neonGreen : CyberpunkTheme.neonAmber,
                    isSmall: true,
                    onPressed: () => setState(() => _gravityEnabled = !_gravityEnabled),
                  ),
                  const SizedBox(width: 8),
                  CyberButton(
                    label: "SPEED: ${_speedMultiplier.toInt()}X",
                    isSmall: true,
                    onPressed: () => setState(() {
                      _speedMultiplier = _speedMultiplier == 1.0 ? 2.0 : (_speedMultiplier == 2.0 ? 4.0 : 1.0);
                    }),
                  ),
                ],
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Interactive 60 FPS Particle Canvas
          Expanded(
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(
                color: isHud ? Colors.black.withOpacity(0.5) : CyberpunkTheme.normalBg,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: borderColor.withOpacity(0.4)),
              ),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: AnimatedBuilder(
                  animation: _engineController,
                  builder: (context, _) {
                    return CustomPaint(
                      size: Size.infinite,
                      painter: ParticleEnginePainter(particles: _particles),
                    );
                  },
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class ParticleEnginePainter extends CustomPainter {
  final List<CanvasParticle> particles;

  ParticleEnginePainter({required this.particles});

  @override
  void paint(Canvas canvas, Size size) {
    // Draw grid background
    final gridPaint = Paint()
      ..color = const Color(0xFF00F0FF).withOpacity(0.04)
      ..strokeWidth = 1.0;

    for (double x = 0; x < size.width; x += 30) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    for (double y = 0; y < size.height; y += 30) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }

    // Draw particle lines between close neighbors
    final linePaint = Paint()..strokeWidth = 0.8;

    for (int i = 0; i < particles.length; i++) {
      for (int j = i + 1; j < particles.length; j++) {
        final dx = particles[i].x - particles[j].x;
        final dy = particles[i].y - particles[j].y;
        final dist = sqrt(dx * dx + dy * dy);

        if (dist < 65) {
          linePaint.color = particles[i].color.withOpacity((1.0 - (dist / 65)) * 0.35);
          canvas.drawLine(Offset(particles[i].x, particles[i].y), Offset(particles[j].x, particles[j].y), linePaint);
        }
      }
    }

    // Draw particles
    for (var p in particles) {
      final paint = Paint()
        ..color = p.color
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2);
      canvas.drawCircle(Offset(p.x, p.y), p.radius, paint);
    }
  }

  @override
  bool shouldRepaint(covariant ParticleEnginePainter oldDelegate) => true;
}
