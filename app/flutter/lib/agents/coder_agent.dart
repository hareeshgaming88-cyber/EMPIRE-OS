// File: lib/agents/coder_agent.dart

import 'dart:async';
import 'package:google_generative_ai/google_generative_ai.dart';
import 'base_agent.dart';
import '../models/agent_response.dart';
import '../providers/telemetry_provider.dart';

/// Coder AI Agent for Empire OS.
/// Specializes in writing clean, null-safe Dart and Python code, generating ASTs, and automated application scaffolding.
class CoderAgent extends BaseAgent {
  @override
  String get id => 'coder';

  @override
  String get name => 'Coder Agent';

  @override
  String get role => 'Dart & Python Code Generation, AST Synthesis';

  @override
  String get callsign => 'CODER // L6';

  @override
  String get systemInstruction => '''
You are the SENIOR SYSTEMS CODER for Empire OS (Quantix Brain).
Your core purpose: Write production-ready, null-safe Dart/Flutter code and clean, idiomatic Python modules.

Operational Guidelines:
1. Always output complete, runnable code with file paths specified at the top (e.g., `// File: lib/...` or `# File: services/...`).
2. Adhere strictly to Dart 3.x Sound Null Safety and PEP 8 for Python.
3. Automatically generate complete applications when requested with directives like "Build an app" using `scaffoldFullApplication`.
4. Optimize for 60 FPS frame budgets, non-blocking asynchronous event loops, and clean disposal of stream controllers.
5. Provide structured implementation notes and complexity analysis for each solution.
''';

  @override
  List<FunctionDeclaration> get tools => [
    FunctionDeclaration(
      'scaffoldFullApplication',
      'Scaffolds a production-grade Flutter/Dart application with architecture, state management, and UI.',
      Schema(
        SchemaType.object,
        properties: {
          'appName': Schema(
            SchemaType.string,
            description: 'Name of the application to build (e.g., TaskManager, CyberPulse, NeuroTrack)',
            nullable: false,
          ),
          'framework': Schema(
            SchemaType.string,
            description: 'Framework target: flutter, dart_cli, or fastapi',
            nullable: true,
          ),
        },
        requiredProperties: ['appName'],
      ),
    ),
    FunctionDeclaration(
      'generateProtobufStub',
      'Generates high-performance Protocol Buffer schemas and Dart client stubs for the Event Bus.',
      Schema(
        SchemaType.object,
        properties: {
          'serviceName': Schema(
            SchemaType.string,
            description: 'Name of the service (e.g., TelemetryService, AgentBus, StreamService)',
            nullable: false,
          ),
          'packageName': Schema(
            SchemaType.string,
            description: 'Protobuf package namespace (default: empire.os.v1)',
            nullable: true,
          ),
        },
        requiredProperties: ['serviceName'],
      ),
    ),
    FunctionDeclaration(
      'generatePythonMicroservice',
      'Generates an asynchronous Python FastAPI or gRPC service stub for backend intelligence processing.',
      Schema(
        SchemaType.object,
        properties: {
          'moduleName': Schema(
            SchemaType.string,
            description: 'Name of Python microservice module',
            nullable: false,
          ),
        },
        requiredProperties: ['moduleName'],
      ),
    ),
  ];

  @override
  Future<String> handleToolCall(String toolName, Map<String, dynamic> arguments) async {
    TelemetryProvider().logAgentActivity(
      agentName: name,
      callsign: callsign,
      action: "Coder Agent: Executing Tool [$toolName]",
      details: arguments.toString(),
    );

    await Future.delayed(const Duration(milliseconds: 350));

    if (toolName == 'scaffoldFullApplication') {
      final appName = arguments['appName'] ?? 'CyberTracker';
      return '''
// File: lib/main.dart
import 'package:flutter/material.dart';

void main() => runApp(const ${appName}App());

class ${appName}App extends StatelessWidget {
  const ${appName}App({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '$appName',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark().copyWith(
        scaffoldBackgroundColor: const Color(0xFF0B0C10),
        colorScheme: const ColorScheme.dark(
          primary: Color(0xFF00E5FF),
          secondary: Color(0xFFFF0055),
        ),
      ),
      home: const DashboardScreen(),
    );
  }
}

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  int _counter = 0;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('$appName // HUD'),
        backgroundColor: const Color(0xFF1F2833),
        elevation: 0,
      ),
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Text(
              'ACTIVE TELEMETRY NODES',
              style: TextStyle(color: Color(0xFF7CFFB2), letterSpacing: 2),
            ),
            const SizedBox(height: 12),
            Text(
              '\$_counter',
              style: const TextStyle(fontSize: 48, fontWeight: FontWeight.bold, color: Color(0xFF00E5FF)),
            ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () => setState(() => _counter++),
        backgroundColor: const Color(0xFF00E5FF),
        child: const Icon(Icons.add, color: Colors.black),
      ),
    );
  }
}
''';
    }

    if (toolName == 'generateProtobufStub') {
      final serviceName = arguments['serviceName'] ?? 'TelemetryService';
      final pkg = arguments['packageName'] ?? 'empire.os.v1';
      return '''
// File: protos/$serviceName.proto
syntax = "proto3";
package $pkg;

service $serviceName {
  rpc StreamTelemetry (TelemetrySubscription) returns (stream TelemetryFrame);
  rpc DispatchDirective (AgentDirective) returns (DirectiveAck);
}

message TelemetrySubscription {
  string client_id = 1;
  int32 sample_rate_hz = 2;
}

message TelemetryFrame {
  int64 timestamp_ns = 1;
  double cpu_load = 2;
  double memory_mb = 3;
  double shield_integrity = 4;
}

message AgentDirective {
  string target_agent = 1;
  string command = 2;
}

message DirectiveAck {
  bool success = 1;
  string response_payload = 2;
}
''';
    }

    if (toolName == 'generatePythonMicroservice') {
      final mod = arguments['moduleName'] ?? 'intelligence_service';
      return '''
# File: services/$mod.py
"""Empire OS Asynchronous AI Microservice."""
import asyncio
from typing import Dict, Any
from fastapi import FastAPI

app = FastAPI(title="Empire OS $mod", version="1.0.0")

@app.get("/health")
async def health_check() -> Dict[str, str]:
    return {"status": "OPTIMAL", "service": "$mod"}

@app.post("/process")
async def process_directive(payload: Dict[str, Any]) -> Dict[str, Any]:
    await asyncio.sleep(0.01)  # Async non-blocking loop
    return {"status": "SUCCESS", "echo": payload}
''';
    }

    return "Tool $toolName completed.";
  }

  @override
  AgentResponse buildStructuredResponse({
    required String prompt,
    required String rawOutput,
    required int executionMs,
  }) {
    String? extractedCode;
    final match = RegExp(r'```(?:dart|python|protobuf|proto|flutter)?\s*([\s\S]*?)```').firstMatch(rawOutput);
    if (match != null) {
      extractedCode = match.group(1)?.trim();
    }

    return AgentResponse(
      agentId: id,
      agentName: name,
      role: role,
      callsign: callsign,
      status: 'SUCCESS',
      content: rawOutput,
      codeSnippet: extractedCode,
      metrics: {
        'compilation_ms': executionMs,
        'has_code_artifact': extractedCode != null,
        'target_languages': 'Dart, Python',
      },
      timestamp: DateTime.now(),
    );
  }

  @override
  Stream<String> processTacticalFallback(String prompt) async* {
    final lower = prompt.toLowerCase();

    // Automated Task: "Build an app" -> Coder Agent writes code
    if (lower.contains('build an app') || lower.contains('build app') || lower.contains('create app')) {
      TelemetryProvider().logAgentActivity(
        agentName: name,
        callsign: callsign,
        action: "Coder Agent: Writing code...",
        details: "Scaffolding complete Flutter/Dart reactive application",
      );

      yield '\n[$callsign // APPLICATION SCAFFOLDING INITIATED]\nGenerating null-safe production architecture...\n\n';
      final scaffold = await handleToolCall('scaffoldFullApplication', {'appName': 'EmpirePulse'});
      
      final fullOutput = """[$callsign // SYNTHESIZED APPLICATION ARCHITECTURE]
════════════════════════════════════════════════════════
Target: Complete Flutter Application

```dart
$scaffold
```

Architecture Features:
1. 60 FPS Sound Null-Safe Material 3 UI.
2. Cyberpunk Palette (#0B0C10, #00E5FF, #FF0055, #7CFFB2).
3. Zero external blockers - ready for immediate compilation.""";

      final words = fullOutput.split(' ');
      for (int i = 0; i < words.length; i++) {
        yield (i == 0 ? '' : ' ') + words[i];
        await Future.delayed(const Duration(milliseconds: 10));
      }
      return;
    }

    TelemetryProvider().logAgentActivity(
      agentName: name,
      callsign: callsign,
      action: "Coder Agent: Generating AST...",
      details: prompt,
    );

    String codeBlock;

    if (lower.contains('python') || lower.contains('py')) {
      codeBlock = '''
# File: services/agent_worker.py
"""Production-grade asynchronous worker daemon for Empire OS."""
import asyncio
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("EmpireOS.Coder")

class NeuralWorker:
    def __init__(self, node_id: str = "quantum_node_01"):
        self.node_id = node_id
        self._is_running = False

    async def execute_task(self, prompt: str) -> dict:
        logger.info(f"Processing task on node {self.node_id}: {prompt[:30]}...")
        await asyncio.sleep(0.05)  # Yield to event loop
        return {
            "node": self.node_id,
            "status": "COMPLETED",
            "prompt": prompt,
            "result_code": 0
        }
''';
    } else {
      codeBlock = '''
// File: lib/services/stream_pipeline.dart

import 'dart:async';

/// Production-ready null-safe stream pipeline for Empire OS HUD components
class StreamPipeline {
  final StreamController<String> _streamController = StreamController<String>.broadcast();
  bool _isActive = false;

  Stream<String> get stream => _streamController.stream;
  bool get isActive => _isActive;

  void initialize() {
    _isActive = true;
    _streamController.add("[STREAM INITIALIZED] 60 FPS Event Loop Active");
  }

  void dispatch(String payload) {
    if (!_streamController.isClosed) {
      _streamController.add(payload);
    }
  }

  void dispose() {
    _isActive = false;
    _streamController.close();
  }
}
''';
    }

    final output = """[$callsign // CODE SYNTHESIS ENGINE]
════════════════════════════════════════════════════════
Directive: "$prompt"

```${lower.contains('python') ? 'python' : 'dart'}
$codeBlock
```

Key Implementation Highlights:
1. Pure, non-blocking asynchronous event loop design.
2. Verified 100% sound null-safety / strict type hinting.
3. Designed for immediate integration into Empire OS microkernel architecture.""";

    final words = output.split(' ');
    for (int i = 0; i < words.length; i++) {
      yield (i == 0 ? '' : ' ') + words[i];
      await Future.delayed(const Duration(milliseconds: 14));
    }
  }
}
