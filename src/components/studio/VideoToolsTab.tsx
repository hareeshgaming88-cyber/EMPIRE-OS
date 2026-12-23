import React, { useState, useRef, useEffect } from "react";
import { subscribeTabActions } from "../../state/appActionBus";
import {
  Upload,
  Scissors,
  Download,
  Play,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Subtitles,
  FileText,
  ArrowRight,
  Mic,
} from "lucide-react";

interface ScriptSection {
  timestamp: string;
  label: string;
  spokenText: string;
  visualCue: string;
}

interface GeneratedScript {
  title: string;
  hooks: string[];
  sections: ScriptSection[];
  cta: string;
  hashtags: string[];
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${ms}`;
}

function srtToVtt(srt: string): string {
  const body = srt.replace(/\r\n/g, "\n").replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return `WEBVTT\n\n${body}`;
}

export const VideoToolsTab: React.FC = () => {
  // Video upload & trimmer state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [isLoopingTrim, setIsLoopingTrim] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedUrl, setExportedUrl] = useState<string | null>(null);
  const [exportedSizeMb, setExportedSizeMb] = useState<string | null>(null);
  const [trimError, setTrimError] = useState<string | null>(null);

  // Subtitles (SRT) state
  const [transcriptInput, setTranscriptInput] = useState("");
  const [subtitleLang, setSubtitleLang] = useState("English");
  const [srtOutput, setSrtOutput] = useState("");
  const [vttTrackUrl, setVttTrackUrl] = useState<string | null>(null);
  const [cueCount, setCueCount] = useState(0);
  const [isGeneratingSrt, setIsGeneratingSrt] = useState(false);
  const [srtError, setSrtError] = useState<string | null>(null);
  const [srtModel, setSrtModel] = useState<string | null>(null);

  // Script & Hooks Writer state
  const [scriptTopic, setScriptTopic] = useState("");
  const [scriptFormat, setScriptFormat] = useState("YouTube Short / Reel");
  const [scriptDuration, setScriptDuration] = useState("60 seconds");
  const [scriptTone, setScriptTone] = useState("Engaging & Clear");
  const [scriptResult, setScriptResult] = useState<GeneratedScript | null>(null);
  const [scriptModel, setScriptModel] = useState<string | null>(null);
  const [isWritingScript, setIsWritingScript] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
      if (vttTrackUrl) URL.revokeObjectURL(vttTrackUrl);
    };
  }, [videoUrl, exportedUrl, vttTrackUrl]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard denial
    }
  };

  const downloadBlob = (filename: string, content: BlobPart, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleVideoUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setTrimError("Please upload a valid video file (MP4, WebM, MOV).");
      return;
    }
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    const nextUrl = URL.createObjectURL(file);
    setVideoUrl(nextUrl);
    setVideoFile(file);
    setExportedUrl(null);
    setExportedSizeMb(null);
    setTrimError(null);
    setTrimStart(0);
    setTrimEnd(0);
    setDuration(0);
    setIsLoopingTrim(false);
  };

  const handleLoadedMetadata = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const dur = Number.isFinite(vid.duration) ? vid.duration : 0;
    setDuration(dur);
    setTrimStart(0);
    setTrimEnd(dur);
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid) return;
    setCurrentTime(vid.currentTime);
    if (isLoopingTrim && trimEnd > trimStart && vid.currentTime >= trimEnd) {
      vid.currentTime = trimStart;
    }
  };

  const handlePreviewTrim = () => {
    const vid = videoRef.current;
    if (!vid || trimEnd <= trimStart) return;
    setIsLoopingTrim(true);
    vid.currentTime = trimStart;
    void vid.play().catch(() => {});
  };

  const handleExportTrimmed = async () => {
    const vid = videoRef.current;
    if (!vid || !videoUrl || trimEnd <= trimStart || isExporting) return;

    const captureFn = (vid as any).captureStream || (vid as any).mozCaptureStream;
    if (typeof captureFn !== "function" || typeof MediaRecorder === "undefined") {
      setTrimError(
        "Your browser does not support in-browser stream recording. Please use Chrome, Edge, or Firefox."
      );
      return;
    }

    setTrimError(null);
    setIsExporting(true);
    setExportProgress(0);
    setIsLoopingTrim(false);
    if (exportedUrl) {
      URL.revokeObjectURL(exportedUrl);
      setExportedUrl(null);
    }

    try {
      vid.pause();
      vid.currentTime = trimStart;
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          vid.removeEventListener("seeked", onSeeked);
          resolve();
        };
        vid.addEventListener("seeked", onSeeked);
      });

      const stream: MediaStream = captureFn.call(vid);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
        ? "video/webm;codecs=vp8,opus"
        : "video/webm";

      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      const clipLength = Math.max(0.2, trimEnd - trimStart);
      recorder.start(100);
      await vid.play();

      await new Promise<void>((resolve) => {
        const tick = setInterval(() => {
          const pct = Math.min(100, Math.round(((vid.currentTime - trimStart) / clipLength) * 100));
          setExportProgress(Math.max(0, pct));
          if (vid.currentTime >= trimEnd || vid.ended) {
            clearInterval(tick);
            vid.pause();
            if (recorder.state !== "inactive") recorder.stop();
            resolve();
          }
        }, 80);
      });

      const blob = await donePromise;
      const outUrl = URL.createObjectURL(blob);
      setExportedUrl(outUrl);
      setExportedSizeMb((blob.size / (1024 * 1024)).toFixed(2));
      setExportProgress(100);
    } catch (err: any) {
      setTrimError(err?.message || "Failed to export trimmed video clip.");
    } finally {
      setIsExporting(false);
    }
  };

  const applySrtOutput = (srt: string, count: number, model: string) => {
    setSrtOutput(srt);
    setCueCount(count);
    setSrtModel(model);
    if (vttTrackUrl) URL.revokeObjectURL(vttTrackUrl);
    if (srt.trim()) {
      const vttBlob = new Blob([srtToVtt(srt)], { type: "text/vtt" });
      setVttTrackUrl(URL.createObjectURL(vttBlob));
    } else {
      setVttTrackUrl(null);
    }
  };

  const handleGenerateSrtFromText = async () => {
    if (!transcriptInput.trim() || isGeneratingSrt) return;
    setIsGeneratingSrt(true);
    setSrtError(null);
    const clipDuration = trimEnd > trimStart ? trimEnd - trimStart : duration || 30;
    try {
      const res = await fetch("/api/studio/video-subtitles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcriptText: transcriptInput.trim(),
          durationSeconds: clipDuration,
          language: subtitleLang,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `SRT generation failed (${res.status})`);
      }
      applySrtOutput(String(data.srt || ""), Number(data.cueCount || 0), String(data.model || "gemini-helium"));
    } catch (err: any) {
      setSrtError(err?.message || "Failed to generate subtitles.");
    } finally {
      setIsGeneratingSrt(false);
    }
  };

  const handleAutoTranscribeMediaFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 7 * 1024 * 1024) {
      setSrtError(
        "File is over 7 MB. Please upload a shorter audio/video clip (≤ 7 MB) or paste transcript text below."
      );
      return;
    }
    setIsGeneratingSrt(true);
    setSrtError(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Could not read media file."));
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/studio/video-subtitles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64,
          audioMimeType: file.type || "audio/webm",
          durationSeconds: trimEnd > trimStart ? trimEnd - trimStart : duration || 30,
          language: subtitleLang,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Transcription failed (${res.status})`);
      }
      applySrtOutput(String(data.srt || ""), Number(data.cueCount || 0), String(data.model || "gemini-helium"));
    } catch (err: any) {
      setSrtError(err?.message || "Failed to auto-transcribe media.");
    } finally {
      setIsGeneratingSrt(false);
      if (audioInputRef.current) audioInputRef.current.value = "";
    }
  };

  useEffect(() => {
    return subscribeTabActions("video_tools", (payload) => {
      if (payload.action === "set_subtitle_lang" && payload.parameters?.lang) {
        setSubtitleLang(String(payload.parameters.lang));
        return;
      }
      const topic = String(payload.parameters?.topic || "").trim();
      if (topic && (payload.action === "set_script_topic" || payload.action === "generate_script")) {
        setScriptTopic(topic);
        if (payload.action === "generate_script") {
          void (async () => {
            setIsWritingScript(true);
            setScriptError(null);
            try {
              const res = await fetch("/api/studio/video-script", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  topic,
                  format: scriptFormat,
                  duration: scriptDuration,
                  tone: scriptTone,
                }),
              });
              const data = await res.json();
              if (!res.ok || !data?.success) {
                throw new Error(data?.error || `Script generation failed (${res.status})`);
              }
              setScriptResult(data.script as GeneratedScript);
              setScriptModel(data.model || "gemini-3.5-flash-lite");
            } catch (err: any) {
              setScriptError(err?.message || "Failed to generate script.");
            } finally {
              setIsWritingScript(false);
            }
          })();
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptFormat, scriptDuration, scriptTone]);

  const handleWriteScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scriptTopic.trim() || isWritingScript) return;
    setIsWritingScript(true);
    setScriptError(null);
    try {
      const res = await fetch("/api/studio/video-script", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: scriptTopic.trim(),
          format: scriptFormat,
          duration: scriptDuration,
          tone: scriptTone,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Script generation failed (${res.status})`);
      }
      setScriptResult(data.script as GeneratedScript);
      setScriptModel(data.model || "gemini-helium");
    } catch (err: any) {
      setScriptError(err?.message || "Failed to generate video script.");
    } finally {
      setIsWritingScript(false);
    }
  };

  const formatScriptMarkdown = (s: GeneratedScript) =>
    [
      `# ${s.title}`,
      "",
      "## Opening Hooks",
      ...s.hooks.map((h, i) => `${i + 1}. ${h}`),
      "",
      "## Script",
      ...s.sections.map(
        (sec) => `### ${sec.timestamp} — ${sec.label}\n${sec.spokenText}\n_Visual: ${sec.visualCue}_`
      ),
      "",
      `## Call to Action\n${s.cta}`,
      "",
      s.hashtags.join(" "),
    ].join("\n");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-100 tracking-tight">
            Video Tools
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Trim local videos in your browser, generate SRT subtitles, and write video scripts and hooks.
          </p>
        </div>
        <div className="text-xs text-slate-400 font-mono">
          <span>Browser-side trimmer · WebM export</span>
        </div>
      </div>

      {/* Section 1: In-Browser Video Upload & Trimmer */}
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
            <Scissors className="w-4 h-4 text-sky-400" />
            In-Browser Video Trimmer
          </h3>
          {videoFile && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
            >
              Change video
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => handleVideoUpload(e.target.files?.[0])}
        />

        {!videoUrl ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-44 rounded-xl border border-dashed border-slate-700 hover:border-sky-400/70 bg-slate-950/70 flex flex-col items-center justify-center gap-2 p-6 text-center transition-colors cursor-pointer"
          >
            <Upload className="w-6 h-6 text-slate-400" />
            <span className="text-sm font-medium text-slate-200">
              Upload a local video to trim
            </span>
            <span className="text-xs text-slate-500">
              Processed locally in your browser · MP4, WebM, or MOV
            </span>
          </button>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-slate-800 bg-black">
              <video
                ref={videoRef}
                src={videoUrl}
                controls
                onLoadedMetadata={handleLoadedMetadata}
                onTimeUpdate={handleTimeUpdate}
                className="w-full max-h-[380px] mx-auto"
              >
                {vttTrackUrl && (
                  <track
                    key={vttTrackUrl}
                    kind="subtitles"
                    src={vttTrackUrl}
                    srcLang={
                      /malayalam/i.test(subtitleLang)
                        ? "ml"
                        : /hindi/i.test(subtitleLang)
                        ? "hi"
                        : /tamil/i.test(subtitleLang)
                        ? "ta"
                        : /spanish/i.test(subtitleLang)
                        ? "es"
                        : "en"
                    }
                    label={subtitleLang}
                    default
                  />
                )}
              </video>
            </div>

            {duration > 0 && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        Start: <span className="font-mono tabular-nums text-slate-100">{formatSeconds(trimStart)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setTrimStart(Math.min(currentTime, Math.max(0, trimEnd - 0.2)))}
                        className="text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        Set at playhead
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={duration}
                      step={0.1}
                      value={trimStart}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTrimStart(Math.min(val, Math.max(0, trimEnd - 0.2)));
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        End: <span className="font-mono tabular-nums text-slate-100">{formatSeconds(trimEnd)}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setTrimEnd(Math.max(currentTime, Math.min(duration, trimStart + 0.2)))}
                        className="text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        Set at playhead
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={duration}
                      step={0.1}
                      value={trimEnd}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTrimEnd(Math.max(val, Math.min(duration, trimStart + 0.2)));
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                  <div className="text-xs text-slate-400 font-mono tabular-nums">
                    Selected clip: {formatSeconds(Math.max(0, trimEnd - trimStart))}
                    <span className="mx-2 text-slate-600">·</span>
                    Total: {formatSeconds(duration)}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePreviewTrim}
                      className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{isLoopingTrim ? "Looping Trim" : "Preview Trim"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleExportTrimmed()}
                      disabled={isExporting || trimEnd <= trimStart}
                      className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {isExporting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Exporting {exportProgress}%</span>
                        </>
                      ) : (
                        <>
                          <Scissors className="w-3.5 h-3.5" />
                          <span>Export Trimmed Clip</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {isExporting && (
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-150"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                )}

                {exportedUrl && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-200">
                    <span>
                      Trimmed clip ready ({exportedSizeMb} MB · WebM format).
                    </span>
                    <a
                      href={exportedUrl}
                      download={`trimmed-${(videoFile?.name || "video").replace(/\.[^.]+$/, "")}.webm`}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download WebM</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {trimError && (
          <div
            role="alert"
            className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{trimError}</span>
          </div>
        )}
      </div>

      {/* Section 2: SRT Subtitles Generator */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Subtitles className="w-4 h-4 text-sky-400" />
              Auto-Generate SRT Subtitles
            </h3>
            {srtModel && (
              <span className="text-[11px] font-mono text-slate-400">{srtModel}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              onChange={(e) => void handleAutoTranscribeMediaFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              disabled={isGeneratingSrt}
              className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-100 flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-sky-400" />
              <span>Transcribe Audio/Video Clip (≤ 7 MB)</span>
            </button>

            {videoFile && videoFile.size <= 7 * 1024 * 1024 && (
              <button
                type="button"
                onClick={() => void handleAutoTranscribeMediaFile(videoFile)}
                disabled={isGeneratingSrt}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-sky-300 cursor-pointer"
              >
                Use Uploaded Video
              </button>
            )}

            <select
              value={subtitleLang}
              onChange={(e) => setSubtitleLang(e.target.value)}
              aria-label="Subtitle language"
              className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-400 ml-auto"
            >
              <option value="English">English</option>
              <option value="Malayalam">Malayalam</option>
              <option value="Hindi">Hindi</option>
              <option value="Spanish">Spanish</option>
              <option value="French">French</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="srt-transcript" className="block text-xs text-slate-400">
              Or paste dialogue / transcript text to time into SRT cues
            </label>
            <textarea
              id="srt-transcript"
              rows={4}
              value={transcriptInput}
              onChange={(e) => setTranscriptInput(e.target.value)}
              placeholder="Paste your spoken script here, or generate one on the right and click 'Send to Subtitles'..."
              className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
            />
            <button
              type="button"
              onClick={() => void handleGenerateSrtFromText()}
              disabled={isGeneratingSrt || !transcriptInput.trim()}
              className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {isGeneratingSrt ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating SRT...</span>
                </>
              ) : (
                <span>Generate SRT</span>
              )}
            </button>
          </div>

          {srtError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{srtError}</span>
            </div>
          )}

          {srtOutput && (
            <div className="space-y-2 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400 font-mono tabular-nums">
                  {cueCount} cues ready · synced to video player
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText("srt", srtOutput)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "srt" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBlob("subtitles.srt", srtOutput, "text/plain;charset=utf-8")}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download .srt</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                value={srtOutput}
                onChange={(e) => {
                  const next = e.target.value;
                  const count = next.split(/\n\s*\n/).filter((b) => b.includes("-->")).length;
                  applySrtOutput(next, count, srtModel || "edited");
                }}
                aria-label="Editable SRT subtitle output"
                className="w-full rounded-xl bg-slate-950 border border-slate-800 p-3 font-mono text-xs text-slate-200 focus:outline-none focus:border-sky-400 resize-none"
              />
            </div>
          )}
        </div>

        {/* Section 3: AI Script & Hooks Writer */}
        <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-400" />
              AI Script & Hooks Writer
            </h3>
            {scriptModel && (
              <span className="text-[11px] font-mono text-slate-400">{scriptModel}</span>
            )}
          </div>

          <form onSubmit={handleWriteScript} className="space-y-3">
            <div>
              <label htmlFor="script-topic" className="block text-xs text-slate-400 mb-1">
                Video topic
              </label>
              <input
                id="script-topic"
                type="text"
                value={scriptTopic}
                onChange={(e) => setScriptTopic(e.target.value)}
                placeholder="e.g., 3 keyboard shortcuts that save an hour every day"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={scriptFormat}
                onChange={(e) => setScriptFormat(e.target.value)}
                aria-label="Video format"
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
              >
                <option>YouTube Short / Reel</option>
                <option>YouTube Video</option>
                <option>Product Demo</option>
                <option>Tutorial</option>
              </select>
              <select
                value={scriptDuration}
                onChange={(e) => setScriptDuration(e.target.value)}
                aria-label="Target duration"
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
              >
                <option>30 seconds</option>
                <option>60 seconds</option>
                <option>3 minutes</option>
                <option>8 minutes</option>
              </select>
              <select
                value={scriptTone}
                onChange={(e) => setScriptTone(e.target.value)}
                aria-label="Script tone"
                className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
              >
                <option>Engaging & Clear</option>
                <option>Calm Educational</option>
                <option>High-Energy</option>
                <option>Storytelling</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={isWritingScript || !scriptTopic.trim()}
              className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-sm font-semibold flex items-center gap-2 cursor-pointer"
            >
              {isWritingScript ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Writing Script...</span>
                </>
              ) : (
                <>
                  <span>Generate Script & Hooks</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {scriptError && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{scriptError}</span>
            </div>
          )}

          {scriptResult && (
            <div className="space-y-4 pt-4 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-white">{scriptResult.title}</h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const spoken = [
                        scriptResult.hooks[0] || "",
                        ...scriptResult.sections.map((s) => s.spokenText),
                        scriptResult.cta,
                      ]
                        .filter(Boolean)
                        .join(" ");
                      setTranscriptInput(spoken);
                    }}
                    className="text-xs text-sky-400 hover:text-sky-300 cursor-pointer"
                  >
                    Send to Subtitles
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText("script", formatScriptMarkdown(scriptResult))}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === "script" ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob("video-script.md", formatScriptMarkdown(scriptResult), "text/markdown;charset=utf-8")
                    }
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>.md</span>
                  </button>
                </div>
              </div>

              {scriptResult.hooks.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-slate-400">Opening Hooks</p>
                  <ol className="space-y-1.5 text-xs text-slate-200 list-decimal list-inside">
                    {scriptResult.hooks.map((hook, i) => (
                      <li key={i} className="leading-relaxed">
                        {hook}
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              <div className="divide-y divide-slate-800 border-t border-b border-slate-800">
                {scriptResult.sections.map((sec, idx) => (
                  <div key={idx} className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                    <div className="sm:col-span-3 font-mono tabular-nums text-sky-400">
                      <div>{sec.timestamp}</div>
                      <div className="font-sans text-slate-400 mt-0.5">{sec.label}</div>
                    </div>
                    <div className="sm:col-span-9 space-y-1">
                      <p className="text-slate-100 leading-relaxed">{sec.spokenText}</p>
                      <p className="text-slate-500">Visual: {sec.visualCue}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="text-xs space-y-1">
                <p className="text-slate-300">
                  <span className="text-slate-500">CTA: </span>
                  {scriptResult.cta}
                </p>
                {scriptResult.hashtags.length > 0 && (
                  <p className="text-slate-400 font-mono">{scriptResult.hashtags.join(" ")}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
