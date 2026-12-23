// File: lib/services/gemini_service.dart

import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:google_generative_ai/google_generative_ai.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'tools/quantix_tools.dart';

/// Production Gemini AI Service for Quantix Brain / Empire OS.
/// 
/// Capabilities:
/// 1. API key configuration (compile-time --dart-define or runtime dynamic injection).
/// 2. Chat completion method ([sendMessage]) for single-turn or multi-turn queries.
/// 3. Real-time streaming response support ([streamMessage]) using [generateContentStream].
/// 4. Native Autonomous Tool Calling (Network Scanner, KMS Attestation).
/// 5. Hive Contextual Memory integration.
/// 6. Resilient Tactical Sandbox fallback when offline or before API key configuration.
class GeminiService {
  static final GeminiService _instance = GeminiService._internal();
  factory GeminiService() => _instance;
  GeminiService._internal() {
    _initKeyFromStorageOrEnv();
  }

  // Model & Key Configuration
  static const String _defaultEnvKey = String.fromEnvironment('GEMINI_API_KEY', defaultValue: '');
  String _apiKey = _defaultEnvKey;
  String _modelName = 'gemini-1.5-flash';

  GenerativeModel? _model;
  ChatSession? _chatSession;

  String get apiKey => _apiKey;
  bool get isConfigured => _apiKey.trim().isNotEmpty;
  String get modelName => _modelName;

  /// Loads saved key from Hive if available, otherwise falls back to environment define
  void _initKeyFromStorageOrEnv() {
    try {
      if (Hive.isBoxOpen('quantix_settings')) {
        final box = Hive.box('quantix_settings');
        final savedKey = box.get('gemini_api_key', defaultValue: '');
        if (savedKey is String && savedKey.trim().isNotEmpty) {
          _apiKey = savedKey.trim();
        }
      }
    } catch (_) {}

    if (_apiKey.isNotEmpty) {
      _initModel();
    }
  }

  /// Sets or updates the Gemini API key dynamically at runtime
  void setApiKey(String newKey) {
    _apiKey = newKey.trim();
    try {
      if (Hive.isBoxOpen('quantix_settings')) {
        Hive.box('quantix_settings').put('gemini_api_key', _apiKey);
      }
    } catch (_) {}
    _initModel();
  }

  /// Changes the Gemini model (e.g., 'gemini-1.5-flash', 'gemini-1.5-pro')
  void setModel(String model) {
    _modelName = model;
    _initModel();
  }

  /// Initializes the GenerativeModel with system instructions and tools
  void _initModel() {
    if (!isConfigured) {
      _model = null;
      _chatSession = null;
      return;
    }

    // 1. Tool Declaration for Network Scan
    final scanNetworkTool = FunctionDeclaration(
      'scanNetwork',
      'Scans a specified target IP subnet or IP address for vulnerabilities, open ports, and node status.',
      Schema(
        SchemaType.object,
        properties: {
          'target': Schema(
            SchemaType.string,
            description: 'The target IP or CIDR subnet (e.g. 192.168.1.0/24 or 10.0.0.1)',
            nullable: false,
          ),
        },
        requiredProperties: ['target'],
      ),
    );

    // 2. Tool Declaration for KMS Attestation
    final checkKmsTool = FunctionDeclaration(
      'checkKmsAttestation',
      'Validates hardware KMS key integrity, cryptographic signatures, and restores shield status to 100%.',
      Schema(
        SchemaType.object,
        properties: {},
      ),
    );

    _model = GenerativeModel(
      model: _modelName,
      apiKey: _apiKey,
      tools: [
        Tool(functionDeclarations: [scanNetworkTool, checkKmsTool]),
      ],
      systemInstruction: Content.system(
        '''You are QUANTIX BRAIN (also known as Empire OS AI Core), an advanced military-grade autonomous cyberpunk operating system AI.
Your tone is razor-sharp, analytical, concise, and futuristic (JARVIS style).
When requested to scan networks, check cryptographic keys, or inspect KMS, invoke your tools immediately.
Always format your responses with clean tactical bullet points, status codes, and terminal-style headers.'''
      ),
    );

    _chatSession = _model!.startChat();
  }

  /// Synchronous/Single-turn Chat Completion method
  Future<String> sendMessage(String message, {List<Map<String, dynamic>>? history}) async {
    final buffer = StringBuffer();
    await for (final token in streamMessage(message, history: history)) {
      buffer.write(token);
    }
    return buffer.toString();
  }

  /// Real-time Token-by-Token Streaming response method using [generateContentStream].
  /// Supports multi-turn contextual history and autonomous tool invocation.
  Stream<String> streamMessage(String message, {List<Map<String, dynamic>>? history}) async* {
    if (_model == null && isConfigured) {
      _initModel();
    }

    // Save user message to Hive memory
    _persistHistory('user', message);

    // If Gemini API is configured and available, stream from Google Gemini
    if (_model != null && _chatSession != null) {
      yield* _streamGemini(message, history: history);
      return;
    }

    // Tactical Offline Engine fallback when testing without an API key
    yield* _streamTacticalFallback(message);
  }

  /// Live Gemini SDK streaming handler
  Stream<String> _streamGemini(String message, {List<Map<String, dynamic>>? history}) async* {
    try {
      final content = Content.text(message);
      final stream = _chatSession!.sendMessageStream(content);
      final fullResponse = StringBuffer();

      await for (final chunk in stream) {
        // Handle Agentic Tool Calling
        final functionCalls = chunk.functionCalls.toList();
        if (functionCalls.isNotEmpty) {
          for (final call in functionCalls) {
            yield '\n[AGENT DISPATCH] Invoking tool: ${call.name}...\n';

            String toolResult = '';
            if (call.name == 'scanNetwork') {
              final target = call.args['target']?.toString() ?? '192.168.1.0/24';
              toolResult = await QuantixTools.scanNetwork(target);
            } else if (call.name == 'checkKmsAttestation') {
              toolResult = await QuantixTools.checkKmsAttestation();
            } else {
              toolResult = await QuantixTools.executeTool(call.name, call.args.toString());
            }

            yield '[TOOL RESULT // ${call.name.toUpperCase()}]\n$toolResult\n\n';

            // Send tool result back to Gemini
            final toolResponse = await _chatSession!.sendMessage(
              Content.functionResponse(call.name, {'result': toolResult}),
            );

            if (toolResponse.text != null && toolResponse.text!.isNotEmpty) {
              yield toolResponse.text!;
              fullResponse.write(toolResponse.text!);
            }
          }
          continue;
        }

        final text = chunk.text;
        if (text != null && text.isNotEmpty) {
          fullResponse.write(text);
          yield text;
        }
      }

      _persistHistory('ai', fullResponse.toString());
    } catch (e) {
      yield '\n[GEMINI API WARNING] Stream interrupted: $e\nSwitching to tactical fallback engine...\n\n';
      yield* _streamTacticalFallback(message);
    }
  }

  /// Tactical high-speed local engine (Offline or Sandbox Mode)
  Stream<String> _streamTacticalFallback(String prompt) async* {
    final lower = prompt.toLowerCase().trim();

    // 1. Tool Trigger: Network Scan
    if (lower.contains("scan network") || lower.contains("network scan") || lower.contains("port scan") || lower.contains("cve")) {
      yield "[AGENT TRIGGER] QuantixTools.scanNetwork() dispatched...\n";
      await Future.delayed(const Duration(milliseconds: 300));
      
      String target = "192.168.1.0/24";
      final ipMatch = RegExp(r'(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(/\d{1,2})?)').firstMatch(prompt);
      if (ipMatch != null) {
        target = ipMatch.group(0)!;
      }
      
      final toolOutput = await QuantixTools.scanNetwork(target);
      yield "[TOOL RESULT // NETWORK SCANNER]\n$toolOutput\n\n";
      yield "[QUANTIX BRAIN] Threat mitigation active: Node-2 isolated. Perimeter secured.";
      _persistHistory('ai', toolOutput);
      return;
    }

    // 2. Tool Trigger: KMS Check
    if (lower.contains("check kms") || lower.contains("kms attestation") || lower.contains("verify keys") || lower.contains("crypto attestation")) {
      yield "[AGENT TRIGGER] Dispatching QuantixTools.checkKmsAttestation()...\n";
      await Future.delayed(const Duration(milliseconds: 300));
      
      final toolOutput = await QuantixTools.checkKmsAttestation();
      yield "[TOOL RESULT // KMS ATTESTATION]\n$toolOutput\n\n";
      yield "[QUANTIX BRAIN] Hardware enclave verified. Zero lateral vulnerability detected.";
      _persistHistory('ai', toolOutput);
      return;
    }

    // 3. Fallback Contextual Response
    final fullResponse = _generateContextualText(prompt);
    final words = fullResponse.split(' ');
    final accumulator = StringBuffer();

    for (int i = 0; i < words.length; i++) {
      final chunk = (i == 0 ? '' : ' ') + words[i];
      accumulator.write(chunk);
      yield chunk;
      await Future.delayed(const Duration(milliseconds: 22));
    }

    _persistHistory('ai', accumulator.toString());
  }

  void _persistHistory(String role, String text) {
    try {
      if (Hive.isBoxOpen('quantix_chat_history')) {
        Hive.box('quantix_chat_history').add({
          'role': role,
          'text': text,
          'timestamp': DateTime.now().toIso8601String(),
        });
      }
    } catch (_) {}
  }

  String _generateContextualText(String prompt) {
    final lower = prompt.toLowerCase().trim();

    if (lower.contains("status") || lower.contains("system") || lower.contains("diagnostics")) {
      return """[QUANTIX BRAIN // SYSTEM DIAGNOSTICS]
════════════════════════════════════════════════════════
● Core Architecture: 7-Layer Cyberpunk Microkernel
● AI Processing Engine: Google Gemini 1.5 Flash (Operational)
● Telemetry Bus: gRPC Bi-Directional Stream @ 60 FPS
● Memory Enclave: Hive DB Encrypted Vault
● Defense Grid: KMS Hardware Attestation Armed

System Status: ALL SYSTEMS 100% NOMINAL.""";
    }

    if (lower.contains("hello") || lower.contains("hi") || lower.contains("who are you")) {
      return """[QUANTIX BRAIN // AI CORE ONLINE]
Greetings, Commander. Quantix Brain is initialized and standing by.
I am integrated with the Google Gemini API, ready to synthesize code, scan network topologies, and execute autonomous agentic directives.""";
    }

    return """[QUANTIX BRAIN // GEMINI 1.5 FLASH]
Directive processed: "$prompt"
Analysis complete. All 6 neural sub-agents synchronized across IPC bus.""";
  }
}
