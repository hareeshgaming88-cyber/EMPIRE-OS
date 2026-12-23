// File: lib/ui/widgets/module_filter_bar.dart
import 'package:flutter/material.dart';
import '../../core/constants/app_constants.dart';
import '../../core/theme/cyberpunk_theme.dart';

/// Responsive segmented filter bar (`All`, `Workspace & Apps`, `System & Engine`)
/// rendered with [Wrap] so tabs never clip inside the 1280px Transform.scale shell.
class ModuleFilterBar extends StatelessWidget {
  final ModuleFilter activeFilter;
  final ValueChanged<ModuleFilter> onChanged;
  final bool isHud;
  final bool compact;

  const ModuleFilterBar({
    Key? key,
    required this.activeFilter,
    required this.onChanged,
    this.isHud = true,
    this.compact = false,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    final workspaceCount = AppConstants.workspaceModules.length;
    final systemCount = AppConstants.systemModules.length;
    final allCount = AppConstants.allModules.length;

    final containerBg = isHud
        ? CyberpunkTheme.panelBg.withOpacity(0.9)
        : CyberpunkTheme.normalCard;
    final borderColor = isHud
        ? CyberpunkTheme.neonCyan.withOpacity(0.32)
        : CyberpunkTheme.normalBorder;

    return Container(
      padding: EdgeInsets.all(compact ? 4 : 6),
      decoration: BoxDecoration(
        color: containerBg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: borderColor),
      ),
      child: Wrap(
        spacing: 6,
        runSpacing: 6,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          _buildSegment(
            filter: ModuleFilter.all,
            label: compact ? "All ($allCount)" : "All",
            count: compact ? null : allCount,
            icon: Icons.grid_view,
            accent: isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary,
          ),
          _buildSegment(
            filter: ModuleFilter.workspaceApps,
            label: compact ? "Apps ($workspaceCount)" : "Workspace & Apps",
            count: compact ? null : workspaceCount,
            icon: Icons.apps,
            accent: isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary,
          ),
          _buildSegment(
            filter: ModuleFilter.systemEngine,
            label: compact ? "System ($systemCount)" : "System & Engine",
            count: compact ? null : systemCount,
            icon: Icons.settings_suggest,
            accent: isHud ? CyberpunkTheme.neonAmber : CyberpunkTheme.normalWarning,
          ),
        ],
      ),
    );
  }

  Widget _buildSegment({
    required ModuleFilter filter,
    required String label,
    int? count,
    required IconData icon,
    required Color accent,
  }) {
    final isSelected = activeFilter == filter;
    final textColor = isSelected
        ? (isHud ? Colors.black : Colors.white)
        : (isHud ? Colors.white70 : CyberpunkTheme.normalTextSub);

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () => onChanged(filter),
        borderRadius: BorderRadius.circular(7),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: EdgeInsets.symmetric(
            horizontal: compact ? 8 : 12,
            vertical: compact ? 5 : 6,
          ),
          decoration: BoxDecoration(
            color: isSelected
                ? accent
                : (isHud ? Colors.white.withOpacity(0.04) : CyberpunkTheme.normalBg),
            borderRadius: BorderRadius.circular(7),
            border: Border.all(
              color: isSelected
                  ? accent
                  : (isHud ? Colors.white12 : CyberpunkTheme.normalBorder),
            ),
            boxShadow: isSelected && isHud
                ? [
                    BoxShadow(
                      color: accent.withOpacity(0.35),
                      blurRadius: 8,
                    ),
                  ]
                : null,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: compact ? 12 : 14, color: textColor),
              const SizedBox(width: 5),
              Text(
                label,
                style: TextStyle(
                  color: textColor,
                  fontSize: compact ? 10 : 11,
                  fontWeight: FontWeight.bold,
                  fontFamily: isHud ? 'monospace' : null,
                  letterSpacing: isHud ? 0.4 : 0.1,
                ),
              ),
              if (count != null) ...[
                const SizedBox(width: 6),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                  decoration: BoxDecoration(
                    color: isSelected
                        ? Colors.black.withOpacity(0.22)
                        : (isHud ? Colors.white10 : CyberpunkTheme.normalCard),
                    borderRadius: BorderRadius.circular(4),
                  ),
                  child: Text(
                    "$count",
                    style: TextStyle(
                      color: textColor,
                      fontSize: 9.5,
                      fontWeight: FontWeight.bold,
                      fontFamily: 'monospace',
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// Reusable group header badge for both HUD View and Normal App Mode.
class ModuleGroupHeader extends StatelessWidget {
  final AppCategoryMeta meta;
  final int count;
  final bool isExpanded;
  final bool isHud;
  final VoidCallback? onToggle;

  const ModuleGroupHeader({
    Key? key,
    required this.meta,
    required this.count,
    required this.isExpanded,
    this.isHud = true,
    this.onToggle,
  }) : super(key: key);

  @override
  Widget build(BuildContext context) {
    final isSystem = meta.category == AppModuleCategory.systemEngine;
    final accent = isHud
        ? (isSystem ? CyberpunkTheme.neonAmber : CyberpunkTheme.neonCyan)
        : (isSystem ? CyberpunkTheme.normalWarning : CyberpunkTheme.normalPrimary);

    return InkWell(
      onTap: onToggle,
      borderRadius: BorderRadius.circular(6),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
        child: Row(
          children: [
            Icon(meta.icon, size: 13, color: accent),
            const SizedBox(width: 6),
            Expanded(
              child: Text(
                meta.title,
                style: TextStyle(
                  color: accent,
                  fontSize: 9.5,
                  fontWeight: FontWeight.bold,
                  fontFamily: isHud ? 'monospace' : null,
                  letterSpacing: 0.9,
                ),
                overflow: TextOverflow.ellipsis,
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
              decoration: BoxDecoration(
                color: accent.withOpacity(0.14),
                borderRadius: BorderRadius.circular(4),
                border: Border.all(color: accent.withOpacity(0.35)),
              ),
              child: Text(
                "$count",
                style: TextStyle(
                  color: accent,
                  fontSize: 9,
                  fontWeight: FontWeight.bold,
                  fontFamily: 'monospace',
                ),
              ),
            ),
            if (onToggle != null) ...[
              const SizedBox(width: 4),
              Icon(
                isExpanded ? Icons.expand_less : Icons.expand_more,
                size: 16,
                color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
              ),
            ],
          ],
        ),
      ),
    );
  }
}
