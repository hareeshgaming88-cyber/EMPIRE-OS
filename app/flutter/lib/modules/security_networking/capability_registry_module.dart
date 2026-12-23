// File: lib/modules/security_networking/capability_registry_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class CapabilityRegistryModule extends StatefulWidget {
  final bool isHud;

  const CapabilityRegistryModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<CapabilityRegistryModule> createState() =>
      _CapabilityRegistryModuleState();
}

class _CapabilityRegistryModuleState extends State<CapabilityRegistryModule> {
  final List<Map<String, dynamic>> _capabilities = [
    {
      "rpc": "empire.agent.dispatch",
      "scope": "WORKSPACE_READ_WRITE",
      "risk": "LOW",
      "enabled": true,
    },
    {
      "rpc": "empire.fs.export_bundle",
      "scope": "ARCHIVE_WRITE_APPROVED",
      "risk": "MEDIUM",
      "enabled": true,
    },
    {
      "rpc": "empire.netsec.wlan_scan",
      "scope": "NET_AUDIT_READ_ONLY",
      "risk": "MEDIUM",
      "enabled": true,
    },
    {
      "rpc": "empire.kms.token_rotate",
      "scope": "ENCLAVE_ADMIN_GATED",
      "risk": "HIGH",
      "enabled": false,
    },
    {
      "rpc": "empire.grpc.stream_publish",
      "scope": "IPC_INTERNAL_ONLY",
      "risk": "LOW",
      "enabled": true,
    },
  ];

  @override
  Widget build(BuildContext context) {
    final isHud = widget.isHud;
    final accent =
        isHud ? CyberpunkTheme.neonAmber : CyberpunkTheme.normalWarning;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud
        ? accent.withOpacity(0.32)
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
              Icon(Icons.verified_user, color: accent, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "CAPABILITY REGISTRY // RPC PERMISSIONS",
                      style: TextStyle(
                        color: accent,
                        fontSize: 13.5,
                        fontWeight: FontWeight.bold,
                        fontFamily: isHud ? 'monospace' : null,
                        letterSpacing: 1.0,
                      ),
                    ),
                    Text(
                      "Scoped RPC actions, approval gates & agent permission matrix",
                      style: TextStyle(
                        color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
              CyberBadge(
                label:
                    "${_capabilities.where((c) => c["enabled"] == true).length}/${_capabilities.length} ACTIVE",
                color: CyberpunkTheme.neonGreen,
              ),
            ],
          ),
          const SizedBox(height: 14),
          Expanded(
            child: ListView.builder(
              itemCount: _capabilities.length,
              itemBuilder: (context, idx) {
                final cap = _capabilities[idx];
                final enabled = cap["enabled"] as bool;
                final risk = cap["risk"] as String;
                final riskColor = risk == "HIGH"
                    ? CyberpunkTheme.neonPink
                    : risk == "MEDIUM"
                        ? CyberpunkTheme.neonAmber
                        : CyberpunkTheme.neonGreen;

                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.symmetric(
                      horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: isHud
                        ? Colors.black.withOpacity(0.42)
                        : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: enabled
                          ? accent.withOpacity(0.4)
                          : borderColor.withOpacity(0.3),
                    ),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              cap["rpc"] as String,
                              style: TextStyle(
                                color: isHud
                                    ? Colors.white
                                    : CyberpunkTheme.normalText,
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                fontFamily: 'monospace',
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              "Scope: ${cap["scope"]}",
                              style: TextStyle(
                                color: isHud
                                    ? Colors.white60
                                    : CyberpunkTheme.normalTextSub,
                                fontSize: 10,
                                fontFamily: 'monospace',
                              ),
                            ),
                          ],
                        ),
                      ),
                      CyberBadge(label: risk, color: riskColor),
                      const SizedBox(width: 10),
                      Switch(
                        value: enabled,
                        activeColor: CyberpunkTheme.neonGreen,
                        onChanged: (v) {
                          setState(() => _capabilities[idx]["enabled"] = v);
                        },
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
