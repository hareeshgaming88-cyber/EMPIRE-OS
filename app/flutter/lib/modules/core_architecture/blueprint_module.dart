// File: lib/modules/core_architecture/blueprint_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class BlueprintLayer {
  final int level;
  final String title;
  final String code;
  final String purpose;
  final String throughput;
  final String latency;
  final String checksum;
  final Color color;

  const BlueprintLayer({
    required this.level,
    required this.title,
    required this.code,
    required this.purpose,
    required this.throughput,
    required this.latency,
    required this.checksum,
    required this.color,
  });
}

class BlueprintModule extends StatefulWidget {
  final bool isHud;

  const BlueprintModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<BlueprintModule> createState() => _BlueprintModuleState();
}

class _BlueprintModuleState extends State<BlueprintModule> {
  int _selectedLayerIndex = 0;

  static const List<BlueprintLayer> layers = [
    BlueprintLayer(
      level: 1,
      title: "Hardware Enclave & Microkernel",
      code: "L1 // KMS-TPM2",
      purpose: "Zero-Trust TPM 2.0 hardware isolation, Kyber-768 post-quantum key exchange",
      throughput: "3.4 GB/s",
      latency: "0.2ms",
      checksum: "0x9F4B21AA",
      color: CyberpunkTheme.neonPink,
    ),
    BlueprintLayer(
      level: 2,
      title: "IPC & High-Throughput Event Bus",
      code: "L2 // GRPC-BUS",
      purpose: "Protobuf-encoded asynchronous RPC messaging between agent worker daemons",
      throughput: "128,000 msg/s",
      latency: "1.1ms",
      checksum: "0x82C71E40",
      color: CyberpunkTheme.neonCyan,
    ),
    BlueprintLayer(
      level: 3,
      title: "Memory Vector Matrix (Semantic Heap)",
      code: "L3 // HIVE-VEC",
      purpose: "Cosine-indexed high dimensional vector embedding store and episodic buffer",
      throughput: "14,200 vectors/s",
      latency: "4.8ms",
      checksum: "0x51E9C304",
      color: CyberpunkTheme.neonAmber,
    ),
    BlueprintLayer(
      level: 4,
      title: "Multi-Agent Neural Swarm",
      code: "L4 // SENTINEL-MESH",
      purpose: "MCP-governed autonomous agents decomposing high-level directives into steps",
      throughput: "48 tasks/min",
      latency: "18ms",
      checksum: "0xAA493012",
      color: CyberpunkTheme.neonGreen,
    ),
    BlueprintLayer(
      level: 5,
      title: "AST Synthesis & In-OS App Factory",
      code: "L5 // CODE-FORGE",
      purpose: "Deterministic Dart/Flutter code generation and syntax tree compilation",
      throughput: "600 lines/s",
      latency: "120ms",
      checksum: "0x2B991F09",
      color: CyberpunkTheme.neonPurple,
    ),
    BlueprintLayer(
      level: 6,
      title: "Dynamic 2D/3D Rendering Engine",
      code: "L6 // SKIA-CANVAS",
      purpose: "Hardware-accelerated 60 FPS viewport, HUD vector shaders and matrix projection",
      throughput: "60.0 FPS",
      latency: "16.6ms",
      checksum: "0x44DF018C",
      color: CyberpunkTheme.neonCyan,
    ),
    BlueprintLayer(
      level: 7,
      title: "Quantum Defense & NetSec Gateway",
      code: "L7 // CYBER-SHIELD",
      purpose: "Ingress packet firewall, 802.11 monitor mode, handshake sniffing protection",
      throughput: "940 Mbps",
      latency: "2.4ms",
      checksum: "0xEE77A50B",
      color: CyberpunkTheme.neonPink,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final isHud = widget.isHud;
    final primaryColor = isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud ? CyberpunkTheme.neonCyan.withOpacity(0.3) : CyberpunkTheme.normalBorder;
    final selected = layers[_selectedLayerIndex];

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
                    child: Icon(Icons.layers, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "BLUEPRINT SUITE // 7-LAYER HOLOGRAPHIC ARCHITECTURE",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Interactive Microkernel Stack & Subsystem Contract Inspector",
                        style: TextStyle(
                          color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              CyberBadge(
                label: "STACK ONLINE // 7/7 ACTIVE",
                color: CyberpunkTheme.neonGreen,
                icon: Icons.check_circle_outline,
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Main Split: Left Layer Stack, Right Layer Inspector
          Expanded(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Left 7-Layer visual stack
                Expanded(
                  flex: 5,
                  child: ListView.builder(
                    itemCount: layers.length,
                    itemBuilder: (context, idx) {
                      final item = layers[idx];
                      final isSelected = idx == _selectedLayerIndex;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 6),
                        child: InkWell(
                          onTap: () => setState(() => _selectedLayerIndex = idx),
                          borderRadius: BorderRadius.circular(8),
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 180),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              color: isSelected
                                  ? item.color.withOpacity(0.2)
                                  : (isHud ? Colors.black.withOpacity(0.3) : CyberpunkTheme.normalBg),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(
                                color: isSelected ? item.color : borderColor.withOpacity(0.4),
                                width: isSelected ? 1.5 : 1.0,
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 24,
                                  height: 24,
                                  decoration: BoxDecoration(
                                    color: item.color.withOpacity(0.2),
                                    shape: BoxShape.circle,
                                    border: Border.all(color: item.color),
                                  ),
                                  alignment: Alignment.center,
                                  child: Text(
                                    "${item.level}",
                                    style: TextStyle(
                                      color: item.color,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 11,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.title,
                                        style: TextStyle(
                                          color: isSelected ? Colors.white : (isHud ? Colors.white80 : CyberpunkTheme.normalText),
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                      Text(
                                        item.code,
                                        style: TextStyle(
                                          color: item.color,
                                          fontSize: 9.5,
                                          fontFamily: 'monospace',
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Icon(
                                  Icons.chevron_right,
                                  color: isSelected ? item.color : Colors.white30,
                                  size: 16,
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),

                const SizedBox(width: 16),

                // Right Layer Deep Inspector
                Expanded(
                  flex: 6,
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: isHud ? Colors.black.withOpacity(0.5) : CyberpunkTheme.normalBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: selected.color.withOpacity(0.5)),
                      boxShadow: isHud
                          ? [
                              BoxShadow(
                                color: selected.color.withOpacity(0.12),
                                blurRadius: 20,
                              ),
                            ]
                          : null,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              "LAYER ${selected.level} DEEP SPECIFICATION",
                              style: TextStyle(
                                color: selected.color,
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                fontFamily: 'monospace',
                                letterSpacing: 1.0,
                              ),
                            ),
                            CyberBadge(label: selected.code, color: selected.color),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Text(
                          selected.title,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 16,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          selected.purpose,
                          style: TextStyle(
                            color: isHud ? Colors.white70 : CyberpunkTheme.normalTextSub,
                            fontSize: 12,
                            height: 1.4,
                          ),
                        ),
                        const SizedBox(height: 18),
                        Divider(color: selected.color.withOpacity(0.3)),
                        const SizedBox(height: 14),

                        // Metric Grid
                        Row(
                          children: [
                            Expanded(
                              child: _specBox("THROUGHPUT", selected.throughput, selected.color),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _specBox("LATENCY", selected.latency, CyberpunkTheme.neonGreen),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: _specBox("CHECKSUM", selected.checksum, CyberpunkTheme.neonAmber),
                            ),
                          ],
                        ),

                        const Spacer(),

                        Row(
                          children: [
                            Expanded(
                              child: CyberButton(
                                label: "VERIFY LAYER INTEGRITY",
                                color: selected.color,
                                isSmall: true,
                                onPressed: () {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        "Layer ${selected.level} (${selected.code}) passed zero-trust assertion checks.",
                                        style: const TextStyle(fontFamily: 'monospace'),
                                      ),
                                      backgroundColor: CyberpunkTheme.panelBg,
                                    ),
                                  );
                                },
                              ),
                            ),
                          ],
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

  Widget _specBox(String label, String value, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 10),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.04),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(color: Colors.white38, fontSize: 9, fontFamily: 'monospace')),
          const SizedBox(height: 4),
          Text(value, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.bold, fontFamily: 'monospace')),
        ],
      ),
    );
  }
}
