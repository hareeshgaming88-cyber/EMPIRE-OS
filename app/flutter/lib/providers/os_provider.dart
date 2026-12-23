// File: lib/providers/os_provider.dart

import 'package:flutter/foundation.dart';

class OSStatus {
  final bool quantumBusConnected;
  final bool shieldActive;
  final String activeNode;

  const OSStatus({
    this.quantumBusConnected = true,
    this.shieldActive = true,
    this.activeNode = "NODE-ALPHA-7",
  });

  OSStatus copyWith({
    bool? quantumBusConnected,
    bool? shieldActive,
    String? activeNode,
  }) {
    return OSStatus(
      quantumBusConnected: quantumBusConnected ?? this.quantumBusConnected,
      shieldActive: shieldActive ?? this.shieldActive,
      activeNode: activeNode ?? this.activeNode,
    );
  }
}

class OSProvider with ChangeNotifier {
  OSStatus _status = const OSStatus();

  OSStatus get status => _status;

  void toggleQuantumBus() {
    _status = _status.copyWith(
      quantumBusConnected: !_status.quantumBusConnected,
    );
    notifyListeners();
  }

  void toggleShields() {
    _status = _status.copyWith(
      shieldActive: !_status.shieldActive,
    );
    notifyListeners();
  }

  void setActiveNode(String node) {
    _status = _status.copyWith(activeNode: node);
    notifyListeners();
  }
}
