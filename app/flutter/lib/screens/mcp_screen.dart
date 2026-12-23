// File: lib/screens/mcp_screen.dart

import 'package:flutter/material.dart';
import '../ui/ui_alignment.dart';
import '../ui/widgets/glass_container.dart';

/// Model Context Protocol (MCP) Management Screen for Quantix Brain / Empire OS.
/// Controls active tool servers, JSON-RPC 2.0 transports, and autonomous capabilities.
class MCPScreen extends StatefulWidget {
  const MCPScreen({Key? key}) : super(key: key);

  @override
  State<MCPScreen> createState() => _MCPScreenState();
}

class _MCPScreenState extends State<MCPScreen> {
  final List<Map<String, dynamic>> _mcpServers = [
    {
      'name': 'Local Enclave MCP',
      'uri': 'stdio://quantix-core/tools',
      'status': 'ONLINE',
      'latency': '1.2ms',
      'toolsCount': 8,
      'color': UIAlignment.neonGreen,
      'enabled': true,
    },
    {
      'name': 'Network Recon MCP',
      'uri': 'sse://127.0.0.1:8080/mcp',
      'status': 'ONLINE',
      'latency': '4.8ms',
      'toolsCount': 5,
      'color': UIAlignment.neonCyan,
      'enabled': true,
    },
    {
      'name': 'KMS Crypto Enclave MCP',
      'uri': 'ipc:///run/quantix/kms.sock',
      'status': 'ONLINE',
      'latency': '0.9ms',
      'toolsCount': 3,
      'color': UIAlignment.accentAmber,
      'enabled': true,
    },
    {
      'name': 'Post-Quantum Bridge MCP',
      'uri': 'sse://remote.quantix.internal:9443/mcp',
      'status': 'STANDBY',
      'latency': '18.4ms',
      'toolsCount': 6,
      'color': UIAlignment.neonPink,
      'enabled': false,
    },
  ];

  final List<Map<String, String>> _registeredTools = [
    {'name': 'scanNetwork', 'server': 'Network Recon MCP', 'desc': 'Subnet port audit & CVE enumeration'},
    {'name': 'checkKmsAttestation', 'server': 'KMS Crypto Enclave MCP', 'desc': 'Hardware TPM key attestation'},
    {'name': 'queryTelemetry', 'server': 'Local Enclave MCP', 'desc': 'High-frequency telemetry stream fetch'},
    {'name': 'adjustShieldPower', 'server': 'Local Enclave MCP', 'desc': 'Distribute avionics energy matrices'},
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
                color: UIAlignment.neonCyan.withOpacity(0.15),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: UIAlignment.neonCyan.withOpacity(0.5)),
              ),
              child: const Text(
                'MCP // RUNTIME',
                style: TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: UIAlignment.neonCyan,
                ),
              ),
            ),
            const SizedBox(width: 12),
            const Text(
              'MODEL CONTEXT PROTOCOL HUB',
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
            // Status Header Banner
            GlassContainer(
              padding: const EdgeInsets.all(18),
              borderRadius: 14,
              baseColor: UIAlignment.cardSurface,
              borderColor: UIAlignment.neonCyan.withOpacity(0.35),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text(
                        'MCP PROTOCOL SPECIFICATION 2024-11-05',
                        style: TextStyle(
                          fontFamily: 'Courier New',
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: UIAlignment.neonCyan,
                        ),
                      ),
                      SizedBox(height: 6),
                      Text(
                        'JSON-RPC 2.0 STREAMING ARCHITECTURE ACTIVE',
                        style: TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 15,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 0.8,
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
                      '3 SERVERS SYNCED',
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
            ),
            const SizedBox(height: 24),

            // Server Section
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: const [
                Text(
                  'CONNECTED TOOL SERVERS',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.0,
                    color: Colors.white,
                  ),
                ),
                Text(
                  'TRANSPORT: STDIO / SSE',
                  style: TextStyle(
                    fontFamily: 'Courier New',
                    fontSize: 11,
                    color: Colors.white54,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),

            // Server Cards
            Column(
              children: _mcpServers.map((server) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12.0),
                  child: GlassContainer(
                    padding: const EdgeInsets.all(16),
                    borderRadius: 12,
                    baseColor: UIAlignment.cardSurface,
                    borderColor: (server['color'] as Color).withOpacity(0.3),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 10,
                              height: 10,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: server['color'] as Color,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  server['name'],
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 13,
                                    fontWeight: FontWeight.w900,
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  server['uri'],
                                  style: const TextStyle(
                                    fontFamily: 'Courier New',
                                    fontSize: 10,
                                    color: Colors.white54,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                        Row(
                          children: [
                            Text(
                              "${server['toolsCount']} tools",
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 11,
                                color: Colors.white70,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Text(
                              server['latency'],
                              style: TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                                color: server['color'] as Color,
                              ),
                            ),
                            const SizedBox(width: 8),
                            Switch(
                              value: server['enabled'] as bool,
                              activeColor: server['color'] as Color,
                              onChanged: (val) {
                                setState(() {
                                  server['enabled'] = val;
                                });
                              },
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 24),

            // Registered Tools Section
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: const [
                Text(
                  'EXPOSED AUTONOMOUS TOOLS',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.0,
                    color: Colors.white,
                  ),
                ),
                Text(
                  'SCHEMA: OPENAPI COMPLIANT',
                  style: TextStyle(
                    fontFamily: 'Courier New',
                    fontSize: 11,
                    color: Colors.white54,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),

            // Tool List
            Column(
              children: _registeredTools.map((tool) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8.0),
                  child: GlassContainer(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    borderRadius: 10,
                    baseColor: UIAlignment.cardSurface,
                    borderColor: Colors.white12,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.build_circle_outlined, color: UIAlignment.neonCyan, size: 16),
                            const SizedBox(width: 10),
                            Text(
                              tool['name']!,
                              style: const TextStyle(
                                fontFamily: 'monospace',
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                color: UIAlignment.neonCyan,
                              ),
                            ),
                          ],
                        ),
                        Text(
                          tool['desc']!,
                          style: const TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 11,
                            color: Colors.white60,
                          ),
                        ),
                        Text(
                          tool['server']!,
                          style: const TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 10,
                            color: Colors.white38,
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
}
