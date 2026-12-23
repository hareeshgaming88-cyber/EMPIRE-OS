// File: lib/modules/security_networking/grpc_event_bus_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class GrpcEventBusModule extends StatefulWidget {
  final bool isHud;

  const GrpcEventBusModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<GrpcEventBusModule> createState() => _GrpcEventBusModuleState();
}

class _GrpcEventBusModuleState extends State<GrpcEventBusModule> {
  bool _isStreaming = true;

  final List<Map<String, dynamic>> _events = [
    {
      "time": "[05:44:02.102]",
      "topic": "telemetry.cpu.tick",
      "source": "kernel_monitor",
      "payload": '{"cpu": 28.4, "gpu": 64.2, "ram_mb": 5120}',
      "color": CyberpunkTheme.neonCyan,
    },
    {
      "time": "[05:44:01.884]",
      "topic": "agent.sentinel.mcp",
      "source": "jarvis_orchestrator",
      "payload": '{"directive": "SCAN_NETSEC_WLAN0", "confidence": 0.99}',
      "color": CyberpunkTheme.neonGreen,
    },
    {
      "time": "[05:44:01.219]",
      "topic": "security.kms.attestation",
      "source": "tpm2_enclave",
      "payload": '{"pcr_hash": "0x9F4B21AA", "status": "SEALED"}',
      "color": CyberpunkTheme.neonPink,
    },
    {
      "time": "[05:44:00.651]",
      "topic": "vector.memory.ingest",
      "source": "hive_storage",
      "payload": '{"node_id": "n3", "dimensions": 1536, "norm": 0.941}',
      "color": CyberpunkTheme.neonAmber,
    },
  ];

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
                    child: Icon(Icons.cable, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "GRPC EVENT BUS // HIGH-THROUGHPUT IPC BROKER",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Real-time Protobuf Pub/Sub Stream for Inter-Agent Communication",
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
                label: _isStreaming ? "PAUSE STREAM" : "RESUME STREAM",
                icon: _isStreaming ? Icons.pause : Icons.play_arrow,
                color: _isStreaming ? CyberpunkTheme.neonAmber : CyberpunkTheme.neonGreen,
                isSmall: true,
                onPressed: () => setState(() => _isStreaming = !_isStreaming),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Stream list
          Expanded(
            child: ListView.builder(
              itemCount: _events.length,
              itemBuilder: (context, idx) {
                final ev = _events[idx];
                final color = ev["color"] as Color;
                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isHud ? Colors.black.withOpacity(0.3) : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: color.withOpacity(0.35)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              Text(ev["time"] as String, style: const TextStyle(color: Colors.white38, fontSize: 10, fontFamily: 'monospace')),
                              const SizedBox(width: 8),
                              CyberBadge(label: ev["topic"] as String, color: color),
                            ],
                          ),
                          Text(
                            "SOURCE: ${ev["source"]}",
                            style: TextStyle(color: color, fontSize: 10, fontFamily: 'monospace'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: Colors.black.withOpacity(0.3),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Text(
                          ev["payload"] as String,
                          style: TextStyle(
                            color: isHud ? Colors.white70 : CyberpunkTheme.normalText,
                            fontSize: 11,
                            fontFamily: 'monospace',
                          ),
                        ),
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
