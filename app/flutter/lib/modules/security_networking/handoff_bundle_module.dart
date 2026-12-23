// File: lib/modules/security_networking/handoff_bundle_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class HandoffBundleModule extends StatefulWidget {
  final bool isHud;

  const HandoffBundleModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<HandoffBundleModule> createState() => _HandoffBundleModuleState();
}

class _HandoffBundleModuleState extends State<HandoffBundleModule> {
  bool _isExporting = false;
  String _exportStatus = "BUNDLE PREPARED // 52 SOURCE FILES AUDITED";

  final List<Map<String, String>> _bundleFiles = const [
    {"path": "lib/main.dart", "type": "DART ENTRY", "size": "4.2 KB"},
    {"path": "lib/core/theme/cyberpunk_theme.dart", "type": "THEME", "size": "2.1 KB"},
    {"path": "lib/providers/os_state_provider.dart", "type": "STATE", "size": "3.8 KB"},
    {"path": "lib/providers/telemetry_provider.dart", "type": "STATE", "size": "8.5 KB"},
    {"path": "lib/modules/core_architecture/jarvis_core_module.dart", "type": "MODULE", "size": "6.4 KB"},
    {"path": "lib/modules/development_creation/mobile_sim_module.dart", "type": "MODULE", "size": "5.9 KB"},
    {"path": "proto/event_bus.proto", "type": "PROTOBUF", "size": "1.8 KB"},
  ];

  void _triggerExport() {
    setState(() {
      _isExporting = true;
      _exportStatus = "ARCHIVING 52 ARTIFACTS INTO ZIP BUNDLE...";
    });

    Future.delayed(const Duration(milliseconds: 900), () {
      if (mounted) {
        setState(() {
          _isExporting = false;
          _exportStatus = "EXPORT COMPLETE: /handoff/quantix_v4.6_pro.zip READY (1.2 MB)";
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
                    child: Icon(Icons.inventory_2, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "HANDOFF BUNDLE // REPO ZIP EXPORT",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Export clean codebase artifacts, contracts, and Flutter project files",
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
                label: _isExporting ? "GENERATING..." : "EXPORT ZIP BUNDLE",
                icon: Icons.download,
                isSmall: true,
                onPressed: _triggerExport,
              ),
            ],
          ),

          const SizedBox(height: 14),

          // Status bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: isHud ? Colors.black.withOpacity(0.35) : CyberpunkTheme.normalBg,
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: borderColor.withOpacity(0.3)),
            ),
            child: Row(
              children: [
                Icon(
                  _isExporting ? Icons.hourglass_top : Icons.folder_zip,
                  color: primaryColor,
                  size: 16,
                ),
                const SizedBox(width: 10),
                Text(
                  _exportStatus,
                  style: TextStyle(
                    color: primaryColor,
                    fontSize: 11,
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // File tree view
          Expanded(
            child: ListView.builder(
              itemCount: _bundleFiles.length,
              itemBuilder: (context, idx) {
                final f = _bundleFiles[idx];
                return Container(
                  margin: const EdgeInsets.only(bottom: 6),
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: isHud ? Colors.black.withOpacity(0.3) : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: borderColor.withOpacity(0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.description, color: Colors.white54, size: 16),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          f["path"]!,
                          style: TextStyle(
                            color: isHud ? Colors.white : CyberpunkTheme.normalText,
                            fontSize: 11.5,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                      CyberBadge(label: f["type"]!, color: primaryColor),
                      const SizedBox(width: 10),
                      Text(
                        f["size"]!,
                        style: const TextStyle(color: Colors.white38, fontSize: 10.5, fontFamily: 'monospace'),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
