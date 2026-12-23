// File: lib/screens/dashboard_screen.dart
import 'dart:async';
import 'dart:math';
import 'dart:ui';
import 'package:flutter/material.dart';
import '../services/agent_manager.dart';
import '../providers/telemetry_provider.dart';
import '../services/voice_command_service.dart';
import '../services/system_stats_service.dart';
import '../services/ai_client.dart';
import '../agents/base_agent.dart';
import '../ui/widgets/hologram_core.dart';
import '../ui/widgets/circular_metric_card.dart';
import '../ui/widgets/agent_status_list.dart';
import '../ui/widgets/realtime_logs_panel.dart';
import '../ui/widgets/hologram_button.dart';
import '../services/event_bus_client.dart';
import '../models/event_bus_models.dart';
import '../widgets/neural_matrix_visualizer.dart';

class DashboardScreen extends StatefulWidget {
  final Function(int)? onNavigateTab;

  const DashboardScreen({super.key, this.onNavigateTab});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen>
    with TickerProviderStateMixin {
  late AnimationController _pulseController;
  late AnimationController _rotationController;
  late AnimationController _waveController;

  final ScrollController _logScrollController = ScrollController();
  final TextEditingController _voiceInputController = TextEditingController();

  bool _isVoiceStreaming = false;
  String _lastStreamedCommand = '';
  bool _show3DNeuralMatrix = true;

  @override
  void initState() {
    super.initState();

    _pulseController = AnimationController(
      duration: const Duration(seconds: 2),
      vsync: this,
    )..repeat(reverse: true);

    _rotationController = AnimationController(
      duration: const Duration(seconds: 10),
      vsync: this,
    )..repeat();

    _waveController = AnimationController(
      duration: const Duration(milliseconds: 1000),
      vsync: this,
    )..repeat();

    // Start background system telemetry polling
    SystemStatsService().startMonitoring();

    // Auto-scroll logs to bottom whenever telemetry logs change
    TelemetryProvider().addListener(_autoScrollLogs);
  }

  void _autoScrollLogs() {
    if (_logScrollController.hasClients) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_logScrollController.hasClients) {
          _logScrollController.animateTo(
            _logScrollController.position.maxScrollExtent,
            duration: const Duration(milliseconds: 150),
            curve: Curves.easeOut,
          );
        }
      });
    }
  }

  @override
  void dispose() {
    TelemetryProvider().removeListener(_autoScrollLogs);
    _pulseController.dispose();
    _rotationController.dispose();
    _waveController.dispose();
    _logScrollController.dispose();
    _voiceInputController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFF050A0F),
      body: SafeArea(
        child: Column(
          children: [
            // Top Navigation Bar
            _buildTopNavBar(),

            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(16), // 8px grid (2 x 8px)
                child: Column(
                  children: [
                    // System Metrics (Circular Neon Progress Indicators)
                    _buildStatsRow(),
                    const SizedBox(height: 24), // 8px grid (3 x 8px)

                    // Circular Holographic Core Animation (AI Brain)
                    _buildAICoreSphere(),
                    const SizedBox(height: 24),

                    // Modular Grid: Active Agents Panel & System Logs Panel
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: _buildActiveAgentsPanel()),
                        const SizedBox(width: 16), // 8px grid
                        Expanded(child: _buildSystemLogsPanel()),
                      ],
                    ),
                    const SizedBox(height: 24),

                    // Quick Action Directives Bar (Hologram Buttons)
                    _buildQuickActionPills(),
                    const SizedBox(height: 24),

                    // Voice Command Action Button with holographic ripple
                    _buildVoiceCommandButton(),
                    const SizedBox(height: 8),

                    const Text(
                      'TAP MICROPHONE FOR TACTICAL VOICE DIRECTIVE',
                      style: TextStyle(
                        color: Colors.white38,
                        fontSize: 10,
                        letterSpacing: 1.2,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ==========================================
  // TOP NAVIGATION BAR (GLASSMORPHIC)
  // ==========================================
  Widget _buildTopNavBar() {
    final isOnline = AIClient().hasApiKey;

    return ClipRRect(
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 24.0, sigmaY: 24.0),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(
            color: const Color(0xFF050A0F).withOpacity(0.75),
            border: Border(
              bottom: BorderSide(
                color: const Color(0xFF00E5FF).withOpacity(0.25),
                width: 1.0,
              ),
            ),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF00E5FF).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: const Color(0xFF00E5FF).withOpacity(0.4),
                        width: 1,
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF00E5FF).withOpacity(0.25),
                          blurRadius: 10,
                          spreadRadius: 1,
                        ),
                      ],
                    ),
                    child: const Icon(
                      Icons.blur_on,
                      color: Color(0xFF00E5FF),
                      size: 20,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'QUANTIX BRAIN V3',
                        style: TextStyle(
                          color: Color(0xFF00E5FF),
                          fontSize: 16,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.5,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Text(
                        'EMPIRE OS // HOLOGRAPHIC COMMAND',
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.5),
                          fontSize: 9.5,
                          letterSpacing: 1.0,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              InkWell(
                onTap: _showApiKeyConfigDialog,
                borderRadius: BorderRadius.circular(6),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: (isOnline ? const Color(0xFF00FF88) : const Color(0xFF00E5FF)).withOpacity(0.12),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: isOnline ? const Color(0xFF00FF88) : const Color(0xFF00E5FF),
                      width: 1,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: isOnline ? const Color(0xFF00FF88) : const Color(0xFF00E5FF),
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: (isOnline ? const Color(0xFF00FF88) : const Color(0xFF00E5FF)).withOpacity(0.8),
                              blurRadius: 6,
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        isOnline ? 'GEMINI 1.5 ACTIVE' : 'TACTICAL SANDBOX',
                        style: TextStyle(
                          color: isOnline ? const Color(0xFF00FF88) : const Color(0xFF00E5FF),
                          fontSize: 10.5,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ==========================================
  // SYSTEM METRICS (NEON CIRCULAR PROGRESS GAUGES)
  // ==========================================
  Widget _buildStatsRow() {
    return ListenableBuilder(
      listenable: TelemetryProvider(),
      builder: (context, _) {
        final telemetry = TelemetryProvider().telemetry;
        final cpuProgress = (telemetry.cpuUsage / 100.0).clamp(0.0, 1.0);
        final ramProgress = (telemetry.ramUsageMb / telemetry.totalRamMb).clamp(0.0, 1.0);
        final netProgress = (telemetry.networkSpeedMbps / 1000.0).clamp(0.0, 1.0);
        final batProgress = (telemetry.batteryLevel / 100.0).clamp(0.0, 1.0);

        return Row(
          children: [
            Expanded(
              child: CircularMetricCard(
                title: 'CPU',
                value: '${telemetry.cpuUsage.toStringAsFixed(0)}%',
                progress: cpuProgress,
                icon: Icons.memory,
                neonColor: const Color(0xFF00E5FF), // Cyan
                secondaryGlow: const Color(0xFFBD00FF),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CircularMetricCard(
                title: 'RAM',
                value: '${(telemetry.ramUsageMb / 1024).toStringAsFixed(1)}G',
                progress: ramProgress,
                icon: Icons.storage,
                neonColor: const Color(0xFFFF9D00), // Orange
                secondaryGlow: const Color(0xFFFF0055),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CircularMetricCard(
                title: 'NET',
                value: '${telemetry.networkSpeedMbps.toStringAsFixed(0)}M',
                progress: netProgress,
                icon: Icons.wifi,
                neonColor: const Color(0xFF00FF88), // Green
                secondaryGlow: const Color(0xFF00E5FF),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: CircularMetricCard(
                title: 'BAT',
                value: '${telemetry.batteryLevel}%',
                progress: batProgress,
                icon: Icons.battery_charging_full,
                neonColor: const Color(0xFFBD00FF), // Purple
                secondaryGlow: const Color(0xFFFF0055),
              ),
            ),
          ],
        );
      },
    );
  }

  // ==========================================
  // HOLOGRAPHIC AI CORE & 3D NEURAL MATRIX
  // ==========================================
  Widget _buildAICoreSphere() {
    return Column(
      children: [
        // Mode Selector Bar (3D MESH vs CORE SPHERE)
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  const Icon(Icons.hub, color: Color(0xFF00E5FF), size: 14),
                  const SizedBox(width: 6),
                  Text(
                    _show3DNeuralMatrix ? '3D AGENT MESH TOPOLOGY' : 'QUANTIX CORE SPHERE',
                    style: const TextStyle(
                      color: Color(0xFF00E5FF),
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 1.2,
                      fontFamily: 'monospace',
                    ),
                  ),
                ],
              ),
              Container(
                decoration: BoxDecoration(
                  color: const Color(0xFF050A0F).withOpacity(0.8),
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: const Color(0xFF00E5FF).withOpacity(0.3), width: 1),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    InkWell(
                      onTap: () {
                        setState(() {
                          _show3DNeuralMatrix = true;
                        });
                      },
                      borderRadius: BorderRadius.circular(5),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: _show3DNeuralMatrix
                              ? const Color(0xFF00E5FF).withOpacity(0.25)
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(5),
                        ),
                        child: Text(
                          '3D MESH',
                          style: TextStyle(
                            color: _show3DNeuralMatrix ? const Color(0xFF00E5FF) : Colors.white38,
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                    ),
                    InkWell(
                      onTap: () {
                        setState(() {
                          _show3DNeuralMatrix = false;
                        });
                      },
                      borderRadius: BorderRadius.circular(5),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: !_show3DNeuralMatrix
                              ? const Color(0xFF00E5FF).withOpacity(0.25)
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(5),
                        ),
                        child: Text(
                          'CORE SPHERE',
                          style: TextStyle(
                            color: !_show3DNeuralMatrix ? const Color(0xFF00E5FF) : Colors.white38,
                            fontSize: 9.5,
                            fontWeight: FontWeight.bold,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),

        if (_show3DNeuralMatrix)
          NeuralMatrixVisualizer(
            height: 310.0,
            isInteractive: true,
            onAgentTap: (agentKey) {
              final agent = AgentManager().getAgentByKey(agentKey);
              _showAgentCommandDialog(agentKey, agent?.role ?? '$agentKey Sentinel');
            },
            onExpandTap: _openFullScreenNeuralMatrixModal,
          )
        else
          Center(
            child: HologramCore(
              size: 260.0,
              primaryColor: const Color(0xFF00E5FF),
              secondaryColor: const Color(0xFFBD00FF),
              accentColor: const Color(0xFFFF9D00),
              statusText: _isVoiceStreaming ? 'NEURAL STREAM ACTIVE' : 'QUANTIX CORE ONLINE',
              onTap: _openGlassmorphicVoiceModal,
            ),
          ),
      ],
    );
  }

  /// Full-Screen Immersive 3D Neural Matrix Hologram Modal
  void _openFullScreenNeuralMatrixModal() {
    showDialog(
      context: context,
      barrierColor: Colors.black.withOpacity(0.85),
      builder: (ctx) {
        return Dialog(
          backgroundColor: Colors.transparent,
          insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
            child: Container(
              width: double.infinity,
              height: double.infinity,
              decoration: BoxDecoration(
                color: const Color(0xFF050A0F).withOpacity(0.95),
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: const Color(0xFF00E5FF).withOpacity(0.5), width: 1.5),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF00E5FF).withOpacity(0.2),
                    blurRadius: 40,
                    spreadRadius: 4,
                  ),
                ],
              ),
              child: Stack(
                children: [
                  // Full 3D Visualizer
                  Positioned.fill(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 56, bottom: 20),
                      child: NeuralMatrixVisualizer(
                        width: double.infinity,
                        height: double.infinity,
                        isInteractive: true,
                        isFullScreen: true,
                        onAgentTap: (agentKey) {
                          Navigator.pop(ctx);
                          final agent = AgentManager().getAgentByKey(agentKey);
                          _showAgentCommandDialog(agentKey, agent?.role ?? '$agentKey Sentinel');
                        },
                      ),
                    ),
                  ),

                  // Header Bar
                  Positioned(
                    top: 16,
                    left: 20,
                    right: 16,
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Row(
                          children: [
                            const Icon(Icons.blur_on, color: Color(0xFF00E5FF), size: 22),
                            const SizedBox(width: 10),
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'HOLOGRAPHIC 3D NEURAL MATRIX',
                                  style: TextStyle(
                                    color: Color(0xFF00E5FF),
                                    fontSize: 14,
                                    fontWeight: FontWeight.bold,
                                    letterSpacing: 1.5,
                                    fontFamily: 'monospace',
                                  ),
                                ),
                                Text(
                                  'REAL-TIME AGENT SYNAPSE MESH // FULL IMMERSION',
                                  style: TextStyle(
                                    color: Colors.white.withOpacity(0.4),
                                    fontSize: 9,
                                    fontFamily: 'monospace',
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, color: Colors.white70),
                          onPressed: () => Navigator.pop(ctx),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }

  // ==========================================
  // MODULAR PANEL: ACTIVE AGENTS (STATUS DOTS)
  // ==========================================
  Widget _buildActiveAgentsPanel() {
    final agentManager = AgentManager();

    final List<Map<String, String>> agentKeys = [
      {'key': 'MCP', 'callsign': 'L1 // MASTER', 'role': 'Model Context Protocol & IPC Bus'},
      {'key': 'Memory', 'callsign': 'L2 // HIVE', 'role': 'Vector Embeddings & Semantic Buffer'},
      {'key': 'Security', 'callsign': 'L3 // SHIELD', 'role': 'KMS, TPM 2.0 & Kyber-768 Cryptography'},
      {'key': 'Voice', 'callsign': 'L4 // SONIC', 'role': 'Acoustic Processing & Real-time SNR'},
      {'key': 'App Factory', 'callsign': 'L5 // FORGE', 'role': 'Micro-service Compiler & Code Engine'},
    ];

    return ListenableBuilder(
      listenable: agentManager,
      builder: (context, _) {
        final items = agentKeys.map((item) {
          final agent = agentManager.getAgentByKey(item['key']!);
          AgentActivityState state = AgentActivityState.idle;
          if (agent != null) {
            switch (agent.status) {
              case AgentStatus.idle:
                state = AgentActivityState.idle;
                break;
              case AgentStatus.thinking:
                state = AgentActivityState.thinking;
                break;
              case AgentStatus.working:
                state = AgentActivityState.working;
                break;
            }
          }
          return AgentItemData(
            keyName: item['key']!,
            callsign: agent?.callsign ?? item['callsign']!,
            role: agent?.role ?? item['role']!,
            state: state,
            latency: '${12 + item['key']!.length * 3}ms',
          );
        }).toList();

        return AgentStatusList(
          agents: items,
          onAgentTap: (agentData) {
            _showAgentCommandDialog(agentData.keyName, agentData.role);
          },
        );
      },
    );
  }

  // ==========================================
  // MODULAR PANEL: REAL-TIME SYSTEM LOGS (PULSE BEACON)
  // ==========================================
  Widget _buildSystemLogsPanel() {
    return ListenableBuilder(
      listenable: TelemetryProvider(),
      builder: (context, _) {
        final rawLogs = TelemetryProvider().consoleOutput;
        final entries = rawLogs.map((log) {
          LogSeverity severity = LogSeverity.info;
          String tag = 'SYS';
          String message = log;
          String time = '00:00:00';

          final match = RegExp(r'^\[(\d{2}:\d{2}:\d{2})\s*(?:\/\/\s*([^\]]+))?\]\s*(.*)$').firstMatch(log);
          if (match != null) {
            time = match.group(1) ?? time;
            tag = match.group(2)?.trim() ?? tag;
            message = match.group(3)?.trim() ?? message;
          }

          if (log.contains('ERROR') || log.contains('failed') || log.contains('Exception')) {
            severity = LogSeverity.error;
          } else if (log.contains('SUCCESS') || log.contains('IDLE') || log.contains('Finalized') || log.contains('Complete')) {
            severity = LogSeverity.success;
          } else if (log.contains('WARN') || log.contains('Thinking') || log.contains('WAIT')) {
            severity = LogSeverity.warning;
          } else if (log.contains('STREAM') || log.contains('GEMINI') || log.contains('TOKEN')) {
            severity = LogSeverity.stream;
          }

          return SystemLogEntry(
            timestamp: time,
            tag: tag,
            message: message,
            severity: severity,
          );
        }).toList();

        return RealtimeLogsPanel(
          logs: entries,
          scrollController: _logScrollController,
          height: 196.0,
          onClearLogs: () {
            TelemetryProvider().processDirective("clear");
          },
        );
      },
    );
  }

  // ==========================================
  // QUICK TACTICAL ACTIONS (HOLOGRAM BUTTONS)
  // ==========================================
  Widget _buildQuickActionPills() {
    final quickActions = [
      {'label': '⚡ Scan Network', 'cmd': 'Initiate network scan', 'variant': HologramButtonVariant.cyan},
      {'label': '🛡️ Security Audit', 'cmd': 'Check system security', 'variant': HologramButtonVariant.orange},
      {'label': '🧩 Topology Check', 'cmd': 'Audit microkernel topology', 'variant': HologramButtonVariant.purple},
      {'label': '🧠 Memory Sweep', 'cmd': 'Synthesize memory embeddings', 'variant': HologramButtonVariant.cyan},
      {'label': '🔊 Acoustic Calib', 'cmd': 'Calibrate acoustic noise suppression & SNR filter', 'variant': HologramButtonVariant.ghost},
    ];

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: const Color(0xFF050A0F).withOpacity(0.65),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFF00E5FF).withOpacity(0.3), width: 1.2),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF00E5FF).withOpacity(0.08),
            blurRadius: 20,
            spreadRadius: 1,
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'QUICK TACTICAL ACTIONS',
                style: TextStyle(
                  color: Color(0xFF00E5FF),
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.2,
                  fontFamily: 'monospace',
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: const Color(0xFF00E5FF).withOpacity(0.12),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Text(
                  _isVoiceStreaming ? 'BUSY' : 'TAP TO DISPATCH',
                  style: TextStyle(
                    color: _isVoiceStreaming ? const Color(0xFFFF9D00) : const Color(0xFF00E5FF),
                    fontSize: 9,
                    fontWeight: FontWeight.bold,
                    fontFamily: 'monospace',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: quickActions.map((action) {
                return Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: HologramButton(
                    label: action['label'] as String,
                    variant: action['variant'] as HologramButtonVariant,
                    isLoading: _isVoiceStreaming && _lastStreamedCommand == action['cmd'],
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    onPressed: _isVoiceStreaming
                        ? null
                        : () => _executeLiveAIVoicePipeline(action['cmd'] as String),
                  ),
                );
              }).toList(),
            ),
          ),
        ],
      ),
    );
  }

  // ==========================================
  // VOICE COMMAND BUTTON & GLASSMORPHIC MODAL
  // ==========================================
  Widget _buildVoiceCommandButton() {
    return GestureDetector(
      onTap: _openGlassmorphicVoiceModal,
      child: AnimatedBuilder(
        animation: _pulseController,
        builder: (context, child) {
          return Container(
            width: 80,
            height: 80,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: LinearGradient(
                colors: _isVoiceStreaming
                    ? [const Color(0xFFFF0055), const Color(0xFFBD00FF)]
                    : [Colors.cyan, Colors.blue],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              boxShadow: [
                BoxShadow(
                  color: (_isVoiceStreaming ? const Color(0xFFFF0055) : Colors.cyan)
                      .withOpacity(0.5 + 0.3 * _pulseController.value),
                  blurRadius: 20 + 15 * _pulseController.value,
                  spreadRadius: 5 + 4 * _pulseController.value,
                ),
              ],
            ),
            child: Icon(
              _isVoiceStreaming ? Icons.graphic_eq : Icons.mic,
              color: Colors.white,
              size: 40,
            ),
          );
        },
      ),
    );
  }

  /// 1. OPEN GLASSMORPHIC BOTTOM SHEET / MODAL
  void _openGlassmorphicVoiceModal() {
    Timer? autoPromptTimer;
    int secondsLeft = 3;

    // Tactical commands list to auto-select from
    final tacticalCommands = [
      "Initiate network scan",
      "Check system security",
      "Audit microkernel topology",
      "Synthesize memory embeddings",
    ];
    final selectedPrompt = tacticalCommands[Random().nextInt(tacticalCommands.length)];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withOpacity(0.6),
      builder: (modalContext) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            // Auto-trigger simulation after 2.5 seconds if modal is not cancelled
            autoPromptTimer ??= Timer.periodic(const Duration(seconds: 1), (timer) {
              if (secondsLeft > 1) {
                setModalState(() {
                  secondsLeft--;
                });
              } else {
                timer.cancel();
                if (Navigator.canPop(modalContext)) {
                  Navigator.pop(modalContext);
                  _executeLiveAIVoicePipeline(selectedPrompt);
                }
              }
            });

            return BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
                decoration: BoxDecoration(
                  color: const Color(0xFF050A0F).withOpacity(0.85),
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
                  border: Border.all(
                    color: const Color(0xFF00E5FF).withOpacity(0.4),
                    width: 1.5,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF00E5FF).withOpacity(0.2),
                      blurRadius: 30,
                      spreadRadius: 5,
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Grab Handle
                    Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: Colors.white24,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Header Tag
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFF00E5FF).withOpacity(0.12),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: const Color(0xFF00E5FF).withOpacity(0.4)),
                      ),
                      child: const Text(
                        '🎙️ VOICE AGENT // SONIC L7 ACOUSTIC EAR',
                        style: TextStyle(
                          color: Color(0xFF00E5FF),
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.0,
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Large Animated Audio Waveform in Center (Cyan / Orange pulsing bars)
                    _buildLargePulsingWaveform(),
                    const SizedBox(height: 18),

                    // Listening / Processing Status Text
                    AnimatedBuilder(
                      animation: _pulseController,
                      builder: (context, child) {
                        return Text(
                          'Listening for tactical directives...',
                          style: TextStyle(
                            color: Colors.white.withOpacity(0.7 + 0.3 * _pulseController.value),
                            fontSize: 15,
                            fontWeight: FontWeight.bold,
                            fontFamily: 'monospace',
                            letterSpacing: 0.8,
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Auto-capturing acoustic waveform in ${secondsLeft}s: "$selectedPrompt"',
                      style: const TextStyle(
                        color: Colors.orange,
                        fontSize: 11,
                        fontFamily: 'monospace',
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Quick Spoken Command Chips
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      alignment: WrapAlignment.center,
                      children: tacticalCommands.map((cmd) {
                        return InkWell(
                          onTap: () {
                            autoPromptTimer?.cancel();
                            Navigator.pop(modalContext);
                            _executeLiveAIVoicePipeline(cmd);
                          },
                          borderRadius: BorderRadius.circular(6),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                              color: Colors.white.withOpacity(0.06),
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(color: Colors.cyan.withOpacity(0.4)),
                            ),
                            child: Text(
                              "\"$cmd\"",
                              style: const TextStyle(color: Colors.white, fontSize: 11, fontFamily: 'monospace'),
                            ),
                          ),
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 24),

                    // Cancel Button to close
                    SizedBox(
                      width: double.infinity,
                      child: TextButton.icon(
                        style: TextButton.styleFrom(
                          foregroundColor: const Color(0xFFFF0055),
                          side: BorderSide(color: const Color(0xFFFF0055).withOpacity(0.5)),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                        ),
                        onPressed: () {
                          autoPromptTimer?.cancel();
                          Navigator.pop(modalContext);
                        },
                        icon: const Icon(Icons.close, size: 16),
                        label: const Text(
                          'CANCEL VOICE PROTOCOL',
                          style: TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.bold, fontSize: 12),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    ).whenComplete(() {
      autoPromptTimer?.cancel();
    });
  }

  /// Large animated audio waveform in center (Cyan & Orange pulsing bars)
  Widget _buildLargePulsingWaveform() {
    return AnimatedBuilder(
      animation: _waveController,
      builder: (context, child) {
        return Container(
          height: 70,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: List.generate(28, (index) {
              final phase = index / 28.0 * 2 * pi;
              final t = _waveController.value * 2 * pi;
              final heightFactor = (sin(phase + t) + cos(2 * phase - t)).abs() / 2.0;
              final barHeight = 12.0 + (heightFactor * 52.0);

              // Pulsing Cyan & Orange bars as requested
              final isCyan = index % 2 == 0;
              final barColor = isCyan ? const Color(0xFF00E5FF) : const Color(0xFFFF9D00);

              return Container(
                margin: const EdgeInsets.symmetric(horizontal: 2.2),
                width: 4.5,
                height: barHeight,
                decoration: BoxDecoration(
                  color: barColor,
                  borderRadius: BorderRadius.circular(3),
                  boxShadow: [
                    BoxShadow(
                      color: barColor.withOpacity(0.6),
                      blurRadius: 6,
                    ),
                  ],
                ),
              );
            }),
          ),
        );
      },
    );
  }

  // ==========================================
  // 2 & 3. REAL AI TOKEN STREAMING PIPELINE (PHASE 2)
  // ==========================================
  Future<void> _executeLiveAIVoicePipeline(String command) async {
    if (_isVoiceStreaming) return;

    final agentManager = AgentManager();
    final targetAgent = agentManager.resolveAgentForPrompt(command);
    final hasRealApiKey = AIClient().hasApiKey;
    final engineMode = hasRealApiKey ? "GEMINI 1.5 LIVE" : "TACTICAL SANDBOX";

    setState(() {
      _isVoiceStreaming = true;
      _lastStreamedCommand = command;
    });

    // 1. Tactical Floating Snackbar
    ScaffoldMessenger.of(context).hideCurrentSnackBar();
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: const Color(0xFF0D1527),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
          side: const BorderSide(color: Color(0xFF00E5FF), width: 1),
        ),
        content: Row(
          children: [
            const Icon(Icons.alt_route, color: Color(0xFF00E5FF), size: 16),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                "Routing directive to ${targetAgent.name} (${targetAgent.callsign}) [$engineMode]...",
                style: const TextStyle(color: Color(0xFF00E5FF), fontFamily: 'monospace', fontSize: 12),
              ),
            ),
          ],
        ),
        duration: const Duration(seconds: 2),
      ),
    );

    final now = DateTime.now();
    final timeStr = "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}";

    // Step 1: Agent status shifts to Thinking (Yellow/Amber)
    targetAgent.status = AgentStatus.thinking;
    TelemetryProvider().logAgentActivity(
      agentName: targetAgent.name,
      callsign: targetAgent.callsign,
      action: "Directive Captured",
      details: "\"$command\"",
    );

    // Dynamic latency for cognitive reasoning
    await Future.delayed(const Duration(milliseconds: 350));

    // Step 2: Publish Event to Quantix gRPC EventBus
    await EventBusClient().publishEvent(
      BusEventMessage(
        id: 'evt-${DateTime.now().millisecondsSinceEpoch}',
        type: 'directive.dispatched',
        sourceAgent: targetAgent.name,
        payload: jsonEncode({'directive': command, 'timestamp': DateTime.now().toIso8601String()}),
        timestamp: DateTime.now().millisecondsSinceEpoch,
      ),
    );

    // Check if directive maps directly to an EventBus agent command
    final cmdLower = command.toLowerCase();
    bool handledByEventBus = false;

    if (cmdLower.contains('security') || cmdLower.contains('kms') || cmdLower.contains('network scan')) {
      handledByEventBus = true;
      await EventBusClient().executeCommand(
        AgentCommand(
          commandId: 'cmd-sec-${DateTime.now().millisecondsSinceEpoch}',
          targetAgent: 'Security',
          action: 'kms_audit',
          params: {'target': 'enclave', 'directive': command},
        ),
      );
    } else if (cmdLower.contains('memory') || cmdLower.contains('embeddings') || cmdLower.contains('defrag')) {
      handledByEventBus = true;
      await EventBusClient().executeCommand(
        AgentCommand(
          commandId: 'cmd-mem-${DateTime.now().millisecondsSinceEpoch}',
          targetAgent: 'Memory',
          action: 'defragmentation',
          params: {'scope': 'vector_heap', 'directive': command},
        ),
      );
    } else if (cmdLower.contains('topology') || cmdLower.contains('microkernel') || cmdLower.contains('mcp')) {
      handledByEventBus = true;
      await EventBusClient().executeCommand(
        AgentCommand(
          commandId: 'cmd-mcp-${DateTime.now().millisecondsSinceEpoch}',
          targetAgent: 'MCP',
          action: 'orchestration',
          params: {'bus': 'grpc', 'directive': command},
        ),
      );
    } else if (cmdLower.contains('acoustic') || cmdLower.contains('noise') || cmdLower.contains('snr')) {
      handledByEventBus = true;
      await EventBusClient().executeCommand(
        AgentCommand(
          commandId: 'cmd-voi-${DateTime.now().millisecondsSinceEpoch}',
          targetAgent: 'Voice',
          action: 'acoustic_calibration',
          params: {'filter': 'spectral_fft', 'directive': command},
        ),
      );
    }

    if (!handledByEventBus) {
      // Step 2b: Standard LLM AI Stream if not specialized gRPC command
      targetAgent.status = AgentStatus.working;
      TelemetryProvider().logAgentActivity(
        agentName: targetAgent.name,
        callsign: targetAgent.callsign,
        action: hasRealApiKey ? "Gemini 1.5 Streaming Handshake" : "Tactical Fallback Engine Engaged",
        details: hasRealApiKey ? "Connecting Google Generative AI..." : "API key unset - using local deterministic engine",
      );

      // Initial streaming header in terminal
      String currentStreamLine = "[$timeStr // ${targetAgent.callsign}] ";
      TelemetryProvider().appendDirectLog(currentStreamLine);

      final stream = AIClient().streamResponse(command);
      final accumulated = StringBuffer();

      try {
        await for (final token in stream) {
          accumulated.write(token);

          // Split token by newlines to respect terminal formatting
          final parts = token.split('\n');
          for (int i = 0; i < parts.length; i++) {
            final part = parts[i];
            if (part.isNotEmpty) {
              currentStreamLine += part;
              if (currentStreamLine.length > 68) {
                TelemetryProvider().updateLastLog(currentStreamLine);
                currentStreamLine = "  ";
                TelemetryProvider().appendDirectLog(currentStreamLine);
              } else {
                TelemetryProvider().updateLastLog(currentStreamLine);
              }
            }
            if (i < parts.length - 1) {
              TelemetryProvider().updateLastLog(currentStreamLine);
              currentStreamLine = "  ";
              TelemetryProvider().appendDirectLog(currentStreamLine);
            }
          }
        }
      } catch (e) {
        TelemetryProvider().updateLastLog("[$timeStr // ${targetAgent.callsign}] [STREAM ERROR] $e");
      }
    }

    // Step 3: Agent status resets to Idle (Green)
    targetAgent.status = AgentStatus.idle;

    if (mounted) {
      setState(() {
        _isVoiceStreaming = false;
      });
    }

    TelemetryProvider().logAgentActivity(
      agentName: targetAgent.name,
      callsign: targetAgent.callsign,
      action: "Pipeline Execution Finalized",
      details: "gRPC EventBus cycle complete // Status: IDLE",
    );
  }

  // ==========================================
  // AGENT DIRECTIVE DISPATCH MODAL
  // ==========================================
  void _showAgentCommandDialog(String agentKey, String fullName) {
    final TextEditingController commandInputController = TextEditingController();
    final agent = AgentManager().getAgentByKey(agentKey);

    final Map<String, List<String>> quickDirectives = {
      'MCP': [
        'Audit Microkernel IPC Latency & Layer 1-7 Topography',
        'Verify Zero-Trust gRPC Communication Bus',
        'Check Protocol Isolation Policies',
      ],
      'Memory': [
        'Perform Vector Embeddings Sweep across Hive Memory',
        'Optimize Contextual Sliding Window Index',
        'Defrag Semantic Search Buffers',
      ],
      'Security': [
        'Execute CRYSTALS-Kyber-768 Hybrid Handshake',
        'Audit TPM 2.0 PCR Security Registers',
        'Scan for Anomalous eBPF Kernel Syscalls',
      ],
      'Voice': [
        'Calibrate Acoustic Noise Suppression & SNR Filter',
        'Synthesize Sub-Harmonic Pulse for HUD Waveform',
        'Process Speech Command Buffer',
      ],
      'App Factory': [
        'Generate Micro-Service Dart Controller Stub',
        'Refactor Protobuf Serializer for Zero-Copy Bus',
        'Compile AST Hot-Patch for Telemetry Engine',
      ],
    };

    final suggestions = quickDirectives[agentKey] ?? [
      'Analyze current system state and optimize',
      'Run diagnostic telemetry audit',
    ];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF0D1527),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
        side: BorderSide(color: Color(0xFF00E5FF), width: 1),
      ),
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setSheetState) {
            final isExecuting = agent?.status == AgentStatus.thinking || agent?.status == AgentStatus.working;

            return Padding(
              padding: EdgeInsets.only(
                bottom: MediaQuery.of(context).viewInsets.bottom + 20,
                left: 20,
                right: 20,
                top: 20,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(8),
                            decoration: BoxDecoration(
                              color: const Color(0xFF00E5FF).withOpacity(0.15),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(Icons.hub, color: Color(0xFF00E5FF), size: 18),
                          ),
                          const SizedBox(width: 12),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                agent?.callsign ?? "$agentKey // L2",
                                style: const TextStyle(
                                  color: Color(0xFF00E5FF),
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                  fontFamily: 'monospace',
                                ),
                              ),
                              Text(
                                fullName.toUpperCase(),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 15,
                                  fontWeight: FontWeight.bold,
                                  fontFamily: 'monospace',
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                      IconButton(
                        icon: const Icon(Icons.close, color: Colors.white54, size: 20),
                        onPressed: () => Navigator.pop(context),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Text(
                    agent?.role ?? "Autonomous Specialized Agent for Empire OS.",
                    style: const TextStyle(color: Colors.white60, fontSize: 11, fontFamily: 'monospace'),
                  ),
                  const SizedBox(height: 16),

                  const Text(
                    'QUICK TACTICAL DIRECTIVES:',
                    style: TextStyle(color: Color(0xFF00E5FF), fontSize: 10, fontWeight: FontWeight.bold, fontFamily: 'monospace'),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: suggestions.map((prompt) {
                      return InkWell(
                        onTap: () {
                          commandInputController.text = prompt;
                          setSheetState(() {});
                        },
                        borderRadius: BorderRadius.circular(6),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: Colors.white.withOpacity(0.05),
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(color: Colors.cyan.withOpacity(0.3)),
                          ),
                          child: Text(
                            prompt,
                            style: const TextStyle(color: Colors.white70, fontSize: 10, fontFamily: 'monospace'),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 16),

                  TextField(
                    controller: commandInputController,
                    style: const TextStyle(color: Colors.white, fontFamily: 'monospace', fontSize: 12),
                    decoration: InputDecoration(
                      hintText: "Enter directive for $agentKey...",
                      hintStyle: const TextStyle(color: Colors.white38, fontSize: 12),
                      filled: true,
                      fillColor: const Color(0xFF0A0E1A),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: Color(0xFF00E5FF)),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: BorderSide(color: Colors.cyan.withOpacity(0.4)),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                        borderSide: const BorderSide(color: Color(0xFF00E5FF), width: 1.5),
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),

                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF00E5FF).withOpacity(0.2),
                        foregroundColor: const Color(0xFF00E5FF),
                        side: const BorderSide(color: Color(0xFF00E5FF)),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      ),
                      onPressed: isExecuting
                          ? null
                          : () {
                              final text = commandInputController.text.trim();
                              if (text.isEmpty) return;

                              Navigator.pop(context);
                              _executeLiveAIVoicePipeline(text);
                            },
                      icon: isExecuting
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF00E5FF)),
                            )
                          : const Icon(Icons.send_rounded, size: 16),
                      label: Text(
                        isExecuting ? "EXECUTING PIPELINE..." : "DISPATCH DIRECTIVE TO $agentKey",
                        style: const TextStyle(fontWeight: FontWeight.bold, fontFamily: 'monospace', letterSpacing: 1.0),
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  void _showApiKeyConfigDialog() {
    final controller = TextEditingController(text: AIClient().activeApiKey);

    showDialog(
      context: context,
      builder: (ctx) {
        return AlertDialog(
          backgroundColor: const Color(0xFF0D1527),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: const BorderSide(color: Color(0xFF00E5FF), width: 1),
          ),
          title: Row(
            children: const [
              Icon(Icons.vpn_key, color: Color(0xFF00E5FF), size: 20),
              SizedBox(width: 8),
              Text(
                'AI ENGINE CONFIG',
                style: TextStyle(
                  color: Color(0xFF00E5FF),
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  fontFamily: 'monospace',
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                AIClient().hasApiKey
                    ? 'Current Mode: GEMINI 1.5 ACTIVE\nDirect neural streaming via Google Generative AI.'
                    : 'Current Mode: TACTICAL SANDBOX\nAutonomous deterministic engine running with full tool support.',
                style: TextStyle(
                  color: AIClient().hasApiKey ? const Color(0xFF00FF88) : Colors.amber,
                  fontSize: 11,
                  fontFamily: 'monospace',
                  height: 1.4,
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Set or update Gemini API Key:',
                style: TextStyle(color: Colors.white70, fontSize: 11, fontFamily: 'monospace'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: controller,
                obscureText: true,
                style: const TextStyle(color: Colors.white, fontFamily: 'monospace', fontSize: 12),
                decoration: InputDecoration(
                  hintText: 'AIzaSy...',
                  hintStyle: const TextStyle(color: Colors.white24, fontSize: 12),
                  filled: true,
                  fillColor: const Color(0xFF0A0E1A),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: BorderSide(color: Colors.cyan.withOpacity(0.4)),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(8),
                    borderSide: const BorderSide(color: Color(0xFF00E5FF)),
                  ),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('CANCEL', style: TextStyle(color: Colors.white54, fontFamily: 'monospace')),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF00E5FF).withOpacity(0.2),
                foregroundColor: const Color(0xFF00E5FF),
                side: const BorderSide(color: Color(0xFF00E5FF)),
              ),
              onPressed: () {
                final key = controller.text.trim();
                AIClient().setApiKey(key);
                AgentManager().setApiKey(key);
                Navigator.pop(ctx);
                setState(() {});
                TelemetryProvider().appendDirectLog(
                  key.isNotEmpty
                      ? '[SYS] Gemini 1.5 API Key armed. Live neural streaming enabled.'
                      : '[SYS] Gemini API Key cleared. Tactical Sandbox fallback restored.',
                );
              },
              child: const Text('SAVE KEY', style: TextStyle(fontFamily: 'monospace', fontWeight: FontWeight.bold)),
            ),
          ],
        );
      },
    );
  }
}
