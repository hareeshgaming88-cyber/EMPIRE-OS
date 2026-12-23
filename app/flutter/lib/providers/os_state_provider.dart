// File: lib/providers/os_state_provider.dart
import 'package:flutter/foundation.dart';
import '../core/constants/app_constants.dart';

class OSStateProvider with ChangeNotifier {
  // Dual View Mode (HUD vs. Normal App Mode)
  ViewMode _viewMode = ViewMode.hud;
  AppModule _activeModule = AppModule.taskAgentOrchestration;
  bool _isSidebarCollapsed = false;

  // Two-Group Segregation & Filter State
  ModuleFilter _moduleFilter = ModuleFilter.all;
  bool _isWorkspaceGroupExpanded = true;
  // Collapsible by default in Normal App Mode per Workspace/System segregation rules
  bool _isSystemGroupExpanded = false;

  // AI Backend Engine
  String _activeLlmBackend = "Gemini Flash (Free)";
  final List<String> _availableBackends = [
    "Gemini Flash (Free)",
    "Groq LPU (18ms)",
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
      "engine": "Gemini Flash",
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
  AppModuleMeta get activeModuleMeta => AppConstants.getModuleMeta(_activeModule);
  bool get isSidebarCollapsed => _isSidebarCollapsed;

  ModuleFilter get moduleFilter => _moduleFilter;
  bool get isWorkspaceGroupExpanded => _isWorkspaceGroupExpanded;
  bool get isSystemGroupExpanded => _isSystemGroupExpanded;

  List<AppModuleMeta> get workspaceModules => AppConstants.workspaceModules;
  List<AppModuleMeta> get systemModules => AppConstants.systemModules;
  List<AppModuleMeta> get visibleModules => AppConstants.modulesForFilter(_moduleFilter);

  String get activeLlmBackend => _activeLlmBackend;
  List<String> get availableBackends => List.unmodifiable(_availableBackends);
  bool get isVoiceListening => _isVoiceListening;
  String get lastVoiceCommand => _lastVoiceCommand;
  List<Map<String, dynamic>> get commandHistory => List.unmodifiable(_commandHistory);

  bool isGroupExpanded(AppModuleCategory category) {
    // When filtering explicitly to one group, always show its entries expanded
    if (_moduleFilter == ModuleFilter.workspaceApps &&
        category == AppModuleCategory.workspaceApps) {
      return true;
    }
    if (_moduleFilter == ModuleFilter.systemEngine &&
        category == AppModuleCategory.systemEngine) {
      return true;
    }
    return category == AppModuleCategory.workspaceApps
        ? _isWorkspaceGroupExpanded
        : _isSystemGroupExpanded;
  }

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

  void setModuleFilter(ModuleFilter filter) {
    if (_moduleFilter == filter) return;
    _moduleFilter = filter;
    if (filter == ModuleFilter.workspaceApps) {
      _isWorkspaceGroupExpanded = true;
    } else if (filter == ModuleFilter.systemEngine) {
      _isSystemGroupExpanded = true;
    }
    notifyListeners();
  }

  void toggleGroup(AppModuleCategory category) {
    if (category == AppModuleCategory.workspaceApps) {
      _isWorkspaceGroupExpanded = !_isWorkspaceGroupExpanded;
    } else {
      _isSystemGroupExpanded = !_isSystemGroupExpanded;
    }
    notifyListeners();
  }

  void toggleWorkspaceGroup() => toggleGroup(AppModuleCategory.workspaceApps);

  void toggleSystemGroup() => toggleGroup(AppModuleCategory.systemEngine);

  void setActiveModule(AppModule module) {
    final targetMeta = AppConstants.getModuleMeta(module);
    bool changed = false;

    if (_activeModule != module) {
      _activeModule = module;
      changed = true;
    }

    // Auto-expand parent group when a user jumps directly to a module inside it
    if (targetMeta.category == AppModuleCategory.workspaceApps &&
        !_isWorkspaceGroupExpanded) {
      _isWorkspaceGroupExpanded = true;
      changed = true;
    } else if (targetMeta.category == AppModuleCategory.systemEngine &&
        !_isSystemGroupExpanded) {
      _isSystemGroupExpanded = true;
      changed = true;
    }

    // Ensure the active module isn't hidden by an opposing filter
    if (_moduleFilter == ModuleFilter.workspaceApps &&
        targetMeta.category != AppModuleCategory.workspaceApps) {
      _moduleFilter = ModuleFilter.all;
      changed = true;
    } else if (_moduleFilter == ModuleFilter.systemEngine &&
        targetMeta.category != AppModuleCategory.systemEngine) {
      _moduleFilter = ModuleFilter.all;
      changed = true;
    }

    if (changed) {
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
    final timeStr =
        "[${now.hour.toString().padLeft(2, '0')}:${now.minute.toString().padLeft(2, '0')}:${now.second.toString().padLeft(2, '0')}]";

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
