import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCcw, ShieldAlert, Cpu, Terminal } from "lucide-react";
import { notifyGlobalTabCrash, notifyGlobalTabRecovery } from "../context/AppHealthContext";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  tabKey?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Empire OS Kernel Crash Guard]", error, errorInfo);
    const key = this.props.tabKey || this.props.fallbackTitle?.toLowerCase().replace(/\s+/g, "_") || "unknown";
    notifyGlobalTabCrash(key, error?.message || "Unhandled module crash", error?.stack);
    this.setState({ error, errorInfo });
  }

  private handleReset = () => {
    const key = this.props.tabKey || this.props.fallbackTitle?.toLowerCase().replace(/\s+/g, "_") || "unknown";
    notifyGlobalTabRecovery(key);
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
  };

  private handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      const { fallbackTitle = "Kernel Subsystem Exception" } = this.props;
      const errorMessage = this.state.error?.message || "Unknown hardware/canvas rendering fault";
      const errorStack = this.state.error?.stack || this.state.errorInfo?.componentStack || "";

      return (
        <div className="w-full min-h-[400px] p-6 rounded-2xl bg-slate-950 border border-rose-500/40 text-slate-100 flex flex-col justify-center items-center relative overflow-hidden shadow-2xl">
          {/* Cyberpunk hazard scanlines */}
          <div className="absolute inset-0 pointer-events-none opacity-20 scanlines bg-rose-950/10" />
          <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-rose-500" />
          <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-rose-500" />
          <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-rose-500" />
          <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-rose-500" />

          <div className="relative z-10 max-w-xl w-full text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/50 flex items-center justify-center text-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.3)]">
              <ShieldAlert className="w-7 h-7 animate-pulse" />
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-950 text-rose-300 border border-rose-800">
                <AlertTriangle className="w-3 h-3 text-rose-400" />
                <span>CRASH INTERCEPTED // ZERO AIR-GAP BREACH</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white font-mono">
                {fallbackTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400">
                The Empire OS runtime trapped an unhandled module crash and preserved microkernel state.
              </p>
            </div>

            {/* Error readout */}
            <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-left font-mono text-xs space-y-2">
              <div className="flex items-center justify-between text-slate-400 text-[11px] pb-1 border-b border-slate-800">
                <span className="flex items-center gap-1 text-rose-400 font-bold">
                  <Terminal className="w-3.5 h-3.5" />
                  ERROR STACK DUMP
                </span>
                <span className="text-[10px] text-slate-500">{new Date().toLocaleTimeString()}</span>
              </div>
              <div className="text-rose-300 text-xs break-words font-semibold">
                {errorMessage}
              </div>
              {errorStack && (
                <div className="max-h-28 overflow-y-auto text-[10px] text-slate-400 whitespace-pre-wrap font-mono scrollbar-thin">
                  {errorStack.slice(0, 600)}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={this.handleReset}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs font-mono flex items-center gap-2 shadow-[0_0_15px_rgba(0,229,255,0.4)] transition-all cursor-pointer"
              >
                <RefreshCcw className="w-3.5 h-3.5" />
                <span>RECOVER SUBSYSTEM</span>
              </button>

              <button
                onClick={this.handleReload}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 text-xs font-mono flex items-center gap-2 transition-all cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                <span>RELOAD OPERATING SYSTEM</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
