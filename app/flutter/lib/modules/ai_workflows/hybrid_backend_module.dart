// File: lib/modules/ai_workflows/hybrid_backend_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class HybridBackendModule extends StatefulWidget {
  final bool isHud;

  const HybridBackendModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<HybridBackendModule> createState() => _HybridBackendModuleState();
}

class _HybridBackendModuleState extends State<HybridBackendModule> {
  String _selectedEngine = "Groq LPU Turbo";
  bool _autoFallbackEnabled = true;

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
                    child: Icon(Icons.alt_route, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "HYBRID BACKEND MANAGER // TRI-ENGINE ROUTER",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Dynamic Failover between Groq LPU (18ms), Gemini 1.5, and Air-Gapped Local Ollama",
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
                label: "ROUTER: ZERO-LOSS",
                color: CyberpunkTheme.neonGreen,
                icon: Icons.shield,
              ),
            ],
          ),

          const SizedBox(height: 16),

          // 3 Backend Cards (Groq / Gemini / Ollama)
          Expanded(
            child: Row(
              children: [
                _buildEngineCard(
                  name: "Groq LPU Turbo",
                  badge: "18ms • LPU CHIP",
                  throughput: "450 t/s",
                  latency: "18.2ms",
                  color: CyberpunkTheme.neonCyan,
                  icon: Icons.bolt,
                  desc: "Ultra-low-latency deterministic token generation for real-time speech and interactive UI actions.",
                  isSelected: _selectedEngine == "Groq LPU Turbo",
                  onSelect: () => setState(() => _selectedEngine = "Groq LPU Turbo"),
                ),
                const SizedBox(width: 12),
                _buildEngineCard(
                  name: "Google Gemini 1.5",
                  badge: "1M CONTEXT",
                  throughput: "120 t/s",
                  latency: "140ms",
                  color: CyberpunkTheme.neonGreen,
                  icon: Icons.auto_awesome,
                  desc: "Massive context reasoning for architectural AST synthesis, code refactors, and research memory.",
                  isSelected: _selectedEngine == "Google Gemini 1.5",
                  onSelect: () => setState(() => _selectedEngine = "Google Gemini 1.5"),
                ),
                const SizedBox(width: 12),
                _buildEngineCard(
                  name: "Ollama (Local Fallback)",
                  badge: "AIR-GAPPED",
                  throughput: "45 t/s",
                  latency: "28ms",
                  color: CyberpunkTheme.neonAmber,
                  icon: Icons.memory,
                  desc: "Zero-network offline model runner for mission-critical defense and isolated network operations.",
                  isSelected: _selectedEngine == "Ollama (Local Fallback)",
                  onSelect: () => setState(() => _selectedEngine = "Ollama (Local Fallback)"),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Fallback Strategy Bar
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: isHud ? Colors.black.withOpacity(0.3) : CyberpunkTheme.normalBg,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: borderColor.withOpacity(0.4)),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    Icon(Icons.sync_alt, color: primaryColor, size: 16),
                    const SizedBox(width: 8),
                    Text(
                      "Automatic Cloud -> Local Fallback Circuit Breaker:",
                      style: TextStyle(
                        color: isHud ? Colors.white70 : CyberpunkTheme.normalText,
                        fontSize: 11,
                        fontFamily: 'monospace',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      _autoFallbackEnabled ? "ENABLED (150ms timeout)" : "DISABLED (MANUAL)",
                      style: TextStyle(
                        color: _autoFallbackEnabled ? CyberpunkTheme.neonGreen : CyberpunkTheme.neonPink,
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
                Switch(
                  value: _autoFallbackEnabled,
                  activeColor: primaryColor,
                  onChanged: (val) => setState(() => _autoFallbackEnabled = val),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEngineCard({
    required String name,
    required String badge,
    required String throughput,
    required String latency,
    required Color color,
    required IconData icon,
    required String desc,
    required bool isSelected,
    required VoidCallback onSelect,
  }) {
    final isHud = widget.isHud;
    return Expanded(
      child: InkWell(
        onTap: onSelect,
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: isSelected
                ? color.withOpacity(0.15)
                : (isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(
              color: isSelected ? color : color.withOpacity(0.3),
              width: isSelected ? 2.0 : 1.0,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Icon(icon, color: color, size: 22),
                  CyberBadge(label: badge, color: color),
                ],
              ),
              const SizedBox(height: 12),
              Text(
                name,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                desc,
                style: TextStyle(
                  color: isHud ? Colors.white70 : CyberpunkTheme.normalTextSub,
                  fontSize: 11,
                  height: 1.35,
                ),
              ),
              const Spacer(),
              Divider(color: color.withOpacity(0.3)),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text("Throughput: $throughput", style: TextStyle(color: color, fontSize: 10, fontFamily: 'monospace')),
                  Text("Latency: $latency", style: const TextStyle(color: Colors.white60, fontSize: 10, fontFamily: 'monospace')),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
