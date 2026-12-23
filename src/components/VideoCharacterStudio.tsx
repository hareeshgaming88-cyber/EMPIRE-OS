// File: src/components/VideoCharacterStudio.tsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Video,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  Download,
  Copy,
  Check,
  User,
  Film,
  Clock,
  Cpu,
  XCircle,
  AlertTriangle,
  Loader2,
  Layers,
} from "lucide-react";

interface VideoStoryboardBeat {
  beatIndex: number;
  timeRangeSec: string;
  caption: string;
  visualFocus: string;
  cameraMotion: string;
}

interface VideoStoryboardPlan {
  title: string;
  subtitle: string;
  hudBadge: string;
  motionStyle: "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN";
  beats: VideoStoryboardBeat[];
  directorModel: string;
}

interface VideoGenerationJob {
  jobId: string;
  prompt: string;
  characterName?: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  durationSeconds: number;
  fps: 30 | 60;
  resolution?: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  progressPercent: number;
  engineMode?: string;
  videoUrl?: string;
  previewThumbnailUrl?: string;
  outputFileName?: string;
  fileSizeBytes?: number;
  storyboard?: VideoStoryboardPlan;
  error?: string;
  createdAt: number;
  completedAt?: number;
}

interface PipelineStatus {
  online: boolean;
  ffmpegAvailable: boolean;
  aiDirectorAvailable: boolean;
  engine: string;
  completedJobs: number;
}

interface CharacterProfile {
  id: string;
  name: string;
  title: string;
  role: string;
  voiceModel: string;
  badgeClasses: string;
  frameClasses: string;
  iconClasses: string;
  tagClasses: string;
  bio: string;
  defaultPrompt: string;
}

const CHARACTERS: CharacterProfile[] = [
  {
    id: "char_kage",
    name: "KAGE // ZERO-01",
    title: "Autonomous Stealth Netrunner",
    role: "Offensive Recon & Cipher Breach",
    voiceModel: "Vocoder Synthesizer v4.2",
    badgeClasses: "bg-cyan-500/15 border-cyan-400 text-cyan-300",
    frameClasses: "border-cyan-400 bg-cyan-500/10 shadow-[0_0_30px_rgba(0,229,255,0.25)]",
    iconClasses: "text-cyan-400",
    tagClasses: "bg-slate-950 border-cyan-400 text-cyan-300",
    bio: "Sub-orbital infiltration sentinel designed for automated network topology reconnaissance and air-gapped IPC execution.",
    defaultPrompt:
      "Cinematic orbital sweep over a neon cyberpunk metropolis in heavy rain, glowing holographic telemetry rings and HUD scanlines, 60fps.",
  },
  {
    id: "char_aegis",
    name: "AEGIS // GUARDIAN",
    title: "Quantum KMS Key Custodian",
    role: "Zero-Trust Encryption & Audit",
    voiceModel: "Tactical Resonant Voice Matrix",
    badgeClasses: "bg-emerald-500/15 border-emerald-400 text-emerald-300",
    frameClasses: "border-emerald-400 bg-emerald-500/10 shadow-[0_0_30px_rgba(16,185,129,0.25)]",
    iconClasses: "text-emerald-400",
    tagClasses: "bg-slate-950 border-emerald-400 text-emerald-300",
    bio: "Hardened cybersecurity sentinel enforcing hardware KMS signatures, cryptographic key rotation, and isolated memory sandbox policies.",
    defaultPrompt:
      "High-angle radar sweep around emerald holographic defense shields rotating inside a zero-trust quantum vault, volumetric laser telemetry.",
  },
  {
    id: "char_valkyrie",
    name: "VALKYRIE // MACH-9",
    title: "Avionics Flight Commander",
    role: "Supersonic Tactical Vectoring",
    voiceModel: "Deep Command Vocoder",
    badgeClasses: "bg-rose-500/15 border-rose-400 text-rose-300",
    frameClasses: "border-rose-400 bg-rose-500/10 shadow-[0_0_30px_rgba(244,63,94,0.25)]",
    iconClasses: "text-rose-400",
    tagClasses: "bg-slate-950 border-rose-400 text-rose-300",
    bio: "Avionics neural pilot monitoring supersonic Mach 1.4+ telemetry, radar pulse arrays, and emergency countermeasure flare deployment.",
    defaultPrompt:
      "Supersonic warp corridor flight at Mach 1.4, crimson afterburner grid horizon, tactical avionics HUD reticle lock-on sequence.",
  },
];

export const VideoCharacterStudio: React.FC = () => {
  const [selectedChar, setSelectedChar] = useState<CharacterProfile>(CHARACTERS[0]);
  const [videoPrompt, setVideoPrompt] = useState(CHARACTERS[0].defaultPrompt);
  const [aspectRatio, setAspectRatio] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [fpsPreset, setFpsPreset] = useState<"60fps" | "30fps">("30fps");
  const [durationSeconds, setDurationSeconds] = useState<4 | 6 | 8>(4);
  const [copiedScript, setCopiedScript] = useState(false);

  const [pipelineStatus, setPipelineStatus] = useState<PipelineStatus | null>(null);
  const [recentJobs, setRecentJobs] = useState<VideoGenerationJob[]>([]);
  const [activeJob, setActiveJob] = useState<VideoGenerationJob | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadJobsAndStatus = useCallback(async () => {
    try {
      const [statusRes, jobsRes] = await Promise.all([
        fetch("/api/video/status"),
        fetch("/api/video/jobs"),
      ]);
      if (statusRes.ok) {
        const st = await statusRes.json();
        setPipelineStatus(st);
      }
      if (jobsRes.ok) {
        const data = await jobsRes.json();
        const list: VideoGenerationJob[] = Array.isArray(data.jobs) ? data.jobs : [];
        setRecentJobs(list);
        setActiveJob((prev) => {
          if (prev) {
            const updated = list.find((j) => j.jobId === prev.jobId);
            return updated || prev;
          }
          return list.find((j) => j.status === "COMPLETED" && j.videoUrl) || list[0] || null;
        });
      }
    } catch {
      // Transient fetch failure handled gracefully
    }
  }, []);

  useEffect(() => {
    loadJobsAndStatus();
    return () => stopPolling();
  }, [loadJobsAndStatus, stopPolling]);

  const startPollingJob = useCallback(
    (jobId: string) => {
      stopPolling();
      pollTimerRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/video/jobs/${encodeURIComponent(jobId)}`);
          if (!res.ok) return;
          const data = await res.json();
          if (data.job) {
            setActiveJob(data.job);
            if (data.job.status === "COMPLETED" || data.job.status === "FAILED") {
              stopPolling();
              setIsSubmitting(false);
              if (data.job.status === "FAILED" && data.job.error) {
                setRenderError(data.job.error);
              }
              loadJobsAndStatus();
            }
          }
        } catch {
          // keep polling briefly
        }
      }, 350);
    },
    [loadJobsAndStatus, stopPolling]
  );

  const handleSelectChar = (c: CharacterProfile) => {
    setSelectedChar(c);
    setVideoPrompt(c.defaultPrompt);
  };

  const handleCopyScript = () => {
    navigator.clipboard.writeText(
      `// Empire OS Video Studio Metadata\nCharacter: ${selectedChar.name}\nAspect: ${aspectRatio} | ${durationSeconds}s @ ${fpsPreset}\nPrompt: ${videoPrompt}`
    );
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleGenerateVideo = async () => {
    const trimmed = videoPrompt.trim();
    if (!trimmed) {
      setRenderError("Enter a scene prompt before starting the video renderer.");
      return;
    }

    setRenderError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/video/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          characterName: selectedChar.name,
          aspectRatio,
          durationSeconds,
          fps: fpsPreset === "60fps" ? 60 : 30,
          waitForCompletion: false,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.job) {
        throw new Error(data.error || "Failed to dispatch render job.");
      }

      setActiveJob(data.job);
      if (data.job.status === "COMPLETED") {
        setIsSubmitting(false);
        loadJobsAndStatus();
      } else if (data.job.status === "FAILED") {
        setIsSubmitting(false);
        setRenderError(data.job.error || "Video synthesis failed.");
      } else {
        startPollingJob(data.job.jobId);
      }
    } catch (err: any) {
      setIsSubmitting(false);
      setRenderError(err?.message || "Video generation request failed.");
    }
  };

  const handleCancelRender = async () => {
    if (!activeJob) return;
    try {
      await fetch(`/api/video/jobs/${encodeURIComponent(activeJob.jobId)}/cancel`, {
        method: "POST",
      });
      stopPolling();
      setIsSubmitting(false);
      loadJobsAndStatus();
    } catch {
      // ignore
    }
  };

  const handleTogglePlayback = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleReplay = () => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = 0;
    el.play().catch(() => {});
    setIsPlaying(true);
  };

  const isRendering =
    isSubmitting || activeJob?.status === "QUEUED" || activeJob?.status === "PROCESSING";
  const hasPlayableVideo = Boolean(
    activeJob && activeJob.status === "COMPLETED" && activeJob.videoUrl
  );

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.3)] shrink-0">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold font-hud text-slate-100 flex flex-wrap items-center gap-2">
              <span>AI VIDEO & CHARACTER STUDIO</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                {pipelineStatus?.ffmpegAvailable ? "FFMPEG H.264 ONLINE" : "VIDEO PIPELINE READY"}
              </span>
            </h3>
            <p className="text-xs font-mono text-slate-400">
              AI Storyboard Director + real MP4 H.264/AAC video synthesis saved cleanly per job.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyScript}
            className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-cyan-300 text-xs font-mono flex items-center gap-1.5 transition-all"
          >
            {copiedScript ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedScript ? "METADATA COPIED" : "EXPORT METADATA"}</span>
          </button>

          {isRendering && activeJob && (
            <button
              onClick={handleCancelRender}
              className="px-3.5 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/50 text-rose-200 text-xs font-mono flex items-center gap-1.5 transition-all"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>CANCEL RENDER</span>
            </button>
          )}

          <button
            onClick={handleGenerateVideo}
            disabled={isRendering}
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 text-xs font-hud font-bold transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
          >
            {isRendering ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>
              {isRendering
                ? `RENDERING ${activeJob?.progressPercent ?? 10}%`
                : "SYNTHESIZE VIDEO"}
            </span>
          </button>
        </div>
      </div>

      {renderError && (
        <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-500/40 flex items-center gap-2.5 text-xs font-mono text-rose-200">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{renderError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Character Roster */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">
              AVATAR SENTINELS ({CHARACTERS.length})
            </span>
            <span className="text-[10px] font-mono text-cyan-400">
              RENDERS: {recentJobs.filter((j) => j.status === "COMPLETED").length}
            </span>
          </div>

          <div className="space-y-2.5">
            {CHARACTERS.map((char) => {
              const isSelected = char.id === selectedChar.id;
              return (
                <button
                  key={char.id}
                  onClick={() => handleSelectChar(char)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center gap-3.5 ${
                    isSelected
                      ? "bg-cyan-950/60 border-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.2)]"
                      : "bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-hud font-bold text-sm shrink-0 border ${char.badgeClasses}`}
                  >
                    {char.name[0]}
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-hud font-bold text-slate-100 truncate">
                      {char.name}
                    </h4>
                    <p className="text-[11px] font-mono text-slate-400 truncate">
                      {char.title}
                    </p>
                    <span className="text-[10px] font-mono text-cyan-400 block mt-0.5">
                      {char.voiceModel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Character Bio Card */}
          <div className="cyber-card p-4 rounded-xl border border-slate-800 bg-slate-950/80 space-y-2">
            <h4 className="text-xs font-hud font-bold text-slate-200 uppercase flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-cyan-400" />
              <span>SENTINEL PROFILE MATRIX</span>
            </h4>
            <p className="text-xs font-mono text-slate-300 leading-relaxed">
              {selectedChar.bio}
            </p>
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>SPECIALTY:</span>
              <span className="text-cyan-300 font-bold">{selectedChar.role}</span>
            </div>
          </div>

          {/* Recent Renders Gallery */}
          {recentJobs.length > 0 && (
            <div className="cyber-card p-4 rounded-xl border border-slate-800 bg-slate-950/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-hud font-bold text-slate-200 uppercase flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                  <span>RECENT RENDERS</span>
                </h4>
                <span className="text-[10px] font-mono text-slate-400">
                  {recentJobs.length} SAVED
                </span>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {recentJobs.slice(0, 6).map((job) => (
                  <button
                    key={job.jobId}
                    onClick={() => {
                      setActiveJob(job);
                      setRenderError(job.error || null);
                    }}
                    className={`w-full text-left p-2 rounded-lg border text-[11px] font-mono transition-all flex items-center justify-between gap-2 ${
                      activeJob?.jobId === job.jobId
                        ? "bg-cyan-950/50 border-cyan-500/60 text-cyan-200"
                        : "bg-slate-900/70 border-slate-800 hover:border-slate-700 text-slate-300"
                    }`}
                  >
                    <span className="truncate">{job.storyboard?.title || job.prompt}</span>
                    <span
                      className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded ${
                        job.status === "COMPLETED"
                          ? "bg-emerald-950 text-emerald-300"
                          : job.status === "FAILED"
                          ? "bg-rose-950 text-rose-300"
                          : "bg-cyan-950 text-cyan-300"
                      }`}
                    >
                      {job.status === "COMPLETED"
                        ? `${job.durationSeconds}s MP4`
                        : job.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Real Video Player Stage & Prompt Director */}
        <div className="lg:col-span-8 cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 space-y-5">
          {/* Video Player Stage */}
          <div className="relative rounded-xl border border-cyan-500/40 bg-[#07090E] overflow-hidden aspect-video flex flex-col items-center justify-center text-center shadow-[0_0_30px_rgba(0,229,255,0.1)]">
            {hasPlayableVideo && !isRendering ? (
              <video
                ref={videoRef}
                key={activeJob!.jobId}
                src={activeJob!.videoUrl}
                poster={activeJob!.previewThumbnailUrl}
                controls
                autoPlay
                loop
                playsInline
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <>
                <div className="relative z-10 flex flex-col items-center space-y-3 p-6">
                  <div
                    className={`w-24 h-24 rounded-2xl border-2 flex items-center justify-center relative ${selectedChar.frameClasses} ${
                      isRendering ? "animate-pulse" : ""
                    }`}
                  >
                    <Cpu className={`w-12 h-12 ${selectedChar.iconClasses}`} />
                    <div
                      className={`absolute -bottom-2 px-2 py-0.5 rounded text-[9px] font-mono font-extrabold uppercase border ${selectedChar.tagClasses}`}
                    >
                      {isRendering ? "RENDERING" : "STAGE READY"}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm sm:text-base font-hud font-extrabold text-slate-100 tracking-wider">
                      {selectedChar.name}
                    </h3>
                    <p className="text-xs font-mono text-cyan-300">{selectedChar.title}</p>
                  </div>

                  {isRendering ? (
                    <div className="w-64 space-y-2">
                      <div className="w-full h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 transition-all duration-300"
                          style={{ width: `${Math.max(8, activeJob?.progressPercent || 12)}%` }}
                        />
                      </div>
                      <p className="text-[11px] font-mono text-cyan-300">
                        Encoding H.264 MP4 stream ({activeJob?.progressPercent || 10}%)...
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400 bg-slate-900/80 px-3 py-1 rounded-full border border-slate-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span>
                        READY • {aspectRatio} • {durationSeconds}S • {fpsPreset.toUpperCase()}
                      </span>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Playback, Download & Output Format Controls */}
          <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {hasPlayableVideo && (
                <>
                  <button
                    onClick={handleTogglePlayback}
                    className="p-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500 hover:text-slate-950 border border-cyan-500/40 text-cyan-300 transition-all"
                    title={isPlaying ? "Pause video" : "Play video"}
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                  <button
                    onClick={handleReplay}
                    className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200"
                    title="Restart video"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={activeJob!.videoUrl}
                    download={activeJob!.outputFileName || "empire-video.mp4"}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[11px] font-mono flex items-center gap-1.5 transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>DOWNLOAD MP4</span>
                  </a>
                </>
              )}
              {activeJob?.resolution && (
                <span className="text-[11px] font-mono text-slate-400">
                  {activeJob.resolution} • {activeJob.fps}fps
                  {activeJob.fileSizeBytes
                    ? ` • ${(activeJob.fileSizeBytes / 1024).toFixed(0)} KB`
                    : ""}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              {/* Duration selector */}
              <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-800">
                <Clock className="w-3 h-3 text-slate-400 mx-1" />
                {([4, 6, 8] as const).map((sec) => (
                  <button
                    key={sec}
                    onClick={() => setDurationSeconds(sec)}
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      durationSeconds === sec
                        ? "bg-cyan-500 text-slate-950 font-bold"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              {/* FPS toggle */}
              <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-800">
                {(["30fps", "60fps"] as const).map((fps) => (
                  <button
                    key={fps}
                    onClick={() => setFpsPreset(fps)}
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      fpsPreset === fps
                        ? "bg-cyan-500 text-slate-950 font-bold"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {fps}
                  </button>
                ))}
              </div>

              {/* Aspect ratio presets */}
              <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-800">
                {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
                  <button
                    key={ratio}
                    onClick={() => setAspectRatio(ratio)}
                    className={`px-2 py-0.5 rounded text-[10px] ${
                      aspectRatio === ratio
                        ? "bg-cyan-500 text-slate-950 font-bold"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Prompt Director Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <label className="text-slate-400 uppercase flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-cyan-400" />
                <span>CINEMATIC PROMPT DIRECTOR:</span>
              </label>
              <span className="text-cyan-400">
                {activeJob?.storyboard?.directorModel
                  ? `DIRECTOR: ${activeJob.storyboard.directorModel.toUpperCase()}`
                  : "GEMINI 4 HYDROGEN + FFMPEG X264"}
              </span>
            </div>

            <textarea
              value={videoPrompt}
              onChange={(e) => setVideoPrompt(e.target.value)}
              rows={3}
              placeholder="Describe the scene, camera motion, subject, lighting, and atmosphere..."
              className="w-full p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-mono text-slate-200 focus:border-cyan-400 focus:outline-none leading-relaxed"
            />
          </div>

          {/* Storyboard Beats Panel */}
          {activeJob?.storyboard?.beats && activeJob.storyboard.beats.length > 0 && (
            <div className="space-y-2 pt-1 border-t border-slate-800/80">
              <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                <span className="uppercase">
                  DIRECTED STORYBOARD ({activeJob.storyboard.motionStyle})
                </span>
                <span className="text-cyan-300">{activeJob.storyboard.title}</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {activeJob.storyboard.beats.map((beat) => (
                  <div
                    key={beat.beatIndex}
                    className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1 text-left"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-cyan-400">
                      <span>BEAT 0{beat.beatIndex}</span>
                      <span>{beat.timeRangeSec}</span>
                    </div>
                    <p className="text-xs font-semibold text-slate-100">{beat.caption}</p>
                    <p className="text-[11px] font-mono text-slate-400">{beat.visualFocus}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
