// File: lib/modules/development_creation/mobile_sim_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class MobileSimModule extends StatefulWidget {
  final bool isHud;

  const MobileSimModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<MobileSimModule> createState() => _MobileSimModuleState();
}

class _MobileSimModuleState extends State<MobileSimModule> {
  String _activeApp = "Empire VPN Mobile";
  bool _isReloading = false;
  String _terminalLog = "DART 3.4 VM READY // MOBILE BEZEL ONLINE";

  void _triggerHotReload() {
    setState(() {
      _isReloading = true;
      _terminalLog = "HOT RELOAD TRIGGERED: Rebuilding widget tree in 18ms...";
    });
    Future.delayed(const Duration(milliseconds: 500), () {
      if (mounted) {
        setState(() {
          _isReloading = false;
          _terminalLog = "HOT RELOAD COMPLETE: $_activeApp synchronized (18ms).";
        });
      }
    });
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
                    child: Icon(Icons.smartphone, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "MOBILE SIMULATOR // IN-OS FLUTTER DEV FRAME",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Interactive Smartphone Viewport with Instant Hot Reload",
                        style: TextStyle(
                          color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              CyberButton(
                label: _isReloading ? "REBUILDING..." : "HOT RELOAD (R)",
                icon: Icons.refresh,
                isSmall: true,
                onPressed: _triggerHotReload,
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Main Simulator Split
          Expanded(
            child: Row(
              children: [
                // Left Target Selector & Controls
                Expanded(
                  flex: 6,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        "SELECT TARGET FLUTTER MOBILE APP:",
                        style: TextStyle(color: Colors.white54, fontSize: 10, fontFamily: 'monospace'),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          "Empire VPN Mobile",
                          "Avionics Telemetry",
                          "Cyber Defense Shield",
                          "Tactical Navigator",
                        ].map((app) {
                          final isSel = _activeApp == app;
                          return InkWell(
                            onTap: () => setState(() {
                              _activeApp = app;
                              _terminalLog = "TARGET SWITCHED: $app loaded into Dart runtime.";
                            }),
                            borderRadius: BorderRadius.circular(6),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                              decoration: BoxDecoration(
                                color: isSel ? primaryColor.withOpacity(0.2) : Colors.white.withOpacity(0.04),
                                borderRadius: BorderRadius.circular(6),
                                border: Border.all(
                                  color: isSel ? primaryColor : borderColor.withOpacity(0.4),
                                ),
                              ),
                              child: Text(
                                app,
                                style: TextStyle(
                                  color: isSel ? primaryColor : (isHud ? Colors.white70 : CyberpunkTheme.normalText),
                                  fontSize: 11,
                                  fontWeight: isSel ? FontWeight.bold : FontWeight.normal,
                                  fontFamily: 'monospace',
                                ),
                              ),
                            ),
                          );
                        }).toList(),
                      ),

                      const SizedBox(height: 18),

                      const Text(
                        "RUNTIME CONSOLE LOG:",
                        style: TextStyle(color: Colors.white54, fontSize: 10, fontFamily: 'monospace'),
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: borderColor.withOpacity(0.3)),
                        ),
                        child: Text(
                          _terminalLog,
                          style: TextStyle(color: primaryColor, fontSize: 11, fontFamily: 'monospace'),
                        ),
                      ),
                    ],
                  ),
                ),

                const SizedBox(width: 16),

                // Right: Smartphone Bezel Viewport
                Container(
                  width: 200,
                  height: 380,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(32),
                    border: Border.all(color: Colors.white24, width: 3),
                    boxShadow: [
                      BoxShadow(
                        color: primaryColor.withOpacity(0.18),
                        blurRadius: 24,
                      ),
                    ],
                  ),
                  child: Container(
                    decoration: BoxDecoration(
                      color: const Color(0xFF050812),
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(color: primaryColor.withOpacity(0.4)),
                    ),
                    child: Column(
                      children: [
                        // Phone Notch
                        Container(
                          width: 60,
                          height: 12,
                          decoration: const BoxDecoration(
                            color: Color(0xFF0F172A),
                            borderRadius: BorderRadius.vertical(bottom: Radius.circular(8)),
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          _activeApp,
                          style: TextStyle(
                            color: primaryColor,
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            fontFamily: 'monospace',
                          ),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: CyberpunkTheme.neonGreen.withOpacity(0.15),
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: const Text(
                            "STATUS: ACTIVE",
                            style: TextStyle(color: CyberpunkTheme.neonGreen, fontSize: 8, fontWeight: FontWeight.bold),
                          ),
                        ),
                        const Spacer(),
                        Icon(Icons.shield, color: primaryColor, size: 36),
                        const Spacer(),
                        Container(
                          width: 50,
                          height: 3,
                          decoration: BoxDecoration(
                            color: Colors.white24,
                            borderRadius: BorderRadius.circular(2),
                          ),
                        ),
                        const SizedBox(height: 8),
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
}
