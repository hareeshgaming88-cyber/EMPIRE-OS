// File: lib/ui/screens/architecture_map_screen.dart

import 'package:flutter/material.dart';
import 'professional_dashboard.dart';

/// Lightweight definition for the 7 Architecture Blueprint Layers
class ArchitectureLayerItem {
  final int id;
  final String code;
  final String title;
  final String category;
  final String description;
  final List<String> subModules;
  final Color neonColor;
  final IconData icon;
  final String status;
  final String latency;
  final String securityLevel;

  const ArchitectureLayerItem({
    required this.id,
    required this.code,
    required this.title,
    required this.category,
    required this.description,
    required this.subModules,
    required this.neonColor,
    required this.icon,
    required this.status,
    required this.latency,
    required this.securityLevel,
  });
}

/// Responsive Cyberpunk 7-Layer Architecture Map Screen
/// Supports both Phone (vertical stack, AI core at top) and Desktop (side-by-side panels, AI core in center, metrics on right)
class ArchitectureMapScreen extends StatefulWidget {
  const ArchitectureMapScreen({super.key});

  @override
  State<ArchitectureMapScreen> createState() => _ArchitectureMapScreenState();
}

class _ArchitectureMapScreenState extends State<ArchitectureMapScreen> {
  // Active selected layer for desktop & mobile inspection
  int _selectedLayerId = 1;
  final Set<int> _expandedLayers = {1, 2};

  // Cyberpunk Palette: Cyan (#00E5FF) + Orange/Amber (#FF9D00)
  static const Color kBackground = Color(0xFF050810);
  static const Color kCardBg = Color(0xFF0A0F1C);
  static const Color kCardSurface = Color(0xFF0D1527);
  static const Color kNeonCyan = Color(0xFF00E5FF);
  static const Color kNeonOrange = Color(0xFFFF9D00);
  static const Color kNeonGreen = Color(0xFF7CFFB2);
  static const Color kNeonPink = Color(0xFFFF0055);
  static const Color kNeonPurple = Color(0xFFBD00FF);
  static const Color kTextMain = Colors.white;
  static const Color kTextMuted = Color(0xFF8B9BB4);

  // Diagnostic scanner state
  bool _isDiagnosing = false;
  final List<String> _diagnosticLogs = [
    "[SYSTEM] Architecture Engine initialized.",
    "[BUS] gRPC bi-directional bus connected (4ms).",
  ];

  final List<ArchitectureLayerItem> _layers = const [
    ArchitectureLayerItem(
      id: 1,
      code: "L1 // NEURAL",
      title: "AI Brain Layer",
      category: "Cognitive Intelligence",
      description:
          "Autonomous cognitive orchestration, Model Context Protocol (MCP), token streaming, and agentic tool dispatch powered by Gemini.",
      subModules: [
        "Model Context Protocol (MCP)",
        "App Factory Engine",
        "Memory Engine (Hive DB)",
        "Gemini Streaming Engine"
      ],
      neonColor: kNeonCyan,
      icon: Icons.psychology_outlined,
      status: "ACTIVE SYNC",
      latency: "14ms",
      securityLevel: "Tier 1 Cognitive",
    ),
    ArchitectureLayerItem(
      id: 2,
      code: "L2 // KERNEL",
      title: "OS Platform Layer",
      category: "System Core",
      description:
          "Microkernel runtime, process isolation sandbox, memory management, and thread scheduler with strict POSIX guards.",
      subModules: [
        "Microkernel Runtime",
        "Process Sandbox",
        "Memory Allocator",
        "Thread Scheduler"
      ],
      neonColor: kNeonGreen,
      icon: Icons.developer_board,
      status: "ENFORCED",
      latency: "2ms",
      securityLevel: "Ring 0 Hardware",
    ),
    ArchitectureLayerItem(
      id: 3,
      code: "L3 // PROTOCOL",
      title: "Event Bus & gRPC",
      category: "Inter-Process Comm",
      description:
          "High-throughput inter-process communication (IPC), bidirectional gRPC event streams, and real-time state pub/sub bus.",
      subModules: [
        "gRPC Bi-Directional Bus",
        "Event Dispatcher",
        "IPC Socket Bridge",
        "Telemetry PubSub Hub"
      ],
      neonColor: kNeonOrange,
      icon: Icons.alt_route,
      status: "STREAMING",
      latency: "4ms",
      securityLevel: "Zero-Copy IPC",
    ),
    ArchitectureLayerItem(
      id: 4,
      code: "L4 // DEFENSE",
      title: "KMS & Cyber Defense",
      category: "Security & Vault",
      description:
          "Hardware-backed Key Management Service (KMS), cryptographic consent gates, tamper-evident audit ledger, and air-gap isolator.",
      subModules: [
        "Hardware KMS Vault",
        "Capability Token Verifier",
        "Consent Audit Trail",
        "Firewall Air-Gap Gate"
      ],
      neonColor: kNeonPink,
      icon: Icons.shield_outlined,
      status: "ARMED 100%",
      latency: "1ms",
      securityLevel: "KMS Air-Gapped",
    ),
    ArchitectureLayerItem(
      id: 5,
      code: "L5 // SENSORS",
      title: "Telemetry & Sensors",
      category: "Avionics Instrumentation",
      description:
          "Avionics instrumentation, barometric altitude, Mach velocity tracker, 360° radar sweep matrix, and battery diagnostics.",
      subModules: [
        "360° Radar Sweep Matrix",
        "Avionics Barometers",
        "Battery Diagnostics",
        "Inertial Mach Lock"
      ],
      neonColor: kNeonCyan,
      icon: Icons.sensors,
      status: "LIVE SENSORS",
      latency: "8ms",
      securityLevel: "Read-Only Probe",
    ),
    ArchitectureLayerItem(
      id: 6,
      code: "L6 // APPS",
      title: "Modular App Subsystem",
      category: "Sandboxed Applications",
      description:
          "Plug-and-play sandboxed applications with declared capability manifests (Empire VPN, Spatial Grid Nav, Shield Deflectors).",
      subModules: [
        "Empire VPN Service",
        "Spatial Grid Navigator",
        "Shield Deflection Grid",
        "Capability Manifest Verifier"
      ],
      neonColor: kNeonPurple,
      icon: Icons.apps_outlined,
      status: "4 APPS ACTIVE",
      latency: "6ms",
      securityLevel: "Sandbox Isolated",
    ),
    ArchitectureLayerItem(
      id: 7,
      code: "L7 // HUD UI",
      title: "Cyberpunk Holographic HUD",
      category: "Presentation Ring",
      description:
          "High-contrast cyberpunk terminal interface, glass-accented avionics gauges, live AI agent grid, and streaming token terminal.",
      subModules: [
        "Command Center HUD",
        "Agent Matrix Grid",
        "Live Token Feed Terminal",
        "Neon Telemetry Gauges"
      ],
      neonColor: kNeonOrange,
      icon: Icons.view_in_ar_outlined,
      status: "60 FPS OPTIMAL",
      latency: "16ms",
      securityLevel: "Presentation Ring",
    ),
  ];

  ArchitectureLayerItem get _selectedLayer =>
      _layers.firstWhere((l) => l.id == _selectedLayerId, orElse: () => _layers.first);

  void _runDiagnostic() async {
    if (_isDiagnosing) return;
    setState(() {
      _isDiagnosing = true;
      _diagnosticLogs.add("[DIAG] Initiating 7-tier hardware ping...");
    });

    await Future.delayed(const Duration(milliseconds: 300));
    if (!mounted) return;
    setState(() => _diagnosticLogs.add("[L1] AI Neural Brain responded in 14ms (OPTIMAL)"));

    await Future.delayed(const Duration(milliseconds: 300));
    if (!mounted) return;
    setState(() => _diagnosticLogs.add("[L3] gRPC event stream throughput 4.8 GB/s (STABLE)"));

    await Future.delayed(const Duration(milliseconds: 300));
    if (!mounted) return;
    setState(() => _diagnosticLogs.add("[L4] KMS cryptographic hardware vault 100% SECURE"));

    await Future.delayed(const Duration(milliseconds: 300));
    if (!mounted) return;
    setState(() {
      _diagnosticLogs.add("[PASS] All layers operational. Zero latency degradation.");
      _isDiagnosing = false;
    });
  }

  void _toggleLayer(int id) {
    setState(() {
      _selectedLayerId = id;
      if (_expandedLayers.contains(id)) {
        _expandedLayers.remove(id);
      } else {
        _expandedLayers.add(id);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: kBackground,
      appBar: _buildResponsiveAppBar(context),
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final isDesktop = constraints.maxWidth >= 900;
            if (isDesktop) {
              return _buildDesktopLayout();
            } else {
              return _buildMobileLayout();
            }
          },
        ),
      ),
    );
  }

  // ==========================================
  // APP BAR
  // ==========================================
  PreferredSizeWidget _buildResponsiveAppBar(BuildContext context) {
    return AppBar(
      backgroundColor: kBackground,
      elevation: 0,
      leading: IconButton(
        icon: const Icon(Icons.arrow_back_ios_new, color: kNeonCyan, size: 18),
        onPressed: () {
          if (Navigator.canPop(context)) {
            Navigator.pop(context);
          } else {
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(builder: (_) => const ProfessionalDashboard()),
            );
          }
        },
      ),
      title: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: kNeonCyan.withOpacity(0.12),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: kNeonCyan.withOpacity(0.4)),
            ),
            child: const Icon(Icons.account_tree_outlined, color: kNeonCyan, size: 18),
          ),
          const SizedBox(width: 10),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const [
              Text(
                "QUANTIX BRAIN // ARCHITECTURE",
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.5,
                  color: Colors.white,
                ),
              ),
              Text(
                "EMPIRE OS 7-LAYER DUAL RESPONSIVE BLUEPRINT",
                style: TextStyle(
                  fontSize: 9,
                  color: kNeonOrange,
                  letterSpacing: 1.1,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ],
      ),
      actions: [
        TextButton.icon(
          onPressed: () {
            Navigator.pushReplacement(
              context,
              MaterialPageRoute(builder: (_) => const ProfessionalDashboard()),
            );
          },
          icon: const Icon(Icons.dashboard_outlined, color: kNeonCyan, size: 16),
          label: const Text(
            "HUD",
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: kNeonCyan,
              letterSpacing: 1.0,
            ),
          ),
        ),
        const SizedBox(width: 8),
      ],
    );
  }

  // ==========================================
  // MOBILE LAYOUT (< 900px)
  // Vertical layout, AI core at top, scrollable cards below
  // Touch-friendly with min 48px targets
  // ==========================================
  Widget _buildMobileLayout() {
    return ListView(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      physics: const BouncingScrollPhysics(),
      children: [
        // 1. AI Core Banner at Top (Mobile Requirement)
        _buildMobileAiCoreBanner(),
        const SizedBox(height: 14),

        // 2. Quick Layer Selector Header
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                Container(
                  width: 4,
                  height: 14,
                  decoration: BoxDecoration(
                    color: kNeonCyan,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(width: 8),
                const Text(
                  "7 SYSTEM LAYERS (TAP TO INSPECT)",
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 1.2,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
            Text(
              "${_layers.length} TIERS ACTIVE",
              style: const TextStyle(
                fontSize: 10,
                fontFamily: 'monospace',
                color: kNeonGreen,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),

        // 3. Scrollable Cards
        ..._layers.map((layer) => _buildMobileLayerCard(layer)),

        const SizedBox(height: 14),

        // 4. Mobile System Health & Diagnostic Ping
        _buildDiagnosticBox(compact: true),
        const SizedBox(height: 24),
      ],
    );
  }

  Widget _buildMobileAiCoreBanner() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: kCardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: kNeonCyan.withOpacity(0.4), width: 1.5),
        boxShadow: [
          BoxShadow(
            color: kNeonCyan.withOpacity(0.08),
            blurRadius: 16,
            spreadRadius: 2,
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    width: 10,
                    height: 10,
                    decoration: const BoxDecoration(
                      color: kNeonGreen,
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(color: kNeonGreen, blurRadius: 8),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Text(
                    "NEURAL AI CORE // ONLINE",
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 1.2,
                      color: kNeonGreen,
                    ),
                  ),
                ],
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: kNeonOrange.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(color: kNeonOrange.withOpacity(0.4)),
                ),
                child: const Text(
                  "MCP ACTIVE",
                  style: TextStyle(
                    fontSize: 9,
                    fontWeight: FontWeight.bold,
                    color: kNeonOrange,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Text(
            "Autonomous Cognitive Engine & Stream Dispatcher",
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            "Orchestrating Model Context Protocol, token-by-token streaming, and Hive memory state across mobile and desktop interfaces.",
            style: TextStyle(fontSize: 11, color: kTextMuted, height: 1.4),
          ),
          const SizedBox(height: 14),
          // Micro Metrics Row
          Row(
            children: [
              _buildMicroStat("STREAM RATE", "64 tok/s", kNeonCyan),
              const SizedBox(width: 8),
              _buildMicroStat("BUS LATENCY", "4.2 ms", kNeonOrange),
              const SizedBox(width: 8),
              _buildMicroStat("KMS VAULT", "LOCKED", kNeonPink),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildMicroStat(String label, String value, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
        decoration: BoxDecoration(
          color: Colors.black45,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: color.withOpacity(0.25)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: const TextStyle(
                fontSize: 8,
                color: kTextMuted,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              value,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMobileLayerCard(ArchitectureLayerItem layer) {
    final isExpanded = _expandedLayers.contains(layer.id);

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: kCardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isExpanded ? layer.neonColor : layer.neonColor.withOpacity(0.35),
          width: isExpanded ? 1.4 : 1.0,
        ),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          // Touch target optimization for mobile (minimum 48px feel)
          onTap: () => _toggleLayer(layer.id),
          borderRadius: BorderRadius.circular(12),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: layer.neonColor.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: layer.neonColor.withOpacity(0.4)),
                      ),
                      child: Icon(layer.icon, color: layer.neonColor, size: 18),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                layer.code,
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                  color: layer.neonColor,
                                  letterSpacing: 1.1,
                                ),
                              ),
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                                decoration: BoxDecoration(
                                  color: Colors.black45,
                                  borderRadius: BorderRadius.circular(4),
                                  border: Border.all(color: Colors.white12),
                                ),
                                child: Text(
                                  layer.latency,
                                  style: const TextStyle(
                                    fontSize: 8,
                                    fontWeight: FontWeight.bold,
                                    color: Colors.white70,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            layer.title,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.bold,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: layer.neonColor.withOpacity(0.1),
                        borderRadius: BorderRadius.circular(4),
                        border: Border.all(color: layer.neonColor.withOpacity(0.3)),
                      ),
                      child: Text(
                        layer.status,
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.bold,
                          color: layer.neonColor,
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Icon(
                      isExpanded ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down,
                      color: layer.neonColor,
                      size: 20,
                    ),
                  ],
                ),
                if (isExpanded) ...[
                  const SizedBox(height: 12),
                  Divider(color: layer.neonColor.withOpacity(0.2), height: 1),
                  const SizedBox(height: 10),
                  Text(
                    layer.description,
                    style: const TextStyle(
                      fontSize: 11,
                      color: Color(0xFFC0CDDF),
                      height: 1.4,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: layer.subModules.map((sub) {
                      return Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.black54,
                          borderRadius: BorderRadius.circular(6),
                          border: Border.all(color: layer.neonColor.withOpacity(0.3)),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(Icons.check_circle_outline, size: 10, color: layer.neonColor),
                            const SizedBox(width: 5),
                            Text(
                              sub,
                              style: const TextStyle(
                                fontSize: 10,
                                color: Colors.white,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ),
                      );
                    }).toList(),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ==========================================
  // DESKTOP LAYOUT (>= 900px)
  // Side-by-side 3 panels:
  // - Left panel: Architecture Layers (L1-L7 interactive stack)
  // - Center panel: AI Core Hub & Deep Dive
  // - Right panel: Metrics, KMS Audit & Diagnostics
  // Mouse-friendly with hover states and crisp controls
  // ==========================================
  Widget _buildDesktopLayout() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // 1. LEFT PANEL (Width: 320px) - Architecture Layer Stack
          SizedBox(
            width: 320,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildPanelHeader(
                  title: "SYSTEM STACK",
                  subtitle: "7 CORE ARCHITECTURE TIERS",
                  color: kNeonCyan,
                ),
                const SizedBox(height: 10),
                Expanded(
                  child: ListView.builder(
                    physics: const BouncingScrollPhysics(),
                    itemCount: _layers.length,
                    itemBuilder: (context, index) {
                      final layer = _layers[index];
                      final isSelected = layer.id == _selectedLayerId;
                      return Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        decoration: BoxDecoration(
                          color: isSelected ? layer.neonColor.withOpacity(0.1) : kCardBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: isSelected ? layer.neonColor : layer.neonColor.withOpacity(0.3),
                            width: isSelected ? 1.6 : 1.0,
                          ),
                        ),
                        child: InkWell(
                          onTap: () => setState(() => _selectedLayerId = layer.id),
                          borderRadius: BorderRadius.circular(10),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                            child: Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(6),
                                  decoration: BoxDecoration(
                                    color: layer.neonColor.withOpacity(0.12),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Icon(layer.icon, color: layer.neonColor, size: 16),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        layer.code,
                                        style: TextStyle(
                                          fontSize: 9,
                                          fontFamily: 'monospace',
                                          fontWeight: FontWeight.bold,
                                          color: layer.neonColor,
                                        ),
                                      ),
                                      Text(
                                        layer.title,
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                                          color: isSelected ? Colors.white : Colors.white70,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.black54,
                                    borderRadius: BorderRadius.circular(4),
                                    border: Border.all(color: layer.neonColor.withOpacity(0.3)),
                                  ),
                                  child: Text(
                                    layer.latency,
                                    style: TextStyle(
                                      fontSize: 9,
                                      fontWeight: FontWeight.bold,
                                      color: layer.neonColor,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 16),

          // 2. CENTER PANEL (Expanded) - AI Core & Active Layer Deep Dive
          Expanded(
            flex: 5,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildPanelHeader(
                  title: "NEURAL AI CORE",
                  subtitle: "COGNITIVE ORCHESTRATOR & ACTIVE LAYER SPEC",
                  color: kNeonOrange,
                ),
                const SizedBox(height: 10),
                Expanded(
                  child: ListView(
                    physics: const BouncingScrollPhysics(),
                    children: [
                      // Top AI Core Hub
                      _buildDesktopAiCoreHub(),
                      const SizedBox(height: 14),

                      // Selected Layer Inspector Card
                      _buildDesktopSelectedLayerCard(_selectedLayer),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 16),

          // 3. RIGHT PANEL (Width: 300px) - Metrics, KMS Audit & Health Scanner
          SizedBox(
            width: 300,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _buildPanelHeader(
                  title: "SYSTEM METRICS",
                  subtitle: "REAL-TIME TELEMETRY & AUDIT",
                  color: kNeonGreen,
                ),
                const SizedBox(height: 10),
                Expanded(
                  child: ListView(
                    physics: const BouncingScrollPhysics(),
                    children: [
                      _buildDesktopMetricsCard(),
                      const SizedBox(height: 12),
                      _buildDiagnosticBox(compact: false),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPanelHeader({required String title, required String subtitle, required Color color}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: kCardBg,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: color.withOpacity(0.35)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: TextStyle(
                  fontSize: 11,
                  fontFamily: 'monospace',
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.2,
                  color: color,
                ),
              ),
              Text(
                subtitle,
                style: const TextStyle(
                  fontSize: 8,
                  color: kTextMuted,
                  letterSpacing: 0.8,
                ),
              ),
            ],
          ),
          Icon(Icons.bolt, color: color, size: 14),
        ],
      ),
    );
  }

  Widget _buildDesktopAiCoreHub() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: kCardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: kNeonCyan.withOpacity(0.4), width: 1.2),
        boxShadow: [
          BoxShadow(
            color: kNeonCyan.withOpacity(0.06),
            blurRadius: 20,
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    width: 8,
                    height: 8,
                    decoration: const BoxDecoration(
                      color: kNeonCyan,
                      shape: BoxShape.circle,
                      boxShadow: [BoxShadow(color: kNeonCyan, blurRadius: 6)],
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Text(
                    "AUTONOMOUS COGNITION ENGINE",
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 1.2,
                      color: kNeonCyan,
                    ),
                  ),
                ],
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: kNeonOrange.withOpacity(0.15),
                  borderRadius: BorderRadius.circular(4),
                  border: Border.all(color: kNeonOrange.withOpacity(0.4)),
                ),
                child: const Text(
                  "MODEL: GEMINI 2.5 FLASH",
                  style: TextStyle(
                    fontSize: 9,
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.bold,
                    color: kNeonOrange,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          const Text(
            "Model Context Protocol (MCP) & Agent Event Stream",
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.bold,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 6),
          const Text(
            "Direct bidirectional communication with Hive memory persistence, reactive gRPC event buses, and hardware cryptographic key management.",
            style: TextStyle(fontSize: 12, color: kTextMuted, height: 1.4),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              _buildMicroStat("AGENT QUEUE", "0 Pending", kNeonGreen),
              const SizedBox(width: 8),
              _buildMicroStat("TOKEN STREAM", "Active", kNeonCyan),
              const SizedBox(width: 8),
              _buildMicroStat("HIVE MEMORY", "Synced", kNeonOrange),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDesktopSelectedLayerCard(ArchitectureLayerItem layer) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: kCardSurface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: layer.neonColor.withOpacity(0.5), width: 1.4),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: layer.neonColor.withOpacity(0.15),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: layer.neonColor.withOpacity(0.5)),
                ),
                child: Icon(layer.icon, color: layer.neonColor, size: 22),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      layer.code,
                      style: TextStyle(
                        fontSize: 11,
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.bold,
                        color: layer.neonColor,
                        letterSpacing: 1.2,
                      ),
                    ),
                    Text(
                      layer.title,
                      style: const TextStyle(
                        fontSize: 18,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: layer.neonColor.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(color: layer.neonColor.withOpacity(0.4)),
                    ),
                    child: Text(
                      layer.status,
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.bold,
                        color: layer.neonColor,
                      ),
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    "LATENCY: ${layer.latency}",
                    style: const TextStyle(
                      fontSize: 9,
                      fontFamily: 'monospace',
                      color: kTextMuted,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 14),
          Divider(color: layer.neonColor.withOpacity(0.2), height: 1),
          const SizedBox(height: 12),
          Text(
            layer.description,
            style: const TextStyle(fontSize: 13, color: Color(0xFFC0CDDF), height: 1.5),
          ),
          const SizedBox(height: 16),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                "DECLARED SUB-MODULES",
                style: TextStyle(
                  fontSize: 11,
                  fontFamily: 'monospace',
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.2,
                  color: Colors.white,
                ),
              ),
              Text(
                layer.securityLevel,
                style: TextStyle(
                  fontSize: 10,
                  fontFamily: 'monospace',
                  color: layer.neonColor,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: layer.subModules.map((sub) {
              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.black54,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: layer.neonColor.withOpacity(0.35)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.check_circle_outline, size: 12, color: layer.neonColor),
                    const SizedBox(width: 6),
                    Text(
                      sub,
                      style: const TextStyle(
                        fontSize: 11,
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildDesktopMetricsCard() {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: kCardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: kNeonGreen.withOpacity(0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              Text(
                "LIVE TELEMETRY MATRIX",
                style: TextStyle(
                  fontSize: 10,
                  fontFamily: 'monospace',
                  fontWeight: FontWeight.bold,
                  color: kNeonGreen,
                ),
              ),
              Icon(Icons.speed, color: kNeonGreen, size: 14),
            ],
          ),
          const SizedBox(height: 12),
          _buildMetricRow("Bus Bandwidth", "4.8 GB/s", kNeonCyan),
          _buildMetricRow("Thread Utilization", "14.2%", kNeonGreen),
          _buildMetricRow("Hardware KMS", "Enforced", kNeonPink),
          _buildMetricRow("Frame Pipeline", "60.0 FPS", kNeonOrange),
        ],
      ),
    );
  }

  Widget _buildMetricRow(String title, String val, Color color) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(title, style: const TextStyle(fontSize: 11, color: kTextMuted)),
          Text(
            val,
            style: TextStyle(
              fontSize: 11,
              fontFamily: 'monospace',
              fontWeight: FontWeight.bold,
              color: color,
            ),
          ),
        ],
      ),
    );
  }

  // ==========================================
  // DIAGNOSTIC BOX (Shared)
  // ==========================================
  Widget _buildDiagnosticBox({required bool compact}) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: kCardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: kNeonCyan.withOpacity(0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: const [
                  Icon(Icons.terminal, color: kNeonCyan, size: 16),
                  SizedBox(width: 8),
                  Text(
                    "SYSTEM DIAGNOSTIC",
                    style: TextStyle(
                      fontSize: 11,
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.bold,
                      color: Colors.white,
                    ),
                  ),
                ],
              ),
              if (_isDiagnosing)
                const SizedBox(
                  width: 12,
                  height: 12,
                  child: CircularProgressIndicator(strokeWidth: 2, color: kNeonCyan),
                ),
            ],
          ),
          const SizedBox(height: 10),
          ElevatedButton.icon(
            onPressed: _isDiagnosing ? null : _runDiagnostic,
            icon: const Icon(Icons.play_arrow, size: 14),
            label: Text(_isDiagnosing ? "PROBING TIERS..." : "PING ARCHITECTURE TIERS"),
            style: ElevatedButton.styleFrom(
              backgroundColor: kNeonCyan.withOpacity(0.12),
              foregroundColor: kNeonCyan,
              side: const BorderSide(color: kNeonCyan, width: 1.2),
              minimumSize: const Size(double.infinity, 38),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.black54,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.white12),
            ),
            constraints: BoxConstraints(maxHeight: compact ? 100 : 160),
            child: ListView.builder(
              physics: const BouncingScrollPhysics(),
              itemCount: _diagnosticLogs.length,
              itemBuilder: (context, i) {
                final log = _diagnosticLogs[i];
                return Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: Text(
                    log,
                    style: TextStyle(
                      fontSize: 9,
                      fontFamily: 'monospace',
                      color: log.contains("PASS") || log.contains("OPTIMAL")
                          ? kNeonGreen
                          : (log.contains("KMS") ? kNeonPink : Colors.white70),
                    ),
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
