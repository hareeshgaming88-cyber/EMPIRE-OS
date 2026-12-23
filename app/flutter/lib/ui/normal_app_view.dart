// File: lib/ui/normal_app_view.dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/constants/app_constants.dart';
import '../core/theme/cyberpunk_theme.dart';
import '../providers/os_state_provider.dart';
import '../providers/telemetry_provider.dart';
import '../modules/module_router.dart';
import 'widgets/module_filter_bar.dart';

class NormalAppView extends StatefulWidget {
  const NormalAppView({Key? key}) : super(key: key);

  @override
  State<NormalAppView> createState() => _NormalAppViewState();
}

class _NormalAppViewState extends State<NormalAppView> {
  final TextEditingController _searchController = TextEditingController();
  bool _showOverviewCards = false;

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

          // Body: Segregated Collapsible Sidebar + Main Content Area
          Expanded(
            child: Row(
              children: [
                // Collapsible Two-Group Sidebar (System & Engine collapsed by default)
                _buildSidebar(os),

                // Main Content Stage
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    color: const Color(0xFF090D14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        _buildStageHeader(os),
                        const SizedBox(height: 12),
                        Expanded(
                          child: _showOverviewCards
                              ? _buildGroupedDashboardCards(os)
                              : ModuleRouter(
                                  module: os.activeModule,
                                  isHud: false,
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

  Widget _buildStageHeader(OSStateProvider os) {
    final activeMeta = os.activeModuleMeta;
    final groupMeta = AppConstants.getCategoryMeta(activeMeta.category);
    final isSystem = activeMeta.category == AppModuleCategory.systemEngine;
    final accent =
        isSystem ? CyberpunkTheme.normalWarning : CyberpunkTheme.normalPrimary;

    return Wrap(
      spacing: 10,
      runSpacing: 8,
      alignment: WrapAlignment.spaceBetween,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        ModuleFilterBar(
          activeFilter: os.moduleFilter,
          onChanged: os.setModuleFilter,
          isHud: false,
          compact: false,
        ),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: accent.withOpacity(0.1),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: accent.withOpacity(0.32)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(activeMeta.icon, size: 14, color: accent),
                  const SizedBox(width: 6),
                  Text(
                    "${groupMeta.title} / ${activeMeta.title}",
                    style: TextStyle(
                      color: accent,
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              ),
            ),
            OutlinedButton.icon(
              style: OutlinedButton.styleFrom(
                foregroundColor: _showOverviewCards
                    ? Colors.white
                    : CyberpunkTheme.normalText,
                backgroundColor: _showOverviewCards
                    ? CyberpunkTheme.normalPrimary
                    : CyberpunkTheme.normalCard,
                side: BorderSide(
                  color: _showOverviewCards
                      ? CyberpunkTheme.normalPrimary
                      : CyberpunkTheme.normalBorder,
                ),
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
                shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(8)),
              ),
              onPressed: () =>
                  setState(() => _showOverviewCards = !_showOverviewCards),
              icon: Icon(
                _showOverviewCards ? Icons.open_in_full : Icons.grid_view,
                size: 14,
              ),
              label: Text(
                _showOverviewCards ? "Back to Active Module" : "All Modules",
                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildGroupedDashboardCards(OSStateProvider os) {
    final categories = AppConstants.categoriesForFilter(os.moduleFilter);

    return ListView(
      children: categories.map((cat) {
        final isExpanded = os.isGroupExpanded(cat.category);
        final modules = AppConstants.modulesForCategory(cat.category);
        final isSystem = cat.category == AppModuleCategory.systemEngine;
        final accent = isSystem
            ? CyberpunkTheme.normalWarning
            : CyberpunkTheme.normalPrimary;

        return Container(
          margin: const EdgeInsets.only(bottom: 14),
          padding: const EdgeInsets.all(14),
          decoration: CyberpunkTheme.normalCardDecoration(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ModuleGroupHeader(
                meta: cat,
                count: modules.length,
                isExpanded: isExpanded,
                isHud: false,
                onToggle: () => os.toggleGroup(cat.category),
              ),
              if (isExpanded) ...[
                Padding(
                  padding: const EdgeInsets.only(left: 6, bottom: 10),
                  child: Text(
                    cat.subtitle,
                    style: const TextStyle(
                      color: CyberpunkTheme.normalTextSub,
                      fontSize: 11,
                    ),
                  ),
                ),
                Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: modules.map((m) {
                    final isSel = os.activeModule == m.module;
                    return InkWell(
                      onTap: () {
                        os.setActiveModule(m.module);
                        setState(() => _showOverviewCards = false);
                      },
                      borderRadius: BorderRadius.circular(10),
                      child: Container(
                        width: 224,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: isSel
                              ? accent.withOpacity(0.12)
                              : CyberpunkTheme.normalBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: isSel
                                ? accent
                                : CyberpunkTheme.normalBorder,
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(6),
                                  decoration: BoxDecoration(
                                    color: accent.withOpacity(0.14),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Icon(m.icon, size: 16, color: accent),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    m.title,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                    ),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              m.description,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: CyberpunkTheme.normalTextSub,
                                fontSize: 10,
                                height: 1.35,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ],
            ],
          ),
        );
      }).toList(),
    );
  }

  Widget _buildTopBar(
      BuildContext context, OSStateProvider os, dynamic telemetry) {
    return Container(
      height: 56,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: const BoxDecoration(
        color: CyberpunkTheme.normalCard,
        border: Border(bottom: BorderSide(color: CyberpunkTheme.normalBorder)),
      ),
      child: Row(
        children: [
          IconButton(
            icon: Icon(
              os.isSidebarCollapsed ? Icons.menu : Icons.menu_open,
              color: CyberpunkTheme.normalTextSub,
              size: 20,
            ),
            onPressed: () => os.toggleSidebar(),
          ),
          const SizedBox(width: 8),
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: CyberpunkTheme.normalPrimary.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: const Icon(Icons.dashboard_customize,
                    color: CyberpunkTheme.normalPrimary, size: 18),
              ),
              const SizedBox(width: 10),
              const Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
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
                    style: TextStyle(
                        color: CyberpunkTheme.normalTextSub, fontSize: 9.5),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(width: 24),
          _metricPill(
            "CPU",
            "${telemetry.cpuUsage.toStringAsFixed(1)}%",
            CyberpunkTheme.normalPrimary,
          ),
          const SizedBox(width: 8),
          _metricPill(
            "GPU",
            "${telemetry.gpuUsage.toStringAsFixed(1)}%",
            CyberpunkTheme.normalWarning,
          ),
          const SizedBox(width: 8),
          _metricPill(
            "RAM",
            "${telemetry.ramUsagePercent.toStringAsFixed(0)}%",
            CyberpunkTheme.normalSuccess,
          ),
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
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: Colors.transparent,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: const Row(
                      children: [
                        Icon(Icons.radar,
                            color: CyberpunkTheme.normalTextSub, size: 13),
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
                    padding: const EdgeInsets.symmetric(
                        horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: CyberpunkTheme.normalPrimary,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: const Row(
                      children: [
                        Icon(Icons.dashboard_customize,
                            color: Colors.white, size: 13),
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
          Text("$label: ",
              style: const TextStyle(
                  color: CyberpunkTheme.normalTextSub, fontSize: 10)),
          Text(
            value,
            style: TextStyle(
              color: color,
              fontSize: 10,
              fontWeight: FontWeight.bold,
              fontFamily: 'monospace',
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSidebar(OSStateProvider os) {
    final categories = AppConstants.categoriesForFilter(os.moduleFilter);

    if (os.isSidebarCollapsed) {
      return Container(
        width: 64,
        decoration: const BoxDecoration(
          color: CyberpunkTheme.normalCard,
          border: Border(right: BorderSide(color: CyberpunkTheme.normalBorder)),
        ),
        child: ListView(
          padding: const EdgeInsets.symmetric(vertical: 8),
          children: categories.map((cat) {
            final isSystem = cat.category == AppModuleCategory.systemEngine;
            final accent = isSystem
                ? CyberpunkTheme.normalWarning
                : CyberpunkTheme.normalPrimary;
            final isExpanded = os.isGroupExpanded(cat.category);
            final modules = AppConstants.modulesForCategory(cat.category);

            return Column(
              children: [
                Tooltip(
                  message:
                      "${cat.title} (${isExpanded ? 'Collapse' : 'Expand'})",
                  child: InkWell(
                    onTap: () => os.toggleGroup(cat.category),
                    child: Container(
                      margin: const EdgeInsets.symmetric(
                          vertical: 4, horizontal: 8),
                      padding: const EdgeInsets.symmetric(vertical: 3),
                      decoration: BoxDecoration(
                        color: accent.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(4),
                        border: Border.all(color: accent.withOpacity(0.35)),
                      ),
                      child: Center(
                        child: Text(
                          cat.shortTitle,
                          style: TextStyle(
                            color: accent,
                            fontSize: 8.5,
                            fontWeight: FontWeight.bold,
                            fontFamily: 'monospace',
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                if (isExpanded)
                  ...modules.map((m) {
                    final isSel = os.activeModule == m.module;
                    return Tooltip(
                      message: "${cat.title} • ${m.title}",
                      child: IconButton(
                        icon: Icon(
                          m.icon,
                          color: isSel ? accent : CyberpunkTheme.normalTextSub,
                          size: 19,
                        ),
                        onPressed: () {
                          os.setActiveModule(m.module);
                          if (_showOverviewCards) {
                            setState(() => _showOverviewCards = false);
                          }
                        },
                      ),
                    );
                  }),
                if (cat != categories.last)
                  const Divider(
                      color: CyberpunkTheme.normalBorder, height: 12),
              ],
            );
          }).toList(),
        ),
      );
    }

    // Expanded Two-Group Sidebar (strictly segregated; System & Engine collapsed by default)
    return Container(
      width: 244,
      decoration: const BoxDecoration(
        color: CyberpunkTheme.normalCard,
        border: Border(right: BorderSide(color: CyberpunkTheme.normalBorder)),
      ),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 10, 10, 6),
            child: ModuleFilterBar(
              activeFilter: os.moduleFilter,
              onChanged: os.setModuleFilter,
              isHud: false,
              compact: true,
            ),
          ),
          const Divider(color: CyberpunkTheme.normalBorder, height: 1),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              children: categories.map((cat) {
                final modules = AppConstants.modulesForCategory(cat.category);
                final isExpanded = os.isGroupExpanded(cat.category);
                final isSystem = cat.category == AppModuleCategory.systemEngine;
                final accent = isSystem
                    ? CyberpunkTheme.normalWarning
                    : CyberpunkTheme.normalPrimary;

                return Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      ModuleGroupHeader(
                        meta: cat,
                        count: modules.length,
                        isExpanded: isExpanded,
                        isHud: false,
                        onToggle: () => os.toggleGroup(cat.category),
                      ),
                      if (isExpanded)
                        ...modules.map((meta) {
                          final isSel = os.activeModule == meta.module;
                          return InkWell(
                            onTap: () {
                              os.setActiveModule(meta.module);
                              if (_showOverviewCards) {
                                setState(() => _showOverviewCards = false);
                              }
                            },
                            borderRadius: BorderRadius.circular(6),
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 10, vertical: 7),
                              margin: const EdgeInsets.only(bottom: 2),
                              decoration: BoxDecoration(
                                color: isSel
                                    ? accent.withOpacity(0.15)
                                    : Colors.transparent,
                                borderRadius: BorderRadius.circular(6),
                                border: Border.all(
                                  color: isSel
                                      ? accent.withOpacity(0.45)
                                      : Colors.transparent,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    meta.icon,
                                    color: isSel
                                        ? accent
                                        : CyberpunkTheme.normalTextSub,
                                    size: 16,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Text(
                                      meta.title,
                                      style: TextStyle(
                                        color: isSel
                                            ? Colors.white
                                            : CyberpunkTheme.normalText,
                                        fontSize: 11.5,
                                        fontWeight: isSel
                                            ? FontWeight.bold
                                            : FontWeight.normal,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        }),
                      if (cat != categories.last)
                        const Divider(
                            color: CyberpunkTheme.normalBorder, height: 14),
                    ],
                  ),
                );
              }).toList(),
            ),
          ),
        ],
      ),
    );
  }
}
