import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  BUS_HIGHWAY_PRESET,
  CGI_BUILT_IN_PRESETS,
  CGI_CAMERA_PRESETS,
  CGI_TIMELINE_DURATION,
  CgiAspectRatio,
  CgiCameraPreset,
  CgiSceneConfig,
  getStageForTime,
  getStagesForConfig,
} from "./cgi/cgiTypes";
import { CgiAudioEngine } from "./cgi/cgiAudioEngine";
import {
  applyAssemblyTimeline,
  buildCgiEnvironment,
  buildVehicleAssembly,
  CgiEnvironmentRig,
  CgiExhaustSystem,
  CgiSparkSystem,
  CgiTimelineSnapEvents,
  CgiVehicleRig,
  createCgiExhaustSystem,
  createCgiSnapEvents,
  createCgiSparkSystem,
} from "./cgi/cgiSceneBuilder";
import {
  applyUniversalTimeline,
  buildUniversalBlueprintRig,
  buildUniversalEnvironment,
  CgiUniversalEnvironmentRig,
  CgiUniversalRig,
  CgiUniversalSnapState,
  createUniversalSnapState,
} from "./cgi/cgiUniversalBuilder";
import { dispatchTabAction, subscribeTabActions } from "../state/appActionBus";
import type { AssemblyToFlowPayload } from "../types/bridges";
import { buildPhysicalAssemblyMetadata } from "./cgi/cgiPhysicsPrompt";
import type { FlowCameraMotion } from "../types/googleFlowBridge";

export interface CgiAssemblyStudioProps {
  onOpenVideoStudio?: () => void;
  onOpenGoogleFlow?: () => void;
}

const PRESET_SHORT_LABELS: Record<string, string> = {
  "preset-modern-bus": "Modern Bus",
  "preset-cyber-sports-car": "Sports Car",
  "preset-heavy-cargo-truck": "Cargo Truck",
  "preset-luxury-smartwatch": "Smartwatch",
  "preset-modern-glass-villa": "Glass Villa",
  "preset-scifi-drone": "Sci-Fi Drone",
};

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const param = dbg
      ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    return /SwiftShader|llvmpipe|Software|Basic Render|ANGLE.*SwiftShader/i.test(
      String(param || "")
    );
  } catch {
    return false;
  }
}

function getBestRecorderMime(): { mimeType: string; ext: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") {
    return { mimeType: "", ext: "webm" };
  }
  const candidates: Array<{ mimeType: string; ext: "mp4" | "webm" }> = [
    { mimeType: "video/mp4;codecs=avc1,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", ext: "webm" };
}

/**
 * Computes ideal camera position & target from subject bounding sphere + active aspect ratio
 * so tiny gadgets (smartwatch) and massive buildings (glass villa) frame crisply in both 16:9 and 9:16.
 */
function computeAutoCameraPose(
  preset: CgiCameraPreset,
  center: THREE.Vector3,
  radius: number,
  aspect: number,
  fovDeg = 42
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const safeR = Math.max(1.2, radius);
  const vFov = (fovDeg * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.45, aspect));
  const limitingFov = Math.min(vFov, hFov);
  const dist = (safeR / Math.sin(limitingFov / 2)) * (aspect < 0.8 ? 1.18 : 1.08);

  const target = center.clone();
  let dir = new THREE.Vector3(0.76, 0.34, 0.72).normalize();
  if (preset === "low_wheel") {
    dir = new THREE.Vector3(0.72, 0.14, 0.68).normalize();
    target.y = Math.max(0.4, center.y * 0.72);
  } else if (preset === "top_blueprint") {
    dir = new THREE.Vector3(0.05, 0.96, 0.28).normalize();
  } else if (preset === "front_dynamic") {
    dir = new THREE.Vector3(0.92, 0.22, 0.32).normalize();
  }

  return {
    pos: target.clone().addScaledVector(dir, dist),
    target,
  };
}

export const CgiAssemblyStudio: React.FC<CgiAssemblyStudioProps> = ({
  onOpenVideoStudio,
  onOpenGoogleFlow,
}) => {
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [sceneConfig, setSceneConfig] = useState<CgiSceneConfig>(BUS_HIGHWAY_PRESET);
  const [isPlaying, setIsPlaying] = useState(true);
  const [timelineSec, setTimelineSec] = useState(0);
  const [speedMultiplier, setSpeedMultiplier] = useState<0.5 | 1 | 2>(1);
  const [aspectRatio, setAspectRatio] = useState<CgiAspectRatio>("16:9");
  const [cameraPreset, setCameraPreset] = useState<CgiCameraPreset>("hero_3q");
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.72);
  const [isDockOpen, setIsDockOpen] = useState(true);
  const [directorPrompt, setDirectorPrompt] = useState("");
  const [isDirecting, setIsDirecting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordProgress, setRecordProgress] = useState(0);
  const [lastExportUrl, setLastExportUrl] = useState<string | null>(null);
  const [lastExportBlob, setLastExportBlob] = useState<Blob | null>(null);
  const [lastExportExt, setLastExportExt] = useState<"mp4" | "webm">("webm");
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const activeStages = useMemo(() => getStagesForConfig(sceneConfig), [sceneConfig]);

  // Refs synced with UI state so the 60fps loop never tears down on tick updates
  const sceneConfigRef = useRef<CgiSceneConfig>(sceneConfig);
  sceneConfigRef.current = sceneConfig;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const speedRef = useRef(speedMultiplier);
  speedRef.current = speedMultiplier;
  const timeSecRef = useRef(0);
  const mutedRef = useRef(isMuted);
  mutedRef.current = isMuted;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const cameraPresetRef = useRef<CgiCameraPreset>(cameraPreset);
  cameraPresetRef.current = cameraPreset;
  const aspectRatioRef = useRef<CgiAspectRatio>(aspectRatio);
  aspectRatioRef.current = aspectRatio;

  const audioRef = useRef<CgiAudioEngine | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);

  // Vehicle mode rigs
  const vehicleRigRef = useRef<CgiVehicleRig | null>(null);
  const envRigRef = useRef<CgiEnvironmentRig | null>(null);
  const snapEventsRef = useRef<CgiTimelineSnapEvents | null>(null);

  // Universal mode rigs
  const universalRigRef = useRef<CgiUniversalRig | null>(null);
  const universalEnvRigRef = useRef<CgiUniversalEnvironmentRig | null>(null);
  const universalSnapRef = useRef<CgiUniversalSnapState | null>(null);

  // Computed subject framing bounds (updated whenever rig is built)
  const subjectBoundsRef = useRef<{ center: THREE.Vector3; radius: number }>({
    center: new THREE.Vector3(0.2, 1.45, 0),
    radius: 5.2,
  });

  const sparksRef = useRef<CgiSparkSystem | null>(null);
  const exhaustRef = useRef<CgiExhaustSystem | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const isSoftwareGlRef = useRef(false);

  const camTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(9.4, 3.6, 8.8),
    target: new THREE.Vector3(0.2, 1.45, 0),
  });

  const recorderRef = useRef<{
    recorder: MediaRecorder;
    chunks: Blob[];
    ext: "mp4" | "webm";
    mimeType: string;
    mode: "download" | "bridge";
    startTimeMs: number;
  } | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusBanner(msg);
  }, []);

  useEffect(() => {
    if (!statusBanner) return;
    const t = window.setTimeout(() => setStatusBanner(null), 4400);
    return () => window.clearTimeout(t);
  }, [statusBanner]);

  const applyCameraPreset = useCallback(
    (preset: CgiCameraPreset, instant = false) => {
      setCameraPreset(preset);
      const cam = cameraRef.current;
      const aspect =
        cam && cam.aspect > 0
          ? cam.aspect
          : aspectRatioRef.current === "9:16"
          ? 9 / 16
          : 16 / 9;
      const pose = computeAutoCameraPose(
        preset,
        subjectBoundsRef.current.center,
        subjectBoundsRef.current.radius,
        aspect,
        cam?.fov ?? 42
      );
      if (instant && cam && controlsRef.current) {
        cam.position.copy(pose.pos);
        controlsRef.current.target.copy(pose.target);
        controlsRef.current.update();
        camTransitionRef.current.active = false;
      } else {
        camTransitionRef.current = { active: true, pos: pose.pos, target: pose.target };
      }
    },
    []
  );

  const disposeCurrentRigs = useCallback((scene: THREE.Scene) => {
    if (vehicleRigRef.current) {
      scene.remove(vehicleRigRef.current.root);
      vehicleRigRef.current.disposables.forEach((d) => d.dispose());
      vehicleRigRef.current = null;
    }
    if (envRigRef.current) {
      scene.remove(envRigRef.current.group);
      envRigRef.current.disposables.forEach((d) => d.dispose());
      envRigRef.current = null;
    }
    if (universalRigRef.current) {
      scene.remove(universalRigRef.current.root);
      universalRigRef.current.disposables.forEach((d) => d.dispose());
      universalRigRef.current = null;
    }
    if (universalEnvRigRef.current) {
      scene.remove(universalEnvRigRef.current.group);
      universalEnvRigRef.current.disposables.forEach((d) => d.dispose());
      universalEnvRigRef.current = null;
    }
  }, []);

  const applyLightingMood = useCallback((config: CgiSceneConfig) => {
    const key = keyLightRef.current;
    const hemi = hemiLightRef.current;
    const rim = rimLightRef.current;
    if (!key || !hemi || !rim) return;

    if (config.lightingMood === "studio_dramatic") {
      key.color.set("#ffffff");
      key.intensity = 2.6;
      key.position.set(8, 12, 10);
      hemi.color.set("#dbeafe");
      hemi.groundColor.set("#0f172a");
      hemi.intensity = 0.68;
      rim.color.set(config.accentColor || "#38bdf8");
      rim.intensity = 2.4;
    } else if (config.lightingMood === "golden_hour") {
      key.color.set("#ffdfa8");
      key.intensity = 2.6;
      key.position.set(16, 9, 12);
      hemi.color.set("#b6d4f2");
      hemi.groundColor.set("#8b6a48");
      hemi.intensity = 0.85;
      rim.color.set("#6cd7ff");
      rim.intensity = 0.9;
    } else if (config.lightingMood === "daylight") {
      key.color.set("#fffaf0");
      key.intensity = 2.4;
      key.position.set(12, 18, 11);
      hemi.color.set("#d8ecff");
      hemi.groundColor.set("#6b6f66");
      hemi.intensity = 1.0;
      rim.color.set("#9dd6ff");
      rim.intensity = 0.7;
    } else {
      // neon_rain / cyber_night
      key.color.set("#9ad8ff");
      key.intensity = 1.5;
      key.position.set(10, 11, 10);
      hemi.color.set("#274074");
      hemi.groundColor.set("#0a0f1c");
      hemi.intensity = 0.75;
      rim.color.set(config.accentColor || "#00f0ff");
      rim.intensity = 2.35;
    }
  }, []);

  const rebuildSceneContent = useCallback(
    (config: CgiSceneConfig) => {
      const scene = sceneRef.current;
      const renderer = rendererRef.current;
      if (!scene || !renderer) return;

      disposeCurrentRigs(scene);
      sparksRef.current?.reset();
      exhaustRef.current?.reset();

      const isUniversal = Boolean(config.mode === "universal" && config.blueprint);
      const targetSound =
        config.soundTheme ||
        config.blueprint?.soundTheme ||
        (isUniversal ? "studio" : "highway");
      audioRef.current?.setSoundTheme(targetSound);

      if (isUniversal && config.blueprint) {
        const uRig = buildUniversalBlueprintRig(config.blueprint, config);
        scene.add(uRig.root);
        universalRigRef.current = uRig;
        universalSnapRef.current = createUniversalSnapState(uRig.parts.length);

        const uEnv = buildUniversalEnvironment(
          config,
          config.blueprint.environmentType,
          uRig.boundsRadius
        );
        scene.add(uEnv.group);
        universalEnvRigRef.current = uEnv;

        subjectBoundsRef.current = {
          center: uRig.boundsCenter.clone(),
          radius: uRig.boundsRadius,
        };

        // Adjust OrbitControls bounds proportionally to subject size
        if (controlsRef.current) {
          controlsRef.current.minDistance = Math.max(2.0, uRig.boundsRadius * 0.9);
          controlsRef.current.maxDistance = Math.max(18.0, uRig.boundsRadius * 5.2);
        }

        scene.fog = new THREE.FogExp2(
          config.fogHex,
          config.blueprint.environmentType === "architecturalPlot" ? 0.0075 : 0.015
        );
        scene.background = new THREE.Color(config.fogHex);

        applyUniversalTimeline(uRig, timeSecRef.current, 0, null, null);
      } else {
        const maxAniso = renderer.capabilities.getMaxAnisotropy();
        const envRig = buildCgiEnvironment(config, maxAniso);
        scene.add(envRig.group);
        envRigRef.current = envRig;

        const vehicleRig = buildVehicleAssembly(config);
        scene.add(vehicleRig.root);
        vehicleRigRef.current = vehicleRig;

        // Auto-measure vehicle bounds so bus/sports car/cargo truck all frame accurately
        vehicleRig.root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(vehicleRig.root);
        const center = new THREE.Vector3(0.2, 1.45, 0);
        const sphere = new THREE.Sphere();
        if (!box.isEmpty()) {
          box.getCenter(center);
          box.getBoundingSphere(sphere);
        }
        subjectBoundsRef.current = {
          center,
          radius: Math.max(2.8, sphere.radius || 5.2),
        };
        if (controlsRef.current) {
          controlsRef.current.minDistance = 4.0;
          controlsRef.current.maxDistance = 32;
        }

        scene.fog = new THREE.FogExp2(
          config.fogHex,
          config.lightingMood === "neon_rain" || config.lightingMood === "cyber_night"
            ? 0.014
            : 0.0085
        );
        scene.background = new THREE.Color(config.fogHex);

        snapEventsRef.current = createCgiSnapEvents(vehicleRig.wheels.length);
        applyAssemblyTimeline(vehicleRig, timeSecRef.current, null, null);
      }

      applyLightingMood(config);
    },
    [applyLightingMood, disposeCurrentRigs]
  );

  // Sync volume & mute to audio engine
  useEffect(() => {
    audioRef.current?.setMuted(isMuted);
  }, [isMuted]);

  useEffect(() => {
    audioRef.current?.setVolume(volume);
  }, [volume]);

  // Rebuild 3D rigs whenever sceneConfig changes (never on camera preset switches)
  useEffect(() => {
    if (!rendererRef.current) return;
    rebuildSceneContent(sceneConfig);
    applyCameraPreset(cameraPresetRef.current, false);
  }, [sceneConfig, rebuildSceneContent, applyCameraPreset]);

  // Re-frame camera cleanly when switching between 16:9 Wide and 9:16 Vertical Reels
  useEffect(() => {
    if (!rendererRef.current) return;
    const t = window.setTimeout(() => {
      applyCameraPreset(cameraPresetRef.current, false);
    }, 180);
    return () => window.clearTimeout(t);
  }, [aspectRatio, applyCameraPreset]);

  useEffect(() => {
    return () => {
      if (lastExportUrl) URL.revokeObjectURL(lastExportUrl);
    };
  }, [lastExportUrl]);

  const resetSnapTrackers = useCallback(() => {
    if (vehicleRigRef.current) {
      snapEventsRef.current = createCgiSnapEvents(vehicleRigRef.current.wheels.length);
    }
    if (universalRigRef.current) {
      universalSnapRef.current = createUniversalSnapState(universalRigRef.current.parts.length);
    }
    sparksRef.current?.reset();
    exhaustRef.current?.reset();
  }, []);

  const handleReplay = useCallback(async () => {
    await audioRef.current?.resume();
    timeSecRef.current = 0;
    setTimelineSec(0);
    resetSnapTrackers();
    if (vehicleRigRef.current) {
      applyAssemblyTimeline(vehicleRigRef.current, 0, snapEventsRef.current, sparksRef.current);
    } else if (universalRigRef.current) {
      applyUniversalTimeline(universalRigRef.current, 0, 0, universalSnapRef.current, sparksRef.current);
    }
    setIsPlaying(true);
  }, [resetSnapTrackers]);

  const handleTogglePlay = useCallback(async () => {
    await audioRef.current?.resume();
    setIsPlaying((prev) => {
      const next = !prev;
      if (next && timeSecRef.current >= CGI_TIMELINE_DURATION - 0.05) {
        timeSecRef.current = 0;
        setTimelineSec(0);
        resetSnapTrackers();
      }
      return next;
    });
  }, [resetSnapTrackers]);

  const handleScrub = useCallback(
    (val: number) => {
      const next = Math.max(0, Math.min(CGI_TIMELINE_DURATION, val));
      timeSecRef.current = next;
      setTimelineSec(next);
      resetSnapTrackers();

      if (vehicleRigRef.current) {
        applyAssemblyTimeline(vehicleRigRef.current, next, null, null);
        if (snapEventsRef.current) {
          const wCount = vehicleRigRef.current.wheels.length;
          for (let i = 0; i < wCount; i++) {
            const start = 2.0 + (i / Math.max(1, wCount - 1)) * (2.2 - 0.78);
            if (next >= start + 0.78 * 0.73) snapEventsRef.current.wheelSnapped[i] = true;
          }
          if (next >= 5.25) snapEventsRef.current.interiorSnapped = true;
          if (next >= 6.85) snapEventsRef.current.shellStarted = true;
          if (next >= 8.8) snapEventsRef.current.shellSnapped = true;
        }
      } else if (universalRigRef.current) {
        applyUniversalTimeline(universalRigRef.current, next, 0, null, null);
        if (universalSnapRef.current) {
          universalRigRef.current.parts.forEach((item, idx) => {
            const start = item.stageStart + item.delayWithinStage;
            const dur = Math.max(0.55, Math.min(1.65, item.stageEnd - start));
            if (next >= start + dur * 0.74) {
              universalSnapRef.current!.partLocked[idx] = true;
              if (item.isShellStage) universalSnapRef.current!.shellSwellPlayed = true;
            }
          });
        }
      }
    },
    [resetSnapTrackers]
  );

  const handleDirectScene = useCallback(
    async (explicitPrompt?: string) => {
      const text = (explicitPrompt ?? directorPrompt).trim();
      if (!text) return;
      setIsDirecting(true);
      try {
        const res = await fetch("/api/cgi/scene-director", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: text }),
        });
        const data = await res.json();
        if (data?.scene) {
          setSceneConfig(data.scene as CgiSceneConfig);
          timeSecRef.current = 0;
          setTimelineSec(0);
          setIsPlaying(true);
          const stagesLen =
            data.scene?.blueprint?.stages?.length ?? 5;
          showNotice(
            data.fallbackUsed
              ? `Directed locally (${stagesLen} stages): ${data.scene.title}`
              : `Directed via ${data.providerUsed} (${stagesLen} stages): ${data.scene.title}`
          );
        } else {
          showNotice(data?.error || "Could not direct scene right now.");
        }
      } catch {
        showNotice("Network issue reaching Scene Director — keeping current preset.");
      } finally {
        setIsDirecting(false);
      }
    },
    [directorPrompt, showNotice]
  );

  const sendBlobToVideoStudio = useCallback(
    (blob: Blob, blobUrl: string, mimeType: string) => {
      const cfg = sceneConfigRef.current;
      const targetAspect = aspectRatio === "9:16" ? "9:16" : "16:9";
      const physics = buildPhysicalAssemblyMetadata(
        cfg,
        directorPrompt.trim() || cfg.prompt || `${cfg.title} — ${cfg.subtitle}`,
        cameraPresetRef.current,
        targetAspect
      );
      dispatchTabAction({
        target: "video_studio",
        action: "import_cgi_video",
        parameters: {
          blobUrl,
          blob,
          mimeType,
          title: cfg.title,
          aspectRatio,
          durationSec: CGI_TIMELINE_DURATION,
          prompt: physics.masterVisualPrompt,
          presetId: cfg.id,
          camera_rig: physics.camera_rig,
          lighting_setup: physics.lighting_setup,
          material_physics: physics.material_physics,
          aspect_ratio: physics.aspect_ratio,
          continuity_seed: physics.continuity_seed,
          sound_sync_cues: physics.sound_sync_cues,
          audioCue: physics.audioCue,
        },
      });
      showNotice("Sent 3D CGI render & SFX sync cues to Malayalam Video Studio!");
      onOpenVideoStudio?.();
    },
    [aspectRatio, directorPrompt, onOpenVideoStudio, showNotice]
  );

  const handleSendToGoogleFlow = useCallback(
    (autoStartRender = false) => {
      const cfg = sceneConfigRef.current;
      const targetAspect = aspectRatio === "9:16" ? "9:16" : "16:9";
      const basePrompt = (
        directorPrompt.trim() ||
        cfg.prompt?.trim() ||
        `${cfg.title} — ${cfg.subtitle}`
      ).trim();

      const physics = buildPhysicalAssemblyMetadata(
        cfg,
        basePrompt,
        cameraPresetRef.current,
        targetAspect
      );

      const camMap: Record<CgiCameraPreset, FlowCameraMotion> = {
        hero_3q: "Tracking Shot",
        low_wheel: "Tracking Shot",
        top_blueprint: "Drone Aerial",
        front_dynamic: "Slow Push-In",
      };

      const payload: AssemblyToFlowPayload = {
        bridgeVersion: "1.0",
        sourceModule: "3D_CGI_ASSEMBLY_STUDIO",
        targetModule: "GOOGLE_FLOW_STUDIO",
        timestamp: new Date().toISOString(),
        camera_rig: physics.camera_rig,
        lighting_setup: physics.lighting_setup,
        material_physics: physics.material_physics,
        aspect_ratio: physics.aspect_ratio,
        continuity_seed: physics.continuity_seed,
        sound_sync_cues: physics.sound_sync_cues,
        renderConfig: {
          subjectName: cfg.title,
          masterVisualPrompt: physics.masterVisualPrompt,
          aspectRatio: physics.aspect_ratio,
          recommendedCameraMotion: camMap[cameraPresetRef.current] || "Tracking Shot",
          audioCue: physics.audioCue,
          autoStartRender,
        },
      };

      dispatchTabAction({
        target: "google_flow",
        action: "import_assembly_render",
        parameters: payload as unknown as Record<string, any>,
      });
      showNotice(
        `Sent "${cfg.title}" (Seed #${physics.continuity_seed}, ${physics.sound_sync_cues.length} SFX cues) to Google Flow!`
      );
      onOpenGoogleFlow?.();
    },
    [aspectRatio, directorPrompt, onOpenGoogleFlow, showNotice]
  );

  const startCapture = useCallback(
    async (mode: "download" | "bridge") => {
      const renderer = rendererRef.current;
      if (!renderer || typeof MediaRecorder === "undefined") {
        showNotice("Video recording is not supported in this browser.");
        return;
      }
      if (recorderRef.current) return;

      await audioRef.current?.resume();

      const canvas = renderer.domElement;
      const videoStream = canvas.captureStream(60);
      const combined = new MediaStream();
      videoStream.getVideoTracks().forEach((tr) => combined.addTrack(tr));

      const audioStream = audioRef.current?.getAudioStream();
      if (audioStream) {
        audioStream.getAudioTracks().forEach((tr) => combined.addTrack(tr));
      }

      const { mimeType, ext } = getBestRecorderMime();
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(combined, {
          ...(mimeType ? { mimeType } : {}),
          videoBitsPerSecond: 6_500_000,
          audioBitsPerSecond: 160_000,
        });
      } catch {
        recorder = new MediaRecorder(combined);
      }

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        const finalType = mimeType || "video/webm";
        const blob = new Blob(chunks, { type: finalType });
        const url = URL.createObjectURL(blob);
        setLastExportBlob(blob);
        setLastExportExt(ext);
        setLastExportUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });
        setIsRecording(false);
        setRecordProgress(0);
        const activeMode = recorderRef.current?.mode ?? mode;
        recorderRef.current = null;

        if (activeMode === "download") {
          const a = document.createElement("a");
          a.href = url;
          const slug = sceneConfigRef.current.title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
          a.download = `empire-cgi-${slug || "assembly"}.${ext}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          showNotice(`Exported 12s CGI video (${ext.toUpperCase()}) with synced audio.`);
        } else {
          sendBlobToVideoStudio(blob, url, finalType);
        }
      };

      timeSecRef.current = 0;
      setTimelineSec(0);
      resetSnapTrackers();
      setSpeedMultiplier(1);
      setIsPlaying(true);

      recorderRef.current = {
        recorder,
        chunks,
        ext,
        mimeType: mimeType || "video/webm",
        mode,
        startTimeMs: performance.now(),
      };
      setIsRecording(true);
      setRecordProgress(0);
      recorder.start(120);
      showNotice(
        mode === "bridge"
          ? "Capturing 12s CGI video for Malayalam Video Studio..."
          : "Recording 12s 60fps CGI sequence with Web Audio..."
      );
    },
    [resetSnapTrackers, sendBlobToVideoStudio, showNotice]
  );

  const handleBridgeClick = useCallback(() => {
    if (lastExportBlob && lastExportUrl) {
      sendBlobToVideoStudio(
        lastExportBlob,
        lastExportUrl,
        lastExportBlob.type || `video/${lastExportExt}`
      );
      return;
    }
    void startCapture("bridge");
  }, [lastExportBlob, lastExportUrl, lastExportExt, sendBlobToVideoStudio, startCapture]);

  // ---------- Main Three.js Lifecycle ----------
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const audio = new CgiAudioEngine();
    audioRef.current = audio;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError("WebGL could not initialize in this browser context.");
      return;
    }

    const isSoftwareGl = detectSoftwareWebGL(renderer);
    isSoftwareGlRef.current = isSoftwareGl;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", onContextRestored);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const width = Math.max(160, container.clientWidth);
    const height = Math.max(120, container.clientHeight);
    renderer.setSize(width, height, false);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 340);
    camera.position.set(9.4, 3.6, 8.8);
    cameraRef.current = camera;

    renderer.domElement.style.touchAction = "none";
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 2.4;
    controls.maxDistance = 42;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.set(0.2, 1.45, 0);
    controls.update();
    controlsRef.current = controls;

    const cancelCamTransition = () => {
      camTransitionRef.current.active = false;
    };
    controls.addEventListener("start", cancelCamTransition);

    const hemi = new THREE.HemisphereLight("#b6d4f2", "#8b6a48", 0.85);
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const key = new THREE.DirectionalLight("#ffdfa8", 2.6);
    key.position.set(16, 9, 12);
    if (!isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.near = 1;
      key.shadow.camera.far = 65;
      key.shadow.camera.left = -16;
      key.shadow.camera.right = 16;
      key.shadow.camera.top = 14;
      key.shadow.camera.bottom = -14;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.03;
    }
    scene.add(key);
    keyLightRef.current = key;

    const rim = new THREE.DirectionalLight("#6cd7ff", 0.9);
    rim.position.set(-14, 7, -12);
    scene.add(rim);
    rimLightRef.current = rim;

    const sparks = createCgiSparkSystem(320);
    scene.add(sparks.points);
    sparksRef.current = sparks;

    const exhaust = createCgiExhaustSystem(140);
    scene.add(exhaust.points);
    exhaustRef.current = exhaust;

    let composer: EffectComposer | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.34,
        0.48,
        0.86
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      composerRef.current = composer;
    }

    rebuildSceneContent(sceneConfigRef.current);
    applyCameraPreset(cameraPresetRef.current, true);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.floor(entry.contentRect.width));
        const h = Math.max(120, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        composer?.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    const dummyMatrix = new THREE.Matrix4();
    const dummyPos = new THREE.Vector3();
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastNow = performance.now();
    let uiSyncAccum = 0;
    let roadDist = 0;

    const renderFrame = (now: number) => {
      if (disposed) return;

      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const playing = isPlayingRef.current;
      const mult = recorderRef.current ? 1 : speedRef.current;
      const activeCfg = sceneConfigRef.current;

      if (playing) {
        timeSecRef.current += rawDt * mult * (activeCfg.assemblySpeed || 1);
        if (timeSecRef.current >= CGI_TIMELINE_DURATION) {
          if (recorderRef.current) {
            timeSecRef.current = CGI_TIMELINE_DURATION;
            const rec = recorderRef.current.recorder;
            if (rec.state === "recording") {
              rec.stop();
            }
          } else {
            timeSecRef.current = 0;
            resetSnapTrackers();
          }
        }
      }

      let speedFactor = 0.55;
      let sparkScroll = 0;

      // Mode A: Universal Procedural Blueprint
      if (universalRigRef.current) {
        const uRes = applyUniversalTimeline(
          universalRigRef.current,
          timeSecRef.current,
          playing ? rawDt * mult : 0,
          playing ? universalSnapRef.current : null,
          sparks,
          (kind, shellSwell) => {
            if (shellSwell) audio.triggerShellSwell();
            else audio.triggerSnap(kind);
          }
        );
        speedFactor = uRes.speedFactor;
        sparkScroll = 0;
        sparks.update(rawDt, sparkScroll);
        exhaust.reset();
        audio.updateContinuous(speedFactor, playing);
      } else if (vehicleRigRef.current) {
        // Mode B: Highway Vehicle Rig (preserved!)
        const rig = vehicleRigRef.current;
        const res = applyAssemblyTimeline(
          rig,
          timeSecRef.current,
          playing ? snapEventsRef.current : null,
          sparks,
          (kind, shellSwell) => {
            if (shellSwell) audio.triggerShellSwell();
            else audio.triggerSnap(kind);
          }
        );
        speedFactor = res.speedFactor;
        sparkScroll = playing ? res.roadSpeed : 0;

        const envRig = envRigRef.current;
        if (playing && envRig) {
          const stepDist = res.roadSpeed * rawDt * mult;
          roadDist += stepDist;
          envRig.roadTexture.offset.x = (roadDist * 0.048) % 1;

          const count = envRig.shoulderMarkers.count;
          for (let i = 0; i < count; i++) {
            envRig.shoulderMarkers.getMatrixAt(i, dummyMatrix);
            dummyPos.setFromMatrixPosition(dummyMatrix);
            dummyPos.x -= stepDist;
            if (dummyPos.x < -92) dummyPos.x += 184;
            dummyMatrix.setPosition(dummyPos);
            envRig.shoulderMarkers.setMatrixAt(i, dummyMatrix);
          }
          envRig.shoulderMarkers.instanceMatrix.needsUpdate = true;

          if (envRig.lampPosts) {
            envRig.lampPosts.children.forEach((lamp) => {
              lamp.position.x -= stepDist;
              if (lamp.position.x < -80) lamp.position.x += 160;
            });
          }

          const lineAttr = envRig.speedLines.geometry.attributes
            .position as THREE.BufferAttribute;
          const arr = lineAttr.array as Float32Array;
          const streakSpeed = stepDist * (1.25 + speedFactor * 0.5);
          for (let i = 0; i < arr.length; i += 6) {
            arr[i] -= streakSpeed;
            arr[i + 3] -= streakSpeed;
            if (arr[i] < -32) {
              const shift = 64 + Math.random() * 8;
              arr[i] += shift;
              arr[i + 3] += shift;
            }
          }
          lineAttr.needsUpdate = true;

          if (envRig.rainPoints) {
            const rainAttr = envRig.rainPoints.geometry.attributes
              .position as THREE.BufferAttribute;
            const rArr = rainAttr.array as Float32Array;
            for (let i = 0; i < rArr.length; i += 3) {
              rArr[i] -= stepDist * 0.75;
              rArr[i + 1] -= 18 * rawDt;
              if (rArr[i + 1] < 0) rArr[i + 1] = 14;
              if (rArr[i] < -26) rArr[i] = 26;
            }
            rainAttr.needsUpdate = true;
          }
        }

        sparks.update(rawDt, sparkScroll);
        exhaust.update(
          rawDt,
          rig.exhaustOrigins,
          rig.root,
          playing ? res.exhaustStrength : 0,
          res.roadSpeed
        );
        audio.updateContinuous(speedFactor, playing);
      }

      if (camTransitionRef.current.active) {
        const alpha = 1 - Math.exp(-5.0 * rawDt);
        camera.position.lerp(camTransitionRef.current.pos, alpha);
        controls.target.lerp(camTransitionRef.current.target, alpha);
        if (camera.position.distanceTo(camTransitionRef.current.pos) < 0.04) {
          camTransitionRef.current.active = false;
        }
      }

      const vibAmp = playing && !universalRigRef.current ? 0.008 * speedFactor : 0;
      const origX = camera.position.x;
      const origY = camera.position.y;
      if (vibAmp > 0) {
        camera.position.x += Math.sin(now * 0.014) * vibAmp;
        camera.position.y += Math.cos(now * 0.019) * vibAmp * 0.8;
      }

      controls.update();

      if (composer) composer.render();
      else renderer.render(scene, camera);

      if (vibAmp > 0) {
        camera.position.x = origX;
        camera.position.y = origY;
      }

      uiSyncAccum += rawDt;
      if (uiSyncAccum >= 0.065) {
        uiSyncAccum = 0;
        setTimelineSec(timeSecRef.current);
        if (recorderRef.current) {
          const pct = Math.min(100, (timeSecRef.current / CGI_TIMELINE_DURATION) * 100);
          setRecordProgress(pct);
        }
      }

      scheduleNext();
    };

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(renderFrame);
        }, 55);
      } else {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener("start", cancelCamTransition);
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onContextRestored);

      if (recorderRef.current?.recorder.state === "recording") {
        recorderRef.current.recorder.stop();
      }

      disposeCurrentRigs(scene);
      sparks.dispose();
      exhaust.dispose();
      envTarget.dispose();
      composer?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      audio.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      composerRef.current = null;
      audioRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to Jarvis / Empire OS appActionBus directives
  useEffect(() => {
    return subscribeTabActions("cgi_assembly_studio", async (directive) => {
      const act = (directive.action || "").toLowerCase();
      const params = directive.parameters || {};
      if (act === "play") {
        setIsPlaying(true);
      } else if (act === "pause") {
        setIsPlaying(false);
      } else if (act === "replay" || act === "reset") {
        await handleReplay();
      } else if (
        act === "set_aspect" &&
        (params.aspectRatio === "16:9" || params.aspectRatio === "9:16")
      ) {
        setAspectRatio(params.aspectRatio);
      } else if (
        act === "set_camera" &&
        (params.camera === "hero_3q" ||
          params.camera === "low_wheel" ||
          params.camera === "top_blueprint" ||
          params.camera === "front_dynamic")
      ) {
        applyCameraPreset(params.camera);
      } else if (act === "set_preset" && typeof params.preset === "string") {
        const key = params.preset.toLowerCase();
        const found = CGI_BUILT_IN_PRESETS.find(
          (p) =>
            p.id.toLowerCase().includes(key) ||
            p.title.toLowerCase().includes(key) ||
            (p.mode === "vehicle" && p.vehicleType.includes(key))
        );
        if (found) setSceneConfig(found);
      } else if (act === "direct_scene" && typeof params.prompt === "string") {
        setDirectorPrompt(params.prompt);
        await handleDirectScene(params.prompt);
      } else if (act === "export_video") {
        await startCapture("download");
      } else if (act === "send_to_video_studio") {
        handleBridgeClick();
      } else if (act === "send_to_google_flow") {
        handleSendToGoogleFlow(Boolean(params.autoStartRender));
      }
    });
  }, [applyCameraPreset, handleBridgeClick, handleDirectScene, handleReplay, handleSendToGoogleFlow, startCapture]);

  const activeStage = getStageForTime(timelineSec, activeStages);
  const progressPct = (timelineSec / CGI_TIMELINE_DURATION) * 100;
  const activeEnvLabel =
    sceneConfig.environmentType || sceneConfig.blueprint?.environmentType || "highway";
  const activeSoundLabel =
    sceneConfig.soundTheme || sceneConfig.blueprint?.soundTheme || "highway";

  return (
    <div className="h-full w-full flex flex-col bg-[#050a14] text-slate-100 select-none overflow-hidden">
      {/* Top Studio Bar: Title + 6 Built-in Presets + Universal AI Scene Director */}
      <div className="shrink-0 flex flex-col gap-1.5 px-3 py-2 bg-[#070f1d] border-b border-cyan-500/25">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-md bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shrink-0">
              <Clapperboard className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tracking-wide text-white truncate">
                  3D CGI Assembly Studio
                </span>
                <span className="hidden sm:inline text-[9px] font-mono text-amber-300 bg-amber-500/10 border border-amber-400/35 px-1.5 py-0.5 rounded uppercase">
                  {activeEnvLabel} · {activeSoundLabel}
                </span>
              </div>
              <p className="text-[10px] text-cyan-200/70 truncate">
                {sceneConfig.title} · {sceneConfig.subtitle}
              </p>
            </div>
          </div>

          {/* Universal AI Scene Director Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleDirectScene();
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 flex-1 w-full sm:w-auto min-w-0 sm:min-w-[260px] max-w-full sm:max-w-[480px]"
          >
            <div className="relative flex-1 min-w-[160px]">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300/80 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={directorPrompt}
                onChange={(e) => setDirectorPrompt(e.target.value)}
                placeholder='Build anything: "Luxury smartwatch", "Glass villa", "Humanoid robot"...'
                className="w-full min-h-[38px] sm:min-h-0 pl-7 pr-2 py-1.5 sm:py-1 text-xs sm:text-[11px] bg-[#040914] border border-cyan-500/30 rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <button
              type="submit"
              disabled={isDirecting || !directorPrompt.trim()}
              className="min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 sm:py-1 text-[11px] sm:text-[10px] font-semibold rounded bg-cyan-500/20 hover:bg-cyan-500/30 active:scale-[0.98] disabled:opacity-50 border border-cyan-400/50 text-cyan-100 flex items-center justify-center gap-1 cursor-pointer shrink-0 touch-manipulation"
            >
              {isDirecting ? <Loader2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 animate-spin" /> : "Generate"}
            </button>
            <button
              type="button"
              onClick={() => handleSendToGoogleFlow(false)}
              title="Send hyper-realistic 3D CGI assembly prompt, camera rig, lighting, continuity seed & sound cues to Google Flow Studio"
              className="min-h-[38px] sm:min-h-0 flex-1 sm:flex-initial px-3 sm:px-2.5 py-1.5 sm:py-1 text-[11px] sm:text-[10px] font-semibold rounded bg-sky-500/20 hover:bg-sky-500/35 active:scale-[0.98] border border-sky-400/55 text-sky-100 flex items-center justify-center gap-1.5 cursor-pointer shrink-0 shadow-[0_0_12px_rgba(56,189,248,0.2)] transition touch-manipulation"
            >
              <Zap className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-amber-300" />
              <span>Render in Google Flow</span>
            </button>
          </form>
        </div>

        {/* 6 Quick Presets: Vehicles + Universal Showcase Examples (touch-scrollable on mobile) */}
        <div className="flex items-center gap-1.5 sm:gap-1 overflow-x-auto overscroll-x-contain py-1 sm:py-0.5 [-webkit-overflow-scrolling:touch]">
          {CGI_BUILT_IN_PRESETS.map((preset, idx) => {
            const active = sceneConfig.id === preset.id;
            const isUniv = preset.mode === "universal";
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setSceneConfig(preset);
                  void handleReplay();
                }}
                className={`min-h-[36px] sm:min-h-0 px-3 sm:px-2 py-1.5 sm:py-0.5 text-[11px] sm:text-[10px] font-mono rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 touch-manipulation active:scale-[0.97] ${
                  active
                    ? isUniv
                      ? "bg-amber-500/20 text-amber-100 border-amber-400/60"
                      : "bg-cyan-500/20 text-cyan-100 border-cyan-400/60"
                    : "bg-[#0a1628] text-slate-300 border-slate-700/80 hover:border-cyan-500/40 hover:text-cyan-200"
                }`}
              >
                {idx + 1}. {PRESET_SHORT_LABELS[preset.id] || preset.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center Unobstructed 3D WebGL Stage */}
      <div
        ref={stageWrapperRef}
        className="relative flex-1 min-h-0 flex items-center justify-center bg-[#040810] overflow-hidden"
      >
        <div
          className={`relative transition-all duration-300 ${
            aspectRatio === "9:16"
              ? "h-full aspect-[9/16] max-w-full border-x border-cyan-500/35"
              : "w-full h-full"
          }`}
        >
          {/* Isolated WebGL Mount — never add React children inside */}
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
          />

          {/* Minimal Top-Left Stage HUD (no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1">
            <div className="bg-[#050b16]/85 border border-cyan-500/35 rounded px-2.5 py-1.5">
              <div className="flex items-center gap-2 text-[10px] font-mono text-cyan-300 uppercase tracking-wider">
                <span>{activeStage.label}</span>
                <span className="text-slate-500">|</span>
                <span className="text-amber-300">{timelineSec.toFixed(1)}s / 12.0s</span>
              </div>
              <p className="text-[10px] text-slate-300 mt-0.5 max-w-[270px]">
                {activeStage.description}
              </p>
            </div>
          </div>

          {/* Minimal Top-Right Camera Presets */}
          <div className="absolute top-3 right-3 flex flex-wrap justify-end gap-1.5 sm:gap-1 max-w-[290px]">
            {CGI_CAMERA_PRESETS.map((cam) => {
              const active = cameraPreset === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => applyCameraPreset(cam.id)}
                  className={`min-h-[34px] sm:min-h-0 px-2.5 sm:px-2 py-1 text-[10px] font-mono rounded border flex items-center gap-1 cursor-pointer transition-colors touch-manipulation active:scale-[0.97] ${
                    active
                      ? "bg-[#0a1d33]/92 text-cyan-200 border-cyan-400/70"
                      : "bg-[#050b16]/82 text-slate-300 border-slate-700/80 hover:border-cyan-500/45"
                  }`}
                  title={cam.label}
                >
                  <Camera className="w-3 h-3 sm:w-2.5 sm:h-2.5" />
                  <span>{cam.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Recording Progress Overlay */}
          {isRecording && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#081224]/92 border border-rose-500/60 rounded px-3 py-1.5 flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span className="text-[11px] font-mono text-rose-100">
                CAPTURING 60FPS + AUDIO {Math.round(recordProgress)}%
              </span>
            </div>
          )}

          {/* Status Toast */}
          {statusBanner && !isRecording && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#061326]/92 border border-cyan-400/50 rounded px-3 py-1 text-[11px] font-mono text-cyan-100 whitespace-nowrap max-w-[92%] truncate">
              {statusBanner}
            </div>
          )}

          {(webglError || contextLost) && (
            <div className="absolute inset-0 bg-[#050a14]/95 flex flex-col items-center justify-center p-6 text-center">
              <Clapperboard className="w-8 h-8 text-amber-400 mb-2" />
              <p className="text-sm font-semibold text-white">
                {webglError || "WebGL context temporarily paused"}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Try reloading the window or enabling hardware acceleration.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Bottom Control Dock (Dynamic Stages, Timeline, Audio, Aspect, Export & Bridge) */}
      <div className="shrink-0 bg-[#070f1d] border-t border-cyan-500/25">
        <div className="flex items-center justify-between px-3 py-1 border-b border-slate-800/80">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {activeStages.map((st) => {
              const isCurrent = st.id === activeStage.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleScrub(st.startSec + 0.05)}
                  className={`px-2 py-0.5 text-[9px] font-mono rounded border cursor-pointer whitespace-nowrap transition-colors ${
                    isCurrent
                      ? "bg-cyan-500/20 text-cyan-200 border-cyan-400/60"
                      : "bg-transparent text-slate-400 border-transparent hover:text-slate-200"
                  }`}
                >
                  {st.startSec.toFixed(1)}s {st.shortLabel}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setIsDockOpen((v) => !v)}
            className="text-[10px] font-mono text-slate-400 hover:text-cyan-200 flex items-center gap-1 cursor-pointer shrink-0 ml-2"
          >
            {isDockOpen ? (
              <>
                <span>Hide</span>
                <ChevronDown className="w-3 h-3" />
              </>
            ) : (
              <>
                <span>Controls</span>
                <ChevronUp className="w-3 h-3" />
              </>
            )}
          </button>
        </div>

        {isDockOpen && (
          <div className="px-3 py-2 space-y-2">
            {/* Timeline Scrubber */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                className="w-7 h-7 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 flex items-center justify-center cursor-pointer shrink-0"
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => void handleReplay()}
                className="w-7 h-7 rounded bg-[#0b1729] hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
                title="Replay 12s Sequence"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <div className="relative flex-1 flex items-center">
                <input
                  type="range"
                  min={0}
                  max={CGI_TIMELINE_DURATION}
                  step={0.05}
                  value={timelineSec}
                  onChange={(e) => handleScrub(parseFloat(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
                  aria-label="Assembly timeline scrubber"
                />
                <div
                  className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 h-1.5 bg-cyan-400/35 rounded-l-lg"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <span className="text-[11px] font-mono text-amber-300 w-[76px] text-right shrink-0">
                {timelineSec.toFixed(1)} / 12.0s
              </span>
            </div>

            {/* Secondary Controls: Speed, Aspect, Audio, Render & Video Studio Bridge */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center bg-[#040914] border border-slate-700/80 rounded overflow-hidden">
                  {([0.5, 1, 2] as const).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeedMultiplier(sp)}
                      className={`min-h-[36px] sm:min-h-0 px-2.5 sm:px-2 py-1.5 sm:py-1 text-[11px] sm:text-[10px] font-mono cursor-pointer transition-colors touch-manipulation ${
                        speedMultiplier === sp
                          ? "bg-amber-500/25 text-amber-200"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>

                <div className="flex items-center bg-[#040914] border border-slate-700/80 rounded overflow-hidden">
                  {(["16:9", "9:16"] as const).map((ar) => (
                    <button
                      key={ar}
                      type="button"
                      onClick={() => setAspectRatio(ar)}
                      className={`min-h-[36px] sm:min-h-0 px-3 sm:px-2 py-1.5 sm:py-1 text-[11px] sm:text-[10px] font-mono cursor-pointer transition-colors touch-manipulation ${
                        aspectRatio === ar
                          ? "bg-cyan-500/25 text-cyan-200"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {ar === "16:9" ? "16:9 Wide" : "9:16 Reel"}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 bg-[#040914] border border-slate-700/80 rounded px-2 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      void audioRef.current?.resume();
                      setIsMuted((m) => !m);
                    }}
                    className="text-slate-300 hover:text-cyan-200 cursor-pointer"
                    title={isMuted ? "Unmute SFX" : "Mute SFX"}
                  >
                    {isMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      setVolume(v);
                      if (v > 0 && isMuted) setIsMuted(false);
                    }}
                    className="w-16 h-1 bg-slate-700 rounded appearance-none cursor-pointer accent-emerald-400"
                    aria-label="Audio volume"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => void startCapture("download")}
                  className="min-h-[38px] sm:min-h-0 flex-1 sm:flex-initial px-3 sm:px-2.5 py-2 sm:py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 active:scale-[0.98] disabled:opacity-50 border border-cyan-400/55 text-cyan-100 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  {isRecording ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Render &amp; Download Video</span>
                </button>

                <button
                  type="button"
                  disabled={isRecording}
                  onClick={handleBridgeClick}
                  className="min-h-[38px] sm:min-h-0 flex-1 sm:flex-initial px-3 sm:px-2.5 py-2 sm:py-1.5 rounded bg-amber-500/20 hover:bg-amber-500/30 active:scale-[0.98] disabled:opacity-50 border border-amber-400/55 text-amber-100 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send to Malayalam Video Studio</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CgiAssemblyStudio;
