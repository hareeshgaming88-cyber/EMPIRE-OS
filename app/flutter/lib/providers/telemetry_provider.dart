// File: lib/providers/telemetry_provider.dart

import 'dart:async';
import 'dart:math';
import 'package:flutter/foundation.dart';
import '../models/telemetry.dart';

/// Central Reactive Telemetry Provider with Event Bus for Quantix Brain / Empire OS.
/// Supports singleton access ([TelemetryProvider()]), dynamic shield modulation,
/// broadcast HUD events stream, and hardware simulation loops.
class TelemetryProvider with ChangeNotifier {
  // Singleton pattern for direct access across background tools and UI layers
  static final TelemetryProvider _instance = TelemetryProvider._internal();
  factory TelemetryProvider() => _instance;
  TelemetryProvider._internal() {
    startSimulation();
  }

  Telemetry _telemetry = const Telemetry();
  Timer? _simulationTimer;
  Timer? _boostTimer;
  Timer? _scanTimer;
  bool _isSimulating = false;
  bool _isScanning = false;

  // Shield Status (Default 90.0%)
  double get shieldStatus => _telemetry.shield.toDouble();

  // Event Stream for live HUD updates
  final StreamController<String> _hudEventController = StreamController<String>.broadcast();
  Stream<String> get hudEventStream => _hudEventController.stream;

  final List<String> _consoleOutput = [
    "[QUANTIX BRAIN V3 // MICROKERNEL v3.4.1-rc2]",
    "[BOOT] Neural telemetry bus initialized.",
    "[SYS] Type 'help' or directives like 'nav to WP-DELTA', 'shield 85', 'radar scan', 'boost energy'.",
  ];

  Telemetry get telemetry => _telemetry;
  bool get isSimulating => _isSimulating;
  bool get isScanning => _isScanning;
  List<String> get consoleOutput => List.unmodifiable(_consoleOutput);

  /// Method to update shield and broadcast event to listeners and HUD stream
  void updateShieldStatus(double newStatus, String reason) {
    final clampedShield = newStatus.clamp(0.0, 100.0).round();
    final adjustedPower = (100 - (clampedShield * 0.15)).round().clamp(10, 100);

    _telemetry = _telemetry.copyWith(
      shield: clampedShield,
      power: adjustedPower,
    );

    final eventLog = "[SYSTEM EVENT] Shield integrity updated to ${clampedShield}%. Reason: $reason";
    _consoleOutput.add(eventLog);
    _hudEventController.add(eventLog);

    notifyListeners(); // Updates UI widgets listening to this provider
  }

  /// Updates live hardware metrics (CPU, RAM, Network Bandwidth, Battery)
  void updateLiveHardwareStats({
    double? cpuUsage,
    double? ramUsageMb,
    double? totalRamMb,
    double? networkSpeedMbps,
    int? batteryLevel,
    bool? isCharging,
  }) {
    _telemetry = _telemetry.copyWith(
      cpuUsage: cpuUsage,
      ramUsageMb: ramUsageMb,
      totalRamMb: totalRamMb,
      networkSpeedMbps: networkSpeedMbps,
      batteryLevel: batteryLevel,
      isCharging: isCharging,
    );
    notifyListeners();
  }

  void startSimulation() {
    if (_isSimulating) return;
    _isSimulating = true;
    _simulationTimer = Timer.periodic(const Duration(milliseconds: 500), (_) {
      _simulateTelemetryTick();
    });
  }

  void stopSimulation() {
    _simulationTimer?.cancel();
    _simulationTimer = null;
    _isSimulating = false;
    notifyListeners();
  }

  final List<double> _cpuHistory = List.filled(24, 28.0);
  final List<double> _gpuHistory = List.filled(24, 64.0);
  final List<double> _ramHistory = List.filled(24, 32.0);
  final List<double> _netHistory = List.filled(24, 240.0);

  List<double> get cpuHistory => List.unmodifiable(_cpuHistory);
  List<double> get gpuHistory => List.unmodifiable(_gpuHistory);
  List<double> get ramHistory => List.unmodifiable(_ramHistory);
  List<double> get netHistory => List.unmodifiable(_netHistory);

  void _simulateTelemetryTick() {
    final rand = Random();
    final speedDelta = (rand.nextDouble() * 4 - 2);
    final altDelta = (rand.nextDouble() * 20 - 10);
    final gLoadVariance = (rand.nextDouble() * 0.04 - 0.02);

    final cpuDelta = (rand.nextDouble() * 6 - 3);
    final gpuDelta = (rand.nextDouble() * 8 - 4);
    final netDelta = (rand.nextDouble() * 20 - 10);

    final newCpu = (_telemetry.cpuUsage + cpuDelta).clamp(10.0, 98.0);
    final newGpu = (_telemetry.gpuUsage + gpuDelta).clamp(15.0, 99.0);
    final newNet = (_telemetry.networkSpeedMbps + netDelta).clamp(40.0, 950.0);

    // Shift history queues
    _cpuHistory.removeAt(0);
    _cpuHistory.add(newCpu);
    _gpuHistory.removeAt(0);
    _gpuHistory.add(newGpu);
    _netHistory.removeAt(0);
    _netHistory.add(newNet);
    _ramHistory.removeAt(0);
    _ramHistory.add(_telemetry.ramUsagePercent);

    _telemetry = _telemetry.copyWith(
      speed: (_telemetry.speed + speedDelta).clamp(700.0, 950.0),
      altitude: (_telemetry.altitude + altDelta).clamp(10000.0, 50000.0),
      gLoad: double.parse((_telemetry.gLoad + gLoadVariance).clamp(0.95, 1.40).toStringAsFixed(2)),
      cpuUsage: double.parse(newCpu.toStringAsFixed(1)),
      gpuUsage: double.parse(newGpu.toStringAsFixed(1)),
      networkSpeedMbps: double.parse(newNet.toStringAsFixed(1)),
    );
    notifyListeners();
  }

  void processDirective(String rawInput) {
    final input = rawInput.trim();
    if (input.isEmpty) return;

    // Echo command into console
    _consoleOutput.add("root@empire-os:~# $input");

    final lower = input.toLowerCase();

    // a) "nav to <waypoint>"
    if (lower.startsWith("nav to ")) {
      final waypoint = input.substring(7).trim();
      if (waypoint.isNotEmpty) {
        final rand = Random();
        final dist = (rand.nextDouble() * 40 + 5.0);
        final mins = rand.nextInt(12) + 1;
        final secs = rand.nextInt(60);
        final etaStr = "${mins.toString().padLeft(2, '0')}:${secs.toString().padLeft(2, '0')}";

        _telemetry = _telemetry.copyWith(
          lockTarget: waypoint.toUpperCase(),
          lockDistance: double.parse(dist.toStringAsFixed(1)),
          lockEta: etaStr,
        );
        _consoleOutput.add("REROUTING VECTOR TO [${waypoint.toUpperCase()}].");
      } else {
        _consoleOutput.add("ERROR: TARGET WAYPOINT NOT SPECIFIED.");
      }
    }
    // b) "shield <0-100>"
    else if (lower.startsWith("shield ")) {
      final valStr = input.substring(7).trim();
      final val = double.tryParse(valStr);
      if (val != null && val >= 0 && val <= 100) {
        updateShieldStatus(val, "Manual Operator Setpoint Override");
      } else {
        _consoleOutput.add("ERROR: SHIELD LEVEL MUST BE A NUMBER BETWEEN 0 AND 100.");
      }
    }
    // c) "radar scan"
    else if (lower == "radar scan" || lower.startsWith("radar scan")) {
      _isScanning = true;
      _consoleOutput.add("[RADAR] INITIATING MULTI-SPECTRUM ACTIVE PHASED ARRAY SWEEP...");
      _scanTimer?.cancel();
      _scanTimer = Timer(const Duration(seconds: 2), () {
        _isScanning = false;
        _consoleOutput.add("SWEEP COMPLETE. SECTORS CLEAR.");
        notifyListeners();
      });
    }
    // d) "boost energy"
    else if (lower == "boost energy") {
      final prevSpeed = _telemetry.speed;
      final prevGLoad = _telemetry.gLoad;

      _telemetry = _telemetry.copyWith(
        speed: 1200.0,
        gLoad: 2.4,
      );
      _consoleOutput.add("OVERCLOCKING SYNAPSE FREQUENCY.");

      _boostTimer?.cancel();
      _boostTimer = Timer(const Duration(seconds: 3), () {
        _telemetry = _telemetry.copyWith(
          speed: prevSpeed,
          gLoad: prevGLoad,
        );
        _consoleOutput.add("[BOOST] SYNAPSE FREQUENCY NORMALIZED.");
        _boostTimer = null;
        notifyListeners();
      });
    }
    // e) "kms override <capability>"
    else if (lower.startsWith("kms override ")) {
      final capability = input.substring(13).trim();
      if (capability.isNotEmpty) {
        _consoleOutput.add("CRYPTOGRAPHIC TOKEN ISSUED FOR: [${capability.toUpperCase()}].");
      } else {
        _consoleOutput.add("ERROR: CAPABILITY SPECIFICATION REQUIRED.");
      }
    }
    // Help command for tactical utility
    else if (lower == "help" || lower == "?") {
      _consoleOutput.add("--- EMPIRE OS DIRECTIVE MANUAL ---");
      _consoleOutput.add("  nav to <waypoint>       : Set tactical target & vector ETA");
      _consoleOutput.add("  shield <0-100>          : Adjust deflector grid percentage");
      _consoleOutput.add("  radar scan              : Execute active sector radar sweep");
      _consoleOutput.add("  boost energy            : Overclock synapse speed & G-load");
      _consoleOutput.add("  kms override <capability>: Request KMS security token");
      _consoleOutput.add("  clear                   : Wipe console logs");
    }
    else if (lower == "clear") {
      _consoleOutput.clear();
      _consoleOutput.add("[CONSOLE BUFFER PURGED]");
    }

    notifyListeners();
  }

  void appendDirectLog(String message) {
    _consoleOutput.add(message);
    notifyListeners();
  }

  /// Specialized method for agents to broadcast tactical activities to the telemetry console & HUD stream
  void logAgentActivity({
    required String agentName,
    required String callsign,
    required String action,
    String? details,
  }) {
    final now = DateTime.now();
    final timeStr = "${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}";
    final entry = "[$timeStr // $callsign] $action${details != null ? ': $details' : ''}";
    _consoleOutput.add(entry);
    _hudEventController.add(entry);
    notifyListeners();
  }

  void updateLastLog(String message) {
    if (_consoleOutput.isNotEmpty) {
      _consoleOutput[_consoleOutput.length - 1] = message;
      notifyListeners();
    } else {
      _consoleOutput.add(message);
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _simulationTimer?.cancel();
    _boostTimer?.cancel();
    _scanTimer?.cancel();
    _hudEventController.close();
    super.dispose();
  }
}
