// File: lib/ui/widgets/agent_status_list.dart
import 'dart:ui';
import 'package:flutter/material.dart';

enum AgentActivityState {
  idle,
  thinking,
  working,
  ready,
  alert,
}

class AgentItemData {
  final String keyName;
  final String callsign;
  final String role;
  final AgentActivityState state;
  final String latency;

  const AgentItemData({
    required this.keyName,
    required this.callsign,
    required this.role,
    this.state = AgentActivityState.idle,
    this.latency = '12ms',
  });
}

/// 🤖 Active Agents Panel Widget
/// Displays MCP, Memory, Security, Voice, and App Factory with animated status dots,
/// glassmorphism finish, ripple states, and 8px grid alignment.
class AgentStatusList extends StatefulWidget {
  final List<AgentItemData> agents;
  final Function(AgentItemData)? onAgentTap;

  const AgentStatusList({
    super.key,
    required this.agents,
    this.onAgentTap,
  });

  @override
  State<AgentStatusList> createState() => _AgentStatusListState();
}

class _AgentStatusListState extends State<AgentStatusList>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseController;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }

  Color _getStatusColor(AgentActivityState state) {
    switch (state) {
      case AgentActivityState.idle:
      case AgentActivityState.ready:
        return const Color(0xFF00FF88); // Neon Green
      case AgentActivityState.thinking:
        return const Color(0xFFFF9D00); // Neon Orange
      case AgentActivityState.working:
        return const Color(0xFF00E5FF); // Neon Cyan
      case AgentActivityState.alert:
        return const Color(0xFFFF0055); // Neon Pink
    }
  }

  String _getStatusText(AgentActivityState state) {
    switch (state) {
      case AgentActivityState.idle:
        return 'IDLE';
      case AgentActivityState.ready:
        return 'READY';
      case AgentActivityState.thinking:
        return 'THINKING';
      case AgentActivityState.working:
        return 'WORKING';
      case AgentActivityState.alert:
        return 'ALERT';
    }
  }

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(16.0),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 24.0, sigmaY: 24.0),
        child: Container(
          padding: const EdgeInsets.all(16.0), // 8px grid (2 x 8px)
          decoration: BoxDecoration(
            color: const Color(0xFF050A0F).withOpacity(0.65),
            borderRadius: BorderRadius.circular(16.0),
            border: Border.all(
              color: const Color(0xFF00E5FF).withOpacity(0.3),
              width: 1.2,
            ),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF00E5FF).withOpacity(0.08),
                blurRadius: 24.0,
                spreadRadius: 1.0,
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              // Header
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(6),
                        decoration: BoxDecoration(
                          color: const Color(0xFF00E5FF).withOpacity(0.12),
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: const Icon(
                          Icons.hub_outlined,
                          color: Color(0xFF00E5FF),
                          size: 16,
                        ),
                      ),
                      const SizedBox(width: 8),
                      const Text(
                        'ACTIVE AGENTS',
                        style: TextStyle(
                          color: Color(0xFF00E5FF),
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 1.5,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: const Color(0xFF00FF88).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(4),
                      border: Border.all(
                        color: const Color(0xFF00FF88).withOpacity(0.4),
                        width: 0.8,
                      ),
                    ),
                    child: Text(
                      '${widget.agents.length} SYNCHRONIZED',
                      style: const TextStyle(
                        color: Color(0xFF00FF88),
                        fontSize: 9,
                        fontWeight: FontWeight.bold,
                        fontFamily: 'monospace',
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16.0), // 8px grid

              // List of Agents
              ...widget.agents.map((agent) {
                final statusColor = _getStatusColor(agent.state);
                final statusText = _getStatusText(agent.state);
                final isBusy = agent.state == AgentActivityState.working ||
                    agent.state == AgentActivityState.thinking;

                return Padding(
                  padding: const EdgeInsets.only(bottom: 8.0), // 8px grid
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      onTap: () => widget.onAgentTap?.call(agent),
                      borderRadius: BorderRadius.circular(10.0),
                      splashColor: statusColor.withOpacity(0.2),
                      highlightColor: statusColor.withOpacity(0.08),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12.0,
                          vertical: 10.0,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(0.03),
                          borderRadius: BorderRadius.circular(10.0),
                          border: Border.all(
                            color: statusColor.withOpacity(0.25),
                            width: 1.0,
                          ),
                        ),
                        child: Row(
                          children: [
                            // Pulsing Status Dot
                            AnimatedBuilder(
                              animation: _pulseController,
                              builder: (context, child) {
                                final pulseFactor = isBusy
                                    ? _pulseController.value
                                    : (_pulseController.value * 0.4);
                                return Container(
                                  width: 10,
                                  height: 10,
                                  decoration: BoxDecoration(
                                    color: statusColor,
                                    shape: BoxShape.circle,
                                    boxShadow: [
                                      BoxShadow(
                                        color: statusColor.withOpacity(0.5 + 0.5 * pulseFactor),
                                        blurRadius: 6.0 + 4.0 * pulseFactor,
                                        spreadRadius: 1.5 + 1.5 * pulseFactor,
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                            const SizedBox(width: 12.0),

                            // Agent Name & Role
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Text(
                                        agent.keyName,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.bold,
                                          fontFamily: 'monospace',
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      Text(
                                        agent.callsign,
                                        style: TextStyle(
                                          color: Colors.white.withOpacity(0.4),
                                          fontSize: 10,
                                          fontFamily: 'monospace',
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    agent.role,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: Colors.white.withOpacity(0.6),
                                      fontSize: 10,
                                      fontFamily: 'monospace',
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            // Latency Indicator
                            Text(
                              agent.latency,
                              style: TextStyle(
                                color: Colors.white.withOpacity(0.35),
                                fontSize: 9.5,
                                fontFamily: 'monospace',
                              ),
                            ),
                            const SizedBox(width: 8),

                            // Status Badge
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6.0,
                                vertical: 2.0,
                              ),
                              decoration: BoxDecoration(
                                color: statusColor.withOpacity(0.12),
                                borderRadius: BorderRadius.circular(4.0),
                                border: Border.all(
                                  color: statusColor.withOpacity(0.4),
                                  width: 0.8,
                                ),
                              ),
                              child: Text(
                                statusText,
                                style: TextStyle(
                                  color: statusColor,
                                  fontSize: 8.5,
                                  fontWeight: FontWeight.bold,
                                  letterSpacing: 0.8,
                                  fontFamily: 'monospace',
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              }),
            ],
          ),
        ),
      ),
    );
  }
}
