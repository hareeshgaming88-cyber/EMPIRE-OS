// File: lib/modules/ai_workflows/ai_agent_console_module.dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../providers/os_state_provider.dart';
import '../../providers/telemetry_provider.dart';
import '../../ui/widgets/cyber_widgets.dart';

class AiAgentConsoleModule extends StatefulWidget {
  final bool isHud;

  const AiAgentConsoleModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<AiAgentConsoleModule> createState() => _AiAgentConsoleModuleState();
}

class _AiAgentConsoleModuleState extends State<AiAgentConsoleModule> {
  final TextEditingController _promptController = TextEditingController();
  final List<Map<String, String>> _messages = [
    {
      "role": "assistant",
      "text":
          "Empire OS Agent Console online. Enter a prompt, workflow command, or toggle voice capture.",
    },
  ];

  @override
  void dispose() {
    _promptController.dispose();
    super.dispose();
  }

  void _sendPrompt(String raw) {
    final text = raw.trim();
    if (text.isEmpty) return;

    final os = Provider.of<OSStateProvider>(context, listen: false);
    final telemetry = Provider.of<TelemetryProvider>(context, listen: false);

    os.submitDirective(text);
    telemetry.processDirective(text);

    setState(() {
      _messages.add({"role": "user", "text": text});
      _messages.add({
        "role": "assistant",
        "text": "[${os.activeLlmBackend}] Directive queued: \"$text\"",
      });
    });
    _promptController.clear();
  }

  @override
  Widget build(BuildContext context) {
    final os = Provider.of<OSStateProvider>(context);
    final isHud = widget.isHud;
    final primary =
        isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud
        ? CyberpunkTheme.neonCyan.withOpacity(0.32)
        : CyberpunkTheme.normalBorder;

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
          Row(
            children: [
              Icon(Icons.forum, color: primary, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "AI AGENT CHAT / CONSOLE",
                      style: TextStyle(
                        color: primary,
                        fontSize: 13.5,
                        fontWeight: FontWeight.bold,
                        fontFamily: isHud ? 'monospace' : null,
                        letterSpacing: 1.0,
                      ),
                    ),
                    Text(
                      "Conversational chat, prompt dispatch & voice command bridge",
                      style: TextStyle(
                        color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
              CyberBadge(
                label: os.activeLlmBackend,
                color: CyberpunkTheme.neonGreen,
              ),
            ],
          ),
          const SizedBox(height: 12),
          Expanded(
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: isHud ? Colors.black.withOpacity(0.45) : CyberpunkTheme.normalBg,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: borderColor.withOpacity(0.4)),
              ),
              child: ListView.builder(
                itemCount: _messages.length,
                itemBuilder: (context, idx) {
                  final msg = _messages[idx];
                  final isUser = msg["role"] == "user";
                  return Align(
                    alignment:
                        isUser ? Alignment.centerRight : Alignment.centerLeft,
                    child: Container(
                      margin: const EdgeInsets.only(bottom: 8),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 8),
                      constraints: const BoxConstraints(maxWidth: 520),
                      decoration: BoxDecoration(
                        color: isUser
                            ? primary.withOpacity(0.2)
                            : (isHud
                                ? Colors.white.withOpacity(0.06)
                                : CyberpunkTheme.normalCard),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: isUser
                              ? primary.withOpacity(0.6)
                              : borderColor.withOpacity(0.4),
                        ),
                      ),
                      child: Text(
                        msg["text"] ?? "",
                        style: TextStyle(
                          color: isHud ? Colors.white : CyberpunkTheme.normalText,
                          fontSize: 11.5,
                          fontFamily: isHud ? 'monospace' : null,
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Container(
                  height: 42,
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                  decoration: BoxDecoration(
                    color: isHud
                        ? Colors.black.withOpacity(0.5)
                        : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: borderColor),
                  ),
                  child: TextField(
                    controller: _promptController,
                    style: TextStyle(
                      color: isHud ? Colors.white : CyberpunkTheme.normalText,
                      fontSize: 12,
                      fontFamily: isHud ? 'monospace' : null,
                    ),
                    decoration: InputDecoration(
                      border: InputBorder.none,
                      hintText: "Ask Jarvis or run an OS command...",
                      hintStyle: TextStyle(
                        color:
                            isHud ? Colors.white38 : CyberpunkTheme.normalTextSub,
                        fontSize: 11.5,
                      ),
                    ),
                    onSubmitted: _sendPrompt,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              IconButton(
                onPressed: () => os.toggleVoiceListening(),
                icon: Icon(
                  os.isVoiceListening ? Icons.graphic_eq : Icons.mic,
                  color: os.isVoiceListening ? CyberpunkTheme.neonPink : primary,
                ),
                tooltip: "Toggle Voice Input",
              ),
              CyberButton(
                label: "SEND",
                isSmall: true,
                color: primary,
                onPressed: () => _sendPrompt(_promptController.text),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
