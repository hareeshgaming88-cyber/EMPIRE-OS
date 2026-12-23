// File: lib/services/task_automation_service.dart

import 'dart:async';
import 'package:flutter/foundation.dart';
import '../providers/telemetry_provider.dart';
import 'agent_manager.dart';

/// Task Automation Service for Empire OS.
/// Decodes natural language triggers and auto-executes tasks:
/// - "Build an app" → Coder Agent writes code & scaffolds app
/// - "Scan network" → Security Agent executes nmap scan
/// - "Research topic" → Researcher Agent executes live web search
class TaskAutomationService {
  static final TaskAutomationService _instance = TaskAutomationService._internal();
  factory TaskAutomationService() => _instance;
  TaskAutomationService._internal();

  /// Automatically matches and executes tasks based on user command
  Future<String> executeAutomatedDirective(String prompt) async {
    final lower = prompt.toLowerCase().trim();

    TelemetryProvider().logAgentActivity(
      agentName: "TaskAutomation",
      callsign: "AUTOMATION // L2",
      action: "Analyzing Task Automation Pipeline",
      details: "Trigger: \"$prompt\"",
    );

    // 1. Task: "Build an app"
    if (lower.contains('build an app') || lower.contains('build app') || lower.contains('create app')) {
      final coder = AgentManager().getAgent('coder');
      if (coder != null) {
        AgentManager().setActiveAgent('coder');
        return await coder.executeTask(prompt);
      }
    }

    // 2. Task: "Scan network"
    if (lower.contains('scan network') || lower.contains('nmap') || lower.contains('network scan')) {
      final security = AgentManager().getAgent('security');
      if (security != null) {
        AgentManager().setActiveAgent('security');
        return await security.executeTask(prompt);
      }
    }

    // 3. Task: "Research topic"
    if (lower.contains('research topic') || lower.contains('search web') || lower.contains('research')) {
      final researcher = AgentManager().getAgent('researcher');
      if (researcher != null) {
        AgentManager().setActiveAgent('researcher');
        return await researcher.executeTask(prompt);
      }
    }

    // 4. Default routing via AgentManager
    return await AgentManager().routeTask(prompt);
  }
}
