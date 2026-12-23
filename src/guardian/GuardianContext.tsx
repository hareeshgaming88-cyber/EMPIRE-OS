import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";

export type GuardianHealthState = "healthy" | "warning" | "error" | "checking";

export interface GuardianHealthCheck {
  id: string;
  name: string;
  status: GuardianHealthState;
  message: string;
  latencyMs?: number;
}

export type GuardianSafeAction =
  | "reload_module"
  | "reset_studio_cache"
  | "retry_api_check"
  | "clear_error_log"
  | "copy_patch_only";

export interface GuardianDiagnosis {
  severity: "low" | "medium" | "high";
  whatWentWrong: string;
  whyItHappened: string;
  recommendedFix: string;
  filePath: string;
  patchCode: string;
  safeActionType: GuardianSafeAction;
  safeActionLabel: string;
  model?: string;
}

export type GuardianIssueStatus =
  | "diagnosing"
  | "awaiting_approval"
  | "approved"
  | "rejected"
  | "diagnosis_failed";

export interface GuardianIssue {
  id: string;
  source: string;
  type: "runtime_error" | "api_error" | "slow_response" | "console_error" | "health_check";
  message: string;
  stack?: string;
  url?: string;
  statusCode?: number;
  latencyMs?: number;
  timestamp: string;
  status: GuardianIssueStatus;
  diagnosis?: GuardianDiagnosis;
  diagnosisError?: string;
  resolutionNote?: string;
}

interface GuardianContextValue {
  healthChecks: GuardianHealthCheck[];
  overallStatus: GuardianHealthState;
  isScanning: boolean;
  lastScanAt: string | null;
  issues: GuardianIssue[];
  pendingApprovals: GuardianIssue[];
  isPanelOpen: boolean;
  isBannerDismissed: boolean;
  telemetryPollingEnabled: boolean;
  moduleReloadKeys: Record<string, number>;
  lastActionToast: string | null;
  openPanel: () => void;
  closePanel: () => void;
  dismissBanner: () => void;
  setTelemetryPollingEnabled: (enabled: boolean) => void;
  runFullDiagnostic: () => Promise<void>;
  approveProposal: (issueId: string) => Promise<void>;
  rejectProposal: (issueId: string) => void;
  reportComponentIssue: (source: string, message: string, stack?: string) => void;
  simulateTestIssue: () => void;
  clearResolvedIssues: () => void;
}

const GuardianContext = createContext<GuardianContextValue | null>(null);

const INITIAL_CHECKS: GuardianHealthCheck[] = [
  { id: "app_builder", name: "App Builder", status: "healthy", message: "Ready — run a manual diagnostic to probe endpoint." },
  { id: "design_helper", name: "Design Helper", status: "healthy", message: "Ready — run a manual diagnostic to probe endpoint." },
  { id: "trading_assistant", name: "Trading Assistant", status: "healthy", message: "Ready — run a manual diagnostic to probe endpoint." },
  { id: "video_tools", name: "Video Tools", status: "healthy", message: "Ready — run a manual diagnostic to probe endpoint." },
  { id: "backend_api", name: "Backend Runtime", status: "healthy", message: "Ready — auto polling is off by default." },
  { id: "settings_store", name: "Settings Persistence", status: "healthy", message: "Ready — run a manual diagnostic to verify." },
];

function inferSourceFromUrl(url: string): string {
  if (url.includes("/api/studio/app-builder")) return "app_builder";
  if (url.includes("/api/studio/design-helper")) return "design_helper";
  if (url.includes("/api/studio/trading-")) return "trading_assistant";
  if (url.includes("/api/studio/video-")) return "video_tools";
  if (url.includes("/api/settings")) return "settings_store";
  return "backend_api";
}

function isHeavyAiEndpoint(url: string): boolean {
  return (
    url.includes("/api/studio/app-builder") ||
    url.includes("/api/studio/design-helper") ||
    url.includes("/api/studio/trading-chart") ||
    url.includes("/api/studio/video-subtitles")
  );
}

export const GuardianProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [healthChecks, setHealthChecks] = useState<GuardianHealthCheck[]>(INITIAL_CHECKS);
  const [overallStatus, setOverallStatus] = useState<GuardianHealthState>("healthy");
  const [isScanning, setIsScanning] = useState(false);
  const [lastScanAt, setLastScanAt] = useState<string | null>(null);
  const [issues, setIssues] = useState<GuardianIssue[]>([]);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [telemetryPollingEnabled, setTelemetryPollingEnabled] = useState(false);
  const [moduleReloadKeys, setModuleReloadKeys] = useState<Record<string, number>>({});
  const [lastActionToast, setLastActionToast] = useState<string | null>(null);

  const dedupeMapRef = useRef<Map<string, number>>(new Map());
  const nativeFetchRef = useRef<typeof window.fetch | null>(null);
  const inGuardianRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setLastActionToast(msg);
    setTimeout(() => {
      setLastActionToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const diagnoseIssue = useCallback(async (issue: GuardianIssue) => {
    const fetchFn = nativeFetchRef.current || window.fetch.bind(window);
    try {
      const res = await fetchFn("/api/guardian/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          issue: {
            source: issue.source,
            type: issue.type,
            message: issue.message,
            stack: issue.stack,
            url: issue.url,
            statusCode: issue.statusCode,
            latencyMs: issue.latencyMs,
            componentState: {
              path: window.location.pathname,
              online: navigator.onLine,
            },
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.diagnosis) {
        throw new Error(data?.error || `Diagnosis unavailable (HTTP ${res.status})`);
      }

      setIssues((prev) =>
        prev.map((item) =>
          item.id === issue.id
            ? {
                ...item,
                status: "awaiting_approval",
                diagnosis: {
                  ...data.diagnosis,
                  model: data.model || "gemini-3.5-flash-lite",
                },
              }
            : item
        )
      );
      setIsBannerDismissed(false);
    } catch (err: any) {
      setIssues((prev) =>
        prev.map((item) =>
          item.id === issue.id
            ? {
                ...item,
                status: "diagnosis_failed",
                diagnosisError: err?.message || "Could not complete AI diagnosis.",
              }
            : item
        )
      );
    }
  }, []);

  const captureIssue = useCallback(
    (payload: {
      source: string;
      type: GuardianIssue["type"];
      message: string;
      stack?: string;
      url?: string;
      statusCode?: number;
      latencyMs?: number;
    }) => {
      const cleanMsg = String(payload.message || "").trim();
      if (!cleanMsg) return;
      // Ignore noisy ResizeObserver browser notices
      if (/ResizeObserver loop/i.test(cleanMsg)) return;

      const dedupeKey = `${payload.source}:${payload.type}:${cleanMsg.slice(0, 120)}`;
      const now = Date.now();
      const prevTime = dedupeMapRef.current.get(dedupeKey) || 0;
      if (now - prevTime < 60000) return;
      dedupeMapRef.current.set(dedupeKey, now);

      const newIssue: GuardianIssue = {
        id: `grd-${now}-${Math.random().toString(36).slice(2, 6)}`,
        source: payload.source,
        type: payload.type,
        message: cleanMsg.slice(0, 500),
        stack: payload.stack?.slice(0, 1200),
        url: payload.url,
        statusCode: payload.statusCode,
        latencyMs: payload.latencyMs,
        timestamp: new Date().toLocaleTimeString(),
        status: "diagnosing",
      };

      setIssues((prev) => [newIssue, ...prev].slice(0, 30));
      setIsBannerDismissed(false);
      void diagnoseIssue(newIssue);
    },
    [diagnoseIssue]
  );

  const runFullDiagnostic = useCallback(async () => {
    setIsScanning(true);
    const fetchFn = nativeFetchRef.current || window.fetch.bind(window);
    const t0 = Date.now();

    try {
      const [healthRes, backendRes, settingsRes] = await Promise.allSettled([
        fetchFn("/api/guardian/health").then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json() })),
        fetchFn("/api/backend/status").then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json() })),
        fetchFn("/api/settings").then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json() })),
      ]);

      const nextChecks: GuardianHealthCheck[] = [];
      const scanLatency = Date.now() - t0;

      if (healthRes.status === "fulfilled" && healthRes.value.ok && Array.isArray(healthRes.value.body?.checks)) {
        for (const c of healthRes.value.body.checks) {
          nextChecks.push({
            id: String(c.id),
            name: String(c.name),
            status: (c.status as GuardianHealthState) || "healthy",
            message: String(c.message || "Operational"),
            latencyMs: typeof c.latencyMs === "number" ? c.latencyMs : scanLatency,
          });
        }
      } else {
        nextChecks.push({
          id: "backend_api",
          name: "Backend Runtime",
          status: "error",
          message: "Could not reach GET /api/guardian/health.",
          latencyMs: scanLatency,
        });
        captureIssue({
          source: "backend_api",
          type: "health_check",
          message: "Health endpoint /api/guardian/health is unreachable.",
          url: "/api/guardian/health",
        });
      }

      if (backendRes.status === "rejected" || !backendRes.value.ok) {
        captureIssue({
          source: "backend_api",
          type: "health_check",
          message: "Core backend status check (/api/backend/status) failed.",
          url: "/api/backend/status",
        });
      }

      // Check local browser capabilities for Video Tools
      const hasMediaRecorder = typeof MediaRecorder !== "undefined";
      const vidIdx = nextChecks.findIndex((c) => c.id === "video_tools");
      if (vidIdx >= 0 && !hasMediaRecorder && nextChecks[vidIdx].status === "healthy") {
        nextChecks[vidIdx] = {
          ...nextChecks[vidIdx],
          status: "warning",
          message: "MediaRecorder unavailable in this browser; AI scripts & SRT still work.",
        };
      }

      // Check settings persistence reachability
      if (settingsRes.status === "rejected" || !settingsRes.value.ok) {
        const sIdx = nextChecks.findIndex((c) => c.id === "settings_store");
        if (sIdx >= 0) {
          nextChecks[sIdx] = {
            ...nextChecks[sIdx],
            status: "warning",
            message: "Server /api/settings unreachable; localStorage cache active.",
          };
        }
      }

      setHealthChecks(nextChecks);
      const nextOverall: GuardianHealthState = nextChecks.some((c) => c.status === "error")
        ? "error"
        : nextChecks.some((c) => c.status === "warning")
        ? "warning"
        : "healthy";
      setOverallStatus(nextOverall);
      setLastScanAt(new Date().toLocaleTimeString());

      // Auto-diagnose any errored subsystem found during scan
      const errored = nextChecks.filter((c) => c.status === "error");
      for (const errCheck of errored.slice(0, 1)) {
        captureIssue({
          source: errCheck.id,
          type: "health_check",
          message: `${errCheck.name}: ${errCheck.message}`,
        });
      }
    } catch (err: any) {
      setOverallStatus("error");
      captureIssue({
        source: "backend_api",
        type: "health_check",
        message: err?.message || "Full system diagnostic encountered an unexpected error.",
      });
    } finally {
      setIsScanning(false);
    }
  }, [captureIssue]);

  // Initial background scan + passive monitoring hooks
  useEffect(() => {
    nativeFetchRef.current = window.fetch.bind(window);
    const origFetch = nativeFetchRef.current;
    const origConsoleError = console.error.bind(console);

    // 1. Intercept runtime errors
    const onWindowError = (event: ErrorEvent) => {
      if (inGuardianRef.current) return;
      captureIssue({
        source: "runtime",
        type: "runtime_error",
        message: event.message || "Unhandled runtime error",
        stack: event.error?.stack,
      });
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (inGuardianRef.current) return;
      const reason = event.reason;
      captureIssue({
        source: "runtime",
        type: "runtime_error",
        message: reason?.message || String(reason || "Unhandled promise rejection"),
        stack: reason?.stack,
      });
    };

    // 2. Intercept console.error safely (still prints to DevTools)
    let consolePatched = false;
    try {
      console.error = (...args: any[]) => {
        origConsoleError(...args);
        if (inGuardianRef.current) return;
        try {
          const text = args
            .map((a) => (a instanceof Error ? a.message : typeof a === "string" ? a : ""))
            .filter(Boolean)
            .join(" ")
            .trim();
          if (text && !text.includes("[Guardian]") && !/ResizeObserver loop/i.test(text)) {
            inGuardianRef.current = true;
            captureIssue({
              source: "console",
              type: "console_error",
              message: text,
            });
          }
        } finally {
          inGuardianRef.current = false;
        }
      };
      consolePatched = true;
    } catch {
      consolePatched = false;
    }

    // 3. Wrap fetch safely to monitor API failures & slowdowns across all 4 studio tabs.
    // Some preview sandboxes expose window.fetch as a getter-only property, so avoid direct assignment.
    const wrappedFetch: typeof window.fetch = async (
      input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> => {
      const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      // Never monitor Guardian's own calls (prevents loops)
      if (!urlStr.includes("/api/") || urlStr.includes("/api/guardian/")) {
        return origFetch(input, init);
      }

      const start = Date.now();
      try {
        const response = await origFetch(input, init);
        const elapsed = Date.now() - start;
        const slowThreshold = isHeavyAiEndpoint(urlStr) ? 28000 : 8000;

        if (response.status >= 401) {
          captureIssue({
            source: inferSourceFromUrl(urlStr),
            type: "api_error",
            message: `API request to ${urlStr} returned HTTP ${response.status}`,
            url: urlStr,
            statusCode: response.status,
            latencyMs: elapsed,
          });
        } else if (elapsed > slowThreshold) {
          captureIssue({
            source: inferSourceFromUrl(urlStr),
            type: "slow_response",
            message: `Slow response detected on ${urlStr} (${Math.round(elapsed / 1000)}s)`,
            url: urlStr,
            statusCode: response.status,
            latencyMs: elapsed,
          });
        }

        return response;
      } catch (err: any) {
        const elapsed = Date.now() - start;
        captureIssue({
          source: inferSourceFromUrl(urlStr),
          type: "api_error",
          message: `Network error calling ${urlStr}: ${err?.message || "Failed to fetch"}`,
          url: urlStr,
          latencyMs: elapsed,
        });
        throw err;
      }
    };

    let restoreFetch: (() => void) | null = null;
    try {
      const ownDesc = Object.getOwnPropertyDescriptor(window, "fetch");
      const canRedefine = !ownDesc || ownDesc.configurable;
      const canWrite = Boolean(ownDesc && ownDesc.writable);

      if (canWrite) {
        window.fetch = wrappedFetch;
        restoreFetch = () => {
          try {
            window.fetch = origFetch;
          } catch {
            // Ignore restore failure in locked environments
          }
        };
      } else if (canRedefine) {
        Object.defineProperty(window, "fetch", {
          configurable: true,
          enumerable: ownDesc?.enumerable ?? true,
          get: () => wrappedFetch,
        });
        restoreFetch = () => {
          try {
            if (ownDesc) {
              Object.defineProperty(window, "fetch", ownDesc);
            } else {
              delete (window as { fetch?: typeof window.fetch }).fetch;
            }
          } catch {
            // Ignore restore failure in locked environments
          }
        };
      }
    } catch {
      restoreFetch = null;
    }

    // Passive fallback when window.fetch cannot be overridden (getter-only non-configurable)
    let perfObserver: PerformanceObserver | null = null;
    if (!restoreFetch && typeof PerformanceObserver !== "undefined") {
      try {
        perfObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const resEntry = entry as PerformanceResourceTiming & { responseStatus?: number };
            if (resEntry.initiatorType !== "fetch" && resEntry.initiatorType !== "xmlhttprequest") continue;
            const urlStr = resEntry.name || "";
            if (!urlStr.includes("/api/") || urlStr.includes("/api/guardian/")) continue;

            const elapsed = Math.round(resEntry.duration || 0);
            const status = typeof resEntry.responseStatus === "number" ? resEntry.responseStatus : undefined;
            const slowThreshold = isHeavyAiEndpoint(urlStr) ? 28000 : 8000;

            if (status && status >= 401) {
              captureIssue({
                source: inferSourceFromUrl(urlStr),
                type: "api_error",
                message: `API request to ${urlStr} returned HTTP ${status}`,
                url: urlStr,
                statusCode: status,
                latencyMs: elapsed,
              });
            } else if (elapsed > slowThreshold) {
              captureIssue({
                source: inferSourceFromUrl(urlStr),
                type: "slow_response",
                message: `Slow response detected on ${urlStr} (${Math.round(elapsed / 1000)}s)`,
                url: urlStr,
                statusCode: status,
                latencyMs: elapsed,
              });
            }
          }
        });
        perfObserver.observe({ type: "resource", buffered: false });
      } catch {
        perfObserver = null;
      }
    }

    window.addEventListener("error", onWindowError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      window.removeEventListener("error", onWindowError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      if (consolePatched) {
        try {
          console.error = origConsoleError;
        } catch {
          // Ignore restore failure
        }
      }
      if (restoreFetch) {
        restoreFetch();
      }
      if (perfObserver) {
        perfObserver.disconnect();
      }
    };
  }, [captureIssue]);

  // Optional background telemetry polling — OFF by default to prevent rate limits
  useEffect(() => {
    if (!telemetryPollingEnabled) return;
    void runFullDiagnostic();
    const timer = setInterval(() => {
      void runFullDiagnostic();
    }, 30000);
    return () => clearInterval(timer);
  }, [telemetryPollingEnabled, runFullDiagnostic]);

  // STRICT HUMAN-IN-THE-LOOP: Executes ONLY after explicit user click on [Approve & Apply Fix]
  const approveProposal = useCallback(
    async (issueId: string) => {
      const target = issues.find((i) => i.id === issueId);
      if (!target || target.status !== "awaiting_approval" || !target.diagnosis) return;

      const action = target.diagnosis.safeActionType;
      let resolutionNote = "User approved.";

      if (action === "reload_module") {
        setModuleReloadKeys((prev) => ({
          ...prev,
          [target.source]: (prev[target.source] || 0) + 1,
        }));
        resolutionNote = `Approved: Reloaded "${target.source}" module cleanly.`;
        void runFullDiagnostic();
      } else if (action === "reset_studio_cache") {
        try {
          if (target.diagnosis.patchCode) {
            await navigator.clipboard.writeText(target.diagnosis.patchCode).catch(() => {});
          }
          // Only clears transient non-critical cache after explicit approval — preserves settings
          sessionStorage.clear();
        } catch {
          // Ignore storage error
        }
        resolutionNote = "Approved: Cleared transient session cache and kept user settings intact.";
        void runFullDiagnostic();
      } else if (action === "retry_api_check") {
        await runFullDiagnostic();
        resolutionNote = "Approved: Re-ran backend API health verification.";
      } else if (action === "copy_patch_only") {
        try {
          await navigator.clipboard.writeText(target.diagnosis.patchCode || target.diagnosis.recommendedFix);
          resolutionNote = "Approved: Patch code copied to clipboard for Google AI Studio.";
        } catch {
          resolutionNote = "Approved: Ready to copy patch code manually from the panel.";
        }
      } else {
        resolutionNote = "Approved: Marked issue resolved and cleared from active queue.";
      }

      setIssues((prev) =>
        prev.map((item) =>
          item.id === issueId
            ? { ...item, status: "approved", resolutionNote }
            : item
        )
      );
      showToast(resolutionNote);
    },
    [issues, runFullDiagnostic, showToast]
  );

  // Strict Reject: Zero side effects on settings, caches, or modules
  const rejectProposal = useCallback(
    (issueId: string) => {
      setIssues((prev) =>
        prev.map((item) =>
          item.id === issueId
            ? {
                ...item,
                status: "rejected",
                resolutionNote: "Rejected by user — no changes applied.",
              }
            : item
        )
      );
      showToast("Fix rejected — no changes were applied.");
    },
    [showToast]
  );

  const reportComponentIssue = useCallback(
    (source: string, message: string, stack?: string) => {
      captureIssue({ source, type: "runtime_error", message, stack });
    },
    [captureIssue]
  );

  const simulateTestIssue = useCallback(() => {
    dedupeMapRef.current.clear();
    captureIssue({
      source: "trading_assistant",
      type: "slow_response",
      message: "Sample check: /api/studio/trading-news responded slowly (14.2s) due to upstream rate limit.",
      url: "/api/studio/trading-news",
      statusCode: 429,
      latencyMs: 14200,
    });
  }, [captureIssue]);

  const clearResolvedIssues = useCallback(() => {
    setIssues((prev) =>
      prev.filter((i) => i.status === "diagnosing" || i.status === "awaiting_approval")
    );
  }, []);

  const pendingApprovals = issues.filter((i) => i.status === "awaiting_approval");

  return (
    <GuardianContext.Provider
      value={{
        healthChecks,
        overallStatus,
        isScanning,
        lastScanAt,
        issues,
        pendingApprovals,
        isPanelOpen,
        isBannerDismissed,
        telemetryPollingEnabled,
        moduleReloadKeys,
        lastActionToast,
        openPanel: () => setIsPanelOpen(true),
        closePanel: () => setIsPanelOpen(false),
        dismissBanner: () => setIsBannerDismissed(true),
        setTelemetryPollingEnabled,
        runFullDiagnostic,
        approveProposal,
        rejectProposal,
        reportComponentIssue,
        simulateTestIssue,
        clearResolvedIssues,
      }}
    >
      {children}
    </GuardianContext.Provider>
  );
};

export function useGuardian(): GuardianContextValue {
  const ctx = useContext(GuardianContext);
  if (!ctx) {
    throw new Error("useGuardian must be used inside <GuardianProvider>");
  }
  return ctx;
}
