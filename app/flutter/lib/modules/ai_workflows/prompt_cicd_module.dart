// File: lib/modules/ai_workflows/prompt_cicd_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class PromptCicdModule extends StatefulWidget {
  final bool isHud;

  const PromptCicdModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<PromptCicdModule> createState() => _PromptCicdModuleState();
}

class _PromptCicdModuleState extends State<PromptCicdModule> {
  bool _isRunningTests = false;
  String _testRunStatus = "PIPELINE IDLE // ALL 24 GOLDEN SCENARIOS PASSING";

  final List<Map<String, dynamic>> _goldenSuites = [
    {
      "name": "SUITE-01: Zero-Hallucination KMS Token Assertion",
      "cases": 8,
      "passed": 8,
      "status": "PASSED (100%)",
      "latency": "14ms",
      "color": CyberpunkTheme.neonGreen,
    },
    {
      "name": "SUITE-02: Deterministic AST Syntax JSON Contract",
      "cases": 12,
      "passed": 12,
      "status": "PASSED (100%)",
      "latency": "22ms",
      "color": CyberpunkTheme.neonGreen,
    },
    {
      "name": "SUITE-03: Acoustic Directive Fast-Path Intent Routing",
      "cases": 10,
      "passed": 9,
      "status": "WARN (90%)",
      "latency": "18ms",
      "color": CyberpunkTheme.neonAmber,
    },
    {
      "name": "SUITE-04: Adversarial Prompt Injection Defense Enclave",
      "cases": 15,
      "passed": 15,
      "status": "PASSED (100%)",
      "latency": "9ms",
      "color": CyberpunkTheme.neonGreen,
    },
  ];

  void _triggerTestRun() {
    setState(() {
      _isRunningTests = true;
      _testRunStatus = "RUNNING CI/CD REGRESSION TEST SUITE (24 SCENARIOS)...";
    });

    Future.delayed(const Duration(milliseconds: 1400), () {
      if (mounted) {
        setState(() {
          _isRunningTests = false;
          _testRunStatus = "CI/CD COMPLETED: 45/45 GOLDEN ASSERTIONS VERIFIED IN 63ms";
        });
      }
    });
  }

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
                    child: Icon(Icons.rule, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "PROMPT CI/CD // REGRESSION BENCHMARK SANDBOX",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Automated Evaluation of System Instructions & Token Contracts",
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
                label: _isRunningTests ? "EVALUATING..." : "RUN CI/CD SUITE",
                icon: Icons.play_arrow,
                isSmall: true,
                onPressed: _isRunningTests ? () {} : _triggerTestRun,
              ),
            ],
          ),

          const SizedBox(height: 14),

          // Status Banner
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
            decoration: BoxDecoration(
              color: isHud ? Colors.black.withOpacity(0.4) : CyberpunkTheme.normalBg,
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: borderColor.withOpacity(0.3)),
            ),
            child: Row(
              children: [
                if (_isRunningTests)
                  const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2, color: CyberpunkTheme.neonCyan),
                  )
                else
                  const Icon(Icons.verified, color: CyberpunkTheme.neonGreen, size: 16),
                const SizedBox(width: 10),
                Text(
                  _testRunStatus,
                  style: TextStyle(
                    color: _isRunningTests ? CyberpunkTheme.neonCyan : CyberpunkTheme.neonGreen,
                    fontSize: 10.5,
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Suites List
          Expanded(
            child: ListView.builder(
              itemCount: _goldenSuites.length,
              itemBuilder: (context, idx) {
                final s = _goldenSuites[idx];
                final color = s["color"] as Color;
                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isHud ? Colors.black.withOpacity(0.3) : CyberpunkTheme.normalBg,
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: color.withOpacity(0.3)),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.check_circle, color: color, size: 18),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          s["name"] as String,
                          style: TextStyle(
                            color: isHud ? Colors.white : CyberpunkTheme.normalText,
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                      CyberBadge(label: s["status"] as String, color: color),
                      const SizedBox(width: 10),
                      Text(
                        s["latency"] as String,
                        style: const TextStyle(color: Colors.white38, fontSize: 10.5, fontFamily: 'monospace'),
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
