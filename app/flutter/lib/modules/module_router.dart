// File: lib/modules/module_router.dart
import 'package:flutter/material.dart';
import '../core/constants/app_constants.dart';

// === GROUP 1: WORKSPACE & APPS ===
import 'ai_workflows/task_agent_orchestration_module.dart';
import 'ai_workflows/ai_agent_console_module.dart';
import 'development_creation/mobile_sim_module.dart';
import 'development_creation/character_video_studio_module.dart';
import 'development_creation/cad_mcp_studio_module.dart';
import 'development_creation/game_canvas_engine_module.dart';
import 'development_creation/ai_particle_face_module.dart';
import 'development_creation/avionics_hud_module.dart';

// === GROUP 2: SYSTEM & ENGINE ===
import 'core_architecture/jarvis_core_module.dart';
import 'core_architecture/blueprint_module.dart';
import 'core_architecture/second_brain_module.dart';
import 'ai_workflows/hybrid_backend_module.dart';
import 'ai_workflows/prompt_cicd_module.dart';
import 'security_networking/grpc_event_bus_module.dart';
import 'security_networking/capability_registry_module.dart';
import 'security_networking/wifi_auditor_module.dart';
import 'security_networking/security_sandbox_module.dart';
import 'security_networking/handoff_bundle_module.dart';

class ModuleRouter extends StatelessWidget {
  final AppModule module;
  final bool isHud;

  const ModuleRouter({
    Key? key,
    required this.module,
    this.isHud = true,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    switch (module) {
      // === WORKSPACE & APPS (8) ===
      case AppModule.taskAgentOrchestration:
        return TaskAgentOrchestrationModule(isHud: isHud);
      case AppModule.mobileSim:
        return MobileSimModule(isHud: isHud);
      case AppModule.characterVideoStudio:
        return CharacterVideoStudioModule(isHud: isHud);
      case AppModule.cadMcpStudio:
        return CadMcpStudioModule(isHud: isHud);
      case AppModule.gameCanvasEngine:
        return GameCanvasEngineModule(isHud: isHud);
      case AppModule.aiParticleFace:
        return AiParticleFaceModule(isHud: isHud);
      case AppModule.avionicsHud:
        return AvionicsHudModule(isHud: isHud);
      case AppModule.aiAgentConsole:
        return AiAgentConsoleModule(isHud: isHud);

      // === SYSTEM & ENGINE (10) ===
      case AppModule.jarvisCore:
        return JarvisCoreModule(isHud: isHud);
      case AppModule.blueprint:
        return BlueprintModule(isHud: isHud);
      case AppModule.secondBrain:
        return SecondBrainModule(isHud: isHud);
      case AppModule.hybridBackend:
        return HybridBackendModule(isHud: isHud);
      case AppModule.promptCicd:
        return PromptCicdModule(isHud: isHud);
      case AppModule.grpcEventBus:
        return GrpcEventBusModule(isHud: isHud);
      case AppModule.capabilityRegistry:
        return CapabilityRegistryModule(isHud: isHud);
      case AppModule.wifiAuditor:
        return WifiAuditorModule(isHud: isHud);
      case AppModule.securitySandbox:
        return SecuritySandboxModule(isHud: isHud);
      case AppModule.handoffBundle:
        return HandoffBundleModule(isHud: isHud);
    }
  }
}
