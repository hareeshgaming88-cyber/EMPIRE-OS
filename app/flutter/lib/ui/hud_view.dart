// File: lib/ui/hud_view.dart
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/app_constants.dart';
import '../core/theme/cyberpunk_theme.dart';
import '../providers/os_state_provider.dart';
import '../providers/telemetry_provider.dart';
import '../modules/module_router.dart';
import 'widgets/cyber_widgets.dart';

class HUDView extends StatefulWidget {
  const HUDView({Key? key}) : super(key: key);

  @override
  State<HUDView> createState() => _HUDViewState();
}

class _HUDViewState extends State<HUDView> with SingleTickerProviderStateMixin {
  late AnimationController _radarController;
  final TextEditingController _terminalController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _radarController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 4),
    )..repeat();
  }

  @override
  void dispose() {
    _radarController.dispose();
    _terminalController.dispose();
    super.dispose();
  }

  void _onTerminalSubmit(String val) {
    if (val.trim().isEmpty) return;
    final os = Provider.of<OSStateProvider>(context, listen: false);
    final telemetry = Provider.of<TelemetryProvider>(context, listen: false);
    os.submitDirective(val);
    telemetry.processDirective(val);
    _terminalController.clear();
  }

  @override
  Widget build(BuildContext context) {
    final os = Provider.of<OSStateProvider>(context);
    final telemetryProvider = Provider.of<TelemetryProvider>(context);
    final telemetry = telemetryProvider.telemetry;

    return Container(
      width: AppConstants.fixedDesktopWidth,
      height: AppConstants.fixedDesktopHeight,
      color: CyberpunkTheme.voidBlack,
      child: Stack(
        children: [
          // Cyberpunk Background Circuit Grid
          CustomPaint(
            size: const Size(AppConstants.fixedDesktopWidth, AppConstants.fixedDesktopHeight),
            painter: CyberGridPainter(),
          ),

          // Main Layout Structure
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                // Top HUD Status Bar & Mode Switcher
                _buildTopHUDBar(context, os, telemetry),

                const SizedBox(height: 10),

                // Center Body
                Expanded(
                  child: Row(
                    children: [
                      // Left Module Navigation Dock
                      _buildLeftNavDock(os),

                      const SizedBox(width: 10),

                      // Center Stage: Active Module View
                      Expanded(
                        child: ModuleRouter(
                          module: os.activeModule,
                          isHud: true,
                        ),
                      ),

                      const SizedBox(width: 10),

                      // Right Telemetry Gauges & Radar Sweeper
                      _buildRightTelemetryPanel(telemetryProvider),
                    ],
                  ),
                ),

                const SizedBox(height: 10),

                // Bottom HUD Terminal
                _buildBottomHUDTerminal(telemetryProvider),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTopHUDBar(BuildContext context, OSStateProvider os, dynamic telemetry) {
    return Container(
      height: 52,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: CyberpunkTheme.hudCardDecoration(
        borderColor: CyberpunkTheme.neonCyan.withOpacity(0.4),
        bgColor: CyberpunkTheme.panelBg.withOpacity(0.9),
      ),
      child: Row(
        children: [
          // Branding
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: CyberpunkTheme.neonCyan.withOpacity(0.15),
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: CyberpunkTheme.neonCyan),
            ),
            child: const Icon(Icons.shield, color: CyberpunkTheme.neonCyan, size: 18),
          ),
          const SizedBox(width: 10),
          Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const [
              Text(
                "EMPIRE OS // QUANTIX",
                style: TextStyle(
                  color: CyberpunkTheme.neonCyan,
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  fontFamily: 'monospace',
                  letterSpacing: 1.5,
                ),
              ),
              Text(
                "TACTICAL CYBERPUNK AI OPERATING SYSTEM • v4.6 PRO",
                style: TextStyle(color: Colors.white54, fontSize: 8.5, fontFamily: 'monospace'),
              ),
            ],
          ),

          const SizedBox(width: 24),

          // Live Telemetry Badges
          CyberBadge(
            label: "CPU: ${telemetry.cpuUsage.toStringAsFixed(1)}%",
            color: CyberpunkTheme.neonCyan,
            icon: Icons.memory,
          ),
          const SizedBox(width: 8),
          CyberBadge(
            label: "GPU: ${telemetry.gpuUsage.toStringAsFixed(1)}%",
            color: CyberpunkTheme.neonPink,
            icon: Icons.developer_board,
          ),
          const SizedBox(width: 8),
          CyberBadge(
            label: "RAM: ${telemetry.ramUsagePercent.toStringAsFixed(0)}%",
            color: CyberpunkTheme.neonAmber,
            icon: Icons.storage,
          ),
          const SizedBox(width: 8),
          CyberBadge(
            label: "NET: ${telemetry.networkSpeedMbps.toStringAsFixed(0)}M",
            color: CyberpunkTheme.neonGreen,
            icon: Icons.wifi,
          ),

          const Spacer(),

          // DUAL VIEW TOGGLE SWITCH (HUD VIEW <-> NORMAL APP MODE)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 3),
            decoration: BoxDecoration(
              color: Colors.black.withOpacity(0.6),
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: CyberpunkTheme.neonCyan.withOpacity(0.5)),
            ),
            child: Row(
              children: [
                GestureDetector(
                  onTap: () => os.setViewMode(ViewMode.hud),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: CyberpunkTheme.neonCyan,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [
                        BoxShadow(
                          color: CyberpunkTheme.neonCyan.withOpacity(0.5),
                          blurRadius: 10,
                        ),
                      ],
                    ),
                    child: Row(
                      children: const [
                        Icon(Icons.radar, color: Colors.black, size: 13),
                        SizedBox(width: 6),
                        Text(
                          "HUD VIEW",
                          style: TextStyle(
                            color: Colors.black,
                            fontWeight: FontWeight.bold,
                            fontSize: 10.5,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                GestureDetector(
                  onTap: () => os.setViewMode(ViewMode.normalApp),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: Colors.transparent,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Row(
                      children: const [
                        Icon(Icons.dashboard_customize, color: Colors.white60, size: 13),
                        SizedBox(width: 6),
                        Text(
                          "NORMAL APP",
                          style: TextStyle(
                            color: Colors.white70,
                            fontWeight: FontWeight.bold,
                            fontSize: 10.5,
                            fontFamily: 'monospace',
                          ),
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

  Widget _buildLeftNavDock(OSStateProvider os) {
    return Container(
      width: 68,
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: CyberpunkTheme.hudCardDecoration(
        borderColor: CyberpunkTheme.neonCyan.withOpacity(0.3),
        bgColor: CyberpunkTheme.panelBg.withOpacity(0.85),
      ),
      child: Column(
        children: [
          ...AppConstants.allModules.map((m) {
            final isSel = os.activeModule == m.module;
            return Tooltip(
              message: "${m.title} (${m.code})",
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: InkWell(
                  onTap: () => os.setActiveModule(m.module),
                  borderRadius: BorderRadius.circular(8),
                  child: Container(
                    width: 48,
                    height: 40,
                    decoration: BoxDecoration(
                      color: isSel ? CyberpunkTheme.neonCyan.withOpacity(0.2) : Colors.transparent,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: isSel ? CyberpunkTheme.neonCyan : Colors.transparent,
                        width: 1.2,
                      ),
                      boxShadow: isSel
                          ? [
                              BoxShadow(
                                color: CyberpunkTheme.neonCyan.withOpacity(0.3),
                                blurRadius: 10,
                              ),
                            ]
                          : null,
                    ),
                    child: Icon(
                      m.icon,
                      color: isSel ? CyberpunkTheme.neonCyan : Colors.white54,
                      size: 19,
                    ),
                  ),
                ),
              ),
            );
          }).toList(),
        ],
      ),
    );
  }

  Widget _buildRightTelemetryPanel(TelemetryProvider telemetryProvider) {
    final t = telemetryProvider.telemetry;

    return Container(
      width: 240,
      padding: const EdgeInsets.all(12),
      decoration: CyberpunkTheme.hudCardDecoration(
        borderColor: CyberpunkTheme.neonCyan.withOpacity(0.35),
        bgColor: CyberpunkTheme.panelBg.withOpacity(0.85),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 60 FPS Radar Sweep
          Center(
            child: SizedBox(
              width: 130,
              height: 130,
              child: AnimatedBuilder(
                animation: _radarController,
                builder: (context, _) {
                  return CustomPaint(
                    painter: RadarSweepPainter(
                      angle: _radarController.value * 2 * pi,
                      color: CyberpunkTheme.neonCyan,
                    ),
                  );
                },
              ),
            ),
          ),

          const SizedBox(height: 10),

          // Real-time Telemetry Metrics
          const Text(
            "HARDWARE TELEMETRY // 60 FPS",
            style: TextStyle(color: CyberpunkTheme.neonCyan, fontSize: 9.5, fontWeight: FontWeight.bold, fontFamily: 'monospace'),
          ),
          const SizedBox(height: 6),

          _telemetryBar("CPU", t.cpuUsage, 100.0, CyberpunkTheme.neonCyan, telemetryProvider.cpuHistory),
          const SizedBox(height: 6),
          _telemetryBar("GPU", t.gpuUsage, 100.0, CyberpunkTheme.neonPink, telemetryProvider.gpuHistory),
          const SizedBox(height: 6),
          _telemetryBar("RAM", t.ramUsagePercent, 100.0, CyberpunkTheme.neonAmber, telemetryProvider.ramHistory),
          const SizedBox(height: 6),
          _telemetryBar("NET", t.networkSpeedMbps, 1000.0, CyberpunkTheme.neonGreen, telemetryProvider.netHistory),

          const Spacer(),

          // System Security Indicators
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.black.withOpacity(0.4),
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: Colors.white12),
            ),
            child: Column(
              children: [
                _specLine("ENCLAVE", "TPM 2.0 (SEALED)", CyberpunkTheme.neonGreen),
                const SizedBox(height: 4),
                _specLine("SHIELD", "${t.shield}% INTEGRITY", CyberpunkTheme.neonCyan),
                const SizedBox(height: 4),
                _specLine("THERMAL", "${t.temperatureCelsius}°C NOMINAL", CyberpunkTheme.neonAmber),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _telemetryBar(String label, double val, double max, Color color, List<double> history) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(label, style: const TextStyle(color: Colors.white60, fontSize: 9.5, fontFamily: 'monospace')),
            Text("${val.toStringAsFixed(1)}${max == 1000.0 ? ' Mbps' : '%'}",
                style: TextStyle(color: color, fontSize: 9.5, fontWeight: FontWeight.bold, fontFamily: 'monospace')),
          ],
        ),
        const SizedBox(height: 3),
        ClipRRect(
          borderRadius: BorderRadius.circular(2),
          child: LinearProgressIndicator(
            value: (val / max).clamp(0.0, 1.0),
            backgroundColor: Colors.white10,
            valueColor: AlwaysStoppedAnimation(color),
            minHeight: 4,
          ),
        ),
        const SizedBox(height: 3),
        SizedBox(
          height: 16,
          child: CustomPaint(
            size: const Size(double.infinity, 16),
            painter: TelemetrySparklinePainter(values: history, color: color, max: max),
          ),
        ),
      ],
    );
  }

  Widget _specLine(String k, String v, Color color) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(k, style: const TextStyle(color: Colors.white38, fontSize: 9, fontFamily: 'monospace')),
        Text(v, style: TextStyle(color: color, fontSize: 9, fontWeight: FontWeight.bold, fontFamily: 'monospace')),
      ],
    );
  }

  Widget _buildBottomHUDTerminal(TelemetryProvider telemetryProvider) {
    final logs = telemetryProvider.consoleOutput;

    return Container(
      height: 110,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: CyberpunkTheme.hudCardDecoration(
        borderColor: CyberpunkTheme.neonCyan.withOpacity(0.3),
        bgColor: CyberpunkTheme.panelBg.withOpacity(0.85),
      ),
      child: Column(
        children: [
          // Logs output scroll
          Expanded(
            child: ListView.builder(
              reverse: true,
              itemCount: logs.length > 8 ? 8 : logs.length,
              itemBuilder: (context, idx) {
                final logIndex = logs.length - 1 - idx;
                final log = logs[logIndex];
                final isCmd = log.contains("#") || log.contains(">");

                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 1.5),
                  child: Text(
                    log,
                    style: TextStyle(
                      color: isCmd ? CyberpunkTheme.neonCyan : Colors.white70,
                      fontSize: 10,
                      fontFamily: 'monospace',
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                );
              },
            ),
          ),

          // Input Line
          Row(
            children: [
              const Text("root@empire-os:~#", style: TextStyle(color: CyberpunkTheme.neonGreen, fontSize: 11, fontFamily: 'monospace', fontWeight: FontWeight.bold)),
              const SizedBox(width: 8),
              Expanded(
                child: SizedBox(
                  height: 24,
                  child: TextField(
                    controller: _terminalController,
                    style: const TextStyle(color: Colors.white, fontSize: 11, fontFamily: 'monospace'),
                    decoration: const InputDecoration(
                      border: InputBorder.none,
                      hintText: "Type tactical command (e.g. nav to WP-BETA, boost energy, audit kms)...",
                      hintStyle: TextStyle(color: Colors.white24, fontSize: 10),
                      isDense: true,
                    ),
                    onSubmitted: _onTerminalSubmit,
                  ),
                ),
              ),
              CyberButton(
                label: "SEND",
                isSmall: true,
                onPressed: () => _onTerminalSubmit(_terminalController.text),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class RadarSweepPainter extends CustomPainter {
  final double angle;
  final Color color;

  RadarSweepPainter({required this.angle, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2;

    final circlePaint = Paint()
      ..color = color.withOpacity(0.2)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;

    canvas.drawCircle(center, radius, circlePaint);
    canvas.drawCircle(center, radius * 0.66, circlePaint);
    canvas.drawCircle(center, radius * 0.33, circlePaint);

    // Crosshairs
    canvas.drawLine(Offset(center.dx, 0), Offset(center.dx, size.height), circlePaint);
    canvas.drawLine(Offset(0, center.dy), Offset(size.width, center.dy), circlePaint);

    // Sweeping beam shader
    final sweepPaint = Paint()
      ..shader = SweepGradient(
        startAngle: 0.0,
        endAngle: 2 * pi,
        transform: GradientRotation(angle),
        colors: [
          color.withOpacity(0.4),
          color.withOpacity(0.0),
        ],
        stops: const [0.0, 0.25],
      ).createShader(Rect.fromCircle(center: center, radius: radius));

    canvas.drawCircle(center, radius, sweepPaint);

    // Simulated blips
    final blipPaint = Paint()..color = CyberpunkTheme.neonGreen;
    canvas.drawCircle(Offset(center.dx + radius * 0.4, center.dy - radius * 0.3), 3.0, blipPaint);
    canvas.drawCircle(Offset(center.dx - radius * 0.5, center.dy + radius * 0.2), 2.5, blipPaint);
  }

  @override
  bool shouldRepaint(covariant RadarSweepPainter oldDelegate) => true;
}

class CyberGridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final gridPaint = Paint()
      ..color = CyberpunkTheme.neonCyan.withOpacity(0.025)
      ..strokeWidth = 1.0;

    for (double x = 0; x < size.width; x += 40) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    for (double y = 0; y < size.height; y += 40) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }
  }

  @override
  bool shouldRepaint(covariant CyberGridPainter oldDelegate) => false;
}
