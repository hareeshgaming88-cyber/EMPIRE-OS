// File: lib/screens/settings_screen.dart

import 'package:flutter/material.dart';
import '../ui/ui_alignment.dart';
import '../ui/widgets/glass_container.dart';

/// Configuration & System Settings Screen for Empire OS / Quantix Brain.
/// Allows toggling:
/// - Neural Model Routing (Gemini 1.5 Flash vs Pro vs Local)
/// - Post-Quantum Kyber-768 Enclave Shielding
/// - Real-time Voice Audio Synthesis Feedback
/// - gRPC Telemetry Refresh Rates
/// - HUD High-Contrast & Glow FX
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({Key? key}) : super(key: key);

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  String _selectedModel = 'gemini-1.5-flash';
  bool _pqcKyberEnabled = true;
  bool _hardwareAttestation = true;
  bool _voiceFeedback = true;
  bool _glowFx = true;
  int _streamRateHz = 30;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 14.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header
            GlassContainer(
              padding: const EdgeInsets.all(18),
              borderRadius: 14,
              baseColor: UIAlignment.cardSurface,
              borderColor: UIAlignment.primaryCyan.withOpacity(0.35),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text(
                        'SYSTEM CONFIGURATION // KERNEL PREFERENCES',
                        style: TextStyle(
                          fontFamily: 'Courier New',
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          color: UIAlignment.primaryCyan,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'OS PLATFORM CONFIGURATION MATRIX',
                        style: TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 16,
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
                      color: UIAlignment.successGreen.withOpacity(0.15),
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(color: UIAlignment.successGreen.withOpacity(0.5)),
                    ),
                    child: const Text(
                      'CONFIG: SYNCED',
                      style: TextStyle(
                        fontFamily: 'monospace',
                        fontSize: 11,
                        fontWeight: FontWeight.w900,
                        color: UIAlignment.successGreen,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),

            // AI Model Configuration
            GlassContainer(
              padding: const EdgeInsets.all(18),
              borderRadius: 14,
              baseColor: UIAlignment.cardSurface,
              borderColor: UIAlignment.primaryCyan.withOpacity(0.25),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'CORE NEURAL ENGINE ROUTING',
                    style: TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 13,
                      fontWeight: FontWeight.w900,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Select the primary inference model for cognitive synthesis and tool calling.',
                    style: TextStyle(fontFamily: 'Courier New', fontSize: 11, color: Colors.white60),
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: _selectedModel,
                    dropdownColor: UIAlignment.backgroundDark,
                    style: const TextStyle(fontFamily: 'monospace', color: Colors.white, fontSize: 13),
                    decoration: InputDecoration(
                      filled: true,
                      fillColor: Colors.black.withOpacity(0.3),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                    items: const [
                      DropdownMenuItem(
                        value: 'gemini-1.5-flash',
                        child: Text("Google Gemini 1.5 Flash (Ultra-low Latency - Recommended)"),
                      ),
                      DropdownMenuItem(
                        value: 'gemini-1.5-pro',
                        child: Text("Google Gemini 1.5 Pro (Deep Reasoning & Complex ASTs)"),
                      ),
                      DropdownMenuItem(
                        value: 'quantix-core-local',
                        child: Text("Quantix-Core Enclave (Local Offline Model via gRPC)"),
                      ),
                    ],
                    onChanged: (val) {
                      if (val != null) setState(() => _selectedModel = val);
                    },
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // Security & Hardware Enclave Settings
            GlassContainer(
              padding: const EdgeInsets.all(18),
              borderRadius: 14,
              baseColor: UIAlignment.cardSurface,
              borderColor: UIAlignment.accentPurple.withOpacity(0.25),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'POST-QUANTUM CRYPTOGRAPHY & HARDWARE ENCLAVE',
                    style: TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 13,
                      fontWeight: FontWeight.w900,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Enforce CRYSTALS-Kyber-768 hybrid key exchange and TPM 2.0 PCR attestation.',
                    style: TextStyle(fontFamily: 'Courier New', fontSize: 11, color: Colors.white60),
                  ),
                  const SizedBox(height: 12),
                  SwitchListTile(
                    title: const Text('CRYSTALS-Kyber-768 Hybrid Encryption', style: TextStyle(fontFamily: 'monospace', fontSize: 12, color: Colors.white)),
                    subtitle: const Text('Protects inter-agent memory bus against quantum interception', style: TextStyle(fontFamily: 'Courier New', fontSize: 10, color: Colors.white54)),
                    value: _pqcKyberEnabled,
                    activeColor: UIAlignment.successGreen,
                    onChanged: (val) => setState(() => _pqcKyberEnabled = val),
                  ),
                  const Divider(color: Colors.white12),
                  SwitchListTile(
                    title: const Text('TPM 2.0 Hardware Quote Verification', style: TextStyle(fontFamily: 'monospace', fontSize: 12, color: Colors.white)),
                    subtitle: const Text('Periodic attestation of cryptographic enclave registers', style: TextStyle(fontFamily: 'Courier New', fontSize: 10, color: Colors.white54)),
                    value: _hardwareAttestation,
                    activeColor: UIAlignment.primaryCyan,
                    onChanged: (val) => setState(() => _hardwareAttestation = val),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // UI & HUD Preferences
            GlassContainer(
              padding: const EdgeInsets.all(18),
              borderRadius: 14,
              baseColor: UIAlignment.cardSurface,
              borderColor: UIAlignment.secondaryAmber.withOpacity(0.25),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'HUD INTERFACE & TELEMETRY STREAMING',
                    style: TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 13,
                      fontWeight: FontWeight.w900,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Visual fidelity and real-time gRPC event dispatch parameters.',
                    style: TextStyle(fontFamily: 'Courier New', fontSize: 11, color: Colors.white60),
                  ),
                  const SizedBox(height: 12),
                  SwitchListTile(
                    title: const Text('Cyberpunk Neon Glow & Shader Shaders', style: TextStyle(fontFamily: 'monospace', fontSize: 12, color: Colors.white)),
                    subtitle: const Text('Dynamic box-shadows, orbital particle glows, and radial halos', style: TextStyle(fontFamily: 'Courier New', fontSize: 10, color: Colors.white54)),
                    value: _glowFx,
                    activeColor: UIAlignment.secondaryAmber,
                    onChanged: (val) => setState(() => _glowFx = val),
                  ),
                  const Divider(color: Colors.white12),
                  SwitchListTile(
                    title: const Text('Tactical Voice Synthesis & Waveform Pulse', style: TextStyle(fontFamily: 'monospace', fontSize: 12, color: Colors.white)),
                    subtitle: const Text('Speech-to-text acoustic confidence and wave animation', style: TextStyle(fontFamily: 'Courier New', fontSize: 10, color: Colors.white54)),
                    value: _voiceFeedback,
                    activeColor: UIAlignment.primaryCyan,
                    onChanged: (val) => setState(() => _voiceFeedback = val),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
