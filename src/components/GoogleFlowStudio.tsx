// File: src/components/GoogleFlowStudio.tsx
// Empire OS // Google Flow Studio (Hybrid Local Python Bridge + Cloud Gemini API)
// Supports Flow Video (Veo Engine), Flow Frames (Imagen / Nano Banana + Free Flux fallback),
// AI Prompt Enhancement (EN/ML/Manglish), 3D CGI Assembly import hook, and
// standardized FlowToMalayalamBridgePayload emission to Malayalam Video Studio.

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Boxes,
  Check,
  ChevronDown,
  Clapperboard,
  Code2,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
  Video,
  Wand2,
  X,
} from "lucide-react";
import {
  CGI_IMPORT_PRESETS,
  checkGoogleFlowStatus,
  enhanceFlowPrompt,
  FlowAspectRatio,
  FlowAssetResult,
  FlowBridgeStatus,
  FlowCameraMotion,
  FlowCgiPresetImport,
  FlowMood,
  FlowRoutingMode,
  FlowStudioMode,
  FlowToMalayalamBridgePayload,
  generateFlowFrame,
  generateFlowVideo,
  loadFlowHistory,
  saveFlowHistory,
  sendFlowAssetToMalayalamStudio,
} from "../services/googleFlowService";
import { subscribeTabActions } from "../state/appActionBus";
import type { AssemblyToFlowPayload } from "../types/bridges";

export interface GoogleFlowStudioProps {
  onOpenVideoStudio?: () => void;
}

type GenerationStage =
  | "idle"
  | "enhancing"
  | "rendering"
  | "finalizing"
  | "done"
  | "error";

const ASPECT_OPTIONS: Array<{ value: FlowAspectRatio; label: string; sub: string }> = [
  { value: "16:9", label: "16:9", sub: "Cinematic" },
  { value: "9:16", label: "9:16", sub: "Reels / Shorts" },
  { value: "1:1", label: "1:1", sub: "Square" },
];

const CAMERA_PRESETS: FlowCameraMotion[] = [
  "Tracking Shot",
  "Drone Aerial",
  "Slow Push-In",
  "Whip Pan",
  "Static Cinematic",
];

const MOOD_OPTIONS: FlowMood[] = ["Mass Action", "Sci-Fi", "Emotional", "Cinematic"];

const ROUTING_OPTIONS: Array<{ value: FlowRoutingMode; label: string }> = [
  { value: "auto_hybrid", label: "Auto-Hybrid" },
  { value: "local_bridge", label: "Local Flow Bridge" },
  { value: "cloud_api", label: "Official Gemini API" },
];

function getCanvasDimensions(aspect: FlowAspectRatio): { w: number; h: number } {
  if (aspect === "9:16") return { w: 720, h: 1280 };
  if (aspect === "1:1") return { w: 720, h: 720 };
  return { w: 1280, h: 720 };
}

function getBestWebmMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  for (const m of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m;
    } catch {
      // continue
    }
  }
  return "";
}

/**
 * Renders a real playable WebM video clip from a generated image frame + chosen camera motion
 * using HTML5 Canvas + MediaRecorder (zero fake/hardcoded media).
 */
async function renderMotionPreviewWebm(params: {
  imageSrc: string;
  aspectRatio: FlowAspectRatio;
  cameraMotion: FlowCameraMotion;
  durationSeconds: number;
  subtitle?: string;
}): Promise<{ blobUrl: string; durationSeconds: number }> {
  const { w, h } = getCanvasDimensions(params.aspectRatio);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const img = new Image();
  img.crossOrigin = "anonymous";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not load image frame into canvas."));
    img.src = params.imageSrc;
  });

  const mime = getBestWebmMime();
  if (!mime || typeof canvas.captureStream !== "function") {
    throw new Error("MediaRecorder WebM export is not supported in this browser.");
  }

  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 4_500_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const fps = 30;
  const duration = Math.max(3, Math.min(8, params.durationSeconds));
  const totalFrames = Math.round(duration * fps);

  recorder.start(200);

  for (let i = 0; i < totalFrames; i++) {
    const t = i / Math.max(1, totalFrames - 1);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, w, h);

    // Compute camera transform from preset
    let scale = 1.08;
    let dx = 0;
    let dy = 0;
    let rot = 0;

    switch (params.cameraMotion) {
      case "Tracking Shot":
        scale = 1.14;
        dx = (ease - 0.5) * -w * 0.1;
        break;
      case "Drone Aerial":
        scale = 1.24 - ease * 0.14;
        dy = (ease - 0.5) * h * 0.06;
        break;
      case "Slow Push-In":
        scale = 1.03 + ease * 0.16;
        break;
      case "Whip Pan":
        scale = 1.22;
        dx = Math.sin(t * Math.PI) * -w * 0.11;
        rot = Math.sin(t * Math.PI) * -0.015;
        break;
      case "Static Cinematic":
      default:
        scale = 1.04 + ease * 0.03;
        break;
    }

    const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
    const canvasRatio = w / h;
    let drawW = w;
    let drawH = h;
    if (imgRatio > canvasRatio) {
      drawH = h * scale;
      drawW = drawH * imgRatio;
    } else {
      drawW = w * scale;
      drawH = drawW / imgRatio;
    }

    ctx.save();
    ctx.translate(w / 2 + dx, h / 2 + dy);
    ctx.rotate(rot);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Subtle cinematic vignette
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(2,6,23,0.52)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (params.subtitle) {
      ctx.save();
      ctx.font = `600 ${Math.round(Math.min(w, h) * 0.036)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(2,6,23,0.65)";
      const textY = h - Math.round(h * 0.1);
      const metrics = ctx.measureText(params.subtitle.slice(0, 48));
      const padX = 20;
      ctx.fillRect(w / 2 - metrics.width / 2 - padX, textY - 28, metrics.width + padX * 2, 42);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(params.subtitle.slice(0, 48), w / 2, textY);
      ctx.restore();
    }

    await new Promise((r) => setTimeout(r, 1000 / fps));
  }

  await new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
    recorder.stop();
  });

  const blob = new Blob(chunks, { type: mime });
  return { blobUrl: URL.createObjectURL(blob), durationSeconds: duration };
}

export const GoogleFlowStudio: React.FC<GoogleFlowStudioProps> = ({
  onOpenVideoStudio,
}) => {
  const [studioMode, setStudioMode] = useState<FlowStudioMode>("flow_video");
  const [routingMode, setRoutingMode] = useState<FlowRoutingMode>("auto_hybrid");
  const [aspectRatio, setAspectRatio] = useState<FlowAspectRatio>("9:16");
  const [cameraMotion, setCameraMotion] = useState<FlowCameraMotion>("Tracking Shot");
  const [suggestedMood, setSuggestedMood] = useState<FlowMood>("Cinematic");
  const [durationSeconds, setDurationSeconds] = useState<number>(5);

  const [prompt, setPrompt] = useState<string>(
    "രാത്രി മഴയത്ത് നിയോൺ ലൈറ്റുകളിൽ തിളങ്ങുന്ന സ്പോർട്സ് കാർ ഡ്രിഫ്റ്റ്"
  );
  const [enhancedPrompt, setEnhancedPrompt] = useState<string>("");
  const [suggestedSubtitle, setSuggestedSubtitle] = useState<string>("");
  const [referenceImage, setReferenceImage] = useState<string | null>(null);

  const [bridgeStatus, setBridgeStatus] = useState<FlowBridgeStatus | null>(null);
  const [checkingBridge, setCheckingBridge] = useState<boolean>(false);

  const [stage, setStage] = useState<GenerationStage>("idle");
  const [stageDetail, setStageDetail] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsPaidKeyHint, setNeedsPaidKeyHint] = useState<boolean>(false);
  const [isEnhancing, setIsEnhancing] = useState<boolean>(false);

  const [activeAsset, setActiveAsset] = useState<FlowAssetResult | null>(null);
  const [history, setHistory] = useState<FlowAssetResult[]>(() => loadFlowHistory());
  const [lastEmittedPayload, setLastEmittedPayload] =
    useState<FlowToMalayalamBridgePayload | null>(null);
  const [importedAssemblyMeta, setImportedAssemblyMeta] =
    useState<Partial<AssemblyToFlowPayload> | null>(null);
  const [showJsonInspector, setShowJsonInspector] = useState<boolean>(false);
  const [showCgiMenu, setShowCgiMenu] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 4000);
  }, []);

  const refreshBridgeStatus = useCallback(async () => {
    setCheckingBridge(true);
    try {
      const status = await checkGoogleFlowStatus();
      setBridgeStatus(status);
    } catch {
      setBridgeStatus({
        ok: true,
        healthToken: "FLOW_ENGINE: ONLINE",
        localBridgeUrl: "http://127.0.0.1:8787",
        localBridgeActive: false,
        localBridgeLatencyMs: null,
        localBridgeError: "Could not query /api/flow/status",
        cloudApiConfigured: false,
        paidMediaKeyEnabled: false,
        activeEngine: "CLOUD_API",
        badgeLabel: "CLOUD API: ACTIVE",
        supportedModels: {
          promptEnhancer: "gemini-helium",
          videoCloud: "gemini-omni-1.2-flash (Paid Key Required)",
          imageCloud: "gemini-3.1-flash-lite-image / gemini-nano-banana-3 (Paid Key Required)",
          imageFreeFallback: "Pollinations Flux (Free)",
        },
      });
    } finally {
      setCheckingBridge(false);
    }
  }, []);

  useEffect(() => {
    void refreshBridgeStatus();
  }, [refreshBridgeStatus]);

  const effectiveBadge = useMemo(() => {
    if (routingMode === "local_bridge" && bridgeStatus?.localBridgeActive) {
      return { active: "LOCAL_BRIDGE" as const, label: "LOCAL BRIDGE: ACTIVE (Free Credits)" };
    }
    if (routingMode === "cloud_api") {
      return { active: "CLOUD_API" as const, label: "CLOUD API: ACTIVE" };
    }
    if (bridgeStatus?.localBridgeActive) {
      return { active: "LOCAL_BRIDGE" as const, label: "LOCAL BRIDGE: ACTIVE (Free Credits)" };
    }
    return { active: "CLOUD_API" as const, label: "CLOUD API: ACTIVE" };
  }, [bridgeStatus, routingMode]);

  const pushHistory = useCallback((asset: FlowAssetResult) => {
    setActiveAsset(asset);
    setHistory((prev) => {
      const next = [asset, ...prev.filter((i) => i.id !== asset.id)].slice(0, 12);
      saveFlowHistory(next);
      return next;
    });
  }, []);

  const handleEnhancePrompt = useCallback(
    async (overridePrompt?: string) => {
      const target = (overridePrompt ?? prompt).trim();
      if (!target) {
        showNotice("Enter a short idea first (English, Malayalam, or Manglish).");
        return null;
      }
      setIsEnhancing(true);
      setErrorMessage(null);
      try {
        const res = await enhanceFlowPrompt({
          prompt: target,
          cameraMotion,
          aspectRatio,
        });
        setEnhancedPrompt(res.enhancedVisualPrompt);
        setSuggestedSubtitle(res.suggestedMalayalamSubtitle);
        setSuggestedMood(res.suggestedMood);
        showNotice(`Prompt enhanced via ${res.model} (${res.suggestedMood}).`);
        return res;
      } catch (err: any) {
        setErrorMessage(err?.message || "Prompt enhancement failed.");
        return null;
      } finally {
        setIsEnhancing(false);
      }
    },
    [aspectRatio, cameraMotion, prompt, showNotice]
  );

  const handleGenerate = useCallback(
    async (overrideMode?: FlowStudioMode, overridePrompt?: string) => {
      const activeMode = overrideMode ?? studioMode;
      const rawPrompt = (overridePrompt ?? prompt).trim();
      if (!rawPrompt && !enhancedPrompt.trim()) {
        setErrorMessage("Enter a prompt before generating.");
        return;
      }

      setErrorMessage(null);
      setNeedsPaidKeyHint(false);
      setStage("enhancing");
      setStageDetail("Enhancing Prompt");

      let finalEnhanced = enhancedPrompt.trim();
      let finalSubtitle = suggestedSubtitle.trim();
      let finalMood: FlowMood = suggestedMood;

      if (!finalEnhanced || overridePrompt) {
        try {
          const enh = await enhanceFlowPrompt({
            prompt: rawPrompt,
            cameraMotion,
            aspectRatio,
          });
          finalEnhanced = enh.enhancedVisualPrompt;
          finalSubtitle = enh.suggestedMalayalamSubtitle;
          finalMood = enh.suggestedMood;
          setEnhancedPrompt(finalEnhanced);
          setSuggestedSubtitle(finalSubtitle);
          setSuggestedMood(finalMood);
        } catch {
          finalEnhanced = `${rawPrompt}, ${cameraMotion}, cinematic lighting, 4k photorealistic`;
        }
      }

      setStage("rendering");
      setStageDetail(
        activeMode === "flow_video"
          ? "Rendering Video Frames (Veo / Local Bridge)"
          : "Rendering Concept Frame (Imagen / Flux)"
      );

      try {
        if (activeMode === "flow_frames") {
          const asset = await generateFlowFrame({
            prompt: rawPrompt,
            enhancedPrompt: finalEnhanced,
            aspectRatio,
            cameraMotion,
            routingMode,
            suggestedMood: finalMood,
            suggestedMalayalamSubtitle: finalSubtitle,
          });
          setStage("finalizing");
          setStageDetail("Finalizing Output");
          pushHistory(asset);
          setStage("done");
          setStageDetail("Complete");
          showNotice(`Frame rendered via ${asset.providerLabel}.`);
          return;
        }

        // Flow Video mode
        const result = await generateFlowVideo({
          prompt: rawPrompt,
          enhancedPrompt: finalEnhanced,
          aspectRatio,
          cameraMotion,
          routingMode,
          suggestedMood: finalMood,
          durationSeconds,
          referenceImageDataUrl: referenceImage || undefined,
          suggestedMalayalamSubtitle: finalSubtitle,
        });

        if (result.ok === false) {
          setStage("error");
          setStageDetail("Action Required");
          setErrorMessage(result.error);
          setNeedsPaidKeyHint(Boolean(result.requiresPaidKey));
          return;
        }

        setStage("finalizing");
        setStageDetail("Finalizing Output");
        pushHistory(result.asset);
        setStage("done");
        setStageDetail("Complete");
        showNotice(`Video rendered via ${result.asset.providerLabel}!`);
      } catch (err: any) {
        setStage("error");
        setStageDetail("Failed");
        setErrorMessage(err?.message || "Generation failed.");
      }
    },
    [
      aspectRatio,
      cameraMotion,
      durationSeconds,
      enhancedPrompt,
      prompt,
      pushHistory,
      referenceImage,
      routingMode,
      showNotice,
      studioMode,
      suggestedMood,
      suggestedSubtitle,
    ]
  );

  // Free Motion Preview Video Clip: generates a real keyframe + real Canvas MediaRecorder WebM clip
  const handleRenderFreeMotionClip = useCallback(async () => {
    setErrorMessage(null);
    setNeedsPaidKeyHint(false);
    setStage("rendering");
    setStageDetail("Generating Keyframe for Motion Clip");
    try {
      let frameUrl =
        referenceImage ||
        (activeAsset?.type === "image" ? activeAsset.mediaUrl : "");
      let finalEnhanced = enhancedPrompt.trim();
      let finalSubtitle = suggestedSubtitle.trim();

      if (!frameUrl) {
        const frame = await generateFlowFrame({
          prompt: prompt.trim(),
          enhancedPrompt: finalEnhanced || undefined,
          aspectRatio,
          cameraMotion,
          routingMode,
          suggestedMood,
          suggestedMalayalamSubtitle: finalSubtitle || undefined,
        });
        frameUrl = frame.mediaUrl;
        finalEnhanced = frame.enhancedVisualPrompt;
        finalSubtitle = frame.suggestedMalayalamSubtitle;
        setEnhancedPrompt(finalEnhanced);
        setSuggestedSubtitle(finalSubtitle);
      }

      setStage("finalizing");
      setStageDetail(`Encoding ${cameraMotion} WebM Clip`);
      const rendered = await renderMotionPreviewWebm({
        imageSrc: frameUrl,
        aspectRatio,
        cameraMotion,
        durationSeconds,
        subtitle: finalSubtitle,
      });

      const clipAsset: FlowAssetResult = {
        id:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `flow-${Date.now()}`,
        type: "video",
        mediaUrl: rendered.blobUrl,
        fallbackSvgDataUrl: frameUrl.startsWith("data:image/") ? frameUrl : undefined,
        aspectRatio,
        durationSeconds: rendered.durationSeconds,
        originalPrompt: prompt.trim(),
        enhancedVisualPrompt: finalEnhanced || prompt.trim(),
        cameraMotion,
        suggestedMalayalamSubtitle: finalSubtitle,
        suggestedMood,
        engineUsed: "CLOUD_API",
        badgeLabel: "CLOUD API: ACTIVE",
        providerLabel: "Flow Frame + Canvas Motion Recorder (Free)",
        modelUsed: `flux + ${cameraMotion}`,
        createdAt: new Date().toISOString(),
        note: "Rendered locally as a real WebM video clip from the generated keyframe with camera motion.",
      };
      pushHistory(clipAsset);
      setStage("done");
      setStageDetail("Motion Clip Ready");
      showNotice("Real WebM motion clip ready to download or send to Malayalam Studio!");
    } catch (err: any) {
      setStage("error");
      setStageDetail("Failed");
      setErrorMessage(err?.message || "Motion clip export failed.");
    }
  }, [
    activeAsset,
    aspectRatio,
    cameraMotion,
    durationSeconds,
    enhancedPrompt,
    prompt,
    pushHistory,
    referenceImage,
    routingMode,
    showNotice,
    suggestedMood,
    suggestedSubtitle,
  ]);

  const handleSendToMalayalamStudio = useCallback(
    (targetAsset?: FlowAssetResult) => {
      const asset = targetAsset ?? activeAsset;
      if (!asset) {
        showNotice("Generate a frame or video first.");
        return;
      }
      const payload = sendFlowAssetToMalayalamStudio(asset);
      setLastEmittedPayload(payload);
      showNotice("Sent Flow asset payload to Malayalam Video Studio!");
      onOpenVideoStudio?.();
    },
    [activeAsset, onOpenVideoStudio, showNotice]
  );

  const handleImportCgiPreset = useCallback(
    (preset: FlowCgiPresetImport) => {
      setPrompt(preset.prompt);
      setEnhancedPrompt(preset.prompt);
      setCameraMotion(preset.cameraMotion);
      setSuggestedMood(preset.mood);
      setAspectRatio(preset.aspectRatio);
      setShowCgiMenu(false);
      showNotice(`Imported 3D Assembly scene: ${preset.title}`);
    },
    [showNotice]
  );

  const handleReferenceUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setReferenceImage(reader.result);
          showNotice("Reference image attached for Image-to-Video.");
        }
      };
      reader.readAsDataURL(file);
    },
    [showNotice]
  );

  const handleDownload = useCallback((asset: FlowAssetResult) => {
    const a = document.createElement("a");
    a.href = asset.mediaUrl;
    a.download = `empire-flow-${asset.type}-${asset.id.slice(0, 8)}.${
      asset.type === "video" ? "webm" : "png"
    }`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, []);

  // Jarvis Action Bus listener for voice/AI automation
  const actionsRef = useRef({
    handleGenerate,
    handleEnhancePrompt,
    handleSendToMalayalamStudio,
    handleImportCgiPreset,
  });
  actionsRef.current = {
    handleGenerate,
    handleEnhancePrompt,
    handleSendToMalayalamStudio,
    handleImportCgiPreset,
  };

  useEffect(() => {
    return subscribeTabActions("google_flow", (directive) => {
      const act = (directive.action || "").toLowerCase().trim();
      const params = directive.parameters || {};
      if (act === "set_prompt" && typeof params.prompt === "string") {
        setPrompt(params.prompt);
        setEnhancedPrompt("");
      } else if (act === "set_mode") {
        if (params.mode === "flow_frames" || params.mode === "image") {
          setStudioMode("flow_frames");
        } else {
          setStudioMode("flow_video");
        }
      } else if (act === "set_aspect") {
        if (params.aspectRatio === "16:9" || params.aspectRatio === "9:16" || params.aspectRatio === "1:1") {
          setAspectRatio(params.aspectRatio);
        }
      } else if (act === "set_camera" && CAMERA_PRESETS.includes(params.cameraMotion)) {
        setCameraMotion(params.cameraMotion);
      } else if (act === "enhance_prompt") {
        void actionsRef.current.handleEnhancePrompt(
          typeof params.prompt === "string" ? params.prompt : undefined
        );
      } else if (act === "generate_video") {
        if (typeof params.prompt === "string") setPrompt(params.prompt);
        setStudioMode("flow_video");
        void actionsRef.current.handleGenerate(
          "flow_video",
          typeof params.prompt === "string" ? params.prompt : undefined
        );
      } else if (act === "generate_frame") {
        if (typeof params.prompt === "string") setPrompt(params.prompt);
        setStudioMode("flow_frames");
        void actionsRef.current.handleGenerate(
          "flow_frames",
          typeof params.prompt === "string" ? params.prompt : undefined
        );
      } else if (act === "import_assembly_render" || params.sourceModule === "3D_CGI_ASSEMBLY_STUDIO") {
        const incoming = params as unknown as Partial<AssemblyToFlowPayload>;
        const cfg = incoming.renderConfig;
        if (!cfg || typeof cfg.masterVisualPrompt !== "string") return;

        const rawAspect = incoming.aspect_ratio || cfg.aspectRatio;
        const targetAspect: FlowAspectRatio =
          rawAspect === "16:9" || rawAspect === "1:1" ? rawAspect : "9:16";
        const targetCamera: FlowCameraMotion =
          CAMERA_PRESETS.includes(cfg.recommendedCameraMotion)
            ? cfg.recommendedCameraMotion
            : "Tracking Shot";
        const subject = cfg.subjectName || "3D CGI Subject";
        const cueCount = Array.isArray(incoming.sound_sync_cues)
          ? incoming.sound_sync_cues.length
          : 0;

        setImportedAssemblyMeta(incoming);
        setStudioMode("flow_video");
        setPrompt(cfg.masterVisualPrompt);
        setEnhancedPrompt(cfg.masterVisualPrompt);
        setAspectRatio(targetAspect);
        setCameraMotion(targetCamera);
        setErrorMessage(null);
        setNeedsPaidKeyHint(false);
        showNotice(
          `Loaded 3D CGI: ${subject}${
            incoming.continuity_seed ? ` • Seed #${incoming.continuity_seed}` : ""
          }${cueCount ? ` • ${cueCount} SFX cues` : ""}`
        );

        if (cfg.autoStartRender) {
          void actionsRef.current.handleGenerate("flow_video", cfg.masterVisualPrompt);
        }
      } else if (act === "import_cgi_prompt") {
        if (typeof params.prompt === "string" && params.prompt.trim()) {
          setPrompt(params.prompt);
          setEnhancedPrompt(params.prompt);
          showNotice("Imported prompt from 3D CGI Assembly Studio.");
        } else {
          actionsRef.current.handleImportCgiPreset(CGI_IMPORT_PRESETS[0]);
        }
      } else if (act === "send_to_malayalam_studio") {
        actionsRef.current.handleSendToMalayalamStudio();
      }
    });
  }, [showNotice]);

  const progressPct =
    stage === "enhancing"
      ? 28
      : stage === "rendering"
      ? 68
      : stage === "finalizing"
      ? 90
      : stage === "done"
      ? 100
      : 0;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 bg-[#020617] p-3 text-cyan-50">
      {/* Header & Hybrid Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/25 bg-slate-950/80 px-3.5 py-2.5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/40 bg-gradient-to-br from-cyan-500/20 via-blue-600/20 to-amber-500/20 shadow-[0_0_16px_rgba(0,240,255,0.28)]">
            <Film className="h-4 w-4 text-cyan-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-['Orbitron'] text-xs font-bold tracking-wider text-cyan-100 uppercase">
                Google Flow Studio
              </h2>
              <span className="rounded border border-cyan-500/30 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-cyan-300">
                FLOW_ENGINE: ONLINE
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Hybrid Veo Video & Imagen / Flux Frame Engine • Malayalam Studio Bridge v1.0
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Live Hybrid Status Badge */}
          <div
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide ${
              effectiveBadge.active === "LOCAL_BRIDGE"
                ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.22)]"
                : "border-sky-400/50 bg-sky-950/60 text-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.22)]"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                effectiveBadge.active === "LOCAL_BRIDGE"
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-sky-400"
              }`}
            />
            {effectiveBadge.label}
          </div>

          <button
            type="button"
            onClick={() => void refreshBridgeStatus()}
            disabled={checkingBridge}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-[10px] font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-60"
            title="Ping local Python bridge (http://127.0.0.1:8787)"
          >
            <RefreshCw className={`h-3 w-3 ${checkingBridge ? "animate-spin" : ""}`} />
            Ping Bridge
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-lg border border-cyan-400/35 bg-cyan-950/50 px-3 py-1.5 text-[11px] text-cyan-200">
          <span className="flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-400" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-slate-400 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Split Studio */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left Control Panel */}
        <div className="flex flex-col gap-3 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/75 p-3 lg:col-span-5">
          {/* Hybrid Routing Toggle */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              <span>Execution Routing</span>
              <span className="font-mono text-[9px] text-slate-500">127.0.0.1:8787</span>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-800 bg-slate-900/80 p-1">
              {ROUTING_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRoutingMode(opt.value)}
                  className={`rounded-md px-2 py-1.5 text-[10px] font-semibold transition ${
                    routingMode === opt.value
                      ? "border border-cyan-400/50 bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(0,240,255,0.18)]"
                      : "border border-transparent text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setStudioMode("flow_video")}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${
                studioMode === "flow_video"
                  ? "border-cyan-400/60 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 text-cyan-100 shadow-[0_0_14px_rgba(0,240,255,0.2)]"
                  : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              Flow Video (Veo)
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("flow_frames")}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${
                studioMode === "flow_frames"
                  ? "border-amber-400/60 bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.2)]"
                  : "border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Flow Frames (Imagen)
            </button>
          </div>

          {/* Prompt Input + Enhancer + 3D Assembly Import */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Scene Prompt (EN / Malayalam / Manglish)
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowCgiMenu((v) => !v)}
                  className="flex items-center gap-1 rounded border border-cyan-500/35 bg-cyan-950/40 px-2 py-0.5 text-[10px] font-medium text-cyan-300 transition hover:bg-cyan-900/60"
                >
                  <Boxes className="h-3 w-3" />
                  Import from 3D Assembly
                  <ChevronDown className="h-3 w-3" />
                </button>
                {showCgiMenu && (
                  <div className="absolute right-0 z-30 mt-1 w-60 rounded-lg border border-cyan-500/40 bg-slate-950 p-1.5 shadow-2xl">
                    {CGI_IMPORT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleImportCgiPreset(p)}
                        className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-[11px] text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-200"
                      >
                        <span className="truncate">{p.title}</span>
                        <span className="ml-2 font-mono text-[9px] text-slate-400">
                          {p.aspectRatio}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                setEnhancedPrompt("");
              }}
              rows={3}
              placeholder="Describe your scene in English, Malayalam, or Manglish..."
              className="w-full resize-none rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400/70 focus:outline-none"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleEnhancePrompt()}
                disabled={isEnhancing}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-violet-400/45 bg-violet-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-violet-200 transition hover:bg-violet-500/25 disabled:opacity-60"
              >
                {isEnhancing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Wand2 className="h-3.5 w-3.5" />
                )}
                AI Enhance Prompt
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200"
                title="Attach optional reference frame for Image-to-Video"
              >
                <Upload className="h-3.5 w-3.5" />
                {referenceImage ? "Frame Ready" : "Ref Image"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleReferenceUpload}
              />
            </div>

            {referenceImage && (
              <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900/70 px-2 py-1.5">
                <div className="flex items-center gap-2">
                  <img
                    src={referenceImage}
                    alt="Reference"
                    className="h-8 w-8 rounded object-cover"
                  />
                  <span className="text-[10px] text-slate-300">Image-to-Video reference attached</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReferenceImage(null)}
                  className="text-slate-400 hover:text-rose-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {enhancedPrompt && (
              <div className="rounded-lg border border-violet-500/30 bg-violet-950/25 p-2">
                <div className="mb-1 flex items-center justify-between text-[9px] font-semibold tracking-wider text-violet-300 uppercase">
                  <span>Enhanced Visual Prompt</span>
                  <span>{suggestedMood}</span>
                </div>
                <p className="text-[10px] leading-relaxed text-slate-300">{enhancedPrompt}</p>
                {suggestedSubtitle && (
                  <p className="mt-1.5 border-t border-violet-500/20 pt-1 text-[10px] text-amber-200">
                    ML Subtitle: {suggestedSubtitle}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Aspect Ratio */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Aspect Ratio
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAspectRatio(opt.value)}
                  className={`rounded-lg border px-2 py-1.5 text-center transition ${
                    aspectRatio === opt.value
                      ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-100"
                      : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <div className="font-mono text-[11px] font-bold">{opt.label}</div>
                  <div className="text-[9px] text-slate-400">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Camera Motion Presets */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Camera Motion
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CAMERA_PRESETS.map((cam) => (
                <button
                  key={cam}
                  type="button"
                  onClick={() => setCameraMotion(cam)}
                  className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                    cameraMotion === cam
                      ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                      : "border-slate-800 bg-slate-900/80 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {cam}
                </button>
              ))}
            </div>
          </div>

          {/* Mood & Duration */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="mb-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Bridge Mood
              </div>
              <select
                value={suggestedMood}
                onChange={(e) => setSuggestedMood(e.target.value as FlowMood)}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200 focus:border-cyan-400/60 focus:outline-none"
              >
                {MOOD_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <span>Clip Length</span>
                <span className="font-mono text-cyan-300">{durationSeconds}s</span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                value={durationSeconds}
                onChange={(e) => setDurationSeconds(Number(e.target.value))}
                className="mt-2 w-full accent-cyan-400"
              />
            </div>
          </div>

          {/* Primary Action Button */}
          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={stage === "enhancing" || stage === "rendering" || stage === "finalizing"}
            className="mt-auto flex items-center justify-center gap-2 rounded-xl border border-cyan-400/60 bg-gradient-to-r from-cyan-500/30 via-blue-500/30 to-amber-500/25 px-4 py-2.5 text-xs font-bold tracking-wide text-white shadow-[0_0_20px_rgba(0,240,255,0.25)] transition hover:brightness-110 disabled:opacity-60"
          >
            {stage === "enhancing" || stage === "rendering" || stage === "finalizing" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {stageDetail || "Generating..."}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-cyan-300" />
                {studioMode === "flow_video"
                  ? "Generate Flow Video (Veo)"
                  : "Generate Flow Frame"}
              </>
            )}
          </button>
        </div>

        {/* Right Interactive Generation Canvas */}
        <div className="flex min-h-0 flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/75 p-3 lg:col-span-7">
          {/* Live Stage Progress Bar */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono">
              <span className="flex items-center gap-2 text-slate-300">
                <span
                  className={
                    stage === "enhancing" || stage === "done"
                      ? "text-cyan-300 font-bold"
                      : "text-slate-500"
                  }
                >
                  Enhancing Prompt
                </span>
                <span className="text-slate-600">→</span>
                <span
                  className={
                    stage === "rendering" || stage === "done"
                      ? "text-cyan-300 font-bold"
                      : "text-slate-500"
                  }
                >
                  Rendering Frames
                </span>
                <span className="text-slate-600">→</span>
                <span
                  className={
                    stage === "finalizing" || stage === "done"
                      ? "text-emerald-300 font-bold"
                      : "text-slate-500"
                  }
                >
                  Finalizing Output
                </span>
              </span>
              <span className="text-cyan-300">{progressPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Imported 3D CGI Physics & Sound-Sync Metadata Strip */}
          {importedAssemblyMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-400/35 bg-sky-950/30 px-2.5 py-1.5 text-[10px]">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <Boxes className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                <span className="font-semibold text-sky-100 truncate max-w-[180px]">
                  {importedAssemblyMeta.renderConfig?.subjectName || "3D CGI Sync"}
                </span>
                <span className="rounded border border-cyan-400/35 bg-cyan-950/60 px-1.5 py-0.5 font-mono text-[9px] text-cyan-200">
                  {importedAssemblyMeta.aspect_ratio ||
                    importedAssemblyMeta.renderConfig?.aspectRatio ||
                    aspectRatio}
                </span>
                {typeof importedAssemblyMeta.continuity_seed === "number" && (
                  <span className="rounded border border-amber-400/35 bg-amber-950/50 px-1.5 py-0.5 font-mono text-[9px] text-amber-200">
                    SEED #{importedAssemblyMeta.continuity_seed}
                  </span>
                )}
                {Array.isArray(importedAssemblyMeta.sound_sync_cues) && (
                  <span className="rounded border border-emerald-400/35 bg-emerald-950/50 px-1.5 py-0.5 font-mono text-[9px] text-emerald-200">
                    {importedAssemblyMeta.sound_sync_cues.length} SFX CUES
                  </span>
                )}
                {importedAssemblyMeta.camera_rig && (
                  <span
                    className="hidden md:inline truncate max-w-[240px] text-[9px] text-slate-300"
                    title={importedAssemblyMeta.camera_rig}
                  >
                    {importedAssemblyMeta.camera_rig}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowJsonInspector((v) => !v)}
                  className="rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9px] text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                  title="Inspect CGI Bridge JSON & Sound-Sync Metadata"
                >
                  {showJsonInspector ? "Hide JSON" : "Bridge JSON"}
                </button>
                <button
                  type="button"
                  onClick={() => setImportedAssemblyMeta(null)}
                  className="rounded p-0.5 text-slate-400 hover:text-slate-200 cursor-pointer"
                  title="Clear CGI sync metadata"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          {/* Preview Viewport */}
          <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-cyan-500/20 bg-[radial-gradient(circle_at_center,rgba(8,47,73,0.45),#020617_75%)] p-3">
            {activeAsset ? (
              activeAsset.type === "video" ? (
                <video
                  key={activeAsset.id}
                  src={activeAsset.mediaUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className={`max-h-[380px] rounded-lg border border-cyan-400/30 shadow-2xl ${
                    activeAsset.aspectRatio === "9:16" ? "aspect-[9/16]" : activeAsset.aspectRatio === "1:1" ? "aspect-square" : "aspect-video"
                  }`}
                />
              ) : (
                <img
                  key={activeAsset.id}
                  src={activeAsset.mediaUrl}
                  alt={activeAsset.originalPrompt}
                  onError={(e) => {
                    if (
                      activeAsset.fallbackSvgDataUrl &&
                      e.currentTarget.src !== activeAsset.fallbackSvgDataUrl
                    ) {
                      e.currentTarget.src = activeAsset.fallbackSvgDataUrl;
                    }
                  }}
                  className="max-h-[380px] rounded-lg border border-cyan-400/30 object-contain shadow-2xl"
                />
              )
            ) : (
              <div className="flex flex-col items-center gap-2 text-center text-slate-400">
                <Clapperboard className="h-10 w-10 text-cyan-500/50" />
                <p className="text-xs font-medium text-slate-300">
                  Interactive Flow Canvas Ready
                </p>
                <p className="max-w-xs text-[11px] text-slate-500">
                  Switch between Veo Video & Imagen Frames, enhance your Malayalam/English prompt, or import a preset from 3D CGI Assembly Studio.
                </p>
              </div>
            )}
          </div>

          {/* Error / Paid Key Notice + Free Motion Clip Option */}
          {errorMessage && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 p-2.5 text-[11px] text-amber-100">
              <p className="leading-relaxed">{errorMessage}</p>
              {needsPaidKeyHint && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRenderFreeMotionClip()}
                    className="flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/30"
                  >
                    <Film className="h-3.5 w-3.5" />
                    Render Motion Clip (Free WebM)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStudioMode("flow_frames");
                      void handleGenerate("flow_frames");
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/25"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Generate Concept Frame Instead
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Output Actions & Bridge Bar */}
          {activeAsset && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                      activeAsset.engineUsed === "LOCAL_BRIDGE"
                        ? "border-emerald-400/40 bg-emerald-950/60 text-emerald-300"
                        : "border-sky-400/40 bg-sky-950/60 text-sky-300"
                    }`}
                  >
                    {activeAsset.engineUsed === "LOCAL_BRIDGE" ? "LOCAL BRIDGE" : "CLOUD API"}
                  </span>
                  <span className="truncate text-[10px] text-slate-300">
                    {activeAsset.providerLabel}
                  </span>
                </div>
                {activeAsset.note && (
                  <p className="mt-0.5 truncate text-[9px] text-slate-500">{activeAsset.note}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleDownload(activeAsset)}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                {activeAsset.type === "image" && (
                  <button
                    type="button"
                    onClick={() => void handleRenderFreeMotionClip()}
                    className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Animate Clip
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSendToMalayalamStudio(activeAsset)}
                  className="flex items-center gap-1 rounded-lg border border-cyan-400/60 bg-cyan-500/25 px-3 py-1.5 text-[10px] font-bold text-cyan-100 shadow-[0_0_12px_rgba(0,240,255,0.2)] transition hover:bg-cyan-500/35"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send to Malayalam Studio
                </button>
                <button
                  type="button"
                  onClick={() => setShowJsonInspector((v) => !v)}
                  className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[10px] text-slate-400 hover:text-cyan-200"
                  title="Inspect Bridge JSON Payload"
                >
                  <Code2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {showJsonInspector && (lastEmittedPayload || activeAsset || importedAssemblyMeta) && (
            <pre className="max-h-40 overflow-auto rounded-lg border border-cyan-500/25 bg-[#010409] p-2 font-mono text-[9px] text-cyan-200">
              {JSON.stringify(
                lastEmittedPayload
                  ? importedAssemblyMeta
                    ? {
                        ...lastEmittedPayload,
                        cgiSyncMetadata: {
                          camera_rig: importedAssemblyMeta.camera_rig,
                          lighting_setup: importedAssemblyMeta.lighting_setup,
                          material_physics: importedAssemblyMeta.material_physics,
                          aspect_ratio: importedAssemblyMeta.aspect_ratio,
                          continuity_seed: importedAssemblyMeta.continuity_seed,
                          sound_sync_cues: importedAssemblyMeta.sound_sync_cues,
                        },
                      }
                    : lastEmittedPayload
                  : activeAsset
                  ? {
                      bridgeVersion: "1.0",
                      sourceModule: "GOOGLE_FLOW_STUDIO",
                      targetModule: "MALAYALAM_VIDEO_STUDIO",
                      timestamp: new Date().toISOString(),
                      asset: {
                        id: activeAsset.id,
                        type: activeAsset.type,
                        mediaUrl: activeAsset.mediaUrl.slice(0, 64) + "...",
                        aspectRatio: activeAsset.aspectRatio,
                        durationSeconds: activeAsset.durationSeconds,
                      },
                      sceneMetadata: {
                        originalPrompt: activeAsset.originalPrompt,
                        enhancedVisualPrompt: activeAsset.enhancedVisualPrompt,
                        cameraMotion: activeAsset.cameraMotion,
                        suggestedMalayalamSubtitle: activeAsset.suggestedMalayalamSubtitle,
                        suggestedMood: activeAsset.suggestedMood,
                      },
                      ...(importedAssemblyMeta
                        ? {
                            cgiSyncMetadata: {
                              camera_rig: importedAssemblyMeta.camera_rig,
                              lighting_setup: importedAssemblyMeta.lighting_setup,
                              material_physics: importedAssemblyMeta.material_physics,
                              aspect_ratio: importedAssemblyMeta.aspect_ratio,
                              continuity_seed: importedAssemblyMeta.continuity_seed,
                              sound_sync_cues: importedAssemblyMeta.sound_sync_cues,
                            },
                          }
                        : {}),
                    }
                  : importedAssemblyMeta,
                null,
                2
              )}
            </pre>
          )}

          {/* Session History Strip */}
          {history.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                <Layers className="h-3 w-3" />
                Recent Flow Assets ({history.length})
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveAsset(item)}
                    className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border transition ${
                      activeAsset?.id === item.id
                        ? "border-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.3)]"
                        : "border-slate-700 hover:border-slate-500"
                    }`}
                    title={item.originalPrompt}
                  >
                    {item.type === "video" ? (
                      <div className="flex h-full w-full items-center justify-center bg-slate-900 text-cyan-300">
                        <Video className="h-4 w-4" />
                      </div>
                    ) : (
                      <img
                        src={item.mediaUrl}
                        alt={item.originalPrompt}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 font-mono text-[8px] text-cyan-200">
                      {item.aspectRatio}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
