// File: lib/widgets/neural_matrix_visualizer.dart

import 'dart:math';
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../services/event_bus_client.dart';
import '../models/event_bus_models.dart';
import '../services/agent_manager.dart';
import '../agents/base_agent.dart';

/// Representation of a node in 3D neural space
class NeuralNode3D {
  final String key;
  final String label;
  final String callsign;
  final IconData icon;
  final Color baseColor;
  final double baseRadius;

  // Static 3D initial coordinates (spherical offset)
  final double orbitRadius;
  final double orbitSpeed;
  final double initialAngle;
  final double elevation; // Y-axis offset in 3D

  // Projected 2D runtime cache for hit testing & rendering
  double screenX = 0;
  double screenY = 0;
  double depth = 0;
  double scale = 1.0;
  double depthAlpha = 1.0;

  NeuralNode3D({
    required this.key,
    required this.label,
    required this.callsign,
    required this.icon,
    required this.baseColor,
    this.baseRadius = 18.0,
    required this.orbitRadius,
    required this.orbitSpeed,
    required this.initialAngle,
    this.elevation = 0.0,
  });
}

/// A stunning, 60 FPS 3D Holographic Neural Matrix Visualizer for Quantix Brain / Empire OS.
/// Renders a central glowing Quantix Core and 5 orbiting specialized Agent nodes
/// connected via glowing dynamic synaptic cables with animated data packet surges.
class NeuralMatrixVisualizer extends StatefulWidget {
  final double width;
  final double height;
  final bool isInteractive;
  final bool isFullScreen;
  final Function(String agentKey)? onAgentTap;
  final VoidCallback? onExpandTap;

  const NeuralMatrixVisualizer({
    super.key,
    this.width = double.infinity,
    this.height = 300.0,
    this.isInteractive = true,
    this.isFullScreen = false,
    this.onAgentTap,
    this.onExpandTap,
  });

  @override
  State<NeuralMatrixVisualizer> createState() => _NeuralMatrixVisualizerState();
}

class _NeuralMatrixVisualizerState extends State<NeuralMatrixVisualizer>
    with TickerProviderStateMixin {
  late AnimationController _orbitController;
  late AnimationController _pulseController;
  late AnimationController _packetController;

  // 3D Camera Angles
  double _yaw = 0.35; // Horizontal rotation
  double _pitch = 0.28; // Vertical tilt
  double _userDragYaw = 0.0;
  double _userDragPitch = 0.0;
  bool _isDragging = false;

  // Selected agent for highlight
  String? _hoveredAgentKey;

  // Agent Nodes Configuration in 3D
  late final List<NeuralNode3D> _nodes;

  @override
  void initState() {
    super.initState();

    // 1. Continuous Orbit Animation (Smooth 60 FPS)
    _orbitController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 24),
    )..repeat();

    // 2. Pulse Controller for Heartbeat & Glowing Rings
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1600),
    )..repeat(reverse: true);

    // 3. Fast Data Packet Flow Controller
    _packetController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1800),
    )..repeat();

    // Initialize 3D Node Topology
    _nodes = [
      NeuralNode3D(
        key: 'MCP',
        label: 'MCP MASTER',
        callsign: 'L1 // MASTER',
        icon: Icons.hub,
        baseColor: const Color(0xFF00E5FF), // Cyber Cyan
        orbitRadius: 130.0,
        orbitSpeed: 1.0,
        initialAngle: 0.0,
        elevation: 20.0,
      ),
      NeuralNode3D(
        key: 'Memory',
        label: 'HIVE MEMORY',
        callsign: 'L2 // HIVE',
        icon: Icons.memory,
        baseColor: const Color(0xFFBD00FF), // Neon Purple
        orbitRadius: 135.0,
        orbitSpeed: 0.85,
        initialAngle: (2 * pi / 5) * 1,
        elevation: -30.0,
      ),
      NeuralNode3D(
        key: 'Security',
        label: 'AEGIS SECURITY',
        callsign: 'L3 // SHIELD',
        icon: Icons.shield,
        baseColor: const Color(0xFF00FF88), // Quantum Green
        orbitRadius: 125.0,
        orbitSpeed: 1.15,
        initialAngle: (2 * pi / 5) * 2,
        elevation: 35.0,
      ),
      NeuralNode3D(
        key: 'Voice',
        label: 'SONIC ACOUSTIC',
        callsign: 'L4 // SONIC',
        icon: Icons.graphic_eq,
        baseColor: const Color(0xFFFF0055), // Cyber Pink
        orbitRadius: 140.0,
        orbitSpeed: 0.95,
        initialAngle: (2 * pi / 5) * 3,
        elevation: -20.0,
      ),
      NeuralNode3D(
        key: 'App Factory',
        label: 'FORGE ENGINE',
        callsign: 'L5 // FORGE',
        icon: Icons.code,
        baseColor: const Color(0xFFFF9D00), // Amber Gold
        orbitRadius: 130.0,
        orbitSpeed: 1.05,
        initialAngle: (2 * pi / 5) * 4,
        elevation: 15.0,
      ),
    ];
  }

  @override
  void dispose() {
    _orbitController.dispose();
    _pulseController.dispose();
    _packetController.dispose();
    super.dispose();
  }

  void _handlePanUpdate(DragUpdateDetails details) {
    if (!widget.isInteractive) return;
    setState(() {
      _isDragging = true;
      _userDragYaw += details.delta.dx * 0.012;
      _userDragPitch = (_userDragPitch - details.delta.dy * 0.012).clamp(-1.1, 1.1);
    });
  }

  void _handlePanEnd(DragEndDetails details) {
    if (!widget.isInteractive) return;
    setState(() {
      _isDragging = false;
    });
  }

  void _resetCamera() {
    setState(() {
      _userDragYaw = 0.0;
      _userDragPitch = 0.0;
    });
  }

  void _handleTapUp(TapUpDetails details, Size size) {
    final localPos = details.localPosition;
    // Check if any agent node was tapped
    for (final node in _nodes) {
      final dx = localPos.dx - node.screenX;
      final dy = localPos.dy - node.screenY;
      final hitRadius = node.baseRadius * node.scale * 1.5;
      if (dx * dx + dy * dy <= hitRadius * hitRadius) {
        if (widget.onAgentTap != null) {
          widget.onAgentTap!(node.key);
        }
        return;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final eventBus = EventBusClient();
    final agentManager = AgentManager();

    return ListenableBuilder(
      listenable: Listenable.merge([eventBus, agentManager]),
      builder: (context, _) {
        final agentStates = eventBus.agentStates;

        return ClipRRect(
          borderRadius: BorderRadius.circular(widget.isFullScreen ? 0 : 20),
          child: Container(
            width: widget.width,
            height: widget.height,
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment.center,
                radius: 1.1,
                colors: [
                  const Color(0xFF0D1B2A).withOpacity(0.9),
                  const Color(0xFF050A0F).withOpacity(0.98),
                  const Color(0xFF03070A),
                ],
              ),
              border: Border.all(
                color: const Color(0xFF00E5FF).withOpacity(widget.isFullScreen ? 0.3 : 0.25),
                width: 1.2,
              ),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF00E5FF).withOpacity(0.08),
                  blurRadius: 25,
                  spreadRadius: 2,
                ),
              ],
            ),
            child: Stack(
              children: [
                // 1. Interactive 3D Canvas
                GestureDetector(
                  onPanUpdate: _handlePanUpdate,
                  onPanEnd: _handlePanEnd,
                  onTapUp: (details) => _handleTapUp(details, Size(widget.width, widget.height)),
                  child: AnimatedBuilder(
                    animation: Listenable.merge([
                      _orbitController,
                      _pulseController,
                      _packetController,
                    ]),
                    builder: (context, child) {
                      final currentYaw = _yaw + (_isDragging ? 0 : _orbitController.value * 2 * pi * 0.4) + _userDragYaw;
                      final currentPitch = _pitch + _userDragPitch;

                      return CustomPaint(
                        size: Size.infinite,
                        painter: _NeuralMatrixPainter(
                          nodes: _nodes,
                          orbitProgress: _orbitController.value,
                          pulseProgress: _pulseController.value,
                          packetProgress: _packetController.value,
                          yaw: currentYaw,
                          pitch: currentPitch,
                          agentStates: agentStates,
                          hoveredAgentKey: _hoveredAgentKey,
                        ),
                      );
                    },
                  ),
                ),

                // 2. Cyberpunk HUD Overlay (Top-Left status info)
                Positioned(
                  top: 14,
                  left: 16,
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: const Color(0xFF00E5FF).withOpacity(0.12),
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(
                            color: const Color(0xFF00E5FF).withOpacity(0.4),
                            width: 1,
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              width: 6,
                              height: 6,
                              decoration: const BoxDecoration(
                                color: Color(0xFF00E5FF),
                                shape: BoxShape.circle,
                              ),
                            ),
                            const SizedBox(width: 6),
                            const Text(
                              '3D NEURAL MESH // L1-L5 SYNAPSE',
                              style: TextStyle(
                                color: Color(0xFF00E5FF),
                                fontSize: 9.5,
                                fontWeight: FontWeight.bold,
                                letterSpacing: 1.2,
                                fontFamily: 'monospace',
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        _isDragging ? 'ROTATING MATRIX' : 'SYNAPSE AUTONOMOUS',
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.4),
                          fontSize: 9,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                ),

                // 3. Top-Right Action Controls (Reset Angle & Fullscreen Toggle)
                Positioned(
                  top: 10,
                  right: 12,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (_userDragYaw != 0 || _userDragPitch != 0)
                        InkWell(
                          onTap: _resetCamera,
                          borderRadius: BorderRadius.circular(4),
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                            margin: const EdgeInsets.only(right: 6),
                            decoration: BoxDecoration(
                              color: Colors.white10,
                              borderRadius: BorderRadius.circular(4),
                              border: Border.all(color: Colors.white24, width: 0.8),
                            ),
                            child: const Text(
                              'RESET CAM',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 8.5,
                                fontWeight: FontWeight.bold,
                                fontFamily: 'monospace',
                              ),
                            ),
                          ),
                        ),
                      if (widget.onExpandTap != null)
                        InkWell(
                          onTap: widget.onExpandTap,
                          borderRadius: BorderRadius.circular(6),
                          child: Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: const Color(0xFF00E5FF).withOpacity(0.12),
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(
                                color: const Color(0xFF00E5FF).withOpacity(0.4),
                                width: 1,
                              ),
                            ),
                            child: Icon(
                              widget.isFullScreen ? Icons.fullscreen_exit : Icons.fullscreen,
                              color: const Color(0xFF00E5FF),
                              size: 16,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),

                // 4. Bottom Tactical Helper Banner
                Positioned(
                  bottom: 10,
                  left: 16,
                  right: 16,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'DRAG TO ROTATE 3D MESH // TAP NODE TO COMMAND',
                        style: TextStyle(
                          color: Colors.white.withOpacity(0.35),
                          fontSize: 8.5,
                          letterSpacing: 1.0,
                          fontFamily: 'monospace',
                        ),
                      ),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          _buildLegendDot(const Color(0xFF00FF88), 'IDLE'),
                          const SizedBox(width: 8),
                          _buildLegendDot(const Color(0xFFFF9D00), 'THINKING'),
                          const SizedBox(width: 8),
                          _buildLegendDot(const Color(0xFF00E5FF), 'WORKING'),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildLegendDot(Color color, String text) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 5,
          height: 5,
          decoration: BoxDecoration(
            color: color,
            shape: BoxShape.circle,
            boxShadow: [
              BoxShadow(
                color: color.withOpacity(0.6),
                blurRadius: 4,
              ),
            ],
          ),
        ),
        const SizedBox(width: 4),
        Text(
          text,
          style: TextStyle(
            color: Colors.white.withOpacity(0.4),
            fontSize: 7.5,
            fontFamily: 'monospace',
          ),
        ),
      ],
    );
  }
}

/// High-Performance 3D Matrix Painter
/// Projecting 3D Euler Coordinates into 2D Viewport with Depth Sorting & Dynamic Pulses
class _NeuralMatrixPainter extends CustomPainter {
  final List<NeuralNode3D> nodes;
  final double orbitProgress;
  final double pulseProgress;
  final double packetProgress;
  final double yaw;
  final double pitch;
  final Map<String, EventBusAgentState> agentStates;
  final String? hoveredAgentKey;

  _NeuralMatrixPainter({
    required this.nodes,
    required this.orbitProgress,
    required this.pulseProgress,
    required this.packetProgress,
    required this.yaw,
    required this.pitch,
    required this.agentStates,
    this.hoveredAgentKey,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final centerX = size.width / 2;
    final centerY = size.height / 2;
    final fov = size.width * 1.15;
    final cameraDistance = 380.0;

    // Background Matrix Grid Lines (Futuristic Cyber Floor)
    _drawCyberLattice(canvas, size, centerX, centerY);

    // 1. Calculate and Project Central Quantix Node
    const coreX = 0.0;
    const coreY = 0.0;
    const coreZ = 0.0;
    final coreProj = _project3D(coreX, coreY, coreZ, yaw, pitch, centerX, centerY, fov, cameraDistance);

    // 2. Project all Agent Nodes
    for (final node in nodes) {
      final angle = node.initialAngle + (orbitProgress * 2 * pi * node.orbitSpeed);
      final rawX = cos(angle) * node.orbitRadius;
      final rawZ = sin(angle) * node.orbitRadius;
      final rawY = node.elevation + sin(angle * 2 + pulseProgress * pi) * 12.0;

      final proj = _project3D(rawX, rawY, rawZ, yaw, pitch, centerX, centerY, fov, cameraDistance);
      node.screenX = proj.x;
      node.screenY = proj.y;
      node.depth = proj.z;
      node.scale = proj.scale;
      node.depthAlpha = proj.alpha;
    }

    // 3. Prepare Depth-Sorted Render Order (Z-Buffer Sorting)
    // Draw elements with smaller Z (further back) first, and larger Z (closer) last.
    final renderItems = <_RenderElement>[];

    // Add Central Core element
    renderItems.add(_RenderElement(
      depth: coreProj.z,
      type: _ElementType.core,
      x: coreProj.x,
      y: coreProj.y,
      scale: coreProj.scale,
      alpha: 1.0,
    ));

    // Add Synapse Lines from Central Core to each Agent Node
    for (final node in nodes) {
      final state = agentStates[node.key] ?? EventBusAgentState.idle;
      final avgDepth = (coreProj.z + node.depth) / 2.0;

      renderItems.add(_RenderElement(
        depth: avgDepth,
        type: _ElementType.synapseLink,
        x: coreProj.x,
        y: coreProj.y,
        targetX: node.screenX,
        targetY: node.screenY,
        scale: node.scale,
        alpha: (coreProj.alpha + node.depthAlpha) / 2.0,
        node: node,
        state: state,
      ));
    }

    // Add Mesh Cross-Cables between adjacent Agent nodes
    for (int i = 0; i < nodes.length; i++) {
      final nodeA = nodes[i];
      final nodeB = nodes[(i + 1) % nodes.length];
      final avgDepth = (nodeA.depth + nodeB.depth) / 2.0;

      renderItems.add(_RenderElement(
        depth: avgDepth - 5.0, // Slight back bias
        type: _ElementType.crossMesh,
        x: nodeA.screenX,
        y: nodeA.screenY,
        targetX: nodeB.screenX,
        targetY: nodeB.screenY,
        alpha: (nodeA.depthAlpha + nodeB.depthAlpha) / 2.5,
        scale: (nodeA.scale + nodeB.scale) / 2.0,
      ));
    }

    // Add Agent Node bodies
    for (final node in nodes) {
      final state = agentStates[node.key] ?? EventBusAgentState.idle;
      renderItems.add(_RenderElement(
        depth: node.depth,
        type: _ElementType.agentNode,
        x: node.screenX,
        y: node.screenY,
        scale: node.scale,
        alpha: node.depthAlpha,
        node: node,
        state: state,
      ));
    }

    // Sort by depth ascending
    renderItems.sort((a, b) => a.depth.compareTo(b.depth));

    // 4. Render all items in depth order
    for (final item in renderItems) {
      switch (item.type) {
        case _ElementType.synapseLink:
          _drawSynapseCable(canvas, item);
          break;
        case _ElementType.crossMesh:
          _drawCrossMeshLine(canvas, item);
          break;
        case _ElementType.core:
          _drawCentralQuantixCore(canvas, item.x, item.y, item.scale);
          break;
        case _ElementType.agentNode:
          _drawAgentNode(canvas, item);
          break;
      }
    }
  }

  // ==========================================
  // 3D PROJECTION MATH
  // ==========================================
  _ProjectionResult _project3D(
    double x,
    double y,
    double z,
    double yaw,
    double pitch,
    double centerX,
    double centerY,
    double fov,
    double cameraDistance,
  ) {
    // 1. Yaw Rotation (around Y axis)
    final cosY = cos(yaw);
    final sinY = sin(yaw);
    final x1 = x * cosY + z * sinY;
    final z1 = -x * sinY + z * cosY;

    // 2. Pitch Rotation (around X axis)
    final cosP = cos(pitch);
    final sinP = sin(pitch);
    final y2 = y * cosP - z1 * sinP;
    final z2 = y * sinP + z1 * cosP;

    // 3. Perspective Projection
    final depth = z2 + cameraDistance;
    final effectiveDepth = depth < 10.0 ? 10.0 : depth;
    final scale = (fov / effectiveDepth).clamp(0.4, 2.2);

    final screenX = centerX + x1 * scale;
    final screenY = centerY + y2 * scale;

    // Atmospheric depth fading (Z attenuation)
    final depthAlpha = ((z2 + 180.0) / 360.0).clamp(0.28, 1.0);

    return _ProjectionResult(
      x: screenX,
      y: screenY,
      z: z2,
      scale: scale,
      alpha: depthAlpha,
    );
  }

  // ==========================================
  // DRAW: CENTRAL QUANTIX CORE
  // ==========================================
  void _drawCentralQuantixCore(Canvas canvas, double cx, double cy, double scale) {
    final coreRadius = (28.0 * scale).clamp(16.0, 50.0);
    final pulseScale = 1.0 + 0.12 * sin(pulseProgress * pi * 2);

    // Outer Glow Halo
    final outerHaloPaint = Paint()
      ..shader = ui.Gradient.radial(
        Offset(cx, cy),
        coreRadius * 2.6 * pulseScale,
        [
          const Color(0xFF00E5FF).withOpacity(0.35),
          const Color(0xFFBD00FF).withOpacity(0.12),
          Colors.transparent,
        ],
      );
    canvas.drawCircle(Offset(cx, cy), coreRadius * 2.6 * pulseScale, outerHaloPaint);

    // Middle Concentric Ring with dashed ticks
    final ringPaint = Paint()
      ..color = const Color(0xFF00E5FF).withOpacity(0.6)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4 * scale;
    canvas.drawCircle(Offset(cx, cy), coreRadius * 1.5 * pulseScale, ringPaint);

    // Orbiting Core Particles
    for (int i = 0; i < 4; i++) {
      final particleAngle = orbitProgress * 2 * pi * 1.5 + (i * pi / 2);
      final px = cx + cos(particleAngle) * coreRadius * 1.5 * pulseScale;
      final py = cy + sin(particleAngle) * coreRadius * 1.5 * pulseScale;

      final pPaint = Paint()
        ..color = const Color(0xFF00E5FF)
        ..style = PaintingStyle.fill;
      canvas.drawCircle(Offset(px, py), 2.5 * scale, pPaint);
    }

    // Inner Glowing Core Sphere
    final innerSpherePaint = Paint()
      ..shader = ui.Gradient.radial(
        Offset(cx - coreRadius * 0.3, cy - coreRadius * 0.3),
        coreRadius,
        [
          const Color(0xFFFFFFFF),
          const Color(0xFF00E5FF),
          const Color(0xFFBD00FF),
          const Color(0xFF050A0F),
        ],
        [0.0, 0.35, 0.75, 1.0],
      );
    canvas.drawCircle(Offset(cx, cy), coreRadius, innerSpherePaint);

    // Central Core Label Badge
    final textSpan = TextSpan(
      text: 'QUANTIX',
      style: TextStyle(
        color: Colors.white,
        fontSize: (8.0 * scale).clamp(6.0, 11.0),
        fontWeight: FontWeight.bold,
        letterSpacing: 1.0,
        fontFamily: 'monospace',
      ),
    );
    final textPainter = TextPainter(
      text: textSpan,
      textDirection: TextDirection.ltr,
    )..layout();
    textPainter.paint(
      canvas,
      Offset(cx - textPainter.width / 2, cy - textPainter.height / 2),
    );
  }

  // ==========================================
  // DRAW: AGENT NODE
  // ==========================================
  void _drawAgentNode(Canvas canvas, _RenderElement item) {
    final node = item.node!;
    final state = item.state;
    final scale = item.scale;
    final alpha = item.alpha;
    final cx = item.x;
    final cy = item.y;

    final isWorking = state == EventBusAgentState.working;
    final isThinking = state == EventBusAgentState.thinking;

    // Node dynamic color based on state
    Color activeColor = node.baseColor;
    if (isWorking) {
      activeColor = const Color(0xFF00E5FF); // Bright Cyan
    } else if (isThinking) {
      activeColor = const Color(0xFFFF9D00); // Amber Shimmer
    }

    final radius = (node.baseRadius * scale).clamp(10.0, 36.0);
    final pulseExtra = (isWorking ? 1.35 : (isThinking ? 1.15 : 1.0));

    // 1. External Pulse Ring (Dynamic when working)
    if (isWorking || isThinking) {
      final ringRadius = radius * (1.4 + 0.35 * pulseProgress) * pulseExtra;
      final wavePaint = Paint()
        ..color = activeColor.withOpacity(((1.0 - pulseProgress) * 0.7 * alpha).clamp(0.0, 1.0))
        ..style = PaintingStyle.stroke
        ..strokeWidth = (isWorking ? 2.5 : 1.5) * scale;
      canvas.drawCircle(Offset(cx, cy), ringRadius, wavePaint);
    }

    // 2. Node Radial Glow
    final glowPaint = Paint()
      ..shader = ui.Gradient.radial(
        Offset(cx, cy),
        radius * 2.2 * pulseExtra,
        [
          activeColor.withOpacity((isWorking ? 0.65 : 0.35) * alpha),
          activeColor.withOpacity((isWorking ? 0.25 : 0.08) * alpha),
          Colors.transparent,
        ],
      );
    canvas.drawCircle(Offset(cx, cy), radius * 2.2 * pulseExtra, glowPaint);

    // 3. Solid Node Body
    final bodyPaint = Paint()
      ..shader = ui.Gradient.radial(
        Offset(cx - radius * 0.25, cy - radius * 0.25),
        radius,
        [
          Colors.white,
          activeColor,
          const Color(0xFF050A0F),
        ],
        [0.0, 0.45, 1.0],
      );
    canvas.drawCircle(Offset(cx, cy), radius, bodyPaint);

    // 4. Node Border Rim
    final borderPaint = Paint()
      ..color = activeColor.withOpacity(alpha)
      ..style = PaintingStyle.stroke
      ..strokeWidth = (isWorking ? 2.2 : 1.2) * scale;
    canvas.drawCircle(Offset(cx, cy), radius, borderPaint);

    // 5. Center Icon Letter / Glyph
    final initialLetter = node.key.isNotEmpty ? node.key[0] : 'A';
    final textSpan = TextSpan(
      text: initialLetter,
      style: TextStyle(
        color: Colors.white,
        fontSize: (10.0 * scale).clamp(7.0, 15.0),
        fontWeight: FontWeight.bold,
        fontFamily: 'monospace',
      ),
    );
    final textPainter = TextPainter(
      text: textSpan,
      textDirection: TextDirection.ltr,
    )..layout();
    textPainter.paint(
      canvas,
      Offset(cx - textPainter.width / 2, cy - textPainter.height / 2),
    );

    // 6. Label & Callsign Chip underneath
    final labelSpan = TextSpan(
      children: [
        TextSpan(
          text: '${node.callsign}\n',
          style: TextStyle(
            color: activeColor.withOpacity(alpha),
            fontSize: (7.0 * scale).clamp(5.5, 9.5),
            fontWeight: FontWeight.bold,
            letterSpacing: 0.8,
            fontFamily: 'monospace',
          ),
        ),
        TextSpan(
          text: state.label,
          style: TextStyle(
            color: isWorking
                ? const Color(0xFF00E5FF).withOpacity(alpha)
                : (isThinking ? const Color(0xFFFF9D00).withOpacity(alpha) : Colors.white38),
            fontSize: (6.5 * scale).clamp(5.0, 8.5),
            fontWeight: FontWeight.bold,
            fontFamily: 'monospace',
          ),
        ),
      ],
    );
    final labelPainter = TextPainter(
      text: labelSpan,
      textAlign: TextAlign.center,
      textDirection: TextDirection.ltr,
    )..layout();

    labelPainter.paint(
      canvas,
      Offset(cx - labelPainter.width / 2, cy + radius + 4 * scale),
    );
  }

  // ==========================================
  // DRAW: SYNAPSE CABLE & HIGH-SPEED DATA PACKETS
  // ==========================================
  void _drawSynapseCable(Canvas canvas, _RenderElement item) {
    final x1 = item.x;
    final y1 = item.y;
    final x2 = item.targetX!;
    final y2 = item.targetY!;
    final node = item.node!;
    final state = item.state;
    final alpha = item.alpha;
    final scale = item.scale;

    final isWorking = state == EventBusAgentState.working;
    final isThinking = state == EventBusAgentState.thinking;

    Color lineColor = node.baseColor;
    if (isWorking) {
      lineColor = const Color(0xFF00E5FF);
    } else if (isThinking) {
      lineColor = const Color(0xFFFF9D00);
    }

    // 1. Base Cable Line
    final cablePaint = Paint()
      ..color = lineColor.withOpacity((isWorking ? 0.65 : 0.22) * alpha)
      ..style = PaintingStyle.stroke
      ..strokeWidth = (isWorking ? 2.4 : 1.0) * scale;
    canvas.drawLine(Offset(x1, y1), Offset(x2, y2), cablePaint);

    // 2. High-speed Animated Photonic Data Packets
    final packetCount = isWorking ? 4 : (isThinking ? 2 : 1);
    final speedMultiplier = isWorking ? 2.2 : (isThinking ? 1.5 : 1.0);

    for (int i = 0; i < packetCount; i++) {
      // Stagger packet phases along the line
      final offset = (packetProgress * speedMultiplier + (i / packetCount)) % 1.0;

      // Bidirectional flow: some move Core -> Agent, some Agent -> Core
      final t = (isWorking && i % 2 == 1) ? (1.0 - offset) : offset;

      final px = x1 + (x2 - x1) * t;
      final py = y1 + (y2 - y1) * t;

      // Packet Glow
      final packetGlow = Paint()
        ..color = (isWorking ? Colors.white : lineColor).withOpacity((0.8 * alpha).clamp(0.0, 1.0))
        ..style = PaintingStyle.fill;
      canvas.drawCircle(Offset(px, py), (isWorking ? 3.5 : 2.0) * scale, packetGlow);

      if (isWorking) {
        // Photonic tail line
        final tailLength = 0.08;
        final tx = x1 + (x2 - x1) * (t - (t > 0.5 ? tailLength : -tailLength));
        final ty = y1 + (y2 - y1) * (t - (t > 0.5 ? tailLength : -tailLength));
        final tailPaint = Paint()
          ..color = lineColor.withOpacity(0.4 * alpha)
          ..strokeWidth = 2.0 * scale;
        canvas.drawLine(Offset(px, py), Offset(tx, ty), tailPaint);
      }
    }
  }

  // ==========================================
  // DRAW: CROSS MESH INTER-AGENT CONNECTORS
  // ==========================================
  void _drawCrossMeshLine(Canvas canvas, _RenderElement item) {
    final paint = Paint()
      ..color = const Color(0xFF00E5FF).withOpacity(0.08 * item.alpha)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.8 * item.scale;
    canvas.drawLine(Offset(item.x, item.y), Offset(item.targetX!, item.targetY!), paint);
  }

  // ==========================================
  // DRAW: CYBER LATTICE BACKGROUND
  // ==========================================
  void _drawCyberLattice(Canvas canvas, Size size, double cx, double cy) {
    final gridPaint = Paint()
      ..color = const Color(0xFF00E5FF).withOpacity(0.04)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 0.8;

    // Draw concentric orbital reference circles
    for (int r = 70; r <= 160; r += 45) {
      canvas.drawCircle(Offset(cx, cy), r.toDouble(), gridPaint);
    }
  }

  @override
  bool shouldRepaint(covariant _NeuralMatrixPainter oldDelegate) {
    return true; // 60 FPS smooth repaint driven by animation controllers
  }
}

/// Helper struct for 3D Projection Calculation
class _ProjectionResult {
  final double x;
  final double y;
  final double z;
  final double scale;
  final double alpha;

  _ProjectionResult({
    required this.x,
    required this.y,
    required this.z,
    required this.scale,
    required this.alpha,
  });
}

/// Element type enumeration for depth-sorting
enum _ElementType {
  core,
  agentNode,
  synapseLink,
  crossMesh,
}

/// Depth-sorted rendering element
class _RenderElement {
  final double depth;
  final _ElementType type;
  final double x;
  final double y;
  final double? targetX;
  final double? targetY;
  final double scale;
  final double alpha;
  final NeuralNode3D? node;
  final EventBusAgentState state;

  _RenderElement({
    required this.depth,
    required this.type,
    required this.x,
    required this.y,
    this.targetX,
    this.targetY,
    required this.scale,
    required this.alpha,
    this.node,
    this.state = EventBusAgentState.idle,
  });
}
