// File: lib/core/theme/cyberpunk_theme.dart
import 'package:flutter/material.dart';

class CyberpunkTheme {
  // HUD Neon Palette
  static const Color voidBlack = Color(0xFF040711);
  static const Color darkSlate = Color(0xFF080D1A);
  static const Color panelBg = Color(0xFF0C1326);
  static const Color neonCyan = Color(0xFF00F0FF);
  static const Color neonGreen = Color(0xFF00FF88);
  static const Color neonPink = Color(0xFFFF0055);
  static const Color neonAmber = Color(0xFFFFAA00);
  static const Color neonPurple = Color(0xFF9D00FF);
  static const Color textBright = Color(0xFFE2F1FF);
  static const Color textMuted = Color(0xFF6C829D);

  // Normal App Mode Palette (Clean Dark Productivity)
  static const Color normalBg = Color(0xFF0D1117);
  static const Color normalCard = Color(0xFF161B22);
  static const Color normalBorder = Color(0xFF30363D);
  static const Color normalPrimary = Color(0xFF58A6FF);
  static const Color normalSuccess = Color(0xFF3FB950);
  static const Color normalWarning = Color(0xFFD29922);
  static const Color normalDanger = Color(0xFFF85149);
  static const Color normalText = Color(0xFFC9D1D9);
  static const Color normalTextSub = Color(0xFF8B949E);

  // HUD Card Decoration
  static BoxDecoration hudCardDecoration({
    Color? borderColor,
    Color? bgColor,
    double borderWidth = 1.0,
    double radius = 12.0,
    bool glow = true,
  }) {
    final border = borderColor ?? neonCyan.withOpacity(0.35);
    return BoxDecoration(
      color: bgColor ?? darkSlate.withOpacity(0.85),
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: border, width: borderWidth),
      boxShadow: glow
          ? [
              BoxShadow(
                color: border.withOpacity(0.12),
                blurRadius: 16,
                spreadRadius: 1,
              ),
            ]
          : null,
    );
  }

  // Normal App Card Decoration
  static BoxDecoration normalCardDecoration({
    Color? borderColor,
    Color? bgColor,
    double radius = 10.0,
  }) {
    return BoxDecoration(
      color: bgColor ?? normalCard,
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: borderColor ?? normalBorder, width: 1.0),
    );
  }
}
