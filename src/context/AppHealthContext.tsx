// File: src/context/AppHealthContext.tsx
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  INITIAL_TAB_REGISTRY,
  TabHealthEntry,
  AppHealthSnapshot,
  ClientHealthReport,
  computeOverallSummary,
} from "../state/appHealthRegistry";

interface AppHealthContextValue {
  tabs: TabHealthEntry[];
  activeTabKey: string;
  snapshot: AppHealthSnapshot;
  isRefreshing: boolean;
  lastSyncedAt: string | null;
  setNavigationState: (state: {
    activeWorkspace: string;
    gameBrainTab: "game" | "brain";
    hubOpen: boolean;
    hubSection: string;
    hubAdvancedModule: string | null;
  }) => void;
  reportTabCrash: (tabKey: string, message: string, stack?: string) => void;
  clearTabCrash: (tabKey: string) => void;
  reportTabError: (tabKey: string, message: string) => void;
  recordTabAction: (tabKey: string, summary: string) => void;
  refreshBackendHealth: () => Promise<AppHealthSnapshot | null>;
  getClientReport: () => ClientHealthReport;
  getSnapshot: () => AppHealthSnapshot;
}

const AppHealthContext = createContext<AppHealthContextValue | null>(null);

// Bridge for class-based ErrorBoundary components outside hooks
let globalCrashReporter: ((tabKey: string, message: string, stack?: string) => void) | null = null;
let globalCrashClearer: ((tabKey: string) => void) | null = null;

export function notifyGlobalTabCrash(tabKey: string, message: string, stack?: string) {
  globalCrashReporter?.(tabKey, message, stack);
}

export function notifyGlobalTabRecovery(tabKey: string) {
  globalCrashClearer?.(tabKey);
}

function resolveActiveTabKey(
  activeWorkspace: string,
  gameBrainTab: "game" | "brain",
  hubOpen: boolean,
  hubSection: string,
  hubAdvancedModule: string | null
): string {
  if (hubOpen) {
    if (hubSection === "more" && hubAdvancedModule) return hubAdvancedModule;
    return hubSection;
  }
  if (activeWorkspace === "game_brain") {
    return gameBrainTab === "brain" ? "second_brain" : "game_engine";
  }
  return activeWorkspace || "ai_assistant";
}

export const AppHealthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [backendTabs, setBackendTabs] = useState<TabHealthEntry[]>(INITIAL_TAB_REGISTRY);
  const [environment, setEnvironment] = useState<AppHealthSnapshot["environment"]>(undefined);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [navState, setNavState] = useState<{
    activeWorkspace: string;
    gameBrainTab: "game" | "brain";
    hubOpen: boolean;
    hubSection: string;
    hubAdvancedModule: string | null;
  }>({
    activeWorkspace: "ai_assistant",
    gameBrainTab: "game",
    hubOpen: false,
    hubSection: "guardian",
    hubAdvancedModule: null,
  });

  const [crashedTabs, setCrashedTabs] = useState<Record<string, { message: string; at: string }>>({});
  const [recentErrors, setRecentErrors] = useState<Array<{ tabKey: string; message: string; at: string }>>([]);
  const [tabActions, setTabActions] = useState<Record<string, string>>({});
  const [visitedAt, setVisitedAt] = useState<Record<string, string>>({
    ai_assistant: new Date().toISOString(),
  });

  const activeTabKey = useMemo(
    () =>
      resolveActiveTabKey(
        navState.activeWorkspace,
        navState.gameBrainTab,
        navState.hubOpen,
        navState.hubSection,
        navState.hubAdvancedModule
      ),
    [navState]
  );

  const setNavigationState = useCallback(
    (next: {
      activeWorkspace: string;
      gameBrainTab: "game" | "brain";
      hubOpen: boolean;
      hubSection: string;
      hubAdvancedModule: string | null;
    }) => {
      setNavState((prev) => {
        if (
          prev.activeWorkspace === next.activeWorkspace &&
          prev.gameBrainTab === next.gameBrainTab &&
          prev.hubOpen === next.hubOpen &&
          prev.hubSection === next.hubSection &&
          prev.hubAdvancedModule === next.hubAdvancedModule
        ) {
          return prev;
        }
        return next;
      });
      const resolved = resolveActiveTabKey(
        next.activeWorkspace,
        next.gameBrainTab,
        next.hubOpen,
        next.hubSection,
        next.hubAdvancedModule
      );
      setVisitedAt((prev) => ({ ...prev, [resolved]: new Date().toISOString() }));
    },
    []
  );

  const pushCrashReportToServer = useCallback(
    (tabKey: string, status: "crashed" | "recovered" | "error", message?: string) => {
      fetch("/api/system/tab-health/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tabKey,
          status,
          message: message || "",
          activeTabKey,
        }),
      }).catch(() => {});
    },
    [activeTabKey]
  );

  const reportTabCrash = useCallback(
    (tabKey: string, message: string, _stack?: string) => {
      const normalized = (tabKey || "unknown").toLowerCase().trim();
      const at = new Date().toISOString();
      setCrashedTabs((prev) => ({
        ...prev,
        [normalized]: { message: message.slice(0, 400), at },
      }));
      setRecentErrors((prev) => [
        { tabKey: normalized, message: message.slice(0, 400), at },
        ...prev.slice(0, 9),
      ]);
      pushCrashReportToServer(normalized, "crashed", message.slice(0, 400));
    },
    [pushCrashReportToServer]
  );

  const clearTabCrash = useCallback(
    (tabKey: string) => {
      const normalized = (tabKey || "unknown").toLowerCase().trim();
      setCrashedTabs((prev) => {
        if (!prev[normalized]) return prev;
        const next = { ...prev };
        delete next[normalized];
        return next;
      });
      pushCrashReportToServer(normalized, "recovered");
    },
    [pushCrashReportToServer]
  );

  const reportTabError = useCallback(
    (tabKey: string, message: string) => {
      const normalized = (tabKey || "unknown").toLowerCase().trim();
      const at = new Date().toISOString();
      setRecentErrors((prev) => [
        { tabKey: normalized, message: message.slice(0, 400), at },
        ...prev.slice(0, 9),
      ]);
      pushCrashReportToServer(normalized, "error", message.slice(0, 400));
    },
    [pushCrashReportToServer]
  );

  const recordTabAction = useCallback((tabKey: string, summary: string) => {
    const normalized = (tabKey || "unknown").toLowerCase().trim();
    setTabActions((prev) => ({ ...prev, [normalized]: summary.slice(0, 200) }));
  }, []);

  // Register global bridge for ErrorBoundary
  useEffect(() => {
    globalCrashReporter = reportTabCrash;
    globalCrashClearer = clearTabCrash;
    return () => {
      if (globalCrashReporter === reportTabCrash) globalCrashReporter = null;
      if (globalCrashClearer === clearTabCrash) globalCrashClearer = null;
    };
  }, [reportTabCrash, clearTabCrash]);

  const mergedTabs = useMemo<TabHealthEntry[]>(() => {
    return backendTabs.map((tab) => {
      const crash = crashedTabs[tab.key];
      const latestError = recentErrors.find((e) => e.tabKey === tab.key);
      return {
        ...tab,
        active: tab.key === activeTabKey,
        status: crash ? "crashed" : tab.status,
        lastError: crash?.message || latestError?.message || tab.lastError,
        lastErrorAt: crash?.at || latestError?.at || tab.lastErrorAt,
        lastVisitedAt: visitedAt[tab.key] || tab.lastVisitedAt,
        lastAction: tabActions[tab.key] || tab.lastAction,
      };
    });
  }, [backendTabs, crashedTabs, recentErrors, visitedAt, tabActions, activeTabKey]);

  const snapshot = useMemo<AppHealthSnapshot>(
    () => ({
      timestamp: new Date().toISOString(),
      activeTabKey,
      overallSummary: computeOverallSummary(mergedTabs),
      environment,
      tabs: mergedTabs,
    }),
    [activeTabKey, mergedTabs, environment]
  );

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const clientReportRef = useRef<ClientHealthReport>({
    activeWorkspace: navState.activeWorkspace,
    activeTabKey,
    gameBrainTab: navState.gameBrainTab,
    hubOpen: navState.hubOpen,
    hubSection: navState.hubSection,
    hubAdvancedModule: navState.hubAdvancedModule,
    crashedTabs,
    recentErrors,
    tabActions,
    visitedAt,
  });
  clientReportRef.current = {
    activeWorkspace: navState.activeWorkspace,
    activeTabKey,
    gameBrainTab: navState.gameBrainTab,
    hubOpen: navState.hubOpen,
    hubSection: navState.hubSection,
    hubAdvancedModule: navState.hubAdvancedModule,
    crashedTabs,
    recentErrors,
    tabActions,
    visitedAt,
  };

  const refreshBackendHealth = useCallback(async (): Promise<AppHealthSnapshot | null> => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/system/tab-health");
      if (!res.ok) return null;
      const data = await res.json();
      if (Array.isArray(data?.tabs)) {
        setBackendTabs(data.tabs);
      }
      if (data?.environment) {
        setEnvironment(data.environment);
      }
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      return data as AppHealthSnapshot;
    } catch {
      return null;
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Single lightweight hydration on mount (no aggressive background polling)
  useEffect(() => {
    void refreshBackendHealth();
  }, [refreshBackendHealth]);

  const getClientReport = useCallback(() => clientReportRef.current, []);
  const getSnapshot = useCallback(() => snapshotRef.current, []);

  return (
    <AppHealthContext.Provider
      value={{
        tabs: mergedTabs,
        activeTabKey,
        snapshot,
        isRefreshing,
        lastSyncedAt,
        setNavigationState,
        reportTabCrash,
        clearTabCrash,
        reportTabError,
        recordTabAction,
        refreshBackendHealth,
        getClientReport,
        getSnapshot,
      }}
    >
      {children}
    </AppHealthContext.Provider>
  );
};

export function useAppHealth(): AppHealthContextValue {
  const ctx = useContext(AppHealthContext);
  if (!ctx) {
    throw new Error("useAppHealth must be used inside AppHealthProvider");
  }
  return ctx;
}
