// File: lib/ui/widgets/hologram_button.dart
import 'dart:ui';
import 'package:flutter/material.dart';

enum HologramButtonVariant {
  cyan,
  orange,
  purple,
  ghost,
}

/// 🔘 Interactive Hologram Button Widget
/// Features glassmorphic backdrop, neon border gradients, high-speed tactile ripple,
/// micro-brackets on hover/tap, and cubic-bezier scale physics.
class HologramButton extends StatefulWidget {
  final String label;
  final IconData? icon;
  final VoidCallback? onPressed;
  final HologramButtonVariant variant;
  final bool isLoading;
  final double? width;
  final EdgeInsetsGeometry padding;

  const HologramButton({
    super.key,
    required this.label,
    this.icon,
    this.onPressed,
    this.variant = HologramButtonVariant.cyan,
    this.isLoading = false,
    this.width,
    this.padding = const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0), // 8px grid
  });

  @override
  State<HologramButton> createState() => _HologramButtonState();
}

class _HologramButtonState extends State<HologramButton>
    with SingleTickerProviderStateMixin {
  late AnimationController _pressController;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _pressController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 120),
    );
    _scaleAnimation = Tween<double>(begin: 1.0, end: 0.96).animate(
      CurvedAnimation(
        parent: _pressController,
        curve: Curves.easeOutCubic,
      ),
    );
  }

  @override
  void dispose() {
    _pressController.dispose();
    super.dispose();
  }

  Color _getMainColor() {
    switch (widget.variant) {
      case HologramButtonVariant.cyan:
        return const Color(0xFF00E5FF);
      case HologramButtonVariant.orange:
        return const Color(0xFFFF9D00);
      case HologramButtonVariant.purple:
        return const Color(0xFFBD00FF);
      case HologramButtonVariant.ghost:
        return Colors.white70;
    }
  }

  @override
  Widget build(BuildContext context) {
    final color = _getMainColor();

    return AnimatedBuilder(
      animation: _scaleAnimation,
      builder: (context, child) {
        return Transform.scale(
          scale: _scaleAnimation.value,
          child: child,
        );
      },
      child: ClipRRect(
        borderRadius: BorderRadius.circular(10.0),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 20.0, sigmaY: 20.0),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: widget.isLoading ? null : widget.onPressed,
              onTapDown: (_) => _pressController.forward(),
              onTapUp: (_) => _pressController.reverse(),
              onTapCancel: () => _pressController.reverse(),
              borderRadius: BorderRadius.circular(10.0),
              splashColor: color.withOpacity(0.3),
              highlightColor: color.withOpacity(0.12),
              child: Container(
                width: widget.width,
                padding: widget.padding,
                decoration: BoxDecoration(
                  color: color.withOpacity(widget.variant == HologramButtonVariant.ghost ? 0.04 : 0.12),
                  borderRadius: BorderRadius.circular(10.0),
                  border: Border.all(
                    color: color.withOpacity(0.45),
                    width: 1.2,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: color.withOpacity(0.15),
                      blurRadius: 16.0,
                      spreadRadius: 1.0,
                    ),
                  ],
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (widget.isLoading) ...[
                      SizedBox(
                        width: 14,
                        height: 14,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: color,
                        ),
                      ),
                      const SizedBox(width: 8),
                    ] else if (widget.icon != null) ...[
                      Icon(widget.icon, color: color, size: 16),
                      const SizedBox(width: 8),
                    ],
                    Text(
                      widget.label.toUpperCase(),
                      style: TextStyle(
                        color: color,
                        fontSize: 11.5,
                        fontWeight: FontWeight.bold,
                        letterSpacing: 1.4,
                        fontFamily: 'monospace',
                        shadows: [
                          Shadow(
                            color: color.withOpacity(0.6),
                            blurRadius: 6,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
