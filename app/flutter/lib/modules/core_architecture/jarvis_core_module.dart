// File: lib/modules/core_architecture/jarvis_core_module.dart
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../providers/os_state_provider.dart';
import '../../providers/telemetry_provider.dart';
import '../../ui/widgets/cyber_widgets.dart';

class JarvisCoreModule extends StatefulWidget {
  final bool isHud;

  const JarvisCoreModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<JarvisCoreModule> createState() => _JarvisCoreModuleState();
}

class _JarvisCoreModuleState extends State<JarvisCoreModule>
    with SingleTickerProviderStateMixin {
  late AnimationController _waveController;
  final TextEditingController _inputController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _waveController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    )..repeat();
  }

  @override
  void dispose() {
    _waveController.dispose();
    _inputController.dispose();
    super.dispose();
  }

  void _dispatch(String cmd) {
    if (cmd.trim().isEmpty) return;
    final os = Provider.of<OSStateProvider>(context, listen: false);
    final telemetry = Provider.of<TelemetryProvider>(context, listen: false);

    os.submitDirective(cmd);
    telemetry.processDirective(cmd);
    _inputController.clear();
  }

  @override
  Widget build(BuildContext context) {
    final os = Provider.of<OSStateProvider>(context);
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
                    child: Icon(Icons.psychology, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "JARVIS CORE // CENTRAL COMMAND",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 14,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Multimodal Cognitive Bus & LPU Dispatcher",
                        style: TextStyle(
                          color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ],
              ),

              // Active LLM Engine Selector
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: isHud ? CyberpunkTheme.darkSlate : CyberpunkTheme.normalBg,
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: borderColor),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: os.activeLlmBackend,
                    dropdownColor: isHud ? CyberpunkTheme.darkSlate : CyberpunkTheme.normalCard,
                    icon: Icon(Icons.arrow_drop_down, color: primaryColor, size: 18),
                    style: TextStyle(
                      color: primaryColor,
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      fontFamily: 'monospace',
                    ),
                    items: os.availableBackends.map((engine) {
                      return DropdownMenuItem(
                        value: engine,
                        child: Text(engine),
                      );
                    }).toList(),
                    onChanged: (val) {
                      if (val != null) os.setLlmBackend(val);
                    },
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Acoustic Audio Waveform (60 FPS animated bars)
          Container(
            height: 52,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            decoration: BoxDecoration(
              color: isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: borderColor.withOpacity(0.4)),
            ),
            child: AnimatedBuilder(
              animation: _waveController,
              builder: (context, _) {
                return Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: List.generate(42, (idx) {
                    final phase = (idx / 42.0) * 2 * pi;
                    final t = _waveController.value * 2 * pi;
                    final h = ((sin(phase + t) + cos(2 * phase - t)).abs() / 2.0) * 38.0 + 6.0;
                    final barColor = idx % 2 == 0 ? primaryColor : CyberpunkTheme.neonAmber;

                    return Container(
                      width: 3.2,
                      height: os.isVoiceListening ? h : (h * 0.45).clamp(4.0, 18.0),
                      decoration: BoxDecoration(
                        color: barColor.withOpacity(os.isVoiceListening ? 0.9 : 0.4),
                        borderRadius: BorderRadius.circular(2),
                      ),
                    );
                  }),
                );
              },
            ),
          ),

          const SizedBox(height: 14),

          // Tactical Quick Directives
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              CyberButton(
                label: "⚡ Groq Turbo 2x",
                isSmall: true,
                onPressed: () => _dispatch("ENABLE_GROQ_TURBO_INFERENCE"),
              ),
              CyberButton(
                label: "🛡️ KMS Audit Enclave",
                color: CyberpunkTheme.neonGreen,
                isSmall: true,
                onPressed: () => _dispatch("AUDIT_KMS_TPM2_ENCLAVE"),
              ),
              CyberButton(
                label: "📡 Scan wlan0 NetSec",
                color: CyberpunkTheme.neonAmber,
                isSmall: true,
                onPressed: () => _dispatch("SCAN_WLAN0_PROMISCUOUS"),
              ),
              CyberButton(
                label: "🧩 Flush Vector Cache",
                color: CyberpunkTheme.neonPink,
                isSmall: true,
                onPressed: () => _dispatch("FLUSH_VECTOR_EMBEDDING_BUFFER"),
              ),
            ],
          ),

          const SizedBox(height: 14),

          // Input Console & Microphone Action
          Row(
            children: [
              Expanded(
                child: Container(
                  height: 42,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    color: isHud ? Colors.black.withOpacity(0.5) : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: borderColor),
                  ),
                  child: Row(
                    children: [
                      Text(">", style: TextStyle(color: primaryColor, fontWeight: FontWeight.bold)),
                      const SizedBox(width: 8),
                      Expanded(
                        child: TextField(
                          controller: _inputController,
                          style: TextStyle(
                            color: isHud ? Colors.white : CyberpunkTheme.normalText,
                            fontSize: 12,
                            fontFamily: 'monospace',
                          ),
                          decoration: InputDecoration(
                            border: InputBorder.none,
                            hintText: "Type tactical directive (e.g. boost energy, shield 95, sync cad)...",
                            hintStyle: TextStyle(
                              color: isHud ? Colors.white38 : CyberpunkTheme.normalTextSub,
                              fontSize: 11,
                            ),
                          ),
                          onSubmitted: _dispatch,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton(
                icon: Icon(
                  os.isVoiceListening ? Icons.graphic_eq : Icons.mic,
                  color: os.isVoiceListening ? CyberpunkTheme.neonPink : primaryColor,
                ),
                style: IconButton.styleFrom(
                  backgroundColor: (os.isVoiceListening ? CyberpunkTheme.neonPink : primaryColor).withOpacity(0.15),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8),
                    side: BorderSide(
                      color: os.isVoiceListening ? CyberpunkTheme.neonPink : primaryColor,
                    ),
                  ),
                ),
                onPressed: () => os.toggleVoiceListening(),
              ),
              const SizedBox(width: 8),
              CyberButton(
                label: "EXECUTE",
                isSmall: true,
                onPressed: () => _dispatch(_inputController.text),
              ),
            ],
          ),

          const SizedBox(height: 12),

          // Directive Execution Stream Table
          Expanded(
            child: Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: borderColor.withOpacity(0.3)),
              ),
              child: ListView.builder(
                itemCount: os.commandHistory.length,
                itemBuilder: (context, idx) {
                  final log = os.commandHistory[idx];
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 3),
                    child: Row(
                      children: [
                        Text(
                          log["time"] as String,
                          style: TextStyle(color: Colors.white38, fontSize: 10, fontFamily: 'monospace'),
                        ),
                        const SizedBox(width: 8),
                        CyberBadge(
                          label: log["status"] as String,
                          color: log["status"] == "SUCCESS" || log["status"] == "EXECUTED"
                              ? CyberpunkTheme.neonGreen
                              : CyberpunkTheme.neonAmber,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            log["cmd"] as String,
                            style: TextStyle(
                              color: isHud ? Colors.white : CyberpunkTheme.normalText,
                              fontSize: 11,
                              fontFamily: 'monospace',
                            ),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        Text(
                          log["engine"] as String,
                          style: TextStyle(
                            color: primaryColor.withOpacity(0.8),
                            fontSize: 9.5,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}
