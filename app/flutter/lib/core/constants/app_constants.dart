// File: lib/core/constants/app_constants.dart
import 'package:flutter/material.dart';

enum ViewMode {
  hud,
  normalApp,
}

/// Strictly two top-level module groups across Empire OS // Quantix.
enum AppModuleCategory {
  workspaceApps,
  systemEngine,
}

/// Filter tabs shown in both HUD View and Normal App Mode.
enum ModuleFilter {
  all,
  workspaceApps,
  systemEngine,
}

enum AppModule {
  // === GROUP 1: WORKSPACE & APPS (8 user-facing tools & creation studios) ===
  taskAgentOrchestration,
  mobileSim,
  characterVideoStudio,
  cadMcpStudio,
  gameCanvasEngine,
  aiParticleFace,
  avionicsHud,
  aiAgentConsole,

  // === GROUP 2: SYSTEM & ENGINE (core orchestration, telemetry, security & exports) ===
  jarvisCore,
  blueprint,
  secondBrain,
  hybridBackend,
  promptCicd,
  grpcEventBus,
  capabilityRegistry,
  wifiAuditor,
  securitySandbox,
  handoffBundle,
}

class AppCategoryMeta {
  final AppModuleCategory category;
  final String title;
  final String shortTitle;
  final String subtitle;
  final IconData icon;
  final bool defaultExpandedInNormalMode;

  const AppCategoryMeta({
    required this.category,
    required this.title,
    required this.shortTitle,
    required this.subtitle,
    required this.icon,
    required this.defaultExpandedInNormalMode,
  });
}

class AppModuleMeta {
  final AppModule module;
  final String title;
  final String code;
  final AppModuleCategory category;
  final IconData icon;
  final String description;

  const AppModuleMeta({
    required this.module,
    required this.title,
    required this.code,
    required this.category,
    required this.icon,
    required this.description,
  });
}

class AppConstants {
  static const String appName = "Empire OS // Quantix";
  static const String appVersion = "v4.6 PRO";
  static const double fixedDesktopWidth = 1280.0;
  static const double fixedDesktopHeight = 820.0;

  static const List<AppCategoryMeta> allCategories = [
    AppCategoryMeta(
      category: AppModuleCategory.workspaceApps,
      title: "WORKSPACE & APPS",
      shortTitle: "APPS",
      subtitle: "User-facing tools & creation studios",
      icon: Icons.apps,
      defaultExpandedInNormalMode: true,
    ),
    AppCategoryMeta(
      category: AppModuleCategory.systemEngine,
      title: "SYSTEM & ENGINE",
      shortTitle: "SYS",
      subtitle: "Core orchestration, telemetry, security & exports",
      icon: Icons.settings_suggest,
      defaultExpandedInNormalMode: false,
    ),
  ];

  static const List<AppModuleMeta> allModules = [
    // =========================================================================
    // 1. WORKSPACE & APPS
    // =========================================================================
    AppModuleMeta(
      module: AppModule.taskAgentOrchestration,
      title: "Project Task Agent",
      code: "TASK-AGENT",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.smart_toy,
      description: "Task automation, multi-agent swarm & workflow orchestration",
    ),
    AppModuleMeta(
      module: AppModule.mobileSim,
      title: "Mobile Simulator",
      code: "FLUTTER-SIM",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.smartphone,
      description: "In-OS Flutter app builder with live interactive preview & hot reload",
    ),
    AppModuleMeta(
      module: AppModule.characterVideoStudio,
      title: "Character & Video Studio",
      code: "VIDEO-STUDIO",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.movie_creation,
      description: "AI avatars, character rigging, models & motion timeline editor",
    ),
    AppModuleMeta(
      module: AppModule.cadMcpStudio,
      title: "3D CAD Studio",
      code: "CAD-STUDIO",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.view_in_ar,
      description: "3D architectural design, spatial wireframe mesh & MCP tooling",
    ),
    AppModuleMeta(
      module: AppModule.gameCanvasEngine,
      title: "Game & Canvas Engine",
      code: "CANVAS-60FPS",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.videogame_asset,
      description: "60 FPS custom painter physics simulator, particles & console",
    ),
    AppModuleMeta(
      module: AppModule.aiParticleFace,
      title: "AI Particle Face",
      code: "VOICE-CORE",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.blur_circular,
      description: "Reactive voice interaction particle core & acoustic avatar state",
    ),
    AppModuleMeta(
      module: AppModule.avionicsHud,
      title: "Avionics HUD",
      code: "AVIONICS-HUD",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.radar,
      description: "Tactical flight display, vector attitude & live visual monitoring",
    ),
    AppModuleMeta(
      module: AppModule.aiAgentConsole,
      title: "AI Agent Chat / Console",
      code: "AGENT-CHAT",
      category: AppModuleCategory.workspaceApps,
      icon: Icons.forum,
      description: "Conversational AI chat, prompt studio & voice command console",
    ),

    // =========================================================================
    // 2. SYSTEM & ENGINE
    // =========================================================================
    AppModuleMeta(
      module: AppModule.jarvisCore,
      title: "Jarvis Core",
      code: "JARVIS-01",
      category: AppModuleCategory.systemEngine,
      icon: Icons.psychology,
      description: "Central command routing, cognitive bus & master directive control",
    ),
    AppModuleMeta(
      module: AppModule.blueprint,
      title: "Blueprint",
      code: "BLUEPRINT-7L",
      category: AppModuleCategory.systemEngine,
      icon: Icons.layers,
      description: "7-layer holographic microkernel architecture & AI core streaming",
    ),
    AppModuleMeta(
      module: AppModule.secondBrain,
      title: "Second Brain",
      code: "BRAIN-GRAPH",
      category: AppModuleCategory.systemEngine,
      icon: Icons.hub,
      description: "Graph canvas, semantic knowledge routing & vector memory clustering",
    ),
    AppModuleMeta(
      module: AppModule.hybridBackend,
      title: "Hybrid Backend Manager",
      code: "BACKEND-HYB",
      category: AppModuleCategory.systemEngine,
      icon: Icons.alt_route,
      description: "Failover manager across Groq LPU, Gemini Flash & local Ollama models",
    ),
    AppModuleMeta(
      module: AppModule.promptCicd,
      title: "Prompt CI/CD",
      code: "PROMPT-CI",
      category: AppModuleCategory.systemEngine,
      icon: Icons.rule,
      description: "Prompt regression testing, evaluation suites & stability checks",
    ),
    AppModuleMeta(
      module: AppModule.grpcEventBus,
      title: "gRPC Event Bus",
      code: "GRPC-BUS",
      category: AppModuleCategory.systemEngine,
      icon: Icons.cable,
      description: "Protobuf pub/sub event stream inspector & real-time agent logs",
    ),
    AppModuleMeta(
      module: AppModule.capabilityRegistry,
      title: "Capability Registry",
      code: "CAP-REGISTRY",
      category: AppModuleCategory.systemEngine,
      icon: Icons.verified_user,
      description: "RPC actions, scoped agent permissions & capability policy ledger",
    ),
    AppModuleMeta(
      module: AppModule.wifiAuditor,
      title: "Wi-Fi Auditing",
      code: "NETSEC-WLAN",
      category: AppModuleCategory.systemEngine,
      icon: Icons.wifi_tethering,
      description: "802.11 network scan, BSSID signal matrix & rogue AP defense",
    ),
    AppModuleMeta(
      module: AppModule.securitySandbox,
      title: "Security Sandbox",
      code: "KMS-SANDBOX",
      category: AppModuleCategory.systemEngine,
      icon: Icons.security,
      description: "Zero-trust firewall, KMS enclave tokens & Merkle Chain audit log",
    ),
    AppModuleMeta(
      module: AppModule.handoffBundle,
      title: "Handoff Bundle",
      code: "BUNDLE-ZIP",
      category: AppModuleCategory.systemEngine,
      icon: Icons.inventory_2,
      description: "Cross-platform ZIP export, source file tree & handoff archiver",
    ),
  ];

  static List<AppModuleMeta> get workspaceModules => allModules
      .where((m) => m.category == AppModuleCategory.workspaceApps)
      .toList(growable: false);

  static List<AppModuleMeta> get systemModules => allModules
      .where((m) => m.category == AppModuleCategory.systemEngine)
      .toList(growable: false);

  static List<AppModuleMeta> modulesForCategory(AppModuleCategory category) {
    return allModules.where((m) => m.category == category).toList(growable: false);
  }

  static List<AppModuleMeta> modulesForFilter(ModuleFilter filter) {
    switch (filter) {
      case ModuleFilter.all:
        return allModules;
      case ModuleFilter.workspaceApps:
        return workspaceModules;
      case ModuleFilter.systemEngine:
        return systemModules;
    }
  }

  static List<AppCategoryMeta> categoriesForFilter(ModuleFilter filter) {
    switch (filter) {
      case ModuleFilter.all:
        return allCategories;
      case ModuleFilter.workspaceApps:
        return allCategories
            .where((c) => c.category == AppModuleCategory.workspaceApps)
            .toList(growable: false);
      case ModuleFilter.systemEngine:
        return allCategories
            .where((c) => c.category == AppModuleCategory.systemEngine)
            .toList(growable: false);
    }
  }

  static AppCategoryMeta getCategoryMeta(AppModuleCategory category) {
    return allCategories.firstWhere(
      (c) => c.category == category,
      orElse: () => allCategories.first,
    );
  }

  static AppModuleMeta getModuleMeta(AppModule module) {
    return allModules.firstWhere(
      (m) => m.module == module,
      orElse: () => allModules.first,
    );
  }
}
