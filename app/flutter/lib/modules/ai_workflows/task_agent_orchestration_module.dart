// File: lib/modules/ai_workflows/task_agent_orchestration_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class SentinelAgent {
  final String callsign;
  final String role;
  final String engine;
  final String status;
  final int latencyMs;
  final double confidence;
  final Color color;
  final String currentTask;

  const SentinelAgent({
    required this.callsign,
    required this.role,
    required this.engine,
    required this.status,
    required this.latencyMs,
    required this.confidence,
    required this.color,
    required this.currentTask,
  });
}

class TaskAgentOrchestrationModule extends StatefulWidget {
  final bool isHud;

  const TaskAgentOrchestrationModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<TaskAgentOrchestrationModule> createState() => _TaskAgentOrchestrationModuleState();
}

class _TaskAgentOrchestrationModuleState extends State<TaskAgentOrchestrationModule> {
  final List<SentinelAgent> _agents = const [
    SentinelAgent(
      callsign: "SENTINEL-ALPHA // MCP",
      role: "Model Context Protocol & Swarm Governor",
      engine: "Groq LPU Turbo",
      status: "STREAMING",
      latencyMs: 14,
      confidence: 0.99,
      color: CyberpunkTheme.neonCyan,
      currentTask: "Orchestrating sub-agent execution graph for user directive",
    ),
    SentinelAgent(
      callsign: "SENTINEL-BETA // MEMORY",
      role: "Vector Knowledge & Semantic Buffering",
      engine: "Hive Embeddings",
      status: "IDLE",
      latencyMs: 6,
      confidence: 0.96,
      color: CyberpunkTheme.neonAmber,
      currentTask: "Indexed 1,420 nodes in semantic vector space",
    ),
    SentinelAgent(
      callsign: "SENTINEL-GAMMA // SHIELD",
      role: "Zero-Trust TPM 2.0 & Enclave Security",
      engine: "KMS Hardware Enclave",
      status: "VERIFIED",
      latencyMs: 1,
      confidence: 1.0,
      color: CyberpunkTheme.neonPink,
      currentTask: "Audited Kyber-768 quantum handshake session tokens",
    ),
    SentinelAgent(
      callsign: "SENTINEL-DELTA // FORGE",
      role: "AST Code Synthesis & Flutter Compiler",
      engine: "Gemini 1.5 Pro",
      status: "WORKING",
      latencyMs: 82,
      confidence: 0.98,
      color: CyberpunkTheme.neonPurple,
      currentTask: "Compiling responsive mobile simulator Flutter widgets",
    ),
    SentinelAgent(
      callsign: "SENTINEL-EPSILON // SONIC",
      role: "Acoustic Audio Waveform & Speech-to-Intent",
      engine: "Acoustic DSP Core",
      status: "STANDBY",
      latencyMs: 8,
      confidence: 0.95,
      color: CyberpunkTheme.neonGreen,
      currentTask: "Monitoring dual-microphone array for tactical trigger wake-word",
    ),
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
                    child: Icon(Icons.smart_toy, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "TASK AGENT ORCHESTRATION // SENTINEL SWARM",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Multi-Agent Parallel Execution Mesh & Task Routing",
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
                label: "SWARM HEALTH: 100%",
                color: CyberpunkTheme.neonGreen,
                icon: Icons.hub,
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Swarm Cards Grid
          Expanded(
            child: ListView.builder(
              itemCount: _agents.length,
              itemBuilder: (context, idx) {
                final agent = _agents[idx];
                return Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: agent.color.withOpacity(0.4)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: agent.color.withOpacity(0.15),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: agent.color),
                        ),
                        child: Icon(Icons.hub, color: agent.color, size: 18),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Text(
                                  agent.callsign,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                    fontFamily: 'monospace',
                                  ),
                                ),
                                const SizedBox(width: 8),
                                CyberBadge(label: agent.status, color: agent.color),
                              ],
                            ),
                            const SizedBox(height: 2),
                            Text(
                              agent.currentTask,
                              style: TextStyle(
                                color: isHud ? Colors.white70 : CyberpunkTheme.normalTextSub,
                                fontSize: 11,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            "${agent.latencyMs}ms",
                            style: TextStyle(
                              color: agent.color,
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              fontFamily: 'monospace',
                            ),
                          ),
                          Text(
                            "Confidence ${(agent.confidence * 100).toInt()}%",
                            style: const TextStyle(color: Colors.white38, fontSize: 10),
                          ),
                        ],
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
