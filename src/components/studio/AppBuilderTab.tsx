import React, { useState, useMemo, useEffect } from "react";
import { subscribeTabActions } from "../../state/appActionBus";
import {
  Code2,
  Eye,
  Copy,
  Check,
  Download,
  Monitor,
  Tablet,
  Smartphone,
  RotateCcw,
  Loader2,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

const STARTER_PROMPTS = [
  {
    label: "Pomodoro Focus Timer",
    prompt:
      "A clean dark-mode Pomodoro focus timer with 25/5/15 minute presets, circular progress ring, session counter, task list, and subtle Web Audio completion chime.",
  },
  {
    label: "Expense Splitter",
    prompt:
      "A group bill and trip expense splitter where users add friends and expenses, and it automatically calculates who owes whom the minimum number of transfers.",
  },
  {
    label: "Daily Habit Tracker",
    prompt:
      "A minimalist daily habit tracker storing streaks in localStorage, with add/delete habits, 7-day completion grid, and completion percentage summary.",
  },
  {
    label: "Flashcard Quiz App",
    prompt:
      "An interactive flip-card study app with preloaded web development questions, ability to add custom cards, shuffle mode, and score tracking.",
  },
];

const INITIAL_PREVIEW = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>App Preview</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: #0b0f19;
      color: #e2e8f0;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 24px;
      text-align: center;
    }
    .box { max-width: 420px; }
    h1 { font-size: 20px; font-weight: 600; color: #f8fafc; margin-bottom: 8px; }
    p { font-size: 14px; color: #94a3b8; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="box">
    <h1>Live preview ready</h1>
    <p>Describe an app idea on the left and click Generate App to build a complete single-file HTML, CSS, and JavaScript application right here.</p>
  </div>
</body>
</html>`;

export const AppBuilderTab: React.FC = () => {
  const [prompt, setPrompt] = useState("");
  const [code, setCode] = useState<string>(INITIAL_PREVIEW);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [view, setView] = useState<"split" | "preview" | "code">("split");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [modelUsed, setModelUsed] = useState<string | null>(null);

  const previewWidthClass = useMemo(() => {
    if (viewport === "mobile") return "w-[375px] max-w-full mx-auto";
    if (viewport === "tablet") return "w-[768px] max-w-full mx-auto";
    return "w-full";
  }, [viewport]);

  const handleGenerate = async (refine: boolean) => {
    const trimmed = prompt.trim();
    if (!trimmed || isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/studio/app-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          currentCode: refine && hasGenerated ? code : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      setCode(String(data.code || ""));
      setHasGenerated(true);
      setModelUsed(data.model || "gemini-helium");
      setPrompt("");
    } catch (err: any) {
      setError(err?.message || "Failed to generate app code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "generated-app.html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setCode(INITIAL_PREVIEW);
    setHasGenerated(false);
    setError(null);
    setModelUsed(null);
  };

  useEffect(() => {
    return subscribeTabActions("app_builder", (payload) => {
      if (payload.action === "reset") {
        handleReset();
        return;
      }
      const incomingPrompt = String(payload.parameters?.prompt || "").trim();
      if (incomingPrompt && (payload.action === "set_prompt" || payload.action === "generate_app")) {
        setPrompt(incomingPrompt);
        if (payload.action === "generate_app") {
          void (async () => {
            setIsLoading(true);
            setError(null);
            try {
              const res = await fetch("/api/studio/app-builder", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt: incomingPrompt }),
              });
              const data = await res.json();
              if (!res.ok || !data?.success) {
                throw new Error(data?.error || `Request failed (${res.status})`);
              }
              setCode(String(data.code || ""));
              setHasGenerated(true);
              setModelUsed(data.model || "gemini-helium");
              setPrompt("");
            } catch (err: any) {
              setError(err?.message || "Failed to generate app code.");
            } finally {
              setIsLoading(false);
            }
          })();
        }
      }
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100 tracking-tight">
            App Builder
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Describe any web app to generate complete single-file HTML, CSS, and JavaScript with live preview.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
          <span>Model: {modelUsed || "gemini-3.5-flash-lite"}</span>
          <span aria-hidden="true">·</span>
          <span>Single-file HTML</span>
        </div>
      </div>

      {/* Prompt Composer */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                void handleGenerate(hasGenerated);
              }
            }}
            rows={2}
            placeholder={
              hasGenerated
                ? "Describe a change to refine your app (e.g., Add a search bar and export to CSV button)..."
                : "Describe the app you want to build (e.g., A Kanban task board with drag-and-drop and localStorage)..."
            }
            className="flex-1 rounded-xl bg-slate-900 border border-slate-800 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
          />
          <div className="flex lg:flex-col gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleGenerate(false)}
              disabled={isLoading || !prompt.trim()}
              className="flex-1 lg:flex-none px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Building...</span>
                </>
              ) : (
                <>
                  <span>Generate App</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
            {hasGenerated && (
              <button
                type="button"
                onClick={() => void handleGenerate(true)}
                disabled={isLoading || !prompt.trim()}
                className="flex-1 lg:flex-none px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-medium border border-slate-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                Update Current
              </button>
            )}
          </div>
        </div>

        {/* Starter Idea Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 mr-1">Try an idea:</span>
          {STARTER_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setPrompt(item.prompt)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/40 text-sm text-rose-200"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Workspace Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
          {(
            [
              { id: "split", label: "Split View" },
              { id: "preview", label: "Preview" },
              { id: "code", label: "Code" },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setView(mode.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                view === mode.id
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {view !== "code" && (
            <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
              {(
                [
                  { id: "desktop", icon: Monitor, title: "Desktop width" },
                  { id: "tablet", icon: Tablet, title: "Tablet width" },
                  { id: "mobile", icon: Smartphone, title: "Mobile width" },
                ] as const
              ).map(({ id, icon: Icon, title }) => (
                <button
                  key={id}
                  type="button"
                  title={title}
                  aria-label={title}
                  onClick={() => setViewport(id)}
                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                    viewport === id
                      ? "bg-slate-800 text-sky-400"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? "Copied" : "Copy Code"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download HTML</span>
          </button>

          {hasGenerated && (
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-400 hover:text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Editor + Live Preview Split */}
      <div
        className={`grid gap-4 items-stretch ${
          view === "split" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {view !== "code" && (
          <div className="flex flex-col rounded-xl bg-slate-900 border border-slate-800 overflow-hidden min-h-[540px]">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-slate-300">
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                Live Interactive Preview
              </span>
              <span className="font-mono tabular-nums text-[11px] capitalize">{viewport}</span>
            </div>
            <div className="flex-1 bg-slate-950 p-2 overflow-auto">
              <div className={`h-full min-h-[490px] ${previewWidthClass} transition-all duration-200`}>
                <iframe
                  title="Generated App Preview"
                  sandbox="allow-scripts allow-forms allow-modals"
                  srcDoc={code}
                  className="w-full h-full min-h-[490px] rounded-lg bg-[#0b0f19] border border-slate-800"
                />
              </div>
            </div>
          </div>
        )}

        {view !== "preview" && (
          <div className="flex flex-col rounded-xl bg-slate-900 border border-slate-800 overflow-hidden min-h-[540px]">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-slate-300">
                <Code2 className="w-3.5 h-3.5 text-sky-400" />
                HTML / CSS / JavaScript
              </span>
              <span className="font-mono tabular-nums text-[11px]">
                {code.split("\n").length} lines
              </span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              aria-label="Single-file HTML source code editor"
              className="flex-1 w-full min-h-[490px] bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none resize-none"
            />
          </div>
        )}
      </div>
    </div>
  );
};
