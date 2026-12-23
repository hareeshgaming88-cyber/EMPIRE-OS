/**
 * Master Quantix Blueprint - Power Module: System Power & Thermal Monitor
 * Handles battery telemetry, power-saving profiles, and hardware throttle states.
 */
export interface PowerState {
  batteryLevelPercent: number;
  isCharging: boolean;
  powerProfile: "PERFORMANCE" | "BALANCED" | "ECO_STEALTH";
  thermalStateCelsius: number;
}

export class SystemPowerMonitor {
  private static instance: SystemPowerMonitor;
  private currentState: PowerState = {
    batteryLevelPercent: 94,
    isCharging: true,
    powerProfile: "PERFORMANCE",
    thermalStateCelsius: 38.5,
  };

  public static getInstance(): SystemPowerMonitor {
    if (!SystemPowerMonitor.instance) {
      SystemPowerMonitor.instance = new SystemPowerMonitor();
    }
    return SystemPowerMonitor.instance;
  }

  public getPowerTelemetry(): PowerState {
    return this.currentState;
  }

  public setPowerProfile(profile: "PERFORMANCE" | "BALANCED" | "ECO_STEALTH"): PowerState {
    this.currentState.powerProfile = profile;
    return this.currentState;
  }
}

export const systemPowerMonitor = SystemPowerMonitor.getInstance();
