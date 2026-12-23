// File: lib/main.dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/constants/app_constants.dart';
import 'core/theme/cyberpunk_theme.dart';
import 'providers/os_state_provider.dart';
import 'providers/telemetry_provider.dart';
import 'providers/os_provider.dart';
import 'ui/root_shell.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => TelemetryProvider()),
        ChangeNotifierProvider(create: (_) => OSStateProvider()),
        ChangeNotifierProvider(create: (_) => OSProvider()),
      ],
      child: const EmpireOSApp(),
    ),
  );
}

class EmpireOSApp extends StatelessWidget {
  const EmpireOSApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Empire OS // Quantix (v4.6 PRO)',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: CyberpunkTheme.voidBlack,
        fontFamily: 'monospace',
      ),
      home: LayoutBuilder(
        builder: (context, constraints) {
          const double desktopWidth = AppConstants.fixedDesktopWidth;
          const double desktopHeight = AppConstants.fixedDesktopHeight;
          final double scale = constraints.maxWidth < desktopWidth
              ? constraints.maxWidth / desktopWidth
              : 1.0;
          final double scaledHeight = desktopHeight * scale;

          return SingleChildScrollView(
            scrollDirection: Axis.vertical,
            child: SizedBox(
              width: constraints.maxWidth,
              height: constraints.maxHeight > scaledHeight
                  ? constraints.maxHeight
                  : scaledHeight,
              child: OverflowBox(
                minWidth: desktopWidth,
                maxWidth: desktopWidth,
                minHeight: desktopHeight,
                maxHeight: desktopHeight,
                alignment: Alignment.topCenter,
                child: Transform.scale(
                  scale: scale,
                  alignment: Alignment.topCenter,
                  child: const RootShell(),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
