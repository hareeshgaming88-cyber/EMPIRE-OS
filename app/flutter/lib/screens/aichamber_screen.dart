// File: lib/screens/aichamber_screen.dart

import 'package:flutter/material.dart';
import '../ui/ui_alignment.dart';
import '../ui/widgets/glass_container.dart';

/// AI Chamber Screen for Quantix Brain / Empire OS.
/// Oversees neural subnet coordination, specialized autonomous agent threads,
/// and live latency telemetries.
class AIChamberScreen extends StatefulWidget {
  const AIChamberScreen({Key? key}) : super(key: key);

  @override
  State<AIChamberScreen> createState() => _AIChamberScreenState();
}

class _AIChamberScreenState extends State<AIChamberScreen> {
  final List<Map<String, dynamic>> _agents = [
    {
      'name': 'CODER // L6',
      'role': 'Full-Stack Code Synthesis & AST Patching',
      'status': 'ACTIVE',
      'load': 78,
      'latency': '12ms',
      'color': UIAlignment.neonCyan,
      'model': 'gemini-1.5-flash',
    },
    {
      'name': 'AEGIS // L4',
      'role': 'Post-Quantum Threat Detection & Shielding',
      'status': 'MONITORING',
      'load': 34,
      'latency': '9ms',
      'color': UIAlignment.neonPink,
      'model': 'kyber-768-enclave',
    },
    {
      'name': 'SCOUT // L5',
      'role': 'Deep Research & Vector Embeddings Index',
      'status': 'INDEXING',
      'load': 52,
      'latency': '24ms',
      'color': UIAlignment.accentAmber,
      'model': 'gemini-1.5-pro',
    },
    {
      'name': 'ARCHITECT // L1',
      'role': 'System Topography & Memory State Master',
      'status': 'SYNCHRONIZED',
      'load': 18,
      'latency': '4ms',
      'color': UIAlignment.neonGreen,
      'model': 'quantix-core-v2',
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: UIAlignment.backgroundDark,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: UIAlignment.neonPink.withOpacity(0.15),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: UIAlignment.neonPink.withOpacity(0.5)),
              ),
              child: const Text(
                'NEURAL // HUB',
                style: TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: UIAlignment.neonPink,
                ),
              ),
            ),
            const SizedBox(width: 12),
            const Text(
              'AI CHAMBER & MULTI-AGENT SWARM',
              style: TextStyle(
                fontFamily: 'monospace',
                fontSize: 14,
                fontWeight: FontWeight.w900,
                letterSpacing: 1.1,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
      body: SingleChildScrollView(
        padding: UIAlignment.paddingScreen,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Chamber Overview Card
            GlassContainer(
              padding: const EdgeInsets.all(20),
              borderRadius: 14,
              baseColor: UIAlignment.cardSurface,
              borderColor: UIAlignment.neonPink.withOpacity(0.3),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: const [
                          Text(
                            'AUTONOMOUS AGENT ORCHESTRATOR',
                            style: TextStyle(
                              fontFamily: 'Courier New',
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: UIAlignment.neonPink,
                            ),
                          ),
                          SizedBox(height: 6),
                          Text(
                            '4 SPECIALIZED SUBROUTINES ACTIVE',
                            style: TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 16,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: UIAlignment.neonGreen.withOpacity(0.15),
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: UIAlignment.neonGreen.withOpacity(0.5)),
                        ),
                        child: const Text(
                          'STATUS: LOCKSTEP',
                          style: TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 11,
                            fontWeight: FontWeight.w900,
                            color: UIAlignment.neonGreen,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  const Divider(color: Colors.white12),
                  const SizedBox(height: 12),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _buildMetricItem('TOTAL THREADS', '64 Concurrent'),
                      _buildMetricItem('NEURAL BANDWIDTH', '1.8 TB/s'),
                      _buildMetricItem('AVG LATENCY', '12.2ms'),
                      _buildMetricItem('SAFETY ALIGNMENT', '99.98%'),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // Agent Swarm Header
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: const [
                Text(
                  'SPECIALIZED AGENT NODES',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.0,
                    color: Colors.white,
                  ),
                ),
                Text(
                  'MODEL: GOOGLE GEMINI 1.5 FLASH CORE',
                  style: TextStyle(
                    fontFamily: 'Courier New',
                    fontSize: 11,
                    color: Colors.white54,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),

            // Agent Cards
            Column(
              children: _agents.map((agent) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 14.0),
                  child: GlassContainer(
                    padding: const EdgeInsets.all(18),
                    borderRadius: 12,
                    baseColor: UIAlignment.cardSurface,
                    borderColor: (agent['color'] as Color).withOpacity(0.35),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Row(
                              children: [
                                Container(
                                  width: 10,
                                  height: 10,
                                  decoration: BoxDecoration(
                                    shape: BoxShape.circle,
                                    color: agent['color'] as Color,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Text(
                                  agent['name'],
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 14,
                                    fontWeight: FontWeight.w900,
                                    letterSpacing: 0.8,
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.white.withOpacity(0.08),
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: Text(
                                    agent['model'],
                                    style: const TextStyle(
                                      fontFamily: 'Courier New',
                                      fontSize: 10,
                                      color: Colors.white70,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            Text(
                              agent['status'],
                              style: TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                color: agent['color'] as Color,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(
                          agent['role'],
                          style: const TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 12,
                            color: Colors.white70,
                          ),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              "COMPUTE LOAD: ${agent['load']}%",
                              style: const TextStyle(
                                fontFamily: 'Courier New',
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                color: Colors.white54,
                              ),
                            ),
                            Text(
                              "LATENCY: ${agent['latency']}",
                              style: TextStyle(
                                fontFamily: 'Courier New',
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                color: agent['color'] as Color,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(4),
                          child: LinearProgressIndicator(
                            value: (agent['load'] as int) / 100.0,
                            backgroundColor: Colors.white12,
                            valueColor: AlwaysStoppedAnimation<Color>(agent['color'] as Color),
                            minHeight: 5,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMetricItem(String label, String value) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(
            fontFamily: 'Courier New',
            fontSize: 10,
            color: Colors.white54,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 13,
            fontWeight: FontWeight.w900,
            color: Colors.white,
          ),
        ),
      ],
    );
  }
}
