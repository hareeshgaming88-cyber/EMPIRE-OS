// File: lib/ui/normal_app_view.dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/app_constants.dart';
import '../core/theme/cyberpunk_theme.dart';
import '../providers/os_state_provider.dart';
import '../providers/telemetry_provider.dart';
import '../modules/module_router.dart';
import 'widgets/cyber_widgets.dart';

class NormalAppView extends StatefulWidget {
  const NormalAppView({Key? key}) : super(key: key);

  @override
  State<NormalAppView> createState() => _NormalAppViewState();
}

class _NormalAppViewState extends State<NormalAppView> {
  final TextEditingController _searchController = TextEditingController();

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final os = Provider.of<OSStateProvider>(context);
    final telemetryProvider = Provider.of<TelemetryProvider>(context);
    final telemetry = telemetryProvider.telemetry;

    return Container(
      width: AppConstants.fixedDesktopWidth,
      height: AppConstants.fixedDesktopHeight,
      color: CyberpunkTheme.normalBg,
      child: Column(
        children: [
          // Clean Modern Productivity Top Navigation Bar
          _buildTopBar(context, os, telemetry),

          // Body: Sidebar + Main Content Area
          Expanded(
            child: Row(
              children: [
                // Collapsible Categorized Sidebar
                _buildSidebar(os),

                // Main Content Stage
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    color: const Color(0xFF090D14),
                    child: ModuleRouter(
                      module: os.activeModule,
                      isHud: false,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTopBar(BuildContext context, OSStateProvider os, dynamic telemetry) {
    return Container(
      height: 56,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        color: CyberpunkTheme.normalCard,
        border: Border(bottom: BorderSide(color: CyberpunkTheme.normalBorder)),
      ),
      child: Row(
        children: [
          // Toggle sidebar button
          IconButton(
            icon: Icon(
              os.isSidebarCollapsed ? Icons.menu : Icons.menu_open,
              color: CyberpunkTheme.normalTextSub,
              size: 20,
            ),
            onPressed: () => os.toggleSidebar(),
          ),

          const SizedBox(width: 8),

          // App Name
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: CyberpunkTheme.normalPrimary.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: const Icon(Icons.dashboard_customize, color: CyberpunkTheme.normalPrimary, size: 18),
              ),
              const SizedBox(width: 10),
              Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: const [
                  Text(
                    "Empire OS • Productivity Suite",
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 13,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  Text(
                    "Standard Workstation Mode • Quantix v4.6 PRO",
                    style: TextStyle(color: CyberpunkTheme.normalTextSub, fontSize: 9.5),
                  ),
                ],
              ),
            ],
          ),

          const SizedBox(width: 24),

          // Clean Metric Badges
          _metricPill("CPU", "${telemetry.cpuUsage.toStringAsFixed(1)}%", CyberpunkTheme.normalPrimary),
          const SizedBox(width: 8),
          _metricPill("GPU", "${telemetry.gpuUsage.toStringAsFixed(1)}%", CyberpunkTheme.normalWarning),
          const SizedBox(width: 8),
          _metricPill("RAM", "${telemetry.ramUsagePercent.toStringAsFixed(0)}%", CyberpunkTheme.normalSuccess),

          const Spacer(),

          // DUAL VIEW TOGGLE SWITCH (SWITCH TO HUD VIEW)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 3),
            decoration: BoxDecoration(
              color: CyberpunkTheme.normalBg,
              borderRadius: BorderRadius.circular(20),
              border: Border.all(color: CyberpunkTheme.normalBorder),
            ),
            child: Row(
              children: [
                GestureDetector(
                  onTap: () => os.setViewMode(ViewMode.hud),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: Colors.transparent,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Row(
                      children: const [
                        Icon(Icons.radar, color: CyberpunkTheme.normalTextSub, size: 13),
                        SizedBox(width: 6),
                        Text(
                          "HUD VIEW",
                          style: TextStyle(
                            color: CyberpunkTheme.normalTextSub,
                            fontWeight: FontWeight.bold,
                            fontSize: 10.5,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                GestureDetector(
                  onTap: () => os.setViewMode(ViewMode.normalApp),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: CyberpunkTheme.normalPrimary,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Row(
                      children: const [
                        Icon(Icons.dashboard_customize, color: Colors.white, size: 13),
                        SizedBox(width: 6),
                        Text(
                          "NORMAL APP",
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 10.5,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _metricPill(String label, String value, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: color.withOpacity(0.1),
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text("$label: ", style: const TextStyle(color: CyberpunkTheme.normalTextSub, fontSize: 10)),
          Text(value, style: TextStyle(color: color, fontSize: 10, fontWeight: FontWeight.bold, fontFamily: 'monospace')),
        ],
      ),
    );
  }

  Widget _buildSidebar(OSStateProvider os) {
    if (os.isSidebarCollapsed) {
      return Container(
        width: 60,
        color: CyberpunkTheme.normalCard,
        child: ListView(
          padding: const EdgeInsets.symmetric(vertical: 8),
          children: AppConstants.allModules.map((m) {
            final isSel = os.activeModule == m.module;
            return Tooltip(
              message: m.title,
              child: IconButton(
                icon: Icon(
                  m.icon,
                  color: isSel ? CyberpunkTheme.normalPrimary : CyberpunkTheme.normalTextSub,
                  size: 20,
                ),
                onPressed: () => os.setActiveModule(m.module),
              ),
            );
          }).toList(),
        ),
      );
    }

    // Expanded Categorized Sidebar
    final categories = [
      {
        "title": "CORE & ARCHITECTURE",
        "modules": [
          AppModule.jarvisCore,
          AppModule.blueprint,
          AppModule.secondBrain,
        ],
      },
      {
        "title": "AI & WORKFLOWS",
        "modules": [
          AppModule.taskAgentOrchestration,
          AppModule.hybridBackend,
          AppModule.promptCicd,
        ],
      },
      {
        "title": "DEVELOPMENT & CREATION",
        "modules": [
          AppModule.mobileSim,
          AppModule.gameCanvasEngine,
          AppModule.cadMcpStudio,
        ],
      },
      {
        "title": "SECURITY & NETWORKING",
        "modules": [
          AppModule.wifiAuditor,
          AppModule.securitySandbox,
          AppModule.grpcEventBus,
          AppModule.handoffBundle,
        ],
      },
    ];

    return Container(
      width: 220,
      decoration: BoxDecoration(
        color: CyberpunkTheme.normalCard,
        border: Border(right: BorderSide(color: CyberpunkTheme.normalBorder)),
      ),
      child: ListView(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
        children: categories.map((cat) {
          final moduleList = cat["modules"] as List<AppModule>;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.only(left: 8, top: 12, bottom: 6),
                child: Text(
                  cat["title"] as String,
                  style: const TextStyle(
                    color: CyberpunkTheme.normalTextSub,
                    fontSize: 9.5,
                    fontWeight: FontWeight.bold,
                    letterSpacing: 0.8,
                  ),
                ),
              ),
              ...moduleList.map((mod) {
                final meta = AppConstants.getModuleMeta(mod);
                final isSel = os.activeModule == mod;

                return InkWell(
                  onTap: () => os.setActiveModule(mod),
                  borderRadius: BorderRadius.circular(6),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                    margin: const EdgeInsets.only(bottom: 2),
                    decoration: BoxDecoration(
                      color: isSel ? CyberpunkTheme.normalPrimary.withOpacity(0.15) : Colors.transparent,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          meta.icon,
                          color: isSel ? CyberpunkTheme.normalPrimary : CyberpunkTheme.normalTextSub,
                          size: 16,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            meta.title,
                            style: TextStyle(
                              color: isSel ? Colors.white : CyberpunkTheme.normalText,
                              fontSize: 11.5,
                              fontWeight: isSel ? FontWeight.bold : FontWeight.normal,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }),
            ],
          );
        }).toList(),
      ),
    );
  }
}
