// File: lib/services/agent_manager.dart

import 'dart:async';
import 'package:flutter/foundation.dart';
import '../agents/base_agent.dart';
import '../agents/architect_agent.dart';
import '../agents/coder_agent.dart';
import '../agents/researcher_agent.dart';
import '../agents/security_agent.dart';
import '../agents/voice_agent.dart';
import '../providers/telemetry_provider.dart';
import 'gemini_service.dart';

/// Central Agent Manager Service for Empire OS.
/// Singleton orchestrator that maintains agent registries, routes incoming prompts to the best suited agent,
/// tracks agent operational statuses, and safely manages Gemini API keys with offline mock fallbacks.
class AgentManager with ChangeNotifier {
  static final AgentManager _instance = AgentManager._internal();
  factory AgentManager() => _instance;

  AgentManager._internal() {
    _initAgents();
  }

  // Placeholder for Gemini API Key (configurable via environment or runtime)
  // If empty or null, the system automatically runs deterministic mock responses to prevent crashes.
  String _geminiApiKey = const String.fromEnvironment('GEMINI_API_KEY', defaultValue: '');

  String get geminiApiKey => _geminiApiKey;
  bool get hasApiKey => _geminiApiKey.isNotEmpty || GeminiService().isConfigured;

  void setApiKey(String key) {
    _geminiApiKey = key;
    GeminiService().configure(apiKey: key);
    notifyListeners();
  }

  final Map<String, BaseAgent> _agents = {};
  String _activeAgentId = 'architect';

  void _initAgents() {
    registerAgent(ArchitectAgent());
    registerAgent(CoderAgent());
    registerAgent(ResearcherAgent());
    registerAgent(SecurityAgent());
    registerAgent(VoiceAgent());
  }

  void registerAgent(BaseAgent agent) {
    _agents[agent.id] = agent;
    agent.addListener(() {
      notifyListeners();
    });
    notifyListeners();
  }

  /// Mapping between dashboard UI labels and internal Agent IDs
  static const Map<String, String> agentKeyMap = {
    'MCP': 'architect',
    'Memory': 'researcher',
    'Security': 'security',
    'Voice': 'voice',
    'App Factory': 'coder',
    'architect': 'architect',
    'coder': 'coder',
    'researcher': 'researcher',
    'security': 'security',
    'voice': 'voice',
  };

  /// Dispatches a directive directly to a specific agent by ID or display name
  Future<String> dispatchToAgent(String agentKey, String prompt) async {
    final agentId = agentKeyMap[agentKey] ?? agentKey.toLowerCase();
    final targetAgent = _agents[agentId] ?? resolveAgentForPrompt(prompt);
    setActiveAgent(targetAgent.id);

    TelemetryProvider().logAgentActivity(
      agentName: targetAgent.name,
      callsign: targetAgent.callsign,
      action: "Direct Dispatch Initiated",
      details: prompt.length > 40 ? "${prompt.substring(0, 40)}..." : prompt,
    );

    notifyListeners();

    try {
      final response = await targetAgent.executeTask(prompt);
      notifyListeners();
      return response;
    } catch (e) {
      targetAgent.status = AgentStatus.idle;
      notifyListeners();
      return "Execution failed: $e";
    }
  }

  /// Retrieves an agent by its UI alias ('MCP', 'Memory', 'Security', 'Voice', 'App Factory')
  BaseAgent? getAgentByKey(String key) {
    final id = agentKeyMap[key] ?? key.toLowerCase();
    return _agents[id];
  }

  List<BaseAgent> get allAgents => _agents.values.toList();
  BaseAgent get activeAgent => _agents[_activeAgentId] ?? _agents['architect']!;
  String get activeAgentId => _activeAgentId;
  BaseAgent? getAgent(String id) => _agents[id];

  void setActiveAgent(String id) {
    if (_agents.containsKey(id) && _activeAgentId != id) {
      _activeAgentId = id;
      notifyListeners();
    }
  }

  /// Returns a status list of all registered agents (Name, Role, Status)
  List<Map<String, dynamic>> getAgentStatus() {
    return _agents.values.map((agent) {
      return {
        'id': agent.id,
        'name': agent.name,
        'role': agent.role,
        'callsign': agent.callsign,
        'status': agent.status.label, // 'Idle' | 'Thinking' | 'Working'
      };
    }).toList();
  }

  /// Analyzes the incoming prompt and routes it to the specialized agent for execution
  Future<String> routeTask(String prompt) async {
    final targetAgent = resolveAgentForPrompt(prompt);
    setActiveAgent(targetAgent.id);

    TelemetryProvider().logAgentActivity(
      agentName: "AgentManager",
      callsign: "ROUTER // L2",
      action: "Routing task to ${targetAgent.name}",
      details: prompt.length > 35 ? "${prompt.substring(0, 35)}..." : prompt,
    );

    try {
      final response = await targetAgent.executeTask(prompt);
      return response;
    } catch (e) {
      final fallbackMsg = "[$targetAgent.name ERROR] Execution failed: $e. Reverting to safe mock state.";
      TelemetryProvider().logAgentActivity(
        agentName: targetAgent.name,
        callsign: targetAgent.callsign,
        action: "Task Error",
        details: e.toString(),
      );
      return fallbackMsg;
    }
  }

  /// Evaluates semantic intent keywords to select the most appropriate agent
  BaseAgent resolveAgentForPrompt(String prompt) {
    final lower = prompt.toLowerCase().trim();

    // 1. Code Generation Intent -> Coder Agent
    if (lower.contains('code') || 
        lower.contains('script') || 
        lower.contains('dart') || 
        lower.contains('python') || 
        lower.contains('flutter') ||
        lower.contains('bug') ||
        lower.contains('function') ||
        lower.contains('class') ||
        lower.contains('protobuf') ||
        lower.contains('compile') ||
        lower.contains('syntax')) {
      return _agents['coder']!;
    }

    // 2. Cyber Threat, Encryption, KMS, Shield Intent -> Security Agent
    if (lower.contains('security') || 
        lower.contains('encrypt') || 
        lower.contains('decrypt') || 
        lower.contains('kms') || 
        lower.contains('shield') ||
        lower.contains('firewall') ||
        lower.contains('attestation') ||
        lower.contains('threat') ||
        lower.contains('vulnerability') ||
        lower.contains('audit') ||
        lower.contains('defense')) {
      return _agents['security']!;
    }

    // 3. Web Search, RFC Standards, Intelligence Gathering -> Researcher Agent
    if (lower.contains('research') || 
        lower.contains('search') || 
        lower.contains('find') || 
        lower.contains('rfc') || 
        lower.contains('cve') || 
        lower.contains('intel') ||
        lower.contains('summarize') ||
        lower.contains('summary') ||
        lower.contains('fetch') ||
        lower.contains('docs') ||
        lower.contains('paper')) {
      return _agents['researcher']!;
    }

    // 4. Voice, Acoustic, Audio Intent -> Voice Agent
    if (lower.contains('voice') || 
        lower.contains('speech') || 
        lower.contains('listen') || 
        lower.contains('audio') || 
        lower.contains('sound') ||
        lower.contains('speak') ||
        lower.contains('talk')) {
      return _agents['voice'] ?? _agents['architect']!;
    }

    // 5. System Design, Topology & Architecture Intent -> Architect Agent (Default)
    return _agents['architect']!;
  }
}
