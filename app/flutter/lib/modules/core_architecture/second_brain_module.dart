// File: lib/modules/core_architecture/second_brain_module.dart
import 'dart:math';
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class BrainNode {
  final String id;
  final String label;
  final String cluster;
  Offset position;
  final Color color;
  final int connections;

  BrainNode({
    required this.id,
    required this.label,
    required this.cluster,
    required this.position,
    required this.color,
    required this.connections,
  });
}

class SecondBrainModule extends StatefulWidget {
  final bool isHud;

  const SecondBrainModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<SecondBrainModule> createState() => _SecondBrainModuleState();
}

class _SecondBrainModuleState extends State<SecondBrainModule>
    with SingleTickerProviderStateMixin {
  late AnimationController _animController;
  String _selectedCluster = "All";
  BrainNode? _selectedNode;

  final List<BrainNode> _nodes = [
    BrainNode(id: "n1", label: "Quantum Kernel Enclave", cluster: "Security", position: const Offset(140, 100), color: CyberpunkTheme.neonPink, connections: 4),
    BrainNode(id: "n2", label: "Groq LPU Fast Path", cluster: "Compute", position: const Offset(280, 80), color: CyberpunkTheme.neonCyan, connections: 5),
    BrainNode(id: "n3", label: "Vector Hive Embeddings", cluster: "Memory", position: const Offset(210, 190), color: CyberpunkTheme.neonAmber, connections: 6),
    BrainNode(id: "n4", label: "Sentinels Coordination", cluster: "Agents", position: const Offset(380, 160), color: CyberpunkTheme.neonGreen, connections: 4),
    BrainNode(id: "n5", label: "AST Code Synthesis", cluster: "Dev", position: const Offset(460, 90), color: CyberpunkTheme.neonPurple, connections: 3),
    BrainNode(id: "n6", label: "802.11 NetSec Auditor", cluster: "Security", position: const Offset(120, 240), color: CyberpunkTheme.neonPink, connections: 2),
    BrainNode(id: "n7", label: "Handoff Bundle ZIP", cluster: "Dev", position: const Offset(360, 260), color: CyberpunkTheme.neonCyan, connections: 3),
  ];

  @override
  void initState() {
    super.initState();
    _animController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 4),
    )..repeat();
    _selectedNode = _nodes[2]; // Default to Vector Hive
  }

  @override
  void dispose() {
    _animController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isHud = widget.isHud;
    final primaryColor = isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud ? CyberpunkTheme.neonCyan.withOpacity(0.3) : CyberpunkTheme.normalBorder;

    final filteredNodes = _selectedCluster == "All"
        ? _nodes
        : _nodes.where((n) => n.cluster == _selectedCluster).toList();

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
                    child: Icon(Icons.hub, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "SECOND BRAIN // VECTOR KNOWLEDGE GRAPH",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Node-based Semantic Associative Memory & Vector Cluster Visualizer",
                        style: TextStyle(
                          color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ],
              ),

              // Cluster Filter Chips
              Row(
                children: ["All", "Security", "Compute", "Memory", "Agents", "Dev"].map((c) {
                  final isSel = _selectedCluster == c;
                  return Padding(
                    padding: const EdgeInsets.only(left: 6),
                    child: InkWell(
                      onTap: () => setState(() => _selectedCluster = c),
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
                          c,
                          style: TextStyle(
                            color: isSel ? primaryColor : (isHud ? Colors.white70 : CyberpunkTheme.normalTextSub),
                            fontSize: 10,
                            fontFamily: 'monospace',
                            fontWeight: isSel ? FontWeight.bold : FontWeight.normal,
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

          // Main Graph Canvas and Inspector
          Expanded(
            child: Row(
              children: [
                // Interactive 60 FPS Canvas with Synapse Connections
                Expanded(
                  flex: 7,
                  child: Container(
                    decoration: BoxDecoration(
                      color: isHud ? Colors.black.withOpacity(0.45) : CyberpunkTheme.normalBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: borderColor.withOpacity(0.4)),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Stack(
                        children: [
                          // Connected lines painter
                          AnimatedBuilder(
                            animation: _animController,
                            builder: (context, _) {
                              return CustomPaint(
                                size: Size.infinite,
                                painter: GraphSynapsePainter(
                                  nodes: filteredNodes,
                                  animProgress: _animController.value,
                                  highlightColor: primaryColor,
                                ),
                              );
                            },
                          ),

                          // Render Interactive Nodes
                          ...filteredNodes.map((node) {
                            final isSel = _selectedNode?.id == node.id;
                            return Positioned(
                              left: node.position.dx,
                              top: node.position.dy,
                              child: GestureDetector(
                                onTap: () => setState(() => _selectedNode = node),
                                onPanUpdate: (details) {
                                  setState(() {
                                    node.position += details.delta;
                                  });
                                },
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: node.color.withOpacity(0.2),
                                    borderRadius: BorderRadius.circular(20),
                                    border: Border.all(
                                      color: isSel ? Colors.white : node.color,
                                      width: isSel ? 2.0 : 1.2,
                                    ),
                                    boxShadow: [
                                      BoxShadow(
                                        color: node.color.withOpacity(isSel ? 0.6 : 0.25),
                                        blurRadius: isSel ? 16 : 8,
                                      ),
                                    ],
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Container(
                                        width: 8,
                                        height: 8,
                                        decoration: BoxDecoration(
                                          color: node.color,
                                          shape: BoxShape.circle,
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      Text(
                                        node.label,
                                        style: TextStyle(
                                          color: isSel ? Colors.white : Colors.white70,
                                          fontSize: 10,
                                          fontWeight: isSel ? FontWeight.bold : FontWeight.w500,
                                          fontFamily: 'monospace',
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            );
                          }).toList(),
                        ],
                      ),
                    ),
                  ),
                ),

                const SizedBox(width: 14),

                // Node Inspector Sidebar
                Expanded(
                  flex: 4,
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: isHud ? Colors.black.withOpacity(0.35) : CyberpunkTheme.normalBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: (_selectedNode?.color ?? primaryColor).withOpacity(0.4)),
                    ),
                    child: _selectedNode == null
                        ? const Center(child: Text("Select node to inspect vector metadata"))
                        : Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                "NODE VECTOR METADATA",
                                style: TextStyle(
                                  color: _selectedNode!.color,
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                  fontFamily: 'monospace',
                                ),
                              ),
                              const SizedBox(height: 10),
                              Text(
                                _selectedNode!.label,
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 15,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                              const SizedBox(height: 4),
                              CyberBadge(label: "CLUSTER: ${_selectedNode!.cluster}", color: _selectedNode!.color),
                              const SizedBox(height: 14),
                              _metaRow("Node ID", _selectedNode!.id),
                              _metaRow("Synaptic Arcs", "${_selectedNode!.connections} cross-edges"),
                              _metaRow("Cosine Proximity", "0.9412"),
                              _metaRow("Last Ingestion", "24ms ago"),
                              const Spacer(),
                              CyberButton(
                                label: "QUERY VECTOR CLUSTER",
                                color: _selectedNode!.color,
                                isSmall: true,
                                onPressed: () {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        "Vector search query fired across cluster ${_selectedNode!.cluster}.",
                                        style: const TextStyle(fontFamily: 'monospace'),
                                      ),
                                    ),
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

  Widget _metaRow(String k, String v) {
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

class GraphSynapsePainter extends CustomPainter {
  final List<BrainNode> nodes;
  final double animProgress;
  final Color highlightColor;

  GraphSynapsePainter({
    required this.nodes,
    required this.animProgress,
    required this.highlightColor,
  });

  @override
  void paint(Canvas canvas, Size size) {
    if (nodes.length < 2) return;

    final linePaint = Paint()
      ..color = highlightColor.withOpacity(0.18)
      ..strokeWidth = 1.0
      ..style = PaintingStyle.stroke;

    final pulsePaint = Paint()
      ..color = highlightColor.withOpacity(0.8)
      ..strokeWidth = 2.0;

    for (int i = 0; i < nodes.length; i++) {
      for (int j = i + 1; j < nodes.length; j++) {
        final p1 = nodes[i].position + const Offset(50, 15);
        final p2 = nodes[j].position + const Offset(50, 15);

        canvas.drawLine(p1, p2, linePaint);

        // Animated traveling packet dot
        final t = (animProgress + (i * 0.15) + (j * 0.1)) % 1.0;
        final packetX = p1.dx + (p2.dx - p1.dx) * t;
        final packetY = p1.dy + (p2.dy - p1.dy) * t;

        canvas.drawCircle(Offset(packetX, packetY), 2.0, pulsePaint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant GraphSynapsePainter oldDelegate) => true;
}
