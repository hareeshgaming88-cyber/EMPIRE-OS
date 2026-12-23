// File: lib/ui/ui_alignment.dart

import 'package:flutter/material.dart';

/// Centralized UI Alignment, Typography & Spacing Constants for Empire OS.
class UIAlignment {
  // Spacing & Padding Tokens
  static const double spaceXS = 4.0;
  static const double spaceSM = 8.0;
  static const double spaceMD = 16.0;
  static const double spaceLG = 24.0;
  static const double spaceXL = 32.0;
  static const double spaceXXL = 48.0;

  // Inset Helpers
  static const EdgeInsets paddingScreen = EdgeInsets.symmetric(horizontal: 20.0, vertical: 16.0);
  static const EdgeInsets paddingCard = EdgeInsets.all(16.0);
  static const EdgeInsets paddingTight = EdgeInsets.all(8.0);
  static const EdgeInsets paddingSection = EdgeInsets.symmetric(vertical: 24.0);

  // Common Layout Alignments
  static const MainAxisAlignment headerRowAlignment = MainAxisAlignment.spaceBetween;
  static const MainAxisAlignment actionsAlignment = MainAxisAlignment.end;
  static const CrossAxisAlignment defaultCrossAlignment = CrossAxisAlignment.center;

  // Cyberpunk & HUD Color Tokens
  static const Color neonCyan = Color(0xFF00E5FF);
  static const Color primaryCyan = Color(0xFF00E5FF);
  static const Color neonPink = Color(0xFFFF0055);
  static const Color neonGreen = Color(0xFF00FF88);
  static const Color successGreen = Color(0xFF00FF88);
  static const Color accentAmber = Color(0xFFFF9D00);
  static const Color secondaryAmber = Color(0xFFFF9D00);
  static const Color accentPurple = Color(0xFFBD00FF);
  static const Color neonPurple = Color(0xFFBD00FF);
  static const Color backgroundDark = Color(0xFF0A0E1A); // deep space navy
  static const Color cardSurface = Color(0xFF101726);
  static const Color borderGlow = Color(0xFF1E2A42);

  // Typography Scale
  static const TextStyle displayLarge = TextStyle(
    fontFamily: 'monospace',
    fontSize: 28.0,
    fontWeight: FontWeight.w900, // Highest font weight (Black 900)
    letterSpacing: 1.5,
    color: Colors.white,
  );

  static const TextStyle displayMedium = TextStyle(
    fontFamily: 'monospace',
    fontSize: 22.0,
    fontWeight: FontWeight.w800,
    letterSpacing: 1.2,
    color: Colors.white,
  );

  static const TextStyle titleBold = TextStyle(
    fontFamily: 'monospace',
    fontSize: 16.0,
    fontWeight: FontWeight.bold,
    letterSpacing: 1.0,
    color: Colors.white,
  );

  static const TextStyle labelMono = TextStyle(
    fontFamily: 'Courier New',
    fontSize: 12.0,
    fontWeight: FontWeight.w600,
    letterSpacing: 0.8,
    color: neonCyan,
  );

  static const TextStyle bodyRegular = TextStyle(
    fontSize: 14.0,
    fontWeight: FontWeight.normal,
    height: 1.5,
    color: Color(0xFF8B9BB4),
  );

  /// Helper widget for aligned section headers
  static Widget buildSectionHeader({
    required String title,
    Widget? trailing,
    MainAxisAlignment alignment = MainAxisAlignment.spaceBetween,
  }) {
    return Row(
      mainAxisAlignment: alignment,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 3.0,
              height: 16.0,
              color: neonCyan,
            ),
            const SizedBox(width: 8.0),
            Text(
              title,
              style: const TextStyle(
                fontFamily: 'monospace',
                fontSize: 14.0,
                fontWeight: FontWeight.w900, // Fixed: FontWeight.w900
                letterSpacing: 1.2,
                color: Colors.white,
              ),
            ),
          ],
        ),
        if (trailing != null) trailing,
      ],
    );
  }
}
