// File: lib/modules/security_networking/wifi_auditor_module.dart
import 'package:flutter/material.dart';
import '../../core/theme/cyberpunk_theme.dart';
import '../../ui/widgets/cyber_widgets.dart';

class WifiAccessPoint {
  final String ssid;
  final String bssid;
  final int signalDbm;
  final int channel;
  final String encryption;
  final bool isRogue;

  const WifiAccessPoint({
    required this.ssid,
    required this.bssid,
    required this.signalDbm,
    required this.channel,
    required this.encryption,
    this.isRogue = false,
  });
}

class WifiAuditorModule extends StatefulWidget {
  final bool isHud;

  const WifiAuditorModule({Key? key, this.isHud = true}) : super(key: key);

  @override
  State<WifiAuditorModule> createState() => _WifiAuditorModuleState();
}

class _WifiAuditorModuleState extends State<WifiAuditorModule> {
  bool _isMonitoring = true;

  final List<WifiAccessPoint> _networks = const [
    WifiAccessPoint(
      ssid: "QUANTIX-GATEWAY-5G",
      bssid: "74:83:C2:AA:19:01",
      signalDbm: -38,
      channel: 36,
      encryption: "WPA3-Enterprise (Kyber-768)",
    ),
    WifiAccessPoint(
      ssid: "EMPIRE-SEC-ENCLAVE",
      bssid: "74:83:C2:AA:19:02",
      signalDbm: -44,
      channel: 44,
      encryption: "WPA3-SAE",
    ),
    WifiAccessPoint(
      ssid: "ORBITAL-STATION-MESH",
      bssid: "A2:33:91:BB:04:F7",
      signalDbm: -62,
      channel: 149,
      encryption: "WPA2-PSK (AES)",
    ),
    WifiAccessPoint(
      ssid: "FREE-PUBLIC-AIRPORT-FAKE",
      bssid: "E0:D5:5E:77:88:99",
      signalDbm: -52,
      channel: 6,
      encryption: "OPEN (ROGUE EVIL TWIN)",
      isRogue: true,
    ),
    WifiAccessPoint(
      ssid: "DEFENSE-LINK-BACKHAUL",
      bssid: "BC:24:11:09:66:31",
      signalDbm: -71,
      channel: 161,
      encryption: "WPA3-Enterprise",
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final isHud = widget.isHud;
    final primaryColor = isHud ? CyberpunkTheme.neonCyan : CyberpunkTheme.normalPrimary;
    final cardBg = isHud ? CyberpunkTheme.panelBg : CyberpunkTheme.normalCard;
    final borderColor = isHud ? CyberpunkTheme.neonCyan.withOpacity(0.3) : CyberpunkTheme.normalBorder;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: primaryColor.withOpacity(0.15),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: primaryColor.withOpacity(0.6)),
                    ),
                    child: Icon(Icons.wifi_tethering, color: primaryColor, size: 20),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        "WI-FI AUDITOR // 802.11 NETSEC SCANNER",
                        style: TextStyle(
                          color: primaryColor,
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                          letterSpacing: 1.2,
                        ),
                      ),
                      Text(
                        "Promiscuous Packet Inspection & Rogue Evil-Twin Defense",
                        style: TextStyle(
                          color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                          fontSize: 11,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              CyberButton(
                label: _isMonitoring ? "MONITORING ACTIVE" : "START SCAN",
                color: _isMonitoring ? CyberpunkTheme.neonGreen : primaryColor,
                icon: Icons.radar,
                isSmall: true,
                onPressed: () => setState(() => _isMonitoring = !_isMonitoring),
              ),
            ],
          ),

          const SizedBox(height: 16),

          // Scan list
          Expanded(
            child: ListView.builder(
              itemCount: _networks.length,
              itemBuilder: (context, idx) {
                final net = _networks[idx];
                final isRogue = net.isRogue;
                final badgeColor = isRogue ? CyberpunkTheme.neonPink : CyberpunkTheme.neonGreen;

                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isRogue
                        ? CyberpunkTheme.neonPink.withOpacity(0.08)
                        : (isHud ? Colors.black.withOpacity(0.3) : CyberpunkTheme.normalBg),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: isRogue ? CyberpunkTheme.neonPink : borderColor.withOpacity(0.4),
                      width: isRogue ? 1.5 : 1.0,
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        isRogue ? Icons.warning_amber : Icons.wifi,
                        color: badgeColor,
                        size: 20,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Text(
                                  net.ssid,
                                  style: TextStyle(
                                    color: isRogue ? CyberpunkTheme.neonPink : Colors.white,
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                    fontFamily: 'monospace',
                                  ),
                                ),
                                const SizedBox(width: 8),
                                CyberBadge(
                                  label: isRogue ? "ROGUE AP DETECTED" : "AUTHORIZED",
                                  color: badgeColor,
                                ),
                              ],
                            ),
                            const SizedBox(height: 2),
                            Text(
                              "BSSID: ${net.bssid} • CH ${net.channel} • ${net.encryption}",
                              style: TextStyle(
                                color: isHud ? Colors.white60 : CyberpunkTheme.normalTextSub,
                                fontSize: 10.5,
                                fontFamily: 'monospace',
                              ),
                            ),
                          ],
                        ),
                      ),
                      Text(
                        "${net.signalDbm} dBm",
                        style: TextStyle(
                          color: badgeColor,
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          fontFamily: 'monospace',
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
