import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../providers/telemetry_provider.dart';
import '../../providers/os_provider.dart';
import '../widgets/glass_container.dart';
import '../widgets/console_input.dart';
import '../widgets/radar_sweep_gauge.dart';
import '../widgets/shield_shimmer_widget.dart';
import '../widgets/speed_pulse_widget.dart';

class GlassDashboard extends StatefulWidget {
  const GlassDashboard({Key? key}) : super(key: key);

  @override
  State<GlassDashboard> createState() => _GlassDashboardState();
}

class _GlassDashboardState extends State<GlassDashboard> {
  int _selectedNavIndex = 0;
  final ScrollController _scrollController = ScrollController();
  bool _stealthMode = false;

  static const Color kNeonCyan = Color(0xFF00E5FF);
  static const Color kNeonGreen = Color(0xFF7CFFB2);
  static const Color kNeonAmber = Color(0xFFFFD166);
  static const Color kNeonRed = Color(0xFFFF5C5C);
  static const Color kDeepBg = Color(0xFF070B14);

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final telemetryProvider = Provider.of<TelemetryProvider>(context);
    final osProvider = Provider.of<OSProvider>(context);
    final telemetry = telemetryProvider.telemetry;

    return Scaffold(
      backgroundColor: kDeepBg,
      body: Stack(
        children: [
          // Background ambient glowing orbs
          Positioned(
            top: -90,
            left: -90,
            child: Container(
              width: 340,
              height: 340,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: kNeonCyan.withOpacity(0.18),
              ),
            ),
          ),
          Positioned(
            bottom: -70,
            right: -70,
            child: Container(
              width: 300,
              height: 300,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: kNeonGreen.withOpacity(0.16),
              ),
            ),
          ),
          Positioned(
            top: 250,
            right: -40,
            child: Container(
              width: 180,
              height: 180,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: kNeonAmber.withOpacity(0.08),
              ),
            ),
          ),

          // Main Screen Layout
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 10.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildHeader(telemetryProvider, osProvider),
                  const SizedBox(height: 14),
                  Expanded(
                    child: _buildCurrentTabContent(telemetryProvider, osProvider),
                  ),
                  _buildBottomNavBar(),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHeader(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    final isOnline = telemetryProvider.isSimulating;
    final isScanning = telemetryProvider.isScanning;

    return GlassContainer(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      borderRadius: 14,
      borderColor: kNeonCyan,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              Container(
                width: 10,
                height: 10,
                decoration: BoxDecoration(
                  color: isScanning
                      ? kNeonAmber
                      : (isOnline ? kNeonGreen : kNeonRed),
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: isScanning
                          ? kNeonAmber
                          : (isOnline ? kNeonGreen : kNeonRed),
                      blurRadius: 8,
                      spreadRadius: 2,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    "EMPIRE // OS",
                    style: TextStyle(
                      fontFamily: 'Courier New',
                      color: Colors.white,
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                      letterSpacing: 2.0,
                    ),
                  ),
                  Text(
                    isScanning
                        ? "RADAR SPECTRUM SCANNING..."
                        : (isOnline ? "QUANTIX BRAIN V3 // LIVE" : "OFFLINE"),
                    style: TextStyle(
                      fontFamily: 'Courier New',
                      color: isScanning ? kNeonAmber : kNeonCyan,
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 1.2,
                    ),
                  ),
                ],
              ),
            ],
          ),
          Row(
            children: [
              if (telemetryProvider.telemetry.lockTarget.isNotEmpty)
                Container(
                  margin: const EdgeInsets.only(right: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: kNeonCyan.withOpacity(0.15),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: kNeonCyan.withOpacity(0.4)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.gps_fixed, color: kNeonCyan, size: 12),
                      const SizedBox(width: 4),
                      Text(
                        telemetryProvider.telemetry.lockTarget,
                        style: const TextStyle(
                          fontFamily: 'Courier New',
                          color: kNeonCyan,
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ],
                  ),
                ),
              IconButton(
                icon: const Icon(Icons.radar, color: kNeonCyan, size: 20),
                tooltip: "Execute Radar Scan",
                onPressed: () {
                  telemetryProvider.processDirective("radar scan");
                },
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildCurrentTabContent(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    switch (_selectedNavIndex) {
      case 0:
        return _buildOverviewTab(telemetryProvider, osProvider);
      case 1:
        return _buildTelemetryTab(telemetryProvider);
      case 2:
        return _buildConsoleTab(telemetryProvider);
      case 3:
        return _buildSettingsTab(telemetryProvider, osProvider);
      default:
        return _buildOverviewTab(telemetryProvider, osProvider);
    }
  }

  Widget _buildOverviewTab(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    final telemetry = telemetryProvider.telemetry;
    final mach = (telemetry.speed / 660.0).toStringAsFixed(2);

    return ListView(
      physics: const BouncingScrollPhysics(),
      children: [
        _buildHeroStatusCard(telemetryProvider),
        const SizedBox(height: 14),
        _buildLiveMetricsGrid(telemetry, mach),
        const SizedBox(height: 14),
        _buildQuickTacticalToggles(telemetryProvider, osProvider),
        const SizedBox(height: 14),
        _buildRecentConsolePreview(telemetryProvider),
      ],
    );
  }

  Widget _buildHeroStatusCard(TelemetryProvider telemetryProvider) {
    final telemetry = telemetryProvider.telemetry;
    final shieldVal = telemetry.shield / 100.0;

    return GlassContainer(
      borderRadius: 18,
      borderColor: kNeonCyan,
      blur: 20,
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                "SYSTEM READINESS & SHIELD GRID",
                style: TextStyle(
                  fontFamily: 'Courier New',
                  color: Colors.white54,
                  fontSize: 11,
                  letterSpacing: 1.2,
                  fontWeight: FontWeight.bold,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: telemetry.shield > 50
                      ? kNeonGreen.withOpacity(0.15)
                      : kNeonAmber.withOpacity(0.15),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: telemetry.shield > 50
                        ? kNeonGreen.withOpacity(0.4)
                        : kNeonAmber.withOpacity(0.4),
                  ),
                ),
                child: Text(
                  telemetry.shield > 50 ? "OPTIMAL" : "MODULATED",
                  style: TextStyle(
                    fontFamily: 'Courier New',
                    color: telemetry.shield > 50 ? kNeonGreen : kNeonAmber,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.0,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    "DEFENSE GRID ${telemetry.shield}%",
                    style: const TextStyle(
                      fontFamily: 'Courier New',
                      color: Colors.white,
                      fontSize: 20,
                      fontWeight: FontWeight.bold,
                      letterSpacing: 1.0,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    telemetry.lockTarget.isNotEmpty
                        ? "Target Vector Locked: ${telemetry.lockTarget} (${telemetry.lockDistance} nm, ETA ${telemetry.lockEta})"
                        : "Nominal autonomous flight envelope synchronized.",
                    style: const TextStyle(color: Colors.white70, fontSize: 12, height: 1.3),
                  ),
                ],
              ),
              ShieldShimmerWidget(
                shieldLevel: telemetry.shield,
                isScanning: telemetryProvider.isScanning,
              ),
            ],
          ),
          const SizedBox(height: 14),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: shieldVal.clamp(0.0, 1.0),
              backgroundColor: Colors.white10,
              valueColor: AlwaysStoppedAnimation<Color>(
                telemetry.shield > 30 ? kNeonCyan : kNeonRed,
              ),
              minHeight: 6,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildLiveMetricsGrid(dynamic telemetry, String mach) {
    return Row(
      children: [
        Expanded(
          child: GlassContainer(
            borderRadius: 14,
            borderColor: kNeonCyan,
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Icon(Icons.speed, color: kNeonCyan, size: 20),
                    SpeedPulseWidget(speed: telemetry.speed),
                  ],
                ),
                const SizedBox(height: 10),
                const Text("AIRSPEED // MACH", style: TextStyle(fontFamily: 'Courier New', color: Colors.white54, fontSize: 10, letterSpacing: 1.0)),
                const SizedBox(height: 4),
                Text("${telemetry.speed.toStringAsFixed(0)} kts", style: const TextStyle(fontFamily: 'Courier New', color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                Text("Mach $mach", style: const TextStyle(fontFamily: 'Courier New', color: kNeonCyan, fontSize: 11)),
              ],
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: GlassContainer(
            borderRadius: 14,
            borderColor: kNeonGreen,
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(Icons.flight_takeoff, color: kNeonGreen, size: 20),
                const SizedBox(height: 10),
                const Text("ALTITUDE // G-LOAD", style: TextStyle(fontFamily: 'Courier New', color: Colors.white54, fontSize: 10, letterSpacing: 1.0)),
                const SizedBox(height: 4),
                Text("${telemetry.altitude.toStringAsFixed(0)} ft", style: const TextStyle(fontFamily: 'Courier New', color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold)),
                Text("${telemetry.gLoad.toStringAsFixed(2)} G", style: const TextStyle(fontFamily: 'Courier New', color: kNeonGreen, fontSize: 11)),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildQuickTacticalToggles(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    final isShieldActive = telemetryProvider.telemetry.shield > 0;

    return GlassContainer(
      borderRadius: 16,
      borderColor: Colors.white24,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                "TACTICAL DIRECTIVE CONTROLS",
                style: TextStyle(
                  fontFamily: 'Courier New',
                  color: Colors.white70,
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.2,
                ),
              ),
              ElevatedButton.icon(
                style: ElevatedButton.styleFrom(
                  backgroundColor: kNeonCyan.withOpacity(0.2),
                  foregroundColor: kNeonCyan,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  minimumSize: Size.zero,
                  side: BorderSide(color: kNeonCyan.withOpacity(0.4)),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(6)),
                ),
                icon: const Icon(Icons.bolt, size: 14),
                label: const Text("OVERCLOCK BOOST", style: TextStyle(fontFamily: 'Courier New', fontSize: 10, fontWeight: FontWeight.bold)),
                onPressed: () {
                  telemetryProvider.processDirective("boost energy");
                },
              ),
            ],
          ),
          const SizedBox(height: 8),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text("Deflector Shield Grid", style: TextStyle(color: Colors.white, fontSize: 13, fontFamily: 'Courier New')),
            subtitle: Text(
              isShieldActive ? "Grid active at ${telemetryProvider.telemetry.shield}%" : "Grid powered down (0%)",
              style: const TextStyle(color: Colors.white54, fontSize: 11),
            ),
            value: isShieldActive,
            activeColor: kNeonCyan,
            onChanged: (val) {
              telemetryProvider.processDirective(val ? "shield 100" : "shield 0");
              osProvider.toggleShields();
            },
          ),
          const Divider(color: Colors.white12, height: 12),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text("Stealth Emission Mode", style: TextStyle(color: Colors.white, fontSize: 13, fontFamily: 'Courier New')),
            subtitle: const Text("Suppress RF telemetry & pulse leakages", style: TextStyle(color: Colors.white54, fontSize: 11)),
            value: _stealthMode,
            activeColor: kNeonGreen,
            onChanged: (val) {
              setState(() => _stealthMode = val);
              telemetryProvider.processDirective(val ? "kms override stealth.suppress" : "kms override stealth.release");
            },
          ),
        ],
      ),
    );
  }

  Widget _buildRecentConsolePreview(TelemetryProvider telemetryProvider) {
    final recentLogs = telemetryProvider.consoleOutput.length > 4
        ? telemetryProvider.consoleOutput.sublist(telemetryProvider.consoleOutput.length - 4)
        : telemetryProvider.consoleOutput;

    return GlassContainer(
      borderRadius: 16,
      borderColor: Colors.white24,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                "DIRECTIVE CONSOLE FEED",
                style: TextStyle(
                  fontFamily: 'Courier New',
                  color: Colors.white70,
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  letterSpacing: 1.2,
                ),
              ),
              GestureDetector(
                onTap: () => setState(() => _selectedNavIndex = 2),
                child: const Text(
                  "OPEN TERMINAL >",
                  style: TextStyle(fontFamily: 'Courier New', color: kNeonCyan, fontSize: 10, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ...recentLogs.map((log) {
            final isCmd = log.startsWith("root@");
            final isSuccess = log.startsWith("REROUTING") || log.startsWith("DEFLECTOR") || log.startsWith("SWEEP") || log.startsWith("OVERCLOCKING");
            final isError = log.startsWith("ERROR") || log.contains("UNKNOWN");

            Color col = Colors.white70;
            if (isCmd) col = kNeonGreen;
            else if (isSuccess) col = kNeonCyan;
            else if (isError) col = kNeonRed;

            return Padding(
              padding: const EdgeInsets.symmetric(vertical: 2.0),
              child: Text(
                log,
                style: TextStyle(
                  fontFamily: 'Courier New',
                  color: col,
                  fontSize: 11,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            );
          }),
        ],
      ),
    );
  }

  // --- TAB 1: Detailed Telemetry & Radar ---
  Widget _buildTelemetryTab(TelemetryProvider telemetryProvider) {
    final telemetry = telemetryProvider.telemetry;

    return ListView(
      physics: const BouncingScrollPhysics(),
      children: [
        GlassContainer(
          borderRadius: 16,
          borderColor: kNeonCyan,
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    "MULTI-SPECTRUM PHASED ARRAY RADAR",
                    style: TextStyle(fontFamily: 'Courier New', color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold),
                  ),
                  RadarSweepWidget(isScanning: telemetryProvider.isScanning),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: kNeonCyan.withOpacity(0.2), foregroundColor: kNeonCyan),
                    onPressed: () => telemetryProvider.processDirective("radar scan"),
                    child: const Text("TRIGGER ACTIVE SWEEP", style: TextStyle(fontFamily: 'Courier New', fontSize: 11)),
                  ),
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(backgroundColor: kNeonGreen.withOpacity(0.2), foregroundColor: kNeonGreen),
                    onPressed: () => telemetryProvider.processDirective("nav to WP-ALPHA"),
                    child: const Text("NAV TO WP-ALPHA", style: TextStyle(fontFamily: 'Courier New', fontSize: 11)),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        GlassContainer(
          borderRadius: 16,
          borderColor: Colors.white24,
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text("AVIONICS SUBSYSTEM STATUS", style: TextStyle(fontFamily: 'Courier New', color: Colors.white70, fontSize: 11, fontWeight: FontWeight.bold)),
              const SizedBox(height: 12),
              _buildTelemetryRow("PITCH / ROLL ATTITUDE", "${telemetry.pitch.toStringAsFixed(1)}° / ${telemetry.roll.toStringAsFixed(1)}°"),
              const Divider(color: Colors.white10),
              _buildTelemetryRow("HEADING AZIMUTH", "${telemetry.heading.toStringAsFixed(0)}° N"),
              const Divider(color: Colors.white10),
              _buildTelemetryRow("POWER BUS VOLTAGE", "${telemetry.power}% NOMINAL"),
              const Divider(color: Colors.white10),
              _buildTelemetryRow("ACTIVE TARGET WAYPOINT", telemetry.lockTarget.isEmpty ? "NONE (UNLOCKED)" : "${telemetry.lockTarget} (${telemetry.lockDistance} nm)"),
              const Divider(color: Colors.white10),
              _buildTelemetryRow("TARGET INTERCEPT ETA", telemetry.lockEta.isEmpty ? "--:--" : telemetry.lockEta),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildTelemetryRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4.0),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontFamily: 'Courier New', color: Colors.white54, fontSize: 11)),
          Text(value, style: const TextStyle(fontFamily: 'Courier New', color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }

  // --- TAB 2: Full Directives & Live Console Terminal ---
  Widget _buildConsoleTab(TelemetryProvider telemetryProvider) {
    _scrollToBottom();

    return Column(
      children: [
        Expanded(
          child: GlassContainer(
            borderRadius: 16,
            borderColor: kNeonCyan,
            padding: const EdgeInsets.all(12),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: const [
                        Icon(Icons.terminal, color: kNeonCyan, size: 16),
                        SizedBox(width: 8),
                        Text(
                          "QUANTIX BRAIN V3 // TACTICAL CONSOLE",
                          style: TextStyle(fontFamily: 'Courier New', color: kNeonCyan, fontWeight: FontWeight.bold, fontSize: 11),
                        ),
                      ],
                    ),
                    Text(
                      "${telemetryProvider.consoleOutput.length} LINES",
                      style: TextStyle(fontFamily: 'Courier New', color: kNeonCyan.withOpacity(0.7), fontSize: 10),
                    ),
                  ],
                ),
                const Divider(color: Colors.white12, height: 16),
                Expanded(
                  child: ListView.builder(
                    controller: _scrollController,
                    itemCount: telemetryProvider.consoleOutput.length,
                    itemBuilder: (context, index) {
                      final line = telemetryProvider.consoleOutput[index];
                      final isUserCmd = line.startsWith("root@");
                      final isError = line.startsWith("ERROR") || line.contains("UNKNOWN");
                      final isSuccess = line.startsWith("REROUTING") || line.startsWith("DEFLECTOR") || line.startsWith("SWEEP") || line.startsWith("OVERCLOCKING");
                      final isSystem = line.startsWith("[");

                      Color textColor = Colors.white70;
                      if (isUserCmd) textColor = kNeonGreen;
                      else if (isError) textColor = kNeonRed;
                      else if (isSuccess) textColor = kNeonCyan;
                      else if (isSystem) textColor = kNeonAmber;

                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 2.0),
                        child: SelectableText(
                          line,
                          style: TextStyle(
                            fontFamily: 'Courier New',
                            fontSize: 11.5,
                            color: textColor,
                            fontWeight: isUserCmd || isSuccess ? FontWeight.bold : FontWeight.normal,
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),
        ConsoleInput(onDirectiveExecuted: _scrollToBottom),
      ],
    );
  }

  // --- TAB 3: System & Security Controls ---
  Widget _buildSettingsTab(TelemetryProvider telemetryProvider, OSProvider osProvider) {
    return ListView(
      physics: const BouncingScrollPhysics(),
      children: [
        GlassContainer(
          borderRadius: 16,
          borderColor: Colors.white24,
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text("SYSTEM CALIBRATION", style: TextStyle(fontFamily: 'Courier New', color: Colors.white70, fontSize: 12, fontWeight: FontWeight.bold)),
              const SizedBox(height: 14),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.refresh, color: kNeonCyan),
                title: const Text("Simulate Neural Telemetry Ticks", style: TextStyle(fontFamily: 'Courier New', color: Colors.white, fontSize: 13)),
                subtitle: Text(telemetryProvider.isSimulating ? "Streaming active at 500ms intervals" : "Paused", style: const TextStyle(color: Colors.white54, fontSize: 11)),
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
                leading: const Icon(Icons.hub, color: kNeonGreen),
                title: const Text("Quantum Event Bus (gRPC)", style: TextStyle(fontFamily: 'Courier New', color: Colors.white, fontSize: 13)),
                subtitle: Text(osProvider.status.quantumBusConnected ? "Online (Channel 0x7F)" : "Offline", style: const TextStyle(color: Colors.white54, fontSize: 11)),
                trailing: Switch(
                  value: osProvider.status.quantumBusConnected,
                  activeColor: kNeonGreen,
                  onChanged: (val) => osProvider.toggleQuantumBus(),
                ),
              ),
              const Divider(color: Colors.white12),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.delete_outline, color: kNeonRed),
                title: const Text("Clear Console Logs Buffer", style: TextStyle(fontFamily: 'Courier New', color: Colors.white, fontSize: 13)),
                onTap: () => telemetryProvider.processDirective("clear"),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildBottomNavBar() {
    return GlassContainer(
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      borderRadius: 24,
      borderColor: kNeonCyan,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _navItem(Icons.dashboard_outlined, "Overview", 0),
          _navItem(Icons.hub_outlined, "Telemetry", 1),
          _navItem(Icons.terminal_outlined, "Directives", 2),
          _navItem(Icons.tune_outlined, "Settings", 3),
        ],
      ),
    );
  }

  Widget _navItem(IconData icon, String label, int index) {
    final isSelected = _selectedNavIndex == index;
    return GestureDetector(
      onTap: () => setState(() => _selectedNavIndex = index),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? kNeonCyan.withOpacity(0.15) : Colors.transparent,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              size: 18,
              color: isSelected ? kNeonCyan : Colors.white54,
            ),
            if (isSelected) ...[
              const SizedBox(width: 5),
              Text(
                label,
                style: const TextStyle(
                  fontFamily: 'Courier New',
                  color: kNeonCyan,
                  fontSize: 11,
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
