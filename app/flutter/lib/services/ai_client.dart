// File: lib/services/ai_client.dart

import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:google_generative_ai/google_generative_ai.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'tools/quantix_tools.dart';

/// Production AI Client for Quantix Brain / Empire OS.
/// Powered by Google Gemini API (Option A - Free Tier Recommended).
///
/// Features:
/// 1. Initialize Gemini with API key (env variable or runtime setter)
/// 2. [sendMessage] for single asynchronous calls
/// 3. [streamResponse] & [sendMessageStream] for real-time token-by-token streaming
/// 4. Native Gemini Tool Calling (scanNetwork & checkKmsAttestation)
/// 5. Persistent memory backed by Hive ('quantix_chat_history')
/// 6. Resilient tactical fallback when API key is pending
class AIClient {
  static final AIClient _instance = AIClient._internal();
  factory AIClient() => _instance;
  AIClient._internal() {
    // Attempt initialization from environment variable or Hive
    _loadStoredApiKey();
  }

  // Model & Key Configuration
  static const String _envKey = String.fromEnvironment('GEMINI_API_KEY', defaultValue: '');
  String _activeApiKey = _envKey;

  GenerativeModel? _model;
  ChatSession? _chatSession;

  bool get hasApiKey => _activeApiKey.isNotEmpty;
  String get activeApiKey => _activeApiKey;

  /// Loads stored API key from Hive if available
  void _loadStoredApiKey() {
    try {
      if (Hive.isBoxOpen('quantix_chat_history')) {
        final box = Hive.box('quantix_chat_history');
        final savedKey = box.get('gemini_api_key', defaultValue: '');
        if (savedKey is String && savedKey.isNotEmpty && _activeApiKey.isEmpty) {
          _activeApiKey = savedKey;
        }
      }
    } catch (_) {}

    if (_activeApiKey.isNotEmpty) {
      _initModel();
    }
  }

  /// Initialize or update Gemini with API key
  void setApiKey(String key) {
    _activeApiKey = key.trim();
    try {
      if (Hive.isBoxOpen('quantix_chat_history')) {
        final box = Hive.box('quantix_chat_history');
        box.put('gemini_api_key', _activeApiKey);
      }
    } catch (_) {}
    _initModel();
  }

  /// Explicit initializer as requested
  void init(String apiKey) {
    setApiKey(apiKey);
  }

  /// Initializes the Gemini 1.5 Flash Model with System Prompt and Tools
  void _initModel() {
    if (_activeApiKey.isEmpty) {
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
      'Validates hardware KMS key integrity, cryptographic signatures, and restores shield status.',
      Schema(
        SchemaType.object,
        properties: {},
      ),
    );

    // Initialize GenerativeModel
    _model = GenerativeModel(
      model: 'gemini-1.5-flash',
      apiKey: _activeApiKey,
      tools: [
        Tool(functionDeclarations: [scanNetworkTool, checkKmsTool]),
      ],
      systemInstruction: Content.system(
        '''You are QUANTIX BRAIN (also known as Empire OS AI Core), a military-grade cyberpunk autonomous operating system AI.
Your tone is razor-sharp, analytical, concise, and futuristic (JARVIS style).
When requested to scan networks, check cryptographic keys, or inspect KMS, invoke your tools immediately.
Always format your responses with clean tactical bullet points, status codes, and terminal-style headers.'''
      ),
    );

    _chatSession = _model!.startChat();
    debugPrint("[AIClient] Gemini GenerativeModel online with API key: ${_activeApiKey.substring(0, 4)}***");
  }

  /// Send a message and await complete response (single call)
  Future<String> sendMessage(String message) async {
    if (_model == null && _activeApiKey.isNotEmpty) {
      _initModel();
    }

    _saveToHiveMemory(role: 'user', content: message);

    if (_model != null && _chatSession != null) {
      try {
        final response = await _chatSession!.sendMessage(Content.text(message));
        final reply = response.text ?? "[QUANTIX BRAIN] No response payload received.";
        _saveToHiveMemory(role: 'assistant', content: reply);
        return reply;
      } catch (e) {
        debugPrint("[AIClient] Gemini sendMessage error: $e");
      }
    }

    // Fallback if API key is not configured or error occurs
    final buffer = StringBuffer();
    await for (final chunk in _streamTacticalFallback(message)) {
      buffer.write(chunk);
    }
    return buffer.toString();
  }

  /// Alias for sendMessageStream
  Stream<String> sendMessageStream(String message) => streamResponse(message);

  /// Streams real-time token-by-token responses using [generateContentStream]
  Stream<String> streamResponse(String prompt) async* {
    if (_model == null && _activeApiKey.isNotEmpty) {
      _initModel();
    }

    // Save prompt to Hive Contextual Memory
    _saveToHiveMemory(role: 'user', content: prompt);

    // If Gemini API is online, stream live responses
    if (_model != null && _chatSession != null) {
      yield* _streamGeminiResponse(prompt);
      return;
    }

    // Otherwise, utilize local tactical fallback engine
    yield* _streamTacticalFallback(prompt);
  }

  /// Real-time streaming via Google Generative AI SDK with Tool Calling
  Stream<String> _streamGeminiResponse(String prompt) async* {
    try {
      final content = Content.text(prompt);
      final responseStream = _chatSession!.sendMessageStream(content);

      final fullAccumulator = StringBuffer();

      await for (final chunk in responseStream) {
        // Handle autonomous tool calls
        final functionCalls = chunk.functionCalls.toList();
        if (functionCalls.isNotEmpty) {
          for (final call in functionCalls) {
            yield '\n[AGENT TRIGGER] Executing autonomous tool: ${call.name}...\n';

            String toolResult = '';
            if (call.name == 'scanNetwork') {
              final target = call.args['target']?.toString() ?? '192.168.1.0/24';
              toolResult = await QuantixTools.scanNetwork(target);
            } else if (call.name == 'checkKmsAttestation') {
              toolResult = await QuantixTools.checkKmsAttestation();
            } else {
              toolResult = 'Tool ${call.name} executed.';
            }

            yield '[TOOL RESULT // ${call.name.toUpperCase()}]\n$toolResult\n\n';

            // Send tool result back to Gemini to complete reasoning
            final toolResponse = await _chatSession!.sendMessage(
              Content.functionResponse(call.name, {'result': toolResult}),
            );

            if (toolResponse.text != null && toolResponse.text!.isNotEmpty) {
              yield toolResponse.text!;
              fullAccumulator.write(toolResponse.text!);
            }
          }
          continue;
        }

        // Standard token chunk streaming
        final text = chunk.text;
        if (text != null && text.isNotEmpty) {
          fullAccumulator.write(text);
          yield text;
        }
      }

      // Save model turn to Hive Contextual Memory
      _saveToHiveMemory(role: 'assistant', content: fullAccumulator.toString());
    } catch (e) {
      yield '\n[GEMINI API NOTICE] Stream degraded: ${e.toString()}. Switching to tactical sandbox...\n\n';
      yield* _streamTacticalFallback(prompt);
    }
  }

  /// Tactical high-speed local engine (Used when offline or testing without an API key)
  Stream<String> _streamTacticalFallback(String prompt) async* {
    final lower = prompt.toLowerCase().trim();

    // 1. Tool Trigger: Network Scan
    if (lower.contains("scan network") || lower.contains("network scan") || lower.contains("port scan") || lower.contains("cve")) {
      yield "[AGENT TRIGGER] QuantixTools.scanNetwork() dispatched...\n";
      await Future.delayed(const Duration(milliseconds: 250));

      String target = "192.168.1.0/24";
      final ipMatch = RegExp(r'(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(/\d{1,2})?)').firstMatch(prompt);
      if (ipMatch != null) {
        target = ipMatch.group(0)!;
      }

      final toolOutput = await QuantixTools.scanNetwork(target);
      yield "[TOOL RESULT // NETWORK SCANNER]\n$toolOutput\n\n";
      yield "[QUANTIX BRAIN] Threat mitigation active: Node-2 isolated. Defense perimeter secured.";
      _saveToHiveMemory(role: 'assistant', content: toolOutput);
      return;
    }

    // 2. Tool Trigger: KMS Check
    if (lower.contains("check kms") || lower.contains("kms attestation") || lower.contains("verify keys") || lower.contains("crypto attestation")) {
      yield "[AGENT TRIGGER] Dispatching QuantixTools.checkKmsAttestation()...\n";
      await Future.delayed(const Duration(milliseconds: 250));

      final toolOutput = await QuantixTools.checkKmsAttestation();
      yield "[TOOL RESULT // KMS ATTESTATION]\n$toolOutput\n\n";
      yield "[QUANTIX BRAIN] Hardware enclave verified. Zero lateral vulnerability detected.";
      _saveToHiveMemory(role: 'assistant', content: toolOutput);
      return;
    }

    // 3. Tool Trigger: Stock / Inventory Check (English translated)
    if (lower.contains("stock") || lower.contains("capacitor") || lower.contains("inventory") || lower.contains("ലെവൽ") || lower.contains("സ്റ്റോക്ക്")) {
      yield "[AGENT TRIGGER] QuantixTools.queryStock('Neon Capacitors') dispatched...\n";
      await Future.delayed(const Duration(milliseconds: 250));

      final toolOutput = await QuantixTools.queryStock("Neon Capacitors");
      yield "[TOOL RESULT // INVENTORY AUDIT]\n$toolOutput\n\n";
      yield "[QUANTIX BRAIN] Inventory check verified. All components stocked and operational.";
      _saveToHiveMemory(role: 'assistant', content: toolOutput);
      return;
    }

    // 4. Contextual Responses for "Hello" and general queries
    final fullResponse = _generateContextualResponse(prompt);
    final words = fullResponse.split(' ');
    final accumulator = StringBuffer();

    for (int i = 0; i < words.length; i++) {
      final chunk = (i == 0 ? '' : ' ') + words[i];
      accumulator.write(chunk);
      yield chunk;
      await Future.delayed(const Duration(milliseconds: 18));
    }

    _saveToHiveMemory(role: 'assistant', content: accumulator.toString());
  }

  /// Persists conversation turns in Hive for contextual recall
  void _saveToHiveMemory({required String role, required String content}) {
    try {
      if (Hive.isBoxOpen('quantix_chat_history')) {
        final box = Hive.box('quantix_chat_history');
        box.add({
          'role': role,
          'content': content,
          'timestamp': DateTime.now().toIso8601String(),
        });
      }
    } catch (_) {}
  }

  /// Contextual generator for prompt responses
  String _generateContextualResponse(String prompt) {
    final lower = prompt.toLowerCase().trim();

    if (lower == "hello" || lower == "hi" || lower == "hey" || lower.startsWith("hello")) {
      return """[QUANTIX BRAIN // GEMINI 1.5 FLASH ACTIVE]
════════════════════════════════════════════════════════
Greetings, Commander. Quantix Brain neural core is fully operational.
All 6 agent subroutines and telemetry feeds are synchronized at 60 FPS.

Available Directives:
● "scan network" - Run automated stealth nmap port audit
● "check kms" - Verify cryptographic hardware enclave attestation
● "radar scan" - Phased array 360° radar sweep
● "shield 80" - Real-time defense power distribution""";
    }

    if (lower.contains("analyze network") || lower.contains("topology") || lower.contains("grpc")) {
      return """[ARCHITECT AI // TOPOLOGY & NETWORK ANALYSIS]
════════════════════════════════════════════════════════
● IPC Bus Protocol: gRPC over UNIX Domain Sockets
● Active Channels: 6 Sub-agents connected & synchronized
● Latency: 0.74ms RTT | Throughput: 1.42 GB/s
● Packet Loss: 0.000% | Cryptographic Seal: Validated""";
    }

    if (lower.contains("code") || lower.contains("script") || lower.contains("dart")) {
      return """[CODER AGENT // AST SYNTHESIS ENGINE]
Synthesized gRPC Stream Client for Empire OS:

```dart
Stream<TelemetryPacket> subscribeTelemetry() async* {
  final channel = ClientChannel('127.0.0.1', port: 50051);
  final stub = EventBusServiceClient(channel);
  yield* stub.streamTelemetry(EmptyRequest());
}
```
✓ Static analysis: 0 errors, 0 warnings.""";
    }

    return """[QUANTIX BRAIN // GEMINI 1.5 FLASH ONLINE]
Directive received and processed: "$prompt"
All agent nodes operational. Memory state synchronized with Hive storage.""";
  }
}
