// File: lib/modules/development_creation/character_video_studio_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class CharacterVideoStudioModule extends StatefulWidget {
  final bool isHud;

  const CharacterVideoStudioModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<CharacterVideoStudioModule> createState() =>
      _CharacterVideoStudioModuleState();
}

class _CharacterVideoStudioModuleState extends State<CharacterVideoStudioModule> {
  int _selectedAvatarIndex = 0;
  double _timelinePosition = 0.35;
  bool _isPlaying = false;

  final List<Map<String, String>> _avatars = const [
    {
      "name": "JARVIS-V4 AVATAR",
      "rig": "68 Bones • Facial BlendShapes",
      "fps": "60 FPS",
      "codec": "WebM / MP4",
    },
    {
      "name": "KAI-ORBITAL PILOT",
      "rig": "74 Bones • Full IK Solver",
      "fps": "60 FPS",
      "codec": "H.265 HDR",
    },
    {
      "name": "ARIA-SYNTH PRESENTER",
      "rig": "52 Bones • Lip-Sync Audio",
      "fps": "30 FPS",
      "codec": "ProRes 422",
    },
  ];

  final List<Map<String, dynamic>> _tracks = const [
    {"label": "CAMERA RIG", "start": 0.05, "end": 0.92, "color": CyberpunkTheme.neonCyan},
    {"label": "CHARACTER IK", "start": 0.12, "end": 0.78, "color": CyberpunkTheme.neonGreen},
    {"label": "VOICE LIP-SYNC", "start": 0.20, "end": 0.68, "color": CyberpunkTheme.neonAmber},
    {"label": "FX PARTICLES", "start": 0.35, "end": 0.95, "color": CyberpunkTheme.neonPink},
  ];

  @override
  Widget build(BuildContext context) {
    final isHud = widget.isHud;
    final primaryColor =
        isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud
        ? CyberpunkTheme.neonCyan.withOpacity(0.3)
        : CyberpunkTheme.normalBorder;
    final selected = _avatars[_selectedAvatarIndex];

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.movie_creation, color: primaryColor, size: 20),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      "CHARACTER & VIDEO STUDIO",
                      style: TextStyle(
                        color: primaryColor,
                        fontSize: 13.5,
                        fontWeight: FontWeight.bold,
                        fontFamily: isHud ? 'monospace' : null,
                        letterSpacing: 1.0,
                      ),
                    ),
                    Text(
                      "AI avatars, character models & motion timeline sequencer",
                      style: TextStyle(
                        color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                        fontSize: 10.5,
                      ),
                    ),
                  ],
                ),
              ),
              CyberBadge(
                label: _isPlaying ? "PLAYING" : "STANDBY",
                color: _isPlaying ? CyberpunkTheme.neonGreen : primaryColor,
              ),
            ],
          ),
          const SizedBox(height: 14),
          Expanded(
            child: Row(
              children: [
                // Avatar Roster
                SizedBox(
                  width: 220,
                  child: ListView.builder(
                    itemCount: _avatars.length,
                    itemBuilder: (context, idx) {
                      final avatar = _avatars[idx];
                      final isSel = idx == _selectedAvatarIndex;
                      return InkWell(
                        onTap: () => setState(() => _selectedAvatarIndex = idx),
                        borderRadius: BorderRadius.circular(8),
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: isSel
                                ? primaryColor.withOpacity(0.14)
                                : (isHud
                                    ? Colors.black.withOpacity(0.35)
                                    : CyberpunkTheme.normalBg),
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: isSel ? primaryColor : borderColor.withOpacity(0.4),
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                avatar["name"]!,
                                style: TextStyle(
                                  color: isSel
                                      ? primaryColor
                                      : (isHud ? Colors.white : CyberpunkTheme.normalText),
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                  fontFamily: 'monospace',
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                avatar["rig"]!,
                                style: TextStyle(
                                  color: isHud
                                      ? Colors.white60
                                      : CyberpunkTheme.normalTextSub,
                                  fontSize: 9.5,
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(width: 12),
                // Preview Canvas
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: isHud
                          ? Colors.black.withOpacity(0.5)
                          : CyberpunkTheme.normalBg,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: borderColor.withOpacity(0.4)),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 96,
                          height: 96,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: primaryColor.withOpacity(0.1),
                            border: Border.all(color: primaryColor, width: 1.5),
                          ),
                          child: Icon(Icons.face_retouching_natural,
                              color: primaryColor, size: 48),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          selected["name"]!,
                          style: TextStyle(
                            color: isHud ? Colors.white : CyberpunkTheme.normalText,
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            fontFamily: 'monospace',
                          ),
                        ),
                        const SizedBox(height: 4),
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          alignment: WrapAlignment.center,
                          children: [
                            CyberBadge(
                              label: selected["fps"]!,
                              color: CyberpunkTheme.neonGreen,
                            ),
                            CyberBadge(
                              label: selected["codec"]!,
                              color: CyberpunkTheme.neonAmber,
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          // Motion Timeline Sequencer
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isHud ? Colors.black.withOpacity(0.42) : CyberpunkTheme.normalBg,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: borderColor.withOpacity(0.4)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CyberButton(
                      label: _isPlaying ? "PAUSE" : "PLAY",
                      icon: _isPlaying ? Icons.pause : Icons.play_arrow,
                      isSmall: true,
                      color: primaryColor,
                      onPressed: () => setState(() => _isPlaying = !_isPlaying),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Slider(
                        value: _timelinePosition,
                        activeColor: primaryColor,
                        inactiveColor: Colors.white12,
                        onChanged: (v) => setState(() => _timelinePosition = v),
                      ),
                    ),
                    Text(
                      "${(_timelinePosition * 12).toStringAsFixed(1)}s / 12.0s",
                      style: TextStyle(
                        color: primaryColor,
                        fontSize: 10,
                        fontFamily: 'monospace',
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                ..._tracks.map((track) {
                  final color = track["color"] as Color;
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: Row(
                      children: [
                        SizedBox(
                          width: 110,
                          child: Text(
                            track["label"] as String,
                            style: const TextStyle(
                              color: Colors.white60,
                              fontSize: 9.5,
                              fontFamily: 'monospace',
                            ),
                          ),
                        ),
                        Expanded(
                          child: LayoutBuilder(
                            builder: (context, constraints) {
                              final start = track["start"] as double;
                              final end = track["end"] as double;
                              return Stack(
                                children: [
                                  Container(
                                    height: 10,
                                    decoration: BoxDecoration(
                                      color: Colors.white10,
                                      borderRadius: BorderRadius.circular(3),
                                    ),
                                  ),
                                  Positioned(
                                    left: constraints.maxWidth * start,
                                    width: constraints.maxWidth * (end - start),
                                    top: 0,
                                    bottom: 0,
                                    child: Container(
                                      decoration: BoxDecoration(
                                        color: color.withOpacity(0.65),
                                        borderRadius: BorderRadius.circular(3),
                                      ),
                                    ),
                                  ),
                                ],
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
