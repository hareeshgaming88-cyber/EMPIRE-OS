import React, { useState, useMemo, useEffect, useRef } from "react";
import { subscribeTabActions } from "../../state/appActionBus";
import JSZip from "jszip";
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
  FileCode,
  FolderTree,
  FileText,
  Sparkles,
  Layers,
  AlertCircle,
  Plus,
  Trash2,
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

const INITIAL_FILES: Record<string, string> = {
  "index.html": `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Empire OS Generated App</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <div class="box">
    <h1>Multi-File App Workspace</h1>
    <p>Describe an app idea on the left and click Generate App. Empire OS will synthesize a multi-file project with index.html, style.css, app.js, and components.</p>
  </div>
  <script src="app.js"></script>
</body>
</html>`,
  "style.css": `* { box-sizing: border-box; margin: 0; padding: 0; }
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
.box { max-width: 440px; background: #1e293b; padding: 32px; border-radius: 16px; border: 1px solid #334155; box-shadow: 0 10px 25px rgba(0,0,0,0.3); }
h1 { font-size: 20px; font-weight: 700; color: #f8fafc; margin-bottom: 12px; }
p { font-size: 14px; color: #94a3b8; line-height: 1.6; }`,
  "app.js": `console.log("Empire OS Multi-File App Initialized.");`,
  "components/Header.js": `export function renderHeader(title) {
  return \`<header style="padding: 12px 20px; background: #0f172a; border-bottom: 1px solid #334155; font-weight: 600;">\${title}</header>\`;
}`,
};

export const AppBuilderTab: React.FC = () => {
  const [prompt, setPrompt] = useState("");
  const [files, setFiles] = useState<Record<string, string>>(INITIAL_FILES);
  const [activeFileName, setActiveFileName] = useState<string>("index.html");
  const [newFileName, setNewFileName] = useState<string>("");
  const [showNewFileInput, setShowNewFileInput] = useState<boolean>(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [view, setView] = useState<"split" | "preview" | "code">("split");
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">("desktop");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [modelUsed, setModelUsed] = useState<string | null>(null);

  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Parse monolithic HTML response into clean modular multi-file workspace
  const parseSingleHtmlToFiles = (html: string, appPrompt?: string): Record<string, string> => {
    const styles: string[] = [];
    const scripts: string[] = [];
    let htmlClean = html;

    let styleReplaced = false;
    htmlClean = htmlClean.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_full, inner) => {
      const trimmed = String(inner || "").trim();
      if (trimmed) styles.push(trimmed);
      if (!styleReplaced) {
        styleReplaced = true;
        return '<link rel="stylesheet" href="style.css" />';
      }
      return "";
    });

    let scriptReplaced = false;
    htmlClean = htmlClean.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (_full, inner) => {
      const trimmed = String(inner || "").trim();
      if (trimmed) scripts.push(trimmed);
      if (!scriptReplaced) {
        scriptReplaced = true;
        return '<script src="app.js"></script>';
      }
      return "";
    });

    const summaryLine = appPrompt ? `\n\nPrompt: ${appPrompt.slice(0, 200)}` : "";
    return {
      "index.html": htmlClean.trim(),
      "style.css": styles.join("\n\n") || "/* Custom styles */",
      "app.js": scripts.join("\n\n") || "// App logic",
      "README.md": `# Empire OS Generated App\n\nModular multi-file web project (HTML / CSS / JS). Open \`index.html\` in any browser or deploy statically.${summaryLine}\n`,
    };
  };

  // Build combined single-file snapshot for refine requests so CSS & JS are preserved
  const buildCombinedHtml = (projectFiles: Record<string, string>): string => {
    const html = projectFiles["index.html"] || "";
    const cssParts = Object.entries(projectFiles)
      .filter(([name]) => name.endsWith(".css"))
      .sort(([a], [b]) => (a === "style.css" ? -1 : b === "style.css" ? 1 : a.localeCompare(b)))
      .map(([name, content]) => `/* ${name} */\n${content}`);

    const componentScripts = Object.entries(projectFiles)
      .filter(([name]) => name.endsWith(".js") && name !== "app.js")
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, content]) => {
        const sanitized = content
          .replace(/^\s*import\s+[^;\n]+;?\s*$/gm, "")
          .replace(/^\s*export\s+(default\s+)?/gm, "");
        return `/* ${name} */\n${sanitized}`;
      });

    const mainJs = projectFiles["app.js"] || "";
    const allJs = [...componentScripts, mainJs].filter((s) => s.trim()).join("\n\n");
    const allCss = cssParts.join("\n\n");

    let doc = html;
    const styleTag = `<style>\n${allCss}\n</style>`;
    if (/<link[^>]*href=["']style\.css["'][^>]*>/i.test(doc)) {
      doc = doc.replace(/<link[^>]*href=["']style\.css["'][^>]*>/i, styleTag);
    } else if (doc.includes("</head>")) {
      doc = doc.replace("</head>", `${styleTag}\n</head>`);
    } else {
      doc = `${styleTag}\n${doc}`;
    }

    const scriptTag = `<script>\n${allJs}\n</script>`;
    if (/<script[^>]*src=["']app\.js["'][^>]*><\/script>/i.test(doc)) {
      doc = doc.replace(/<script[^>]*src=["']app\.js["'][^>]*><\/script>/i, scriptTag);
    } else if (doc.includes("</body>")) {
      doc = doc.replace("</body>", `${scriptTag}\n</body>`);
    } else {
      doc = `${doc}\n${scriptTag}`;
    }
    return doc;
  };

  // Combine all project files for live sandbox iframe preview
  const previewDoc = useMemo(() => buildCombinedHtml(files), [files]);

  const sortedFileNames = useMemo(
    () =>
      Object.keys(files).sort((a, b) => {
        const aInFolder = a.includes("/");
        const bInFolder = b.includes("/");
        if (aInFolder !== bInFolder) return aInFolder ? 1 : -1;
        return a.localeCompare(b);
      }),
    [files]
  );

  const previewWidthClass = useMemo(() => {
    if (viewport === "mobile") return "w-[375px] max-w-full mx-auto";
    if (viewport === "tablet") return "w-[768px] max-w-full mx-auto";
    return "w-full";
  }, [viewport]);

  const handleAddFile = () => {
    const cleaned = newFileName.trim().replace(/^\/+/, "");
    if (!cleaned) return;
    if (cleaned.includes("..")) {
      setError("Invalid file name.");
      return;
    }
    if (files[cleaned] !== undefined) {
      setActiveFileName(cleaned);
      setNewFileName("");
      setShowNewFileInput(false);
      return;
    }
    const defaultContent = cleaned.endsWith(".css")
      ? `/* ${cleaned} */\n`
      : cleaned.endsWith(".js")
      ? `// ${cleaned}\n`
      : cleaned.endsWith(".md")
      ? `# ${cleaned}\n`
      : `<!-- ${cleaned} -->\n`;
    setFiles((prev) => ({ ...prev, [cleaned]: defaultContent }));
    setActiveFileName(cleaned);
    setNewFileName("");
    setShowNewFileInput(false);
    setError(null);
  };

  const handleDeleteFile = (fileName: string) => {
    if (fileName === "index.html") return;
    setFiles((prev) => {
      const next = { ...prev };
      delete next[fileName];
      return next;
    });
    if (activeFileName === fileName) {
      setActiveFileName("index.html");
    }
  };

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
          currentCode: refine && hasGenerated ? buildCombinedHtml(files) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      const newFiles = parseSingleHtmlToFiles(String(data.code || ""), trimmed);
      setFiles(newFiles);
      setActiveFileName("index.html");
      setHasGenerated(true);
      setModelUsed(data.model || "gemini-flash-lite");
      setPrompt("");
    } catch (err: any) {
      setError(err?.message || "Failed to generate app code.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      const activeContent = files[activeFileName] || "";
      await navigator.clipboard.writeText(activeContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadZip = async () => {
    try {
      const zip = new JSZip();
      for (const [path, content] of Object.entries(files)) {
        zip.file(path, content);
      }
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "empire-app-project.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err?.message || "Failed to create ZIP archive.");
    }
  };

  const handleReset = () => {
    setFiles(INITIAL_FILES);
    setActiveFileName("index.html");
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
              const newFiles = parseSingleHtmlToFiles(String(data.code || ""), incomingPrompt);
              setFiles(newFiles);
              setActiveFileName("index.html");
              setHasGenerated(true);
              setModelUsed(data.model || "gemini-flash-lite");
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
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#334155]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Code2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <span>Multi-File App Builder</span>
              {modelUsed && (
                <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                  {modelUsed}
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-400">
              Generate modular multi-file web applications with live iframe preview and ZIP project export.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#0F172A] p-1 rounded-xl border border-[#334155]">
            {(["split", "preview", "code"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:py-1 rounded-lg text-xs font-medium capitalize transition-all cursor-pointer touch-manipulation ${
                  view === v ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {v}
              </button>
            ))}
          </div>

          <button
            onClick={handleDownloadZip}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
            title="Download multi-file project as .zip"
          >
            <Download className="w-3.5 h-3.5" />
            <span>EXPORT .ZIP</span>
          </button>

          {hasGenerated && (
            <button
              onClick={handleReset}
              className="p-2 rounded-xl bg-[#0F172A] border border-[#334155] text-slate-400 hover:text-white transition-all cursor-pointer"
              title="Reset workspace"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Prompt & Starters */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-[#0F172A] border border-[#334155] p-5 space-y-4 shadow-sm">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span>App Generation Prompt</span>
            </h3>

            <div className="space-y-2">
              <textarea
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe your app idea in detail (e.g., A cyberpunk stock portfolio tracker with interactive chart simulation)..."
                className="w-full rounded-xl bg-[#1E293B] border border-[#334155] p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 leading-relaxed"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => handleGenerate(false)}
                disabled={isLoading || !prompt.trim()}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{isLoading ? "Synthesizing Project..." : "Generate Multi-File App"}</span>
              </button>

              {hasGenerated && (
                <button
                  onClick={() => handleGenerate(true)}
                  disabled={isLoading || !prompt.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#1E293B] hover:bg-slate-700 border border-[#334155] disabled:opacity-50 text-slate-200 text-xs font-semibold transition-all cursor-pointer"
                  title="Refine existing code"
                >
                  Refine
                </button>
              )}
            </div>

            {/* Starter templates */}
            <div className="space-y-2 pt-3 border-t border-slate-800">
              <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                Quick Starters
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                {STARTER_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => setPrompt(item.prompt)}
                    className="text-left p-2.5 rounded-xl bg-[#1E293B]/70 hover:bg-[#1E293B] border border-[#334155]/70 transition-all group cursor-pointer"
                  >
                    <div className="text-xs font-medium text-slate-200 group-hover:text-indigo-300">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{item.prompt}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Code & Preview Workspace */}
        <div className="lg:col-span-8 space-y-4">
          {(view === "split" || view === "code") && (
            <div className="rounded-2xl bg-[#0F172A] border border-[#334155] overflow-hidden shadow-sm">
              {/* Editor Top Bar */}
              <div className="bg-[#1E293B] px-4 py-2.5 border-b border-[#334155] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-200 font-mono font-medium min-w-0">
                  <FileCode className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span className="truncate">{activeFileName}</span>
                </div>

                <button
                  onClick={handleCopy}
                  className="px-2.5 py-1 rounded-lg bg-[#0F172A] hover:bg-slate-800 border border-[#334155] text-slate-300 flex items-center gap-1.5 text-xs transition-all cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy File"}</span>
                </button>
              </div>

              {/* Sidebar File Tree + Editor Split */}
              <div className="grid grid-cols-1 md:grid-cols-12">
                <div className="md:col-span-4 lg:col-span-3 bg-[#111827] border-b md:border-b-0 md:border-r border-[#334155] p-2.5 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <FolderTree className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Files ({sortedFileNames.length})</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowNewFileInput((v) => !v)}
                      className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-indigo-300 transition-colors cursor-pointer"
                      title="Add new file"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {showNewFileInput && (
                    <div className="flex gap-1 px-0.5">
                      <input
                        type="text"
                        value={newFileName}
                        onChange={(e) => setNewFileName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddFile();
                          if (e.key === "Escape") setShowNewFileInput(false);
                        }}
                        placeholder="components/Card.js"
                        className="min-w-0 flex-1 rounded-md bg-[#0b0f19] border border-[#334155] px-2 py-1 text-[11px] font-mono text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleAddFile}
                        className="px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  )}

                  <div className="space-y-0.5 max-h-[260px] overflow-y-auto">
                    {sortedFileNames.map((fileName) => {
                      const isActive = activeFileName === fileName;
                      const isMarkdown = fileName.endsWith(".md");
                      return (
                        <div
                          key={fileName}
                          className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-[11px] font-mono transition-colors ${
                            isActive
                              ? "bg-indigo-600/25 text-indigo-200 border border-indigo-500/40"
                              : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveFileName(fileName)}
                            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            {isMarkdown ? (
                              <FileText className="w-3 h-3 shrink-0 text-slate-400" />
                            ) : (
                              <FileCode className="w-3 h-3 shrink-0 text-indigo-400" />
                            )}
                            <span className="truncate">{fileName}</span>
                          </button>
                          {fileName !== "index.html" && (
                            <button
                              type="button"
                              onClick={() => handleDeleteFile(fileName)}
                              className="opacity-75 sm:opacity-0 sm:group-hover:opacity-100 p-1 sm:p-0.5 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 transition-opacity cursor-pointer touch-manipulation"
                              title={`Delete ${fileName}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="md:col-span-8 lg:col-span-9 relative">
                  <textarea
                    value={files[activeFileName] || ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFiles((prev) => ({ ...prev, [activeFileName]: val }));
                    }}
                    rows={view === "code" ? 24 : 14}
                    className="w-full h-full bg-[#0b0f19] text-indigo-100 font-mono text-xs p-4 focus:outline-none resize-y leading-relaxed"
                    spellCheck={false}
                  />
                </div>
              </div>
            </div>
          )}

          {(view === "split" || view === "preview") && (
            <div className="rounded-2xl bg-[#0F172A] border border-[#334155] overflow-hidden shadow-sm">
              <div className="bg-[#1E293B] px-4 py-2.5 border-b border-[#334155] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-slate-300 font-medium">
                  <Eye className="w-4 h-4 text-emerald-400" />
                  <span>Live Sandbox Preview</span>
                </div>

                <div className="flex items-center gap-1 bg-[#0F172A] p-1 rounded-lg border border-[#334155]">
                  {(
                    [
                      { id: "desktop", icon: Monitor },
                      { id: "tablet", icon: Tablet },
                      { id: "mobile", icon: Smartphone },
                    ] as const
                  ).map((vp) => {
                    const Icon = vp.icon;
                    return (
                      <button
                        key={vp.id}
                        onClick={() => setViewport(vp.id)}
                        className={`p-1.5 rounded-md transition-all cursor-pointer ${
                          viewport === vp.id ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                        }`}
                        title={`${vp.id} view`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 bg-slate-950 flex justify-center overflow-auto min-h-[380px]">
                <div className={`${previewWidthClass} transition-all duration-300 rounded-xl overflow-hidden border border-slate-700 bg-white shadow-xl`}>
                  <iframe
                    ref={iframeRef}
                    srcDoc={previewDoc}
                    title="App Preview Sandbox"
                    className="w-full h-[440px] border-0 bg-white"
                    sandbox="allow-scripts allow-modals"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
