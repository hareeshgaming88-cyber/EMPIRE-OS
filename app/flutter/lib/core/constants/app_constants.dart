// File: lib/core/constants/app_constants.dart
import 'package:flutter/material.dart';

enum ViewMode {
  hud,
  normalApp,
}

enum AppModuleCategory {
  coreArchitecture,
  aiWorkflows,
  developmentCreation,
  securityNetworking,
}

enum AppModule {
  // Core & Architecture
  jarvisCore,
  blueprint,
  secondBrain,

  // AI & Workflows
  taskAgentOrchestration,
  hybridBackend,
  promptCicd,

  // Development & Creation
  mobileSim,
  gameCanvasEngine,
  cadMcpStudio,

  // Security & Networking
  wifiAuditor,
  securitySandbox,
  grpcEventBus,
  handoffBundle,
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

  static const List<AppModuleMeta> allModules = [
    // Core & Architecture
    AppModuleMeta(
      module: AppModule.jarvisCore,
      title: "Jarvis Core",
      code: "JARVIS-01",
      category: AppModuleCategory.coreArchitecture,
      icon: Icons.psychology,
      description: "Central AI Command Center, acoustic voice bus & master directive orchestration",
    ),
    AppModuleMeta(
      module: AppModule.blueprint,
      title: "Blueprint Suite",
      code: "BLUEPRINT-7L",
      category: AppModuleCategory.coreArchitecture,
      icon: Icons.layers,
      description: "7-Layer Holographic Microkernel architecture & IPC contract visualizer",
    ),
    AppModuleMeta(
      module: AppModule.secondBrain,
      title: "Second Brain",
      code: "BRAIN-GRAPH",
      category: AppModuleCategory.coreArchitecture,
      icon: Icons.hub,
      description: "Node-based semantic knowledge graph with real-time vector memory clustering",
    ),

    // AI & Workflows
    AppModuleMeta(
      module: AppModule.taskAgentOrchestration,
      title: "Agent Swarm",
      code: "SWARM-ORCH",
      category: AppModuleCategory.aiWorkflows,
      icon: Icons.smart_toy,
      description: "Multi-agent sentinel swarm (MCP Master, Memory Hive, Shield, Voice, Forge)",
    ),
    AppModuleMeta(
      module: AppModule.hybridBackend,
      title: "Hybrid Backend",
      code: "BACKEND-HYBRID",
      category: AppModuleCategory.aiWorkflows,
      icon: Icons.alt_route,
      description: "Tri-engine dispatcher: Groq LPU (18ms), Gemini 1.5 Pro, and local Ollama fallback",
    ),
    AppModuleMeta(
      module: AppModule.promptCicd,
      title: "Prompt CI/CD",
      code: "PROMPT-CI",
      category: AppModuleCategory.aiWorkflows,
      icon: Icons.rule,
      description: "Deterministic prompt regression test sandbox with pass rate benchmarks",
    ),

    // Development & Creation
    AppModuleMeta(
      module: AppModule.mobileSim,
      title: "Mobile Sim",
      code: "FLUTTER-DEV",
      category: AppModuleCategory.developmentCreation,
      icon: Icons.smartphone,
      description: "In-OS Flutter app builder with live interactive smartphone viewport & hot reload",
    ),
    AppModuleMeta(
      module: AppModule.gameCanvasEngine,
      title: "Game & Canvas",
      code: "CANVAS-60FPS",
      category: AppModuleCategory.developmentCreation,
      icon: Icons.videogame_asset,
      description: "60 FPS custom painter physics engine with orbital particles & gravity simulation",
    ),
    AppModuleMeta(
      module: AppModule.cadMcpStudio,
      title: "3D CAD / MCP",
      code: "CAD-STUDIO",
      category: AppModuleCategory.developmentCreation,
      icon: Icons.view_in_ar,
      description: "3D CAD Habitation Dome & orbital vector wireframe generator with MCP tooling",
    ),

    // Security & Networking
    AppModuleMeta(
      module: AppModule.wifiAuditor,
      title: "Wi-Fi Auditor",
      code: "NETSEC-WLAN",
      category: AppModuleCategory.securityNetworking,
      icon: Icons.wifi_tethering,
      description: "Real-time 802.11 netsec packet monitor, BSSID signal matrix & rogue AP defense",
    ),
    AppModuleMeta(
      module: AppModule.securitySandbox,
      title: "KMS Sandbox",
      code: "KMS-ENCLAVE",
      category: AppModuleCategory.securityNetworking,
      icon: Icons.security,
      description: "TPM 2.0 enclave, zero-trust token sandbox & Kyber-768 quantum cryptographic checks",
    ),
    AppModuleMeta(
      module: AppModule.grpcEventBus,
      title: "gRPC Event Bus",
      code: "GRPC-BUS",
      category: AppModuleCategory.securityNetworking,
      icon: Icons.cable,
      description: "High-throughput protobuf pub/sub stream inspector and agent channel broker",
    ),
    AppModuleMeta(
      module: AppModule.handoffBundle,
      title: "Handoff Bundle",
      code: "BUNDLE-ZIP",
      category: AppModuleCategory.securityNetworking,
      icon: Icons.inventory_2,
      description: "Cross-platform export manager, source file tree viewer & ZIP handoff archiver",
    ),
  ];

  static AppModuleMeta getModuleMeta(AppModule module) {
    return allModules.firstWhere(
      (m) => m.module == module,
      orElse: () => allModules.first,
    );
  }
}
