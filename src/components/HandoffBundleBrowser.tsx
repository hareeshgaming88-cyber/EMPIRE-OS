import React, { useState } from "react";
import { 
  FolderTree, 
  FileCode, 
  Download, 
  Copy, 
  Check, 
  Search, 
  FileText, 
  Sparkles, 
  Package, 
  Layers, 
  Terminal,
  ExternalLink
} from "lucide-react";
import JSZip from "jszip";
import { HANDOFF_BUNDLE_FILES, HandoffFile } from "../data/bundleFiles";

export const HandoffBundleBrowser: React.FC = () => {
  const [selectedFilePath, setSelectedFilePath] = useState<string>("project_manifest.json");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [copied, setCopied] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);

  const selectedFile: HandoffFile | undefined =
    HANDOFF_BUNDLE_FILES.find((f) => f.path === selectedFilePath) || HANDOFF_BUNDLE_FILES[0];

  const handleCopy = () => {
    if (!selectedFile) return;
    navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadZip = async () => {
    if (HANDOFF_BUNDLE_FILES.length === 0) return;
    setIsExportingZip(true);
    try {
      const zip = new JSZip();
      
      // Add all handoff files to zip archive with proper directory structure
      HANDOFF_BUNDLE_FILES.forEach((file) => {
        zip.file(file.path, file.content);
      });

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "empire-os-handoff-bundle.zip";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to generate zip", err);
    } finally {
      setIsExportingZip(false);
    }
  };

  const categories = [
    { id: "all", label: "All Files" },
    { id: "ai", label: "AI Core & Brains" },
    { id: "flutter", label: "Flutter HUD" },
    { id: "ui", label: "UI & Shaders" },
    { id: "bus", label: "Apps & Bus" },
    { id: "security", label: "Security & Policy" },
    { id: "ci", label: "CI & Prompt Tests" },
    { id: "docs", label: "Docs & Rollout" },
    { id: "dev", label: "Docker & Local Dev" },
  ];

  const filteredFiles = HANDOFF_BUNDLE_FILES.filter((file) => {
    const matchesSearch =
      file.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
      file.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchesCat = categoryFilter === "all";
    if (!matchesCat) {
      if (categoryFilter === "ai") matchesCat = file.category === "ai";
      else if (categoryFilter === "flutter") matchesCat = file.category === "flutter";
      else if (categoryFilter === "ui") matchesCat = file.category === "ui";
      else if (categoryFilter === "bus") matchesCat = file.category === "bus" || file.category === "apps";
      else if (categoryFilter === "security") matchesCat = file.category === "security";
      else if (categoryFilter === "ci") matchesCat = file.category === "ci";
      else if (categoryFilter === "docs") matchesCat = file.category === "docs";
      else if (categoryFilter === "dev") matchesCat = file.category === "docker" || file.category === "local_dev" || file.category === "models";
    }

    return matchesSearch && matchesCat;
  });

  return (
    <div className="space-y-6">
      
      {/* Top Header Banner with Zip Export Button */}
      <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-400 text-cyan-300">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold font-hud text-slate-100">
                EMPIRE OS COMPLETE HANDOFF BUNDLE ({HANDOFF_BUNDLE_FILES.length} FILES)
              </h3>
              <p className="text-xs font-mono text-slate-400">
                Full production tree: AI Master Brain, Providers, Flutter HUD, Event Bus, Security Sandbox, and CI.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={handleDownloadZip}
          disabled={isExportingZip || HANDOFF_BUNDLE_FILES.length === 0}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-400 hover:from-cyan-400 hover:to-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 text-xs font-bold font-hud uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_25px_rgba(0,229,255,0.4)] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>{isExportingZip ? "PACKAGING ZIP..." : "DOWNLOAD FULL BUNDLE (.ZIP)"}</span>
        </button>
      </div>

      {/* Main Two-Column Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: Tree & Filter Column */}
        <div className="lg:col-span-4 space-y-3">
          
          {/* Search bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search files..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
            />
          </div>

          {/* Category Chips */}
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategoryFilter(cat.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-mono transition-all ${
                  categoryFilter === cat.id
                    ? "bg-cyan-500 text-slate-950 font-bold"
                    : "bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* File list */}
          <div className="cyber-card rounded-xl border border-cyan-500/20 overflow-hidden max-h-[520px] overflow-y-auto divide-y divide-slate-800/80">
            {filteredFiles.length === 0 ? (
              <div className="p-4 text-xs font-mono text-slate-500">
                No handoff bundle files are loaded.
              </div>
            ) : (
              filteredFiles.map((file) => {
                const isSelected = file.path === selectedFilePath;
                return (
                  <button
                    key={file.path}
                    onClick={() => setSelectedFilePath(file.path)}
                    className={`w-full text-left p-3 transition-all flex items-start justify-between gap-2 ${
                      isSelected
                        ? "bg-cyan-950/60 border-l-2 border-l-cyan-400 text-slate-100"
                        : "hover:bg-slate-900/40 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <FileCode className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-cyan-400" : "text-slate-500"}`} />
                        <span className="text-xs font-mono font-medium truncate block">{file.path}</span>
                      </div>
                      <span className="text-[10px] font-sans text-slate-500 truncate block">
                        {file.description}
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-slate-950 border border-slate-800 text-slate-400 uppercase shrink-0">
                      {file.language}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Code Viewer Column */}
        <div className="lg:col-span-8 cyber-card rounded-2xl border border-cyan-500/30 overflow-hidden flex flex-col">
          
          {/* Code Viewer Header */}
          <div className="p-3.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <FileCode className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="text-xs font-mono font-bold text-slate-200 truncate">
                {selectedFile ? selectedFile.path : "Handoff Bundle Unavailable"}
              </span>
              {selectedFile && (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 border border-slate-800 text-cyan-300 uppercase">
                  {selectedFile.language}
                </span>
              )}
            </div>

            <button
              onClick={handleCopy}
              disabled={!selectedFile}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700 text-xs font-mono text-slate-300 flex items-center gap-1.5 transition-all shrink-0 hover:border-cyan-500/40"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>

          {/* Description bar */}
          <div className="px-4 py-2 bg-slate-950/60 border-b border-slate-800/80 text-xs font-sans text-slate-400">
            {selectedFile
              ? selectedFile.description
              : "Static handoff bundle data (src/data/bundleFiles.ts) is not present in this workspace."}
          </div>

          {/* Code Body */}
          <div className="p-4 bg-slate-950/95 overflow-x-auto flex-1 max-h-[460px] overflow-y-auto">
            {selectedFile ? (
              <pre className="text-xs font-mono-tech text-cyan-200/90 leading-relaxed">
                {selectedFile.content}
              </pre>
            ) : (
              <p className="text-xs font-mono text-slate-500">
                Restore src/data/bundleFiles.ts to browse and export the static handoff archive.
              </p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
