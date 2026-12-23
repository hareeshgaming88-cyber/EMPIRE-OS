// File: lib/modules/security_networking/security_sandbox_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class SecuritySandboxModule extends StatefulWidget {
  final bool isHud;

  const SecuritySandboxModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<SecuritySandboxModule> createState() => _SecuritySandboxModuleState();
}

class _SecuritySandboxModuleState extends State<SecuritySandboxModule> {
  bool _enclaveLocked = true;
  String _lastAuditResult = "ALL 12 ZERO-TRUST CAPABILITIES ENFORCED // NO LEAKS";

  final List<Map<String, dynamic>> _enclaveTokens = [
    {
      "token": "tok_sec_enclave_0x99A",
      "capability": "FILESYSTEM_SANDBOX_READ_ONLY",
      "algorithm": "Kyber-768 ML-KEM",
      "valid": true,
    },
    {
      "token": "tok_sec_enclave_0x77B",
      "capability": "GRPC_IPC_CHANNEL_MUTUAL_TLS",
      "algorithm": "ECDSA-P384 + SHA-384",
      "valid": true,
    },
    {
      "token": "tok_sec_enclave_0x44C",
      "capability": "LPU_MODEL_CONTEXT_ISOLATION",
      "algorithm": "AES-256-GCM Hardware Sealed",
      "valid": true,
    },
    {
      "token": "tok_sec_enclave_0x11D",
      "capability": "RAW_SOCKET_NETSEC_SNIFFER",
      "algorithm": "TPM 2.0 PCR-7 Attested",
      "valid": true,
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
                      color: CyberpunkTheme.neonPink.withOpacity(0.15),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: CyberpunkTheme.neonPink.withOpacity(0.6)),
                    ),
                    child: const Icon(Icons.security, color: CyberpunkTheme.neonPink, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        "KMS DEFENSE SANDBOX // TPM 2.0 ZERO-TRUST ENCLAVE",
                        style: TextStyle(
                          color: CyberpunkTheme.neonPink,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Post-Quantum Kyber-768 Token Auditing & Sandboxed Execution",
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
                label: _enclaveLocked ? "ENCLAVE LOCKED" : "ENCLAVE UNSEALED",
                color: _enclaveLocked ? CyberpunkTheme.neonGreen : CyberpunkTheme.neonPink,
                icon: _enclaveLocked ? Icons.lock : Icons.lock_open,
                isSmall: true,
                onPressed: () => setState(() => _enclaveLocked = !_enclaveLocked),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Audit status banner
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: CyberpunkTheme.neonGreen.withOpacity(0.35)),
            ),
            child: Row(
              children: [
                const Icon(Icons.verified_user, color: CyberpunkTheme.neonGreen, size: 18),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    _lastAuditResult,
                    style: const TextStyle(
                      color: CyberpunkTheme.neonGreen,
                      fontSize: 11,
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                CyberButton(
                  label: "RE-AUDIT",
                  color: CyberpunkTheme.neonGreen,
                  isSmall: true,
                  onPressed: () {
                    setState(() {
                      _lastAuditResult = "AUDIT ATTESTED BY HARDWARE PCR HASH: VALID";
                    });
                  },
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Tokens List
          Expanded(
            child: ListView.builder(
              itemCount: _enclaveTokens.length,
              itemBuilder: (context, idx) {
                final item = _enclaveTokens[idx];
                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isHud ? Colors.black.withOpacity(0.3) : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: borderColor.withOpacity(0.4)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.key, color: CyberpunkTheme.neonAmber, size: 18),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item["token"] as String,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 12,
                                fontWeight: FontWeight.bold,
                                fontFamily: 'monospace',
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              "${item["capability"]} • ${item["algorithm"]}",
                              style: TextStyle(
                                color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                                fontSize: 10.5,
                                fontFamily: 'monospace',
                              ),
                            ),
                          ],
                        ),
                      ),
                      CyberBadge(label: "VERIFIED", color: CyberpunkTheme.neonGreen),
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
