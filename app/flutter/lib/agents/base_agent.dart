// File: lib/agents/base_agent.dart

import 'dart:async';
import 'package:google_generative_ai/google_generative_ai.dart';
import '../services/gemini_service.dart';
import '../models/agent_response.dart';
import '../providers/telemetry_provider.dart';

/// Operational status of an agent
enum AgentStatus {
  idle('Idle'),
  thinking('Thinking'),
  working('Working');

  final String label;
  const AgentStatus(this.label);

  @override
  String toString() => label;
}

/// Abstract base class for all Specialized AI Agents in Empire OS.
/// Defines required agent properties, execution lifecycle, telemetry hooks, and status tracking.
abstract class BaseAgent with ChangeNotifier {
  String get id;
  String get name;
  String get role;
  String get callsign;
  String get systemInstruction;
  List<FunctionDeclaration> get tools => [];

  AgentStatus _status = AgentStatus.idle;

  /// Current operating status: Idle, Thinking, Working
  AgentStatus get status => _status;
  set status(AgentStatus newStatus) {
    if (_status != newStatus) {
      _status = newStatus;
      notifyListeners();
    }
  }

  /// Helper to get status string: 'Idle' | 'Thinking' | 'Working'
  String get statusString => _status.label;

  /// Primary task execution method required by Phase 2 architecture
  Future<String> executeTask(String prompt) async {
    final startTime = DateTime.now();

    // 1. Transition status to Thinking
    status = AgentStatus.thinking;
    TelemetryProvider().logAgentActivity(
      agentName: name,
      callsign: callsign,
      action: "$name: Analyzing task requirements...",
      details: prompt.length > 40 ? "${prompt.substring(0, 40)}..." : prompt,
    );

    // 2. Transition status to Working
    status = AgentStatus.working;
    TelemetryProvider().logAgentActivity(
      agentName: name,
      callsign: callsign,
      action: "$name: Executing cognitive pipeline...",
    );

    final buffer = StringBuffer();
    try {
      await for (final token in processStream(prompt)) {
        buffer.write(token);
      }
    } catch (e) {
      buffer.write("[$callsign ERROR] Task execution interrupted: $e");
    } finally {
      // 3. Reset status to Idle
      status = AgentStatus.idle;
    }

    final durationMs = DateTime.now().difference(startTime).inMilliseconds;
    final result = buffer.toString();

    // 4. Log completion to telemetry
    TelemetryProvider().logAgentActivity(
      agentName: name,
      callsign: callsign,
      action: "$name: Task completed successfully",
      details: "${durationMs}ms elapsed | Status: Idle",
    );

    return result;
  }

  /// Backward-compatible directive returning structured [AgentResponse]
  Future<AgentResponse> executeDirective(String prompt, {List<Map<String, dynamic>>? history}) async {
    final startTime = DateTime.now();
    final rawOutput = await executeTask(prompt);
    final durationMs = DateTime.now().difference(startTime).inMilliseconds;

    return buildStructuredResponse(
      prompt: prompt,
      rawOutput: rawOutput,
      executionMs: durationMs,
    );
  }

  /// Dispatches agent-specific tool calls
  Future<String> handleToolCall(String toolName, Map<String, dynamic> arguments) async {
    return "Tool $toolName executed.";
  }

  /// Builds a structured response object
  AgentResponse buildStructuredResponse({
    required String prompt,
    required String rawOutput,
    required int executionMs,
  }) {
    return AgentResponse(
      agentId: id,
      agentName: name,
      role: role,
      callsign: callsign,
      status: 'SUCCESS',
      content: rawOutput,
      metrics: {
        'latency_ms': executionMs,
        'status': status.label,
        'timestamp': DateTime.now().toIso8601String(),
      },
      timestamp: DateTime.now(),
    );
  }

  /// Streaming token generator with Gemini API or tactical offline mock
  Stream<String> processStream(String prompt, {List<Map<String, dynamic>>? history}) async* {
    final geminiService = GeminiService();

    if (geminiService.isConfigured) {
      yield* _streamGeminiWithAgent(prompt, geminiService, history: history);
    } else {
      TelemetryProvider().logAgentActivity(
        agentName: name,
        callsign: callsign,
        action: "$name: Standalone Mock Synthesis",
        details: "No API key configured - running local fallback engine",
      );
      yield* processTacticalFallback(prompt);
    }
  }

  Stream<String> _streamGeminiWithAgent(
    String prompt,
    GeminiService geminiService, {
    List<Map<String, dynamic>>? history,
  }) async* {
    try {
      TelemetryProvider().logAgentActivity(
        agentName: name,
        callsign: callsign,
        action: "$name: Querying Gemini (${geminiService.modelName})",
      );

      final model = GenerativeModel(
        model: geminiService.modelName,
        apiKey: geminiService.apiKey,
        tools: tools.isNotEmpty ? [Tool(functionDeclarations: tools)] : null,
        systemInstruction: Content.system(systemInstruction),
      );

      final chat = model.startChat();
      final stream = chat.sendMessageStream(Content.text(prompt));

      await for (final chunk in stream) {
        final functionCalls = chunk.functionCalls.toList();
        if (functionCalls.isNotEmpty) {
          for (final call in functionCalls) {
            TelemetryProvider().logAgentActivity(
              agentName: name,
              callsign: callsign,
              action: "$name: Tool Invoked [${call.name}]",
              details: call.args.toString(),
            );

            yield '\n[$callsign // TOOL DISPATCH] ${call.name}...\n';
            final toolResult = await handleToolCall(call.name, call.args);
            yield '[$callsign // TOOL RESULT]\n$toolResult\n\n';

            final toolResponse = await chat.sendMessage(
              Content.functionResponse(call.name, {'result': toolResult}),
            );
            if (toolResponse.text != null && toolResponse.text!.isNotEmpty) {
              yield toolResponse.text!;
            }
          }
          continue;
        }

        if (chunk.text != null && chunk.text!.isNotEmpty) {
          yield chunk.text!;
        }
      }
    } catch (e) {
      TelemetryProvider().logAgentActivity(
        agentName: name,
        callsign: callsign,
        action: "$name: Stream Exception ($e)",
        details: "Switching to tactical mock response",
      );
      yield '\n[$callsign // NOTICE] API stream offline ($e). Executing tactical mock fallback...\n\n';
      yield* processTacticalFallback(prompt);
    }
  }

  /// Tactical mock response when offline or testing without an API key
  Stream<String> processTacticalFallback(String prompt);
}
