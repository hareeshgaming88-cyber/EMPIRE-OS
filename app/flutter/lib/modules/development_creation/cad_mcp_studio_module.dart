// File: lib/modules/development_creation/cad_mcp_studio_module.dart
import 'dart:math';
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class CadMcpStudioModule extends StatefulWidget {
  final bool isHud;

  const CadMcpStudioModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<CadMcpStudioModule> createState() => _CadMcpStudioModuleState();
}

class _CadMcpStudioModuleState extends State<CadMcpStudioModule>
    with SingleTickerProviderStateMixin {
  late AnimationController _rotationController;
  String _selectedModel = "Orbital Habitation Dome";
  double _wireframeDensity = 16.0;

  @override
  void initState() {
    super.initState();
    _rotationController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 12),
    )..repeat();
  }

  @override
  void dispose() {
    _rotationController.dispose();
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
                    child: Icon(Icons.view_in_ar, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "3D CAD / MCP STUDIO // WIREFRAME RENDERER",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Procedural Vector Architecture & Parametric Spatial CAD Engine",
                        style: TextStyle(
                          color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ],
              ),

              Row(
                children: ["Orbital Habitation Dome", "Geodesic Sphere", "Quantum Hypercube"].map((m) {
                  final isSel = _selectedModel == m;
                  return Padding(
                    padding: const EdgeInsets.only(left: 6),
                    child: InkWell(
                      onTap: () => setState(() => _selectedModel = m),
                      borderRadius: BorderRadius.circular(4),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: isSel ? primaryColor.withOpacity(0.2) : Colors.transparent,
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(
                            color: isSel ? primaryColor : borderColor.withOpacity(0.4),
                          ),
                        ),
                        child: Text(
                          m,
                          style: TextStyle(
                            color: isSel ? primaryColor : (isHud ? Colors.white70 : CyberpunkTheme.normalTextSub),
                            fontSize: 10,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // 3D Canvas
          Expanded(
            child: Row(
              children: [
                Expanded(
                  flex: 7,
                  child: Container(
                    decoration: BoxDecoration(
                      color: isHud ? Colors.black.withOpacity(0.5) : CyberpunkTheme.normalBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: borderColor.withOpacity(0.4)),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: AnimatedBuilder(
                        animation: _rotationController,
                        builder: (context, _) {
                          return CustomPaint(
                            size: Size.infinite,
                            painter: CadWireframePainter(
                              rotation: _rotationController.value * 2 * pi,
                              wireframeDensity: _wireframeDensity,
                              color: primaryColor,
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ),

                const SizedBox(width: 14),

                // Controls & Spatial Vector Telemetry
                Expanded(
                  flex: 4,
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: isHud ? Colors.black.withOpacity(0.35) : CyberpunkTheme.normalBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: borderColor.withOpacity(0.3)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          "PARAMETRIC CONTROLS",
                          style: TextStyle(color: Colors.white54, fontSize: 10, fontFamily: 'monospace'),
                        ),
                        const SizedBox(height: 10),
                        Text(
                          _selectedModel,
                          style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
                        ),
                        const SizedBox(height: 14),
                        const Text("Mesh Resolution Density:", style: TextStyle(color: Colors.white70, fontSize: 11)),
                        Slider(
                          value: _wireframeDensity,
                          min: 8.0,
                          max: 32.0,
                          activeColor: primaryColor,
                          onChanged: (val) => setState(() => _wireframeDensity = val),
                        ),
                        const Divider(color: Colors.white12),
                        const SizedBox(height: 8),
                        _vectorRow("X-Rotation", "${(_rotationController.value * 360).toInt()}°"),
                        _vectorRow("Polygons", "${(_wireframeDensity * _wireframeDensity * 2).toInt()} faces"),
                        _vectorRow("Vertices", "${(_wireframeDensity * _wireframeDensity).toInt()} pts"),
                        _vectorRow("Projection", "3D Isometric Oblique"),
                        const Spacer(),
                        CyberButton(
                          label: "EXPORT CAD .OBJ / .STL",
                          color: primaryColor,
                          isSmall: true,
                          onPressed: () {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text("CAD mesh exported to /artifacts/habitation_dome.obj")),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _vectorRow(String k, String v) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(k, style: const TextStyle(color: Colors.white38, fontSize: 10.5, fontFamily: 'monospace')),
          Text(v, style: const TextStyle(color: Colors.white70, fontSize: 10.5, fontWeight: FontWeight.bold, fontFamily: 'monospace')),
        ],
      ),
    );
  }
}

class CadWireframePainter extends CustomPainter {
  final double rotation;
  final double wireframeDensity;
  final Color color;

  CadWireframePainter({
    required this.rotation,
    required this.wireframeDensity,
    required this.color,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = min(size.width, size.height) * 0.38;

    final wirePaint = Paint()
      ..color = color.withOpacity(0.4)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;

    final nodePaint = Paint()
      ..color = color
      ..style = PaintingStyle.fill;

    // Draw concentric 3D geodesic rings
    final rings = (wireframeDensity / 2).toInt();

    for (int i = 1; i <= rings; i++) {
      final ringRadius = radius * (i / rings);
      final ringY = cos(rotation + (i * 0.4)) * 30;

      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(center.dx, center.dy + ringY),
          width: ringRadius * 2,
          height: ringRadius * 0.8,
        ),
        wirePaint,
      );
    }

    // Longitudinal meridian lines
    for (int j = 0; j < 12; j++) {
      final angle = (j * (pi / 6)) + rotation;
      final x1 = center.dx + cos(angle) * radius;
      final y1 = center.dy + sin(angle) * (radius * 0.4);
      final x2 = center.dx;
      final y2 = center.dy - radius * 0.8;

      canvas.drawLine(Offset(x1, y1), Offset(x2, y2), wirePaint);
      canvas.drawCircle(Offset(x1, y1), 2.5, nodePaint);
    }
  }

  @override
  bool shouldRepaint(covariant CadWireframePainter oldDelegate) => true;
}
