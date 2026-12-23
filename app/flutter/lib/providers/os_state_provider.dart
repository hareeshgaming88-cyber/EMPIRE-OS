// File: lib/providers/os_state_provider.dart
import 'dart:async';
import 'package:flutter/foundation.dart';
import '../core/constants/app_constants.dart';

class OSStateProvider with ChangeNotifier {
  // Dual View Mode (HUD vs. Normal App Mode)
  ViewMode _viewMode = ViewMode.hud;
  AppModule _activeModule = AppModule.jarvisCore;
  bool _isSidebarCollapsed = false;

  // AI Backend Engine
  String _activeLlmBackend = "Groq LPU (18ms)";
  final List<String> _availableBackends = [
    "Groq LPU (18ms)",
    "Gemini 1.5 Pro (Cloud)",
    "Ollama (Local Fallback)",
  ];

  // Voice & Directive System
  bool _isVoiceListening = false;
  String _lastVoiceCommand = "";
  final List<Map<String, dynamic>> _commandHistory = [
    {
      "time": "[05:40:11]",
      "cmd": "INIT_SYSTEM_KERNEL",
      "status": "SUCCESS",
      "engine": "Groq LPU",
    },
    {
      "time": "[05:41:24]",
      "cmd": "SCAN_NETSEC_WLAN0",
      "status": "CLEAN",
      "engine": "KMS Enclave",
    },
  ];

  // Getters
  ViewMode get viewMode => _viewMode;
  bool get isHudMode => _viewMode == ViewMode.hud;
  AppModule get activeModule => _activeModule;
  bool get isSidebarCollapsed => _isSidebarCollapsed;
  String get activeLlmBackend => _activeLlmBackend;
  List<String> get availableBackends => List.unmodifiable(_availableBackends);
  bool get isVoiceListening => _isVoiceListening;
  String get lastVoiceCommand => _lastVoiceCommand;
  List<Map<String, dynamic>> get commandHistory => List.unmodifiable(_commandHistory);

  // Actions
  void setViewMode(ViewMode mode) {
    if (_viewMode != mode) {
      _viewMode = mode;
      notifyListeners();
    }
  }

  void toggleViewMode() {
    _viewMode = _viewMode == ViewMode.hud ? ViewMode.normalApp : ViewMode.hud;
    notifyListeners();
  }

  void setActiveModule(AppModule module) {
    if (_activeModule != module) {
      _activeModule = module;
      notifyListeners();
    }
  }

  void toggleSidebar() {
    _isSidebarCollapsed = !_isSidebarCollapsed;
    notifyListeners();
  }

  void setLlmBackend(String backend) {
    _activeLlmBackend = backend;
    notifyListeners();
  }

  void toggleVoiceListening() {
    _isVoiceListening = !_isVoiceListening;
    if (_isVoiceListening) {
      _lastVoiceCommand = "Listening for audio waveform...";
    }
    notifyListeners();
  }

  void submitDirective(String command) {
    if (command.trim().isEmpty) return;
    final now = DateTime.now();
    final timeStr = "[${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}]";

    _lastVoiceCommand = command;
    _commandHistory.insert(0, {
      "time": timeStr,
      "cmd": command,
      "status": "EXECUTED",
      "engine": _activeLlmBackend,
    });
    if (_commandHistory.length > 50) {
      _commandHistory.removeLast();
    }
    _isVoiceListening = false;
    notifyListeners();
  }
}
