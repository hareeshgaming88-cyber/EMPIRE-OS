// File: lib/ui/root_shell.dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/os_state_provider.dart';
import 'hud_view.dart';
import 'normal_app_view.dart';

class RootShell extends StatelessWidget {
  const RootShell({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    final os = Provider.of<OSStateProvider>(context);

    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 250),
      switchInCurve: Curves.easeIn,
      switchOutCurve: Curves.easeOut,
      child: os.isHudMode
          ? const HUDView(key: ValueKey("HUDView"))
          : const NormalAppView(key: ValueKey("NormalAppView")),
    );
  }
}
