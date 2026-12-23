import React, { useState } from "react";
import { 
  CheckCircle2, 
  XCircle, 
  Play, 
  Terminal, 
  RefreshCw, 
  FileCheck, 
  Plus, 
  Clock, 
  Zap,
  Gauge
} from "lucide-react";
import { PromptTestSuiteSummary, PromptTestResult } from "../types/empire";

export const PromptRegressionView: React.FC = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [summary, setSummary] = useState<PromptTestSuiteSummary | null>(null);
  const [customInput, setCustomInput] = useState("");
  const [customExpected, setCustomExpected] = useState("");

  const runRegressionSuite = async () => {
    setIsRunning(true);
    try {
      const res = await fetch("/api/tests/run-prompt-tests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (res.ok) {
        const data: PromptTestSuiteSummary = await res.json();
        setSummary(data);
      }
    } catch (err) {
      console.error("Failed to run prompt regression tests", err);
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Runner Banner */}
      <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-400 text-cyan-300">
              <FileCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold font-hud text-slate-100">
              PROMPT REGRESSION TEST SUITE (CI / CD)
            </h3>
          </div>
          <p className="text-xs font-mono text-slate-400">
            Validates Master Brain intent classification stability, prompt drift, and capability matching.
          </p>
        </div>

        <button
          onClick={runRegressionSuite}
          disabled={isRunning}
          className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold font-hud uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.35)]"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>RUNNING SUITE...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-slate-950" />
              <span>RUN REGRESSION TESTS</span>
            </>
          )}
        </button>
      </div>

      {/* Summary Scoreboard if Available */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="cyber-card p-4 rounded-xl border border-cyan-500/20 text-center">
            <span className="text-[10px] font-mono text-slate-400 uppercase block">TOTAL TESTS</span>
            <span className="text-2xl font-bold font-hud text-slate-100 mt-1 block">
              {summary.summary.total}
            </span>
          </div>

          <div className="cyber-card p-4 rounded-xl border border-emerald-500/30 text-center">
            <span className="text-[10px] font-mono text-emerald-400 uppercase block">PASSED</span>
            <span className="text-2xl font-bold font-hud text-emerald-400 mt-1 block">
              {summary.summary.passed}
            </span>
          </div>

          <div className="cyber-card p-4 rounded-xl border border-rose-500/30 text-center">
            <span className="text-[10px] font-mono text-rose-400 uppercase block">FAILED</span>
            <span className="text-2xl font-bold font-hud text-rose-400 mt-1 block">
              {summary.summary.failed}
            </span>
          </div>

          <div className="cyber-card p-4 rounded-xl border border-cyan-500/30 text-center">
            <span className="text-[10px] font-mono text-cyan-400 uppercase block">SUCCESS RATE</span>
            <span className="text-2xl font-bold font-hud text-cyan-300 mt-1 block">
              {summary.summary.success_rate}
            </span>
          </div>
        </div>
      )}

      {/* Results List */}
      <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-xs font-mono text-slate-400">
          <span className="flex items-center gap-1.5 font-hud text-cyan-400">
            <Terminal className="w-4 h-4 text-cyan-400" />
            REGRESSION TEST LOGS
          </span>
          {summary && (
            <span>Executed at: {new Date(summary.timestamp).toLocaleTimeString()}</span>
          )}
        </div>

        {summary ? (
          <div className="space-y-3">
            {summary.results.map((res: PromptTestResult) => (
              <div
                key={res.id}
                className={`p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  res.passed
                    ? "bg-emerald-950/20 border-emerald-500/40"
                    : "bg-rose-950/20 border-rose-500/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg mt-0.5 ${
                    res.passed ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
                  }`}>
                    {res.passed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold font-mono text-slate-200">{res.id}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        res.passed ? "bg-emerald-950 text-emerald-300" : "bg-rose-950 text-rose-300"
                      }`}>
                        {res.passed ? "PASS" : "FAIL"}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-cyan-300">
                      PROMPT: "{res.user_input}"
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
                      <span>EXPECTED: <code className="text-slate-300">{res.expected_intent}</code></span>
                      <span>•</span>
                      <span>ACTUAL: <code className="text-cyan-400">{res.actual_intent}</code></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-mono text-slate-400 shrink-0 self-end md:self-center">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{res.latency_ms}ms</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{(res.confidence * 100).toFixed(0)}% Conf</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs font-mono text-slate-500">
            Click "RUN REGRESSION TESTS" to execute prompt test suite against the engine.
          </div>
        )}
      </div>

    </div>
  );
};
