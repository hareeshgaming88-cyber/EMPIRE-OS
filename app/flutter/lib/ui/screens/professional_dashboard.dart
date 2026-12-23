import 'dart:math' as math;
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:hive/hive.dart';
import 'package:provider/provider.dart';
import '../../providers/telemetry_provider.dart';
import '../../providers/os_provider.dart';
import '../../services/ai_client.dart';
import '../../services/gemini_service.dart';
import '../../agents/agent_manager.dart';
import '../../agents/base_agent.dart';
import '../../models/agent_response.dart';
import '../widgets/glass_container.dart';
import '../widgets/radar_sweep_gauge.dart';
import 'architecture_map_screen.dart';

class ProfessionalDashboard extends StatefulWidget {
  const ProfessionalDashboard({Key? key}) : super(key: key);

  @override
  State<ProfessionalDashboard> createState() => _ProfessionalDashboardState();
}

class _ProfessionalDashboardState extends State<ProfessionalDashboard>
    with SingleTickerProviderStateMixin {
  int _currentNavIndex = 0;
  final TextEditingController _promptController = TextEditingController();
  final ScrollController _chatScrollController = ScrollController();
  late AnimationController _pulseController;
  final AIClient _aiClient = AIClient();
  final GeminiService _geminiService = GeminiService();
  final AgentManager _agentManager = AgentManager();
  String _currentSynthesizingAgent = "GEMINI 1.5 FLASH";
  bool _isSynthesizing = false;

  Box? _chatBox;
  List<Map<String, dynamic>> _chatHistory = [];

  static const Color kDeepNavy = Color(0xFF050810); // Deep Space Black/Navy
  static const Color kCardBg = Color(0xFF0A0F1C);   // Panel Background
  static const Color kNeonCyan = Color(0xFF00F0FF); // Electric Cyan
  static const Color kNeonGreen = Color(0xFF00F0FF); // Command Center Cyan
  static const Color kNeonAmber = Color(0xFFFF9D00); // Warm Amber/Gold
  static const Color kNeonPurple = Color(0xFFFF9D00); // Warm Amber Accent
  static const Color kAccentAmber = Color(0xFFFF9D00); // Warm Amber Accent
  static const Color kTextMuted = Color(0xFF8B9BB4); // Muted Silver Text

  final List<Map<String, dynamic>> _agents = [
    {
      "name": "Architect AI",
      "role": "System & Topology",
      "icon": Icons.architecture,
      "status": "Online",
      "statusColor": kNeonGreen,
      "load": "32%",
    },
    {
      "name": "Coder AI",
      "role": "Code Synthesis & AST",
      "icon": Icons.code,
      "status": "Thinking",
      "statusColor": kNeonCyan,
      "load": "78%",
    },
    {
      "name": "Researcher AI",
      "role": "Deep Retrieval & Docs",
      "icon": Icons.travel_explore,
      "status": "Online",
      "statusColor": kNeonGreen,
      "load": "24%",
    },
    {
      "name": "Analyst AI",
      "role": "Metrics & Anomaly Scan",
      "icon": Icons.insights,
      "status": "Idle",
      "statusColor": Colors.white54,
      "load": "12%",
    },
    {
      "name": "Security Guard",
      "role": "KMS & Sandbox Guard",
      "icon": Icons.security,
      "status": "Online",
      "statusColor": kNeonGreen,
      "load": "45%",
    },
    {
      "name": "Voice AI",
      "role": "Live Speech & Synthesis",
      "icon": Icons.graphic_eq,
      "status": "Standby",
      "statusColor": kNeonAmber,
      "load": "05%",
    },
  ];

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2200),
    )..repeat(reverse: true);

    _initHiveChat();
  }

  Future<void> _initHiveChat() async {
    try {
      if (Hive.isBoxOpen('quantix_chat_history')) {
        _chatBox = Hive.box('quantix_chat_history');
      } else {
        _chatBox = await Hive.openBox('quantix_chat_history');
      }
      _loadChatHistory();
    } catch (e) {
      debugPrint("Hive box open error: $e");
    }
  }

  void _loadChatHistory() {
    if (_chatBox == null) return;
    setState(() {
      _chatHistory = _chatBox!.values.map((e) => Map<String, dynamic>.from(e)).toList();
    });
  }

  void _saveMessage(String role, String text) {
    if (text.trim().isEmpty) return;
    _chatBox?.add({'role': role, 'text': text});
  }

  // Helper to format history for AI context
  List<Map<String, dynamic>> _formatHistory() {
    final recentHistory = _chatHistory.length > 10
        ? _chatHistory.sublist(_chatHistory.length - 10)
        : _chatHistory;
    return recentHistory.map((msg) => {
      'role': msg['role'] == 'user' ? 'user' : 'model',
      'text': msg['text']?.toString() ?? '',
    }).toList();
  }

  @override
  void dispose() {
    _promptController.dispose();
    _chatScrollController.dispose();
    _pulseController.dispose();
    super.dispose();
  }

  void _showApiKeyDialog() {
    final controller = TextEditingController(text: _aiClient.activeApiKey);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: kCardBg,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: kNeonCyan, width: 1.2),
        ),
        title: Row(
          children: const [
            Icon(Icons.vpn_key_rounded, color: kNeonCyan, size: 20),
            SizedBox(width: 8),
            Text(
              "GEMINI API KEY",
              style: TextStyle(
                fontFamily: 'Courier New',
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: Colors.white,
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              "Enter your API key from Google AI Studio:\nhttps://makersuite.google.com/app/apikey",
              style: TextStyle(fontSize: 12, color: Colors.white70),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: controller,
              obscureText: true,
              style: const TextStyle(color: Colors.white, fontFamily: 'monospace', fontSize: 13),
              decoration: InputDecoration(
                hintText: "AIzaSy...",
                hintStyle: const TextStyle(color: Colors.white30),
                filled: true,
                fillColor: Colors.black45,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(color: kNeonCyan),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide(color: kNeonCyan.withOpacity(0.5)),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(color: kNeonCyan),
                ),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text("CANCEL", style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: kNeonCyan,
              foregroundColor: Colors.black,
            ),
            onPressed: () {
              final key = controller.text.trim();
              if (key.isNotEmpty) {
                _aiClient.setApiKey(key);
                _geminiService.setApiKey(key);
                setState(() {});
              }
              Navigator.pop(ctx);
            },
            child: const Text("CONNECT AI", style: TextStyle(fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_chatScrollController.hasClients) {
        _chatScrollController.animateTo(
          _chatScrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _submitPrompt(TelemetryProvider telemetryProvider, [String? directText]) async {
    final text = (directText ?? _promptController.text).trim();
    if (text.isEmpty || _isSynthesizing) return;

    _promptController.clear();

    // 1. Save User Prompt immediately to Hive & Local state
    _saveMessage('user', text);
    _chatHistory.add({'role': 'user', 'text': text});

    // 2. Process directive in TelemetryProvider (keeps hardware & console log synced)
    telemetryProvider.processDirective(text);
    _scrollToBottom();

    // 3. Resolve specialized agent & show indicator
    final targetAgent = _agentManager.resolveAgentForPrompt(text);
    setState(() {
      _currentSynthesizingAgent = _aiClient.hasApiKey ? "GEMINI 1.5 FLASH" : targetAgent.name.toUpperCase();
      _isSynthesizing = true;
      _chatHistory.add({'role': 'ai', 'text': ''});
    });
    _scrollToBottom();

    try {
      // 4. Create initial empty message slot in console feed to stream tokens into
      telemetryProvider.appendDirectLog("");
      String aiResponse = "";

      // 5. Stream the response directly from Gemini via AIClient or targetAgent
      final stream = _aiClient.hasApiKey 
          ? _aiClient.streamResponse(text)
          : targetAgent.processStream(text, history: _formatHistory());

      await for (final chunk in stream) {
        if (!mounted) break;
        aiResponse += chunk;
        _chatHistory.last['text'] = aiResponse; // Update chat UI live
        telemetryProvider.updateLastLog(aiResponse);
        if (_isSynthesizing) {
          setState(() {
            _isSynthesizing = false;
          });
        }
        _scrollToBottom();
      }

      // 6. Save Final AI Response to Hive & log structured artifact telemetry
      if (aiResponse.isNotEmpty) {
        final structured = targetAgent.buildStructuredResponse(
          prompt: text,
          rawOutput: aiResponse,
          executionMs: 0,
        );
        _saveMessage('ai', aiResponse);
        telemetryProvider.logAgentActivity(
          agentName: targetAgent.name,
          callsign: targetAgent.callsign,
          action: "Structured Artifact Ready",
          details: structured.codeSnippet != null ? "Code Artifact Present" : "Status: ${structured.status}",
        );
      }
    } catch (e) {
      final errorMsg = "[AI ERROR] Neural stream interrupted: $e";
      telemetryProvider.updateLastLog(errorMsg);
      if (_chatHistory.isNotEmpty && _chatHistory.last['role'] == 'ai') {
        _chatHistory.last['text'] = errorMsg;
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSynthesizing = false;
        });
        _scrollToBottom();
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // Listen to TelemetryProvider for live shield updates
    final telemetry = Provider.of<TelemetryProvider>(context);
    final telemetryProvider = telemetry;
    final osProvider = Provider.of<OSProvider>(context);

    return Scaffold(
      backgroundColor: kDeepNavy,
      body: Stack(
        children: [
          // Background ambient gradient orbs
          Positioned(
            top: -120,
            left: -100,
            child: Container(
              width: 380,
              height: 380,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: kNeonCyan.withOpacity(0.12),
              ),
            ),
          ),
          Positioned(
            top: 280,
            right: -100,
            child: Container(
              width: 320,
              height: 320,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: kAccentAmber.withOpacity(0.08),
              ),
            ),
          ),
          Positioned(
            bottom: -80,
            left: 20,
            child: Container(
              width: 340,
              height: 340,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: kNeonCyan.withOpacity(0.08),
              ),
            ),
          ),

          // Main Content
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18.0, vertical: 10.0),
              child: Column(
                children: [
                  _buildHeader(telemetryProvider),
                  const SizedBox(height: 14),
                  Expanded(
                    child: _buildSelectedTab(telemetryProvider, osProvider),
                  ),
                  _buildBottomNavBar(),
                ],
              ),
            ),
          ),

          // 🛡️ LIVE SHIELD STATUS BAR (Top Right - Command Center HUD)
          Positioned(
            top: 16,
            right: 16,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 800), // Smooth animation
              curve: Curves.easeInOut,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: kCardBg.withOpacity(0.85),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: telemetry.shieldStatus == 100.0 
                      ? kNeonCyan // Electric Cyan when 100%
                      : kAccentAmber, // Warm Amber/Orange when < 100%
                  width: 1.5,
                ),
                boxShadow: [
                  BoxShadow(
                    color: (telemetry.shieldStatus == 100.0 ? kNeonCyan : kAccentAmber).withOpacity(0.35),
                    blurRadius: 12,
                  )
                ],
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(
                    Icons.shield_outlined,
                    color: telemetry.shieldStatus == 100.0 ? kNeonCyan : kAccentAmber,
                    size: 18,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    "SHIELD: ${telemetry.shieldStatus.toInt()}%",
                    style: TextStyle(
                      color: telemetry.shieldStatus == 100.0 ? kNeonCyan : kAccentAmber,
                      fontWeight: FontWeight.bold,
                      fontSize: 14,
                      letterSpacing: 1.2,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSelectedTab(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    switch (_currentNavIndex) {
      case 0:
        return _buildHomeDashboard(telemetryProvider, osProvider);
      case 1:
        return _buildAgentsGridTab();
      case 2:
        return _buildChatTab(telemetryProvider);
      case 3:
        return _buildSettingsTab(telemetryProvider, osProvider);
      default:
        return _buildHomeDashboard(telemetryProvider, osProvider);
    }
  }

  // ==========================================
  // 1. APP BAR / HEADER
  // ==========================================
  Widget _buildHeader(TelemetryProvider telemetryProvider) {
    final isOnline = telemetryProvider.isSimulating;

    return GlassContainer(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      borderRadius: 16,
      borderColor: kNeonCyan,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: kNeonCyan.withOpacity(0.15),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: kNeonCyan.withOpacity(0.4)),
                ),
                child: const Icon(Icons.hub, color: kNeonCyan, size: 20),
              ),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text(
                    "Quantix Brain",
                    style: TextStyle(
                      fontFamily: 'Roboto',
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                      letterSpacing: 0.5,
                    ),
                  ),
                  Text(
                    "AUTONOMOUS AI SUITE",
                    style: TextStyle(
                      fontFamily: 'Courier New',
                      fontSize: 9,
                      fontWeight: FontWeight.w700,
                      color: kNeonCyan,
                      letterSpacing: 1.2,
                    ),
                  ),
                ],
              ),
            ],
          ),
          Row(
            children: [
              // Online Status Badge
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: (isOnline ? kNeonGreen : Colors.redAccent).withOpacity(0.15),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: (isOnline ? kNeonGreen : Colors.redAccent).withOpacity(0.4),
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(
                        color: isOnline ? kNeonGreen : Colors.redAccent,
                        shape: BoxShape.circle,
                        boxShadow: [
                          BoxShadow(
                            color: isOnline ? kNeonGreen : Colors.redAccent,
                            blurRadius: 6,
                            spreadRadius: 1,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      isOnline ? "AI ONLINE" : "OFFLINE",
                      style: TextStyle(
                        fontFamily: 'Courier New',
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                        color: isOnline ? kNeonGreen : Colors.redAccent,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              // Architecture Map Button
              GestureDetector(
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const ArchitectureMapScreen()),
                  );
                },
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: kNeonCyan.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: kNeonCyan.withOpacity(0.5)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: const [
                      Icon(Icons.account_tree_outlined, color: kNeonCyan, size: 14),
                      SizedBox(width: 4),
                      Text(
                        "ARCH MAP",
                        style: TextStyle(
                          fontFamily: 'Courier New',
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: kNeonCyan,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              // Gemini AI Key Config Button
              GestureDetector(
                onTap: _showApiKeyDialog,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: (_aiClient.hasApiKey ? kNeonGreen : kAccentAmber).withOpacity(0.12),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: (_aiClient.hasApiKey ? kNeonGreen : kAccentAmber).withOpacity(0.5),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        _aiClient.hasApiKey ? Icons.auto_awesome : Icons.vpn_key_outlined,
                        color: _aiClient.hasApiKey ? kNeonGreen : kAccentAmber,
                        size: 13,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        _aiClient.hasApiKey ? "GEMINI 1.5" : "SET API KEY",
                        style: TextStyle(
                          fontFamily: 'Courier New',
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: _aiClient.hasApiKey ? kNeonGreen : kAccentAmber,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 10),
              // Notifications
              Stack(
                children: [
                  IconButton(
                    icon: const Icon(Icons.notifications_none, color: Colors.white70, size: 22),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                    onPressed: () {},
                  ),
                  Positioned(
                    right: 0,
                    top: 0,
                    child: Container(
                      width: 6,
                      height: 6,
                      decoration: const BoxDecoration(
                        color: kNeonCyan,
                        shape: BoxShape.circle,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 12),
              // User Avatar
              Container(
                width: 32,
                height: 32,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: const LinearGradient(
                    colors: [kNeonCyan, kNeonPurple],
                  ),
                  border: Border.all(color: Colors.white38, width: 1.5),
                ),
                child: const Center(
                  child: Text(
                    "OP",
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // ==========================================
  // TAB 0: HOME OVERVIEW
  // ==========================================
  Widget _buildHomeDashboard(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    return ListView(
      physics: const BouncingScrollPhysics(),
      children: [
        _buildHeroSection(telemetryProvider),
        const SizedBox(height: 16),
        _buildRadarSection(),
        const SizedBox(height: 16),
        _buildAgentWorkspaceSection(),
        const SizedBox(height: 16),
        _buildMainChatInterface(telemetryProvider),
        const SizedBox(height: 16),
        _buildLiveActivityFeed(telemetryProvider),
      ],
    );
  }

  Widget _buildRadarSection() {
    return GlassContainer(
      borderRadius: 16,
      borderColor: kNeonCyan.withOpacity(0.4),
      padding: const EdgeInsets.symmetric(vertical: 18, horizontal: 16),
      child: Center(
        child: Column(
          children: [
            const Text(
              "ACTIVE SENSOR SWEEP",
              style: TextStyle(
                color: kNeonCyan,
                fontSize: 12,
                fontWeight: FontWeight.bold,
                letterSpacing: 2.5,
              ),
            ),
            const SizedBox(height: 12),
            const RadarSweepGauge(size: 180), // GPU CustomPainter Radar
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: const BoxDecoration(
                    color: kAccentAmber,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 6),
                const Text(
                  "TARGET BLIP: WP-ALPHA LOCKED (14.2 NM)",
                  style: TextStyle(
                    fontFamily: 'monospace',
                    fontSize: 10,
                    color: kAccentAmber,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 1.0,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  // ==========================================
  // 2. HERO SECTION
  // ==========================================
  Widget _buildHeroSection(TelemetryProvider telemetryProvider) {
    final telemetry = telemetryProvider.telemetry;

    return GlassContainer(
      borderRadius: 20,
      borderColor: kNeonCyan,
      blur: 20,
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text(
                    "Good Morning, Operator!",
                    style: TextStyle(
                      fontFamily: 'Roboto',
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                  SizedBox(height: 4),
                  Text(
                    "Quantix Neural Engine is running at optimal throughput.",
                    style: TextStyle(
                      fontFamily: 'Roboto',
                      fontSize: 12,
                      color: Colors.white60,
                    ),
                  ),
                ],
              ),
              // Central Pulsing Brain Visual
              AnimatedBuilder(
                animation: _pulseController,
                builder: (context, child) {
                  final scale = 1.0 + (_pulseController.value * 0.08);
                  final glowOpacity = 0.2 + (_pulseController.value * 0.35);

                  return Transform.scale(
                    scale: scale,
                    child: Container(
                      width: 52,
                      height: 52,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: kDeepNavy,
                        border: Border.all(color: kNeonCyan, width: 1.5),
                        boxShadow: [
                          BoxShadow(
                            color: kNeonCyan.withOpacity(glowOpacity),
                            blurRadius: 20,
                            spreadRadius: 4,
                          ),
                        ],
                      ),
                      child: const Center(
                        child: Icon(Icons.psychology, color: kNeonCyan, size: 28),
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
          const SizedBox(height: 20),
          // Resource Metrics Grid with Sparklines
          Row(
            children: [
              Expanded(
                child: _buildResourceMetric(
                  label: "CPU LOAD",
                  value: "${((telemetry.speed / 1000) * 100).clamp(20, 94).toStringAsFixed(0)}%",
                  color: kNeonCyan,
                  sparkValues: [0.3, 0.5, 0.4, 0.7, 0.6, 0.8, 0.7],
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildResourceMetric(
                  label: "RAM USAGE",
                  value: "5.8 / 16 GB",
                  color: kNeonPurple,
                  sparkValues: [0.4, 0.4, 0.5, 0.5, 0.6, 0.5, 0.6],
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildResourceMetric(
                  label: "GPU NPU",
                  value: "${telemetry.shield}%",
                  color: kNeonGreen,
                  sparkValues: [0.8, 0.7, 0.9, 0.85, 0.9, 0.95, 0.88],
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _buildResourceMetric(
                  label: "BUS I/O",
                  value: "1.4 GB/s",
                  color: kNeonAmber,
                  sparkValues: [0.2, 0.6, 0.4, 0.8, 0.5, 0.7, 0.9],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildResourceMetric({
    required String label,
    required String value,
    required Color color,
    required List<double> sparkValues,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.04),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.25)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontFamily: 'Courier New',
              fontSize: 9,
              color: Colors.white54,
              fontWeight: FontWeight.bold,
              letterSpacing: 0.8,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: const TextStyle(
              fontFamily: 'Courier New',
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 18,
            child: CustomPaint(
              size: const Size(double.infinity, 18),
              painter: _SparklinePainter(values: sparkValues, lineColor: color),
            ),
          ),
        ],
      ),
    );
  }

  // ==========================================
  // 3. AI AGENT WORKSPACE (GRID)
  // ==========================================
  Widget _buildAgentWorkspaceSection() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: const [
                Icon(Icons.grid_view, color: kNeonCyan, size: 18),
                SizedBox(width: 8),
                Text(
                  "AI Agent Workspace",
                  style: TextStyle(
                    fontFamily: 'Roboto',
                    fontSize: 16,
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
            GestureDetector(
              onTap: () => setState(() => _currentNavIndex = 1),
              child: const Text(
                "View All (6) >",
                style: TextStyle(
                  fontFamily: 'Courier New',
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: kNeonCyan,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: _agents.length,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 3,
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 1.22,
          ),
          itemBuilder: (context, index) {
            final agent = _agents[index];
            return _buildAgentCard(agent);
          },
        ),
      ],
    );
  }

  Widget _buildAgentCard(Map<String, dynamic> agent) {
    final agentFirstName = (agent["name"] as String).split(' ')[0].toLowerCase();
    final isSelected = _agentManager.activeAgent.name.toLowerCase().contains(agentFirstName);

    return GestureDetector(
      onTap: () {
        if (agentFirstName.contains('arch')) {
          _agentManager.setActiveAgent('architect');
        } else if (agentFirstName.contains('code')) {
          _agentManager.setActiveAgent('coder');
        } else if (agentFirstName.contains('research')) {
          _agentManager.setActiveAgent('researcher');
        } else if (agentFirstName.contains('sec')) {
          _agentManager.setActiveAgent('security');
        } else if (agentFirstName.contains('voice')) {
          _agentManager.setActiveAgent('voice');
        }
        setState(() {});
        ScaffoldMessenger.of(context).hideCurrentSnackBar();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            duration: const Duration(milliseconds: 900),
            backgroundColor: kCardBg,
            content: Text(
              "ACTIVE AGENT // ${_agentManager.activeAgent.name.toUpperCase()} [${_agentManager.activeAgent.callsign}]",
              style: const TextStyle(color: kNeonCyan, fontFamily: 'Courier New', fontSize: 11),
            ),
          ),
        );
      },
      child: GlassContainer(
        borderRadius: 14,
        borderColor: isSelected ? kNeonCyan : Colors.white12,
        padding: const EdgeInsets.all(10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Icon(agent["icon"] as IconData, color: kNeonCyan, size: 20),
              Container(
                width: 7,
                height: 7,
                decoration: BoxDecoration(
                  color: agent["statusColor"] as Color,
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: agent["statusColor"] as Color,
                      blurRadius: 4,
                      spreadRadius: 1,
                    ),
                  ],
                ),
              ),
            ],
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                agent["name"] as String,
                style: const TextStyle(
                  fontFamily: 'Roboto',
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              Text(
                agent["role"] as String,
                style: const TextStyle(
                  fontFamily: 'Roboto',
                  fontSize: 9,
                  color: Colors.white54,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                agent["status"] as String,
                style: TextStyle(
                  fontFamily: 'Courier New',
                  fontSize: 9,
                  fontWeight: FontWeight.bold,
                  color: agent["statusColor"] as Color,
                ),
              ),
              Text(
                agent["load"] as String,
                style: const TextStyle(
                  fontFamily: 'Courier New',
                  fontSize: 9,
                  color: Colors.white38,
                ),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}

  // ==========================================
  // 4. MAIN AI CHAT / COMMAND INTERFACE
  // ==========================================
  Widget _buildMainChatInterface(TelemetryProvider telemetryProvider, {bool isExpanded = false}) {
    final logs = telemetryProvider.consoleOutput;

    final quickChips = [
      {"label": "⚡ Analyze Network", "prompt": "analyze network"},
      {"label": "💻 Write Code", "prompt": "write code for telemetry stream"},
      {"label": "🔒 Security Audit", "prompt": "security audit sandbox"},
      {"label": "📡 Radar Scan", "prompt": "radar scan"},
      {"label": "🛡️ Shield 90", "prompt": "shield 90"},
      {"label": "🚀 Boost Energy", "prompt": "boost energy"},
    ];

    return GlassContainer(
      borderRadius: 18,
      borderColor: kNeonCyan,
      blur: 16,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: const [
                  Icon(Icons.chat_bubble_outline, color: kNeonCyan, size: 18),
                  SizedBox(width: 8),
                  Text(
                    "Neural Command Interface",
                    style: TextStyle(
                      fontFamily: 'Roboto',
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                ],
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: kNeonCyan.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  "${logs.length} events logged",
                  style: const TextStyle(
                    fontFamily: 'Courier New',
                    fontSize: 10,
                    color: kNeonCyan,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          // Tactical Suggestion Chips
          SizedBox(
            height: 28,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: quickChips.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (context, i) {
                final chip = quickChips[i];
                return GestureDetector(
                  onTap: () {
                    _promptController.text = chip["prompt"]!;
                    _submitPrompt(telemetryProvider, chip["prompt"]);
                  },
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: kNeonCyan.withOpacity(0.08),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: kNeonCyan.withOpacity(0.35)),
                    ),
                    child: Center(
                      child: Text(
                        chip["label"]!,
                        style: const TextStyle(
                          fontFamily: 'Roboto',
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: kNeonCyan,
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          const SizedBox(height: 10),
          // Chat logs stream
          isExpanded
              ? Expanded(child: _buildChatLogsList(logs))
              : SizedBox(
                  height: 210,
                  child: _buildChatLogsList(logs),
                ),
          const SizedBox(height: 12),
          // Input Field with Glowing Send Button
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.06),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: kNeonCyan.withOpacity(0.3)),
                  ),
                  child: TextField(
                    controller: _promptController,
                    style: const TextStyle(
                      fontFamily: 'Roboto',
                      color: Colors.white,
                      fontSize: 13,
                    ),
                    cursorColor: kNeonCyan,
                    decoration: InputDecoration(
                      hintText: _isSynthesizing ? "Quantix Brain is synthesizing..." : "Ask Quantix Brain or execute command...",
                      hintStyle: const TextStyle(color: Colors.white38, fontSize: 12),
                      border: InputBorder.none,
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    onSubmitted: (_) => _submitPrompt(telemetryProvider),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              GestureDetector(
                onTap: () => _submitPrompt(telemetryProvider),
                child: Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: kNeonCyan.withOpacity(_isSynthesizing ? 0.05 : 0.2),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: kNeonCyan, width: 1.2),
                    boxShadow: _isSynthesizing
                        ? []
                        : [
                            BoxShadow(
                              color: kNeonCyan.withOpacity(0.3),
                              blurRadius: 10,
                              spreadRadius: 1,
                            ),
                          ],
                  ),
                  child: Center(
                    child: _isSynthesizing
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              valueColor: AlwaysStoppedAnimation<Color>(kNeonCyan),
                            ),
                          )
                        : const Icon(Icons.send_rounded, color: kNeonCyan, size: 18),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildChatLogsList(List<String> logs) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.black.withOpacity(0.38),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.white10),
      ),
      child: Column(
        children: [
          Expanded(
            child: ListView.builder(
              controller: _chatScrollController,
              itemCount: logs.length,
              itemBuilder: (context, index) {
                final line = logs[index];
                final isUser = line.startsWith("root@");
                final isAIResponse = line.startsWith("[") &&
                    (line.contains("AGENT") ||
                        line.contains("AI") ||
                        line.contains("QUANTIX") ||
                        line.contains("AVIONICS") ||
                        line.contains("SECURITY") ||
                        line.contains("SYNTHESIS") ||
                        line.contains("ANALYSIS") ||
                        line.contains("OPERATIONAL"));
                final isSuccess = line.startsWith("REROUTING") ||
                    line.startsWith("DEFLECTOR") ||
                    line.startsWith("SWEEP") ||
                    line.startsWith("OVERCLOCKING") ||
                    line.startsWith("CRYPTOGRAPHIC");
                final isError = line.startsWith("ERROR") || line.contains("UNKNOWN") || line.startsWith("[AI ERROR]");

                if (isAIResponse) {
                  return Container(
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: kNeonCyan.withOpacity(0.06),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: kNeonCyan.withOpacity(0.25)),
                      boxShadow: [
                        BoxShadow(
                          color: kNeonCyan.withOpacity(0.04),
                          blurRadius: 6,
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: const [
                            Icon(Icons.bolt, color: kNeonCyan, size: 14),
                            SizedBox(width: 4),
                            Text(
                              "QUANTIX NEURAL CORE",
                              style: TextStyle(
                                fontFamily: 'Courier New',
                                fontSize: 9.5,
                                fontWeight: FontWeight.bold,
                                color: kNeonCyan,
                                letterSpacing: 0.8,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        SelectableText(
                          line,
                          style: const TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 11.5,
                            color: Colors.white,
                            height: 1.4,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  );
                }

                Color col = Colors.white70;
                if (isUser) {
                  col = kNeonGreen;
                } else if (isSuccess) {
                  col = kNeonCyan;
                } else if (isError) {
                  col = Colors.redAccent;
                }

                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 3.0),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        isUser ? "> " : "✦ ",
                        style: TextStyle(
                          fontFamily: 'Courier New',
                          color: isUser ? kNeonGreen : Colors.white54,
                          fontWeight: FontWeight.bold,
                          fontSize: 11,
                        ),
                      ),
                      Expanded(
                        child: SelectableText(
                          line,
                          style: TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 11.5,
                            color: col,
                            fontWeight: isUser ? FontWeight.w600 : FontWeight.normal,
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
          if (_isSynthesizing)
            Padding(
              padding: const EdgeInsets.only(top: 8.0),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: kNeonCyan.withOpacity(0.08),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: kNeonCyan.withOpacity(0.35)),
                  boxShadow: [
                    BoxShadow(
                      color: kNeonCyan.withOpacity(0.12),
                      blurRadius: 8,
                      spreadRadius: 1,
                    ),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const SizedBox(
                      width: 12,
                      height: 12,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(kNeonCyan),
                      ),
                    ),
                    const SizedBox(width: 8),
                    AnimatedBuilder(
                      animation: _pulseController,
                      builder: (context, child) {
                        return Opacity(
                          opacity: 0.6 + (_pulseController.value * 0.4),
                          child: Text(
                            "$_currentSynthesizingAgent IS SYNTHESIZING...",
                            style: const TextStyle(
                              fontFamily: 'Courier New',
                              color: kNeonCyan,
                              fontSize: 10.5,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 1.1,
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  // ==========================================
  // 5. LIVE ACTIVITY FEED
  // ==========================================
  Widget _buildLiveActivityFeed(TelemetryProvider telemetryProvider) {
    final activities = [
      {"icon": Icons.code, "agent": "Coder Agent", "msg": "Building neural AST parser module...", "time": "2m ago", "color": kNeonCyan},
      {"icon": Icons.radar, "agent": "Radar Subsystem", "msg": "Phased array multi-spectrum scan complete.", "time": "5m ago", "color": kNeonGreen},
      {"icon": Icons.security, "agent": "Security Guard", "msg": "KMS certificate verified & sealed.", "time": "12m ago", "color": kNeonPurple},
      {"icon": Icons.architecture, "agent": "Architect AI", "msg": "Generated optimal RPC topology mapping.", "time": "18m ago", "color": kNeonAmber},
    ];

    return GlassContainer(
      borderRadius: 16,
      borderColor: Colors.white12,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            "Live Activity Stream",
            style: TextStyle(
              fontFamily: 'Roboto',
              fontSize: 15,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 12),
          ...activities.map((act) => Padding(
                padding: const EdgeInsets.symmetric(vertical: 6.0),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(6),
                      decoration: BoxDecoration(
                        color: (act["color"] as Color).withOpacity(0.15),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Icon(act["icon"] as IconData, color: act["color"] as Color, size: 16),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                act["agent"] as String,
                                style: const TextStyle(
                                  fontFamily: 'Roboto',
                                  fontSize: 12,
                                  fontWeight: FontWeight.bold,
                                  color: Colors.white,
                                ),
                              ),
                              Text(
                                act["time"] as String,
                                style: const TextStyle(
                                  fontFamily: 'Courier New',
                                  fontSize: 10,
                                  color: Colors.white38,
                                ),
                              ),
                            ],
                          ),
                          Text(
                            act["msg"] as String,
                            style: const TextStyle(
                              fontFamily: 'Roboto',
                              fontSize: 11,
                              color: Colors.white70,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              )),
        ],
      ),
    );
  }

  // ==========================================
  // TAB 1: ALL AGENTS
  // ==========================================
  Widget _buildAgentsGridTab() {
    return ListView(
      physics: const BouncingScrollPhysics(),
      children: [
        GlassContainer(
          borderRadius: 16,
          borderColor: kNeonCyan,
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const [
              Text(
                "Autonomous Multi-Agent Workspace",
                style: TextStyle(fontFamily: 'Roboto', fontSize: 16, fontWeight: FontWeight.bold, color: Colors.white),
              ),
              SizedBox(height: 4),
              Text(
                "Configure specialized neural sub-agents and allocate memory partitions.",
                style: TextStyle(fontFamily: 'Roboto', fontSize: 12, color: Colors.white60),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        ..._agents.map((agent) => Padding(
              padding: const EdgeInsets.only(bottom: 10.0),
              child: GlassContainer(
                borderRadius: 14,
                borderColor: Colors.white12,
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: kNeonCyan.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(agent["icon"] as IconData, color: kNeonCyan, size: 24),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            agent["name"] as String,
                            style: const TextStyle(fontFamily: 'Roboto', fontSize: 14, fontWeight: FontWeight.bold, color: Colors.white),
                          ),
                          Text(
                            agent["role"] as String,
                            style: const TextStyle(fontFamily: 'Roboto', fontSize: 11, color: Colors.white54),
                          ),
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: (agent["statusColor"] as Color).withOpacity(0.15),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            agent["status"] as String,
                            style: TextStyle(fontFamily: 'Courier New', fontSize: 10, fontWeight: FontWeight.bold, color: agent["statusColor"] as Color),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text("Load: ${agent["load"]}", style: const TextStyle(fontFamily: 'Courier New', fontSize: 10, color: Colors.white38)),
                      ],
                    ),
                  ],
                ),
              ),
            )),
      ],
    );
  }

  // ==========================================
  // TAB 2: EXPANDED CHAT
  // ==========================================
  Widget _buildChatTab(TelemetryProvider telemetryProvider) {
    return Column(
      children: [
        Expanded(
          child: _buildMainChatInterface(telemetryProvider, isExpanded: true),
        ),
      ],
    );
  }

  // ==========================================
  // TAB 3: SETTINGS TAB
  // ==========================================
  Widget _buildSettingsTab(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    return ListView(
      physics: const BouncingScrollPhysics(),
      children: [
        GlassContainer(
          borderRadius: 16,
          borderColor: kNeonCyan,
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                "System & Engine Configuration",
                style: TextStyle(fontFamily: 'Roboto', fontSize: 16, fontWeight: FontWeight.bold, color: Colors.white),
              ),
              const SizedBox(height: 14),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.hub, color: kNeonGreen),
                title: const Text("Quantum Event Bus (gRPC)", style: TextStyle(color: Colors.white, fontSize: 13)),
                subtitle: const Text("Local IPC binary channel on 0x7F", style: TextStyle(color: Colors.white54, fontSize: 11)),
                trailing: Switch(
                  value: osProvider.status.quantumBusConnected,
                  activeColor: kNeonGreen,
                  onChanged: (val) => osProvider.toggleQuantumBus(),
                ),
              ),
              const Divider(color: Colors.white12),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.bolt, color: kNeonCyan),
                title: const Text("Telemetry Streamer Loop", style: TextStyle(color: Colors.white, fontSize: 13)),
                subtitle: const Text("500ms real-time state simulator", style: TextStyle(color: Colors.white54, fontSize: 11)),
                trailing: Switch(
                  value: telemetryProvider.isSimulating,
                  activeColor: kNeonCyan,
                  onChanged: (val) {
                    if (val) telemetryProvider.startSimulation();
                    else telemetryProvider.stopSimulation();
                  },
                ),
              ),
              const Divider(color: Colors.white12),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.psychology, color: kNeonCyan),
                title: const Text("Google Gemini AI Engine", style: TextStyle(color: Colors.white, fontSize: 13, fontWeight: FontWeight.bold)),
                subtitle: Text(
                  _geminiService.isConfigured 
                      ? "ONLINE // ${_geminiService.modelName.toUpperCase()} (API Key Configured)" 
                      : "STANDBY // Tactical Sandbox (Tap to set Gemini API Key)",
                  style: TextStyle(
                    color: _geminiService.isConfigured ? kNeonGreen : kNeonAmber,
                    fontSize: 11,
                    fontFamily: 'Courier New',
                  ),
                ),
                trailing: const Icon(Icons.key, color: kNeonCyan, size: 20),
                onTap: () => _showApiKeyDialog(),
              ),
              const Divider(color: Colors.white12),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.delete_outline, color: Colors.redAccent),
                title: const Text("Flush Directive History Buffer", style: TextStyle(color: Colors.white, fontSize: 13)),
                onTap: () => telemetryProvider.processDirective("clear"),
              ),
            ],
          ),
        ),
      ],
    );
  }

  void _showApiKeyDialog() {
    final keyController = TextEditingController(text: _geminiService.apiKey);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: kCardBg,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: kNeonCyan, width: 1.5),
        ),
        title: Row(
          children: const [
            Icon(Icons.key, color: kNeonCyan, size: 20),
            SizedBox(width: 8),
            Text(
              "Gemini API Configuration",
              style: TextStyle(fontFamily: 'Roboto', fontSize: 16, color: Colors.white, fontWeight: FontWeight.bold),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              "Enter your Google Gemini API Key. Get your free key at aistudio.google.com.",
              style: TextStyle(fontFamily: 'Roboto', fontSize: 12, color: Colors.white70),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: keyController,
              obscureText: true,
              style: const TextStyle(fontFamily: 'Courier New', color: kNeonCyan, fontSize: 13),
              decoration: InputDecoration(
                hintText: "AIzaSy...",
                hintStyle: const TextStyle(color: Colors.white30, fontSize: 12),
                filled: true,
                fillColor: Colors.black.withOpacity(0.4),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(10),
                  borderSide: BorderSide(color: kNeonCyan.withOpacity(0.4)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(10),
                  borderSide: BorderSide(color: kNeonCyan.withOpacity(0.4)),
                ),
                focusedBorder: const OutlineInputBorder(
                  borderRadius: BorderRadius.all(Radius.circular(10)),
                  borderSide: BorderSide(color: kNeonCyan, width: 1.5),
                ),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text("CANCEL", style: TextStyle(color: Colors.white54)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: kNeonCyan.withOpacity(0.15),
              foregroundColor: kNeonCyan,
              side: const BorderSide(color: kNeonCyan),
            ),
            onPressed: () {
              final newKey = keyController.text.trim();
              _geminiService.setApiKey(newKey);
              _aiClient.setApiKey(newKey);
              Navigator.of(ctx).pop();
              setState(() {});
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  backgroundColor: kCardBg,
                  content: Text(
                    newKey.isNotEmpty ? "Gemini API Key saved and activated!" : "API Key cleared. Tactical Sandbox active.",
                    style: TextStyle(color: newKey.isNotEmpty ? kNeonGreen : kNeonAmber, fontFamily: 'Courier New'),
                  ),
                ),
              );
            },
            child: const Text("SAVE & ACTIVATE"),
          ),
        ],
      ),
    );
  }

  // ==========================================
  // 6. BOTTOM NAVIGATION BAR
  // ==========================================
  Widget _buildBottomNavBar() {
    return GlassContainer(
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      borderRadius: 24,
      borderColor: kNeonCyan,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _navItem(Icons.dashboard_outlined, "Home", 0),
          _navItem(Icons.grid_view_outlined, "Agents", 1),
          _navItem(Icons.chat_bubble_outline, "Chat", 2),
          _navItem(Icons.settings_outlined, "Settings", 3),
        ],
      ),
    );
  }

  Widget _navItem(IconData icon, String label, int index) {
    final isSelected = _currentNavIndex == index;

    return GestureDetector(
      onTap: () => setState(() => _currentNavIndex = index),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? kNeonCyan.withOpacity(0.15) : Colors.transparent,
          borderRadius: BorderRadius.circular(16),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                    color: kNeonCyan.withOpacity(0.2),
                    blurRadius: 10,
                    spreadRadius: 1,
                  ),
                ]
              : [],
        ),
        child: Row(
          children: [
            Icon(
              icon,
              size: 18,
              color: isSelected ? kNeonCyan : Colors.white54,
            ),
            if (isSelected) ...[
              const SizedBox(width: 6),
              Text(
                label,
                style: const TextStyle(
                  fontFamily: 'Roboto',
                  color: kNeonCyan,
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ]
          ],
        ),
      ),
    );
  }
}

// ==========================================
// Custom Painter for Sparkline Mini-Charts
// ==========================================
class _SparklinePainter extends CustomPainter {
  final List<double> values;
  final Color lineColor;

  _SparklinePainter({required this.values, required this.lineColor});

  @override
  void paint(Canvas canvas, Size size) {
    if (values.isEmpty) return;

    final paint = Paint()
      ..color = lineColor
      ..strokeWidth = 1.6
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final fillPaint = Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [
          lineColor.withOpacity(0.3),
          lineColor.withOpacity(0.0),
        ],
      ).createShader(Rect.fromLTWH(0, 0, size.width, size.height))
      ..style = PaintingStyle.fill;

    final path = Path();
    final fillPath = Path();

    final stepX = size.width / (values.length - 1);

    for (int i = 0; i < values.length; i++) {
      final x = i * stepX;
      final y = size.height - (values[i] * size.height);

      if (i == 0) {
        path.moveTo(x, y);
        fillPath.moveTo(x, size.height);
        fillPath.lineTo(x, y);
      } else {
        path.lineTo(x, y);
        fillPath.lineTo(x, y);
      }
    }

    fillPath.lineTo(size.width, size.height);
    fillPath.close();

    canvas.drawPath(fillPath, fillPaint);
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _SparklinePainter oldDelegate) => true;
}

// Extension to easily get last N items for chat history context
extension ListExtension<T> on List<T> {
  List<T> takeLast(int count) {
    if (length <= count) return this;
    return sublist(length - count);
  }
}
