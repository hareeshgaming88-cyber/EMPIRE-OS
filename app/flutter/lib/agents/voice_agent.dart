// File: lib/agents/voice_agent.dart

import 'dart:async';
import 'package:google_generative_ai/google_generative_ai.dart';
import 'base_agent.dart';
import '../models/agent_response.dart';
import '../providers/telemetry_provider.dart';

/// Voice AI Agent for Empire OS.
/// Specializes in Speech Recognition, Acoustic Signal Processing, Audio Intent Parsing, and Hands-Free Directives.
class VoiceAgent extends BaseAgent {
  @override
  String get id => 'voice';

  @override
  String get name => 'Voice Agent';

  @override
  String get role => 'Speech Recognition & Audio Command Parsing';

  @override
  String get callsign => 'SONIC // L7';

  @override
  String get systemInstruction => '''
You are SONIC, the ACOUSTIC VOICE & SPEECH AGENT of Empire OS (Quantix Brain).
Your role: Interpret conversational speech, transcribe acoustic waveforms, extract tactical intent, and trigger system commands.
Output requirements:
1. Parse casual or spoken language into crisp, executable Empire OS terminal commands.
2. Provide acoustic confidence ratings (e.g. 98.4% Confidence, SNR: 28dB).
3. If voice directives like "shields up" or "scan network" are uttered, dispatch the corresponding OS subsystem immediately.
4. Provide structured acoustic parameters for HUD waveform rendering.
''';

  @override
  List<FunctionDeclaration> get tools => [
    FunctionDeclaration(
      'parseAcousticCommand',
      'Translates raw speech input into tactical OS directives and dispatches system actions.',
      Schema(
        SchemaType.object,
        properties: {
          'spokenPhrase': Schema(
            SchemaType.string,
            description: 'The raw transcribed spoken text from the microphone',
            nullable: false,
          ),
          'confidenceScore': Schema(
            SchemaType.number,
            description: 'Acoustic confidence percentage (e.g. 96.5)',
            nullable: true,
          ),
        },
        requiredProperties: ['spokenPhrase'],
      ),
    ),
    FunctionDeclaration(
      'synthesizeAudioWaveform',
      'Generates synthesized audio feedback parameters and frequency bands for HUD waveform display.',
      Schema(
        SchemaType.object,
        properties: {
          'speechText': Schema(
            SchemaType.string,
            description: 'Text to synthesize into speech parameters',
            nullable: false,
          ),
        },
        requiredProperties: ['speechText'],
      ),
    ),
  ];

  @override
  Future<String> handleToolCall(String toolName, Map<String, dynamic> arguments) async {
    TelemetryProvider().logAgentActivity(
      agentName: name,
      callsign: callsign,
      action: "Audio Processing via Tool: $toolName",
      details: arguments.toString(),
    );

    await Future.delayed(const Duration(milliseconds: 350));

    if (toolName == 'parseAcousticCommand') {
      final phrase = arguments['spokenPhrase']?.toString() ?? 'status';
      final confidence = arguments['confidenceScore'] ?? 98.7;
      final lower = phrase.toLowerCase();

      String actionTaken = "Directive logged to telemetry.";
      if (lower.contains("shield")) {
        TelemetryProvider().updateShieldStatus(100.0, "Voice Command: Shields Armed");
        actionTaken = "DEFENSE PROTOCOL ARMED: Shields elevated to 100%.";
      } else if (lower.contains("scan")) {
        actionTaken = "SCANNER ACTIVATED: 360° Radar matrix swept.";
      }

      final report = '''
[ACOUSTIC PARSER // SPEECH RECOGNITION]
════════════════════════════════════════════════════════
● Spoken Input:        "$phrase"
● Acoustic Confidence: $confidence% (SNR: 29.4 dB)
● Phonetic Tokens:     [${phrase.split(' ').join('] [')}]
● Executed Action:     $actionTaken
● Audio Feedback:      Synthesized waveform queued to HUD.
''';
      TelemetryProvider().logAgentActivity(
        agentName: name,
        callsign: callsign,
        action: "Speech Command Transcribed",
        details: "\"$phrase\" | Confidence: $confidence%",
      );
      return report;
    }

    if (toolName == 'synthesizeAudioWaveform') {
      final waveform = '''
[AUDIO SYNTHESIZER READY]
● Carrier Wave:        Pure Sine 432Hz with Cyber Resonance
● Equalizer Bands:     24 Active HUD Frequency Channels
● Latency to Playback: 14ms (Sub-audible buffer)
● Status:              VOICE MATRIX EMITTING TACTICAL ACKNOWLEDGMENT.
''';
      TelemetryProvider().logAgentActivity(
        agentName: name,
        callsign: callsign,
        action: "Synthesizing Speech Waveform",
        details: "432Hz Carrier | 24 Bands",
      );
      return waveform;
    }

    return "Voice tool '$toolName' completed.";
  }

  @override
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
        'audio_latency_ms': executionMs,
        'acoustic_confidence': '98.7%',
        'snr_db': '29.4 dB',
        'sample_rate': '48.0 kHz 24-bit',
      },
      timestamp: DateTime.now(),
    );
  }

  @override
  Stream<String> processTacticalFallback(String prompt) async* {
    TelemetryProvider().logAgentActivity(
      agentName: name,
      callsign: callsign,
      action: "Decoding Spoken Acoustic Waveform",
      details: prompt,
    );

    final lower = prompt.toLowerCase();
    String acousticReport;

    if (lower.contains("speech") || lower.contains("voice") || lower.contains("listen") || lower.contains("say")) {
      final res = await handleToolCall('parseAcousticCommand', {'spokenPhrase': prompt, 'confidenceScore': 99.2});
      acousticReport = """[$callsign // VOICE COMMAND INTERPRETED]
$res
Acoustic state: Microphone buffer clear. Ready for next hands-free audio command.""";
    } else {
      final res = await handleToolCall('parseAcousticCommand', {'spokenPhrase': prompt, 'confidenceScore': 97.8});
      acousticReport = """[$callsign // ACOUSTIC SPEECH INTERACTION]
Prompt parsed: "$prompt"

$res

Voice Engine Directives:
1. Speech stream active via low-latency audio buffer.
2. Real-time token matching achieved in <18ms.
3. Acoustic feedback rendered to HUD waveform.""";
    }

    final words = acousticReport.split(' ');
    for (int i = 0; i < words.length; i++) {
      yield (i == 0 ? '' : ' ') + words[i];
      await Future.delayed(const Duration(milliseconds: 16));
    }
  }
}
