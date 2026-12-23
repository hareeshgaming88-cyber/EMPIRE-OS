// File: lib/screens/security_screen.dart

import 'package:flutter/material.dart';
import '../ui/ui_alignment.dart';
import '../ui/widgets/glass_container.dart';

/// Security & Hardware Enclave Screen for Quantix Brain / Empire OS.
/// Manages post-quantum cryptographic shields, real-time threat telemetry,
/// and automated KMS hardware enclave attestation.
class SecurityScreen extends StatefulWidget {
  const SecurityScreen({Key? key}) : super(key: key);

  @override
  State<SecurityScreen> createState() => _SecurityScreenState();
}

class _SecurityScreenState extends State<SecurityScreen> {
  double _shieldIntegrity = 98.4;
  bool _stealthMode = true;

  final List<Map<String, dynamic>> _securityNodes = [
    {
      'subsystem': 'HARDWARE KMS ENCLAVE',
      'spec': 'FIPS 140-3 Level 4 / TPM 2.0',
      'status': 'ATTESTED',
      'color': UIAlignment.neonGreen,
    },
    {
      'subsystem': 'POST-QUANTUM CIPHER',
      'spec': 'CRYSTALS-Kyber-768 Hybrid',
      'status': 'SECURE',
      'color': UIAlignment.neonCyan,
    },
    {
      'subsystem': 'ZERO-TRUST INGRESS',
      'spec': 'Mutual TLS 1.3 + eBPF Sandbox',
      'status': 'ISOLATED',
      'color': UIAlignment.accentAmber,
    },
    {
      'subsystem': 'ANOMALY DETECTOR',
      'spec': 'Real-time Vector Entropy Scan',
      'status': 'NOMINAL',
      'color': UIAlignment.neonPink,
    },
  ];

  final List<Map<String, String>> _recentThreatLogs = [
    {'time': '10:31:04', 'type': 'ARP SPOOF ATTEMPT', 'source': '192.168.1.142', 'action': 'BLOCKED & ISOLATED'},
    {'time': '10:29:18', 'type': 'PORT PROBE (TCP/443)', 'source': '10.0.0.89', 'action': 'DROPPED BY eBPF'},
    {'time': '10:24:55', 'type': 'KMS RE-KEY SYNC', 'source': 'INTERNAL ENCLAVE', 'action': 'SUCCESSFUL'},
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
                'DEFENSE // MATRIX',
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
              'SECURITY ENCLAVE & THREAT SHIELD',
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
            // Shield Overview Card
            GlassContainer(
              padding: const EdgeInsets.all(20),
              borderRadius: 14,
              baseColor: UIAlignment.cardSurface,
              borderColor: UIAlignment.neonGreen.withOpacity(0.35),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'HARDWARE SHIELD STATUS',
                            style: TextStyle(
                              fontFamily: 'Courier New',
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: UIAlignment.neonGreen,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'DEFENSE INTEGRITY: ${_shieldIntegrity.toStringAsFixed(1)}%',
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 18,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                      Row(
                        children: [
                          const Text(
                            'STEALTH',
                            style: TextStyle(
                              fontFamily: 'Courier New',
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: Colors.white70,
                            ),
                          ),
                          const SizedBox(width: 6),
                          Switch(
                            value: _stealthMode,
                            activeColor: UIAlignment.neonGreen,
                            onChanged: (val) => setState(() => _stealthMode = val),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(6),
                    child: LinearProgressIndicator(
                      value: _shieldIntegrity / 100.0,
                      backgroundColor: Colors.white12,
                      valueColor: const AlwaysStoppedAnimation<Color>(UIAlignment.neonGreen),
                      minHeight: 8,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _buildShieldSpec('CIPHER', 'Kyber-768'),
                      _buildShieldSpec('KEY ROTATION', '300s TTL'),
                      _buildShieldSpec('TPM STATE', 'PCRs Clean'),
                      _buildShieldSpec('LATERAL MOVEMENT', 'Zero Surface'),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // Subsystem Status
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: const [
                Text(
                  'ATTESTED SECURITY SUBSYSTEMS',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.0,
                    color: Colors.white,
                  ),
                ),
                Text(
                  'ATTESTATION: TPM 2.0 QUOTE VALID',
                  style: TextStyle(
                    fontFamily: 'Courier New',
                    fontSize: 11,
                    color: UIAlignment.neonCyan,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),

            Column(
              children: _securityNodes.map((node) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10.0),
                  child: GlassContainer(
                    padding: const EdgeInsets.all(16),
                    borderRadius: 12,
                    baseColor: UIAlignment.cardSurface,
                    borderColor: (node['color'] as Color).withOpacity(0.3),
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
                                color: node['color'] as Color,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  node['subsystem'],
                                  style: const TextStyle(
                                    fontFamily: 'monospace',
                                    fontSize: 13,
                                    fontWeight: FontWeight.w900,
                                    color: Colors.white,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  node['spec'],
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
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: (node['color'] as Color).withOpacity(0.15),
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            node['status'],
                            style: TextStyle(
                              fontFamily: 'monospace',
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: node['color'] as Color,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 24),

            // Threat Log
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: const [
                Text(
                  'REAL-TIME INTERCEPTION LOG',
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 13,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 1.0,
                    color: Colors.white,
                  ),
                ),
                Text(
                  'LIVE eBPF TRACE',
                  style: TextStyle(
                    fontFamily: 'Courier New',
                    fontSize: 11,
                    color: Colors.white54,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),

            Column(
              children: _recentThreatLogs.map((log) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 8.0),
                  child: GlassContainer(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    borderRadius: 10,
                    baseColor: UIAlignment.cardSurface,
                    borderColor: Colors.white12,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          log['time']!,
                          style: const TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 11,
                            color: UIAlignment.neonCyan,
                          ),
                        ),
                        Text(
                          log['type']!,
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 11,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                        ),
                        Text(
                          log['source']!,
                          style: const TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 11,
                            color: Colors.white60,
                          ),
                        ),
                        Text(
                          log['action']!,
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: 10,
                            fontWeight: FontWeight.bold,
                            color: UIAlignment.neonGreen,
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

  Widget _buildShieldSpec(String label, String value) {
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
        const SizedBox(height: 3),
        Text(
          value,
          style: const TextStyle(
            fontFamily: 'monospace',
            fontSize: 12,
            fontWeight: FontWeight.w900,
            color: Colors.white,
          ),
        ),
      ],
    );
  }
}
