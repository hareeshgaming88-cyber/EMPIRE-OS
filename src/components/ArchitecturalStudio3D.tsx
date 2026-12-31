// File: src/components/ArchitecturalStudio3D.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import {
  Building2,
  Camera,
  Download,
  FileImage,
  Home,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Sliders,
  Sparkles,
  Tag,
  Upload,
  X,
} from "lucide-react";
import { subscribeTabActions } from "../state/appActionBus";
import { selfHealingService } from "../services/selfHealingService";
import {
  buildArchitecturalCutawayGroup,
  disposeArchitecturalGroup,
  type StudioViewMode,
} from "./arch3d/CutawaySceneBuilder";
import type {
  ExteriorElevationResponse,
  FloorPlanModel,
  FloorPlanParseResponse,
} from "./arch3d/floorplanTypes";

type CameraPreset = "isometric" | "top" | "porch";

const INITIAL_KERALA_PLAN: FloorPlanModel = {
  title: "Modern Kerala 3BHK Tropical Residence",
  architecturalStyle: "Modern Kerala Tropical Residential",
  summary:
    "12.0m x 10.0m architectural floor plan featuring a wide front sit-out porch, spacious living-dining lounge, 3 bedrooms with attached bathrooms, and a modular L-kitchen.",
  widthMeters: 12.0,
  depthMeters: 10.0,
  rooms: [
    { id: "porch", name: "Sit-Out Porch", type: "porch", x: -2.4, z: 3.9, width: 4.8, depth: 2.2, floorFinish: "terracotta" },
    { id: "living", name: "Living Room", type: "living", x: -2.6, z: 0.75, width: 5.2, depth: 4.1, floorFinish: "marble" },
    { id: "dining", name: "Dining Hall", type: "dining", x: -0.2, z: -2.75, width: 4.4, depth: 2.9, floorFinish: "marble" },
    { id: "kitchen", name: "Modular Kitchen", type: "kitchen", x: -4.1, z: -3.05, width: 3.4, depth: 3.5, floorFinish: "granite" },
    { id: "master_bed", name: "Master Bedroom", type: "bedroom", x: 3.4, z: 2.0, width: 4.8, depth: 4.0, floorFinish: "wood_parquet" },
    { id: "master_bath", name: "Attached Bath 1", type: "bathroom", x: 4.4, z: -0.85, width: 2.8, depth: 1.7, floorFinish: "ceramic_tile" },
    { id: "bed_2", name: "Bedroom 2", type: "bedroom", x: 3.6, z: -3.2, width: 4.4, depth: 3.0, floorFinish: "wood_parquet" },
    { id: "bed_3", name: "Bedroom 3", type: "bedroom", x: 1.15, z: 1.95, width: 3.1, depth: 3.5, floorFinish: "wood_parquet" },
    { id: "common_bath", name: "Common Bath", type: "bathroom", x: 1.95, z: -0.8, width: 2.1, depth: 1.7, floorFinish: "ceramic_tile" },
  ],
  walls: [
    { x1: -6, z1: -5, x2: 6, z2: -5, thickness: 0.24, height: 2.8, isExterior: true },
    { x1: -6, z1: -5, x2: -6, z2: 2.8, thickness: 0.24, height: 2.8, isExterior: true },
    { x1: 6, z1: -5, x2: 6, z2: 4.0, thickness: 0.24, height: 2.8, isExterior: true },
    { x1: -6, z1: 2.8, x2: -0.4, z2: 2.8, thickness: 0.24, height: 2.8, isExterior: true },
    { x1: -0.4, z1: 2.8, x2: -0.4, z2: 4.0, thickness: 0.24, height: 2.8, isExterior: true },
    { x1: -0.4, z1: 4.0, x2: 6, z2: 4.0, thickness: 0.24, height: 2.8, isExterior: true },
    { x1: -0.4, z1: -5, x2: -0.4, z2: 2.8, thickness: 0.14, height: 2.65, isExterior: false },
    { x1: 1.0, z1: -5, x2: 1.0, z2: 4.0, thickness: 0.14, height: 2.65, isExterior: false },
    { x1: -6, z1: -1.3, x2: 6, z2: -1.3, thickness: 0.14, height: 2.65, isExterior: false },
    { x1: -2.4, z1: -5, x2: -2.4, z2: -1.3, thickness: 0.14, height: 2.65, isExterior: false },
    { x1: 3.0, z1: -1.7, x2: 6, z2: -1.7, thickness: 0.14, height: 2.65, isExterior: false },
  ],
  openings: [
    { type: "door", x: -2.4, z: 2.8, width: 1.25, orientation: "h" },
    { type: "door", x: 1.0, z: 1.6, width: 0.95, orientation: "v" },
    { type: "door", x: 1.0, z: -3.2, width: 0.95, orientation: "v" },
    { type: "door", x: -2.4, z: -2.9, width: 0.95, orientation: "v" },
    { type: "window", x: -6.0, z: 0.75, width: 1.7, orientation: "v" },
    { type: "window", x: 6.0, z: 1.9, width: 1.6, orientation: "v" },
    { type: "window", x: 6.0, z: -3.2, width: 1.5, orientation: "v" },
    { type: "window", x: -4.1, z: -5.0, width: 1.4, orientation: "h" },
  ],
  furniture: [
    { type: "porch_seating", x: -2.4, z: 3.9, width: 3.2, depth: 1.5, rotationY: 0, roomName: "Sit-Out Porch" },
    { type: "sofa", x: -2.8, z: 0.8, width: 2.5, depth: 1.85, rotationY: 0, roomName: "Living Room" },
    { type: "tv_unit", x: -2.6, z: -1.0, width: 1.85, depth: 0.42, rotationY: 0, roomName: "Living Room" },
    { type: "dining_table", x: -0.3, z: -2.9, width: 2.0, depth: 1.35, rotationY: 0, roomName: "Dining Hall" },
    { type: "kitchen_counter", x: -4.15, z: -3.25, width: 2.9, depth: 2.2, rotationY: 0, roomName: "Modular Kitchen" },
    { type: "bed", x: 3.4, z: 1.6, width: 1.95, depth: 2.1, rotationY: 0, roomName: "Master Bedroom" },
    { type: "wardrobe", x: 5.55, z: 2.2, width: 0.55, depth: 1.6, rotationY: 0, roomName: "Master Bedroom" },
    { type: "bathroom_set", x: 4.4, z: -0.85, width: 2.1, depth: 1.4, rotationY: 0, roomName: "Attached Bath 1" },
    { type: "bed", x: 3.7, z: -3.3, width: 1.75, depth: 2.0, rotationY: 0, roomName: "Bedroom 2" },
    { type: "bed", x: 1.2, z: 1.7, width: 1.55, depth: 1.95, rotationY: 0, roomName: "Bedroom 3" },
    { type: "bathroom_set", x: 1.95, z: -0.8, width: 1.65, depth: 1.4, rotationY: 0, roomName: "Common Bath" },
  ],
  exteriorHighlights: [
    "Pitched Mangalore clay-tiled roof & flat modernist cantilevers",
    "Warm teak wood cladding & dressed stone verandah pillars",
    "Interlocked courtyard driveway surrounded by coconut palms",
  ],
};

function detectSoftwareWebgl(): boolean {
  try {
    const testCanvas = document.createElement("canvas");
    const gl = testCanvas.getContext("webgl2") || testCanvas.getContext("webgl");
    if (!gl) return true;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (!dbg) return false;
    const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export const ArchitecturalStudio3D: React.FC = () => {
  const [floorPlan, setFloorPlan] = useState<FloorPlanModel>(INITIAL_KERALA_PLAN);
  const [planSourceLabel, setPlanSourceLabel] = useState<string>("Kerala 3BHK Preset");
  const [promptInput, setPromptInput] = useState<string>(
    "Modern 3BHK Kerala tropical house with sit-out porch, spacious living-dining, modular kitchen, and 3 bedrooms"
  );
  const [uploadedPlanPreview, setUploadedPlanPreview] = useState<string | null>(null);
  const [uploadedPlanName, setUploadedPlanName] = useState<string | null>(null);
  const [uploadedPlanMime, setUploadedPlanMime] = useState<string>("image/png");
  const [isDraggingPlan, setIsDraggingPlan] = useState(false);

  const [isParsingPlan, setIsParsingPlan] = useState(false);
  const [isGeneratingExterior, setIsGeneratingExterior] = useState(false);
  const [exteriorData, setExteriorData] = useState<ExteriorElevationResponse | null>(null);
  const [exteriorImgSrc, setExteriorImgSrc] = useState<string | null>(null);
  const [exteriorImgLoading, setExteriorImgLoading] = useState(false);
  const [exteriorNotes, setExteriorNotes] = useState<string>(
    "Pitched terracotta tile & flat roof hybrid, teak wood cladding, dressed natural stone pillars, interlocked courtyard, coconut palms"
  );
  const [variationCount, setVariationCount] = useState(0);

  const [viewMode, setViewMode] = useState<StudioViewMode>("SOLID");
  const [wallCutawayRatio, setWallCutawayRatio] = useState<number>(0.68);
  const [showRoomLabels, setShowRoomLabels] = useState<boolean>(true);
  const [lightIntensity, setLightIntensity] = useState<number>(1.3);
  const [customModelName, setCustomModelName] = useState<string | null>(null);
  const [isLoadingCad, setIsLoadingCad] = useState<boolean>(false);
  const [studioNotice, setStudioNotice] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const modelGroupRef = useRef<THREE.Object3D | null>(null);
  const disposablesRef = useRef<Array<{ dispose: () => void }>>([]);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const animFrameId = useRef<number | null>(null);
  const cameraTargetTransition = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const planFileInputRef = useRef<HTMLInputElement>(null);
  const cadObjectUrlRef = useRef<string | null>(null);
  const customModelActiveRef = useRef<boolean>(false);
  const customModelOriginalMatsRef = useRef<Map<THREE.Mesh, THREE.Material | THREE.Material[]>>(new Map());

  const totalFloorArea = useMemo(
    () => floorPlan.rooms.reduce((sum, r) => sum + r.width * r.depth, 0),
    [floorPlan]
  );

  // One-time WebGL viewport setup (OrbitControls, RoomEnvironment IBL, software WebGL guard)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let handleResize: (() => void) | null = null;
    let resizeObserver: ResizeObserver | null = null;
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envTarget: THREE.WebGLRenderTarget | null = null;

    try {
      const isSoftwareGl = detectSoftwareWebgl();
      const width = container.clientWidth || 760;
      const height = container.clientHeight || 520;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b1220);
      scene.fog = new THREE.Fog(0x0b1220, 32, 68);
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
      camera.position.set(11.5, 13.0, 14.5);
      cameraRef.current = camera;

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !isSoftwareGl;
      if (!isSoftwareGl) {
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      rendererRef.current = renderer;

      // Environment lighting via PMREM + RoomEnvironment
      pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envTarget.texture;
      roomEnv.dispose();

      renderer.domElement.style.touchAction = "none";
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 6;
      controls.maxDistance = 38;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.touches = {
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      };
      controls.target.set(0, 0.6, 0.4);
      controls.addEventListener("start", () => {
        // Cancel automated camera preset glide when user manually drags/zooms
        cameraTargetTransition.current = null;
      });
      controls.update();
      controlsRef.current = controls;

      // Architectural Lighting Rig
      const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.85 * lightIntensity);
      scene.add(hemi);
      hemiLightRef.current = hemi;

      const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.55 * lightIntensity);
      keyLight.position.set(14, 22, 12);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 2;
        keyLight.shadow.camera.far = 55;
        keyLight.shadow.camera.left = -18;
        keyLight.shadow.camera.right = 18;
        keyLight.shadow.camera.top = 18;
        keyLight.shadow.camera.bottom = -18;
        keyLight.shadow.bias = -0.0005;
      }
      scene.add(keyLight);
      keyLightRef.current = keyLight;

      const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.42);
      fillLight.position.set(-14, 10, -12);
      scene.add(fillLight);

      const animate = () => {
        animFrameId.current = requestAnimationFrame(animate);
        const transition = cameraTargetTransition.current;
        if (transition) {
          camera.position.lerp(transition.pos, 0.09);
          controls.target.lerp(transition.target, 0.09);
          if (
            camera.position.distanceTo(transition.pos) < 0.05 &&
            controls.target.distanceTo(transition.target) < 0.05
          ) {
            camera.position.copy(transition.pos);
            controls.target.copy(transition.target);
            cameraTargetTransition.current = null;
          }
        }
        controls.update();
        renderer.render(scene, camera);
      };
      animate();

      handleResize = () => {
        if (!container || !rendererRef.current || !cameraRef.current) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 0 && h > 0) {
          cameraRef.current.aspect = w / h;
          cameraRef.current.updateProjectionMatrix();
          rendererRef.current.setSize(w, h);
        }
      };

      window.addEventListener("resize", handleResize);
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(container);
      }
    } catch (err: any) {
      const msg = err?.message || "WebGL viewport initialization fault";
      setStudioNotice(`Viewport recovery: ${msg}`);
      selfHealingService.reportIncident({
        moduleKey: "arch_studio_3d",
        moduleLabel: "2D-to-3D Architectural Studio",
        errorType: "WEBGL_FAILURE",
        message: msg,
        repairAction: "Initialized diagnostic recovery guard for 3D viewport.",
      });
    }

    return () => {
      if (handleResize) window.removeEventListener("resize", handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      if (animFrameId.current) cancelAnimationFrame(animFrameId.current);
      if (modelGroupRef.current && sceneRef.current) {
        sceneRef.current.remove(modelGroupRef.current);
        disposeArchitecturalGroup(modelGroupRef.current, disposablesRef.current);
        modelGroupRef.current = null;
        disposablesRef.current = [];
      }
      controlsRef.current?.dispose();
      envTarget?.dispose();
      pmremGenerator?.dispose();
      if (rendererRef.current?.domElement) {
        rendererRef.current.domElement.remove();
      }
      if (cadObjectUrlRef.current) {
        URL.revokeObjectURL(cadObjectUrlRef.current);
        cadObjectUrlRef.current = null;
      }
      rendererRef.current?.dispose();
    };
  }, []);

  // Update dynamic scene lights cleanly without tearing down WebGL context
  useEffect(() => {
    if (keyLightRef.current) keyLightRef.current.intensity = 1.55 * lightIntensity;
    if (hemiLightRef.current) hemiLightRef.current.intensity = 0.85 * lightIntensity;
  }, [lightIntensity]);

  // Apply shading mode (SOLID / WIREFRAME / THERMAL) cleanly to an uploaded CAD mesh
  const applyShadingToCustomModel = useCallback((root: THREE.Object3D, mode: StudioViewMode) => {
    const originals = customModelOriginalMatsRef.current;
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (!originals.has(mesh)) {
          originals.set(mesh, mesh.material);
        }
        if (mode === "WIREFRAME") {
          mesh.material = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            wireframe: true,
            roughness: 0.4,
            metalness: 0.2,
          });
        } else if (mode === "THERMAL") {
          mesh.material = new THREE.MeshStandardMaterial({
            color: 0xf97316,
            emissive: 0x7c2d12,
            emissiveIntensity: 0.55,
            roughness: 0.35,
            metalness: 0.15,
          });
        } else {
          const orig = originals.get(mesh);
          if (orig) mesh.material = orig;
        }
      }
    });
  }, []);

  // Re-apply shading when user toggles mode while viewing an uploaded CAD model
  useEffect(() => {
    if (customModelActiveRef.current && modelGroupRef.current) {
      applyShadingToCustomModel(modelGroupRef.current, viewMode);
    }
  }, [applyShadingToCustomModel, viewMode]);

  // Rebuild architectural cutaway group whenever plan, shading mode, wall height, or labels change
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;
    if (customModelActiveRef.current) return;

    if (modelGroupRef.current) {
      scene.remove(modelGroupRef.current);
      disposeArchitecturalGroup(modelGroupRef.current, disposablesRef.current);
      modelGroupRef.current = null;
      disposablesRef.current = [];
    }

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const { group, disposables } = buildArchitecturalCutawayGroup(floorPlan, {
      viewMode,
      wallCutawayRatio,
      showRoomLabels,
      maxAnisotropy,
    });

    scene.add(group);
    modelGroupRef.current = group;
    disposablesRef.current = disposables;
    setCustomModelName(null);
  }, [floorPlan, viewMode, wallCutawayRatio, showRoomLabels]);

  const applyCameraPreset = useCallback((preset: CameraPreset) => {
    const span = Math.max(floorPlan.widthMeters, floorPlan.depthMeters, 10);
    if (preset === "top") {
      cameraTargetTransition.current = {
        pos: new THREE.Vector3(0, span * 1.42, 0.25),
        target: new THREE.Vector3(0, 0.3, 0),
      };
    } else if (preset === "porch") {
      cameraTargetTransition.current = {
        pos: new THREE.Vector3(-4.2, 4.4, span * 1.05),
        target: new THREE.Vector3(0, 1.1, 1.2),
      };
    } else {
      cameraTargetTransition.current = {
        pos: new THREE.Vector3(span * 0.92, span * 1.05, span * 1.18),
        target: new THREE.Vector3(0, 0.6, 0.4),
      };
    }
  }, [floorPlan.depthMeters, floorPlan.widthMeters]);

  const handleParseFloorPlan = useCallback(
    async (opts?: {
      presetId?: string;
      overridePrompt?: string;
      overrideImageDataUrl?: string;
      overrideMimeType?: string;
      overrideFileName?: string;
    }) => {
      setIsParsingPlan(true);
      setStudioNotice(null);
      try {
        const imgUrl = opts?.presetId
          ? undefined
          : opts?.overrideImageDataUrl ?? uploadedPlanPreview ?? undefined;
        const mime = opts?.overrideMimeType ?? uploadedPlanMime;
        const planLabel = opts?.overrideFileName ?? uploadedPlanName;

        const resp = await fetch("/api/arch/parse-floorplan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageDataUrl: imgUrl,
            mimeType: mime,
            prompt: opts?.overridePrompt ?? (promptInput.trim() || undefined),
            presetId: opts?.presetId,
          }),
        });
        const data = (await resp.json()) as FloorPlanParseResponse;
        if (!resp.ok || !data.success || !data.plan) {
          throw new Error(data.error || "Unable to analyze 2D floor plan.");
        }
        customModelActiveRef.current = false;
        customModelOriginalMatsRef.current.clear();
        setCustomModelName(null);
        setFloorPlan(data.plan);
        setPlanSourceLabel(
          data.sourceType === "vision_image"
            ? `${planLabel || "Uploaded 2D Plan"} · ${data.modelUsed}`
            : data.sourceType === "preset"
            ? `Preset · ${data.plan.title}`
            : `Prompt AI · ${data.modelUsed}`
        );
        setExteriorData(null);
        setExteriorImgSrc(null);
        setStudioNotice(
          `Built 3D cutaway for "${data.plan.title}" (${data.plan.rooms.length} rooms, ${data.plan.widthMeters.toFixed(1)}m × ${data.plan.depthMeters.toFixed(1)}m).`
        );
      } catch (err: any) {
        setStudioNotice(err?.message || "Failed to parse floor plan.");
      } finally {
        setIsParsingPlan(false);
      }
    },
    [promptInput, uploadedPlanMime, uploadedPlanName, uploadedPlanPreview]
  );

  const handlePlanImageSelected = (file: File) => {
    const valid = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!valid.includes(file.type) && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
      setStudioNotice("Please upload a 2D floor plan in PNG, JPG, or WebP format.");
      return;
    }
    const mime = file.type || "image/png";
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (dataUrl) {
        setUploadedPlanPreview(dataUrl);
        setUploadedPlanName(file.name);
        setUploadedPlanMime(mime);
        setStudioNotice(`Loaded 2D floor plan "${file.name}" — generating 3D cutaway model...`);
        void handleParseFloorPlan({
          overrideImageDataUrl: dataUrl,
          overrideMimeType: mime,
          overrideFileName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateExterior = useCallback(
    async (incrementVariation = false) => {
      const nextVar = incrementVariation ? variationCount + 1 : variationCount;
      if (incrementVariation) setVariationCount(nextVar);
      setIsGeneratingExterior(true);
      setStudioNotice(null);
      try {
        const resp = await fetch("/api/arch/exterior-elevation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan: floorPlan,
            notes: exteriorNotes,
            variationIndex: nextVar,
          }),
        });
        const data = (await resp.json()) as ExteriorElevationResponse;
        if (!resp.ok || !data.success) {
          throw new Error(data.error || "Exterior elevation generation failed.");
        }
        setExteriorData(data);
        setExteriorImgLoading(true);
        setExteriorImgSrc(data.imageUrl);
      } catch (err: any) {
        setStudioNotice(err?.message || "Failed to render 3D exterior elevation.");
      } finally {
        setIsGeneratingExterior(false);
      }
    },
    [exteriorNotes, floorPlan, variationCount]
  );

  const handleExteriorImageError = () => {
    if (!exteriorData) return;
    if (exteriorImgSrc === exteriorData.imageUrl && exteriorData.pollinationsUrl !== exteriorData.imageUrl) {
      setExteriorImgSrc(exteriorData.pollinationsUrl);
      return;
    }
    if (exteriorImgSrc !== exteriorData.fallbackSvgDataUrl) {
      setExteriorImgSrc(exteriorData.fallbackSvgDataUrl);
      setExteriorImgLoading(false);
      setStudioNotice("Displayed offline vector elevation preview because the upstream Pollinations image server is busy.");
    } else {
      setExteriorImgLoading(false);
    }
  };

  const handleDownloadExterior = async () => {
    const src = exteriorImgSrc || exteriorData?.fallbackSvgDataUrl;
    if (!src) return;
    const safeSlug = (floorPlan.title || "kerala-exterior")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const ext = blob.type.includes("svg") ? "svg" : blob.type.includes("png") ? "png" : "jpg";
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `${safeSlug}-exterior-elevation.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      const a = document.createElement("a");
      a.href = src;
      a.download = `${safeSlug}-exterior-elevation.jpg`;
      a.target = "_blank";
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const handleExportCutawaySnapshot = () => {
    const canvas = rendererRef.current?.domElement;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(floorPlan.title || "cutaway-3d").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleClearCustomCad = useCallback(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (cadObjectUrlRef.current) {
      URL.revokeObjectURL(cadObjectUrlRef.current);
      cadObjectUrlRef.current = null;
    }
    customModelActiveRef.current = false;
    customModelOriginalMatsRef.current.clear();
    setCustomModelName(null);

    if (scene && renderer) {
      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
        disposeArchitecturalGroup(modelGroupRef.current, disposablesRef.current);
        modelGroupRef.current = null;
        disposablesRef.current = [];
      }
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const { group, disposables } = buildArchitecturalCutawayGroup(floorPlan, {
        viewMode,
        wallCutawayRatio,
        showRoomLabels,
        maxAnisotropy,
      });
      scene.add(group);
      modelGroupRef.current = group;
      disposablesRef.current = disposables;
      setStudioNotice("Restored 3D architectural floor plan cutaway.");
    }
  }, [floorPlan, showRoomLabels, viewMode, wallCutawayRatio]);

  const mountLoadedCadObject = useCallback(
    (rawObject: THREE.Object3D, fileName: string) => {
      const scene = sceneRef.current;
      if (!scene) return;

      // Center model horizontally and normalize max dimension to ~10 scene units
      const wrapper = new THREE.Group();
      wrapper.add(rawObject);

      const initialBox = new THREE.Box3().setFromObject(rawObject);
      const size = initialBox.getSize(new THREE.Vector3());
      const center = initialBox.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = 10 / maxDim;

      rawObject.scale.multiplyScalar(scale);
      rawObject.position.set(
        -center.x * scale,
        -initialBox.min.y * scale,
        -center.z * scale
      );

      rawObject.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });

      const gridHelper = new THREE.GridHelper(18, 18, 0x38bdf8, 0x1e293b);
      wrapper.add(gridHelper);

      if (modelGroupRef.current) {
        scene.remove(modelGroupRef.current);
        disposeArchitecturalGroup(modelGroupRef.current, disposablesRef.current);
      }

      customModelOriginalMatsRef.current.clear();
      customModelActiveRef.current = true;
      applyShadingToCustomModel(wrapper, viewMode);

      scene.add(wrapper);
      modelGroupRef.current = wrapper;
      disposablesRef.current = [];
      setCustomModelName(fileName);

      // Frame camera cleanly around normalized CAD model
      cameraTargetTransition.current = {
        pos: new THREE.Vector3(10.5, 8.5, 11.5),
        target: new THREE.Vector3(0, (size.y * scale) * 0.45, 0),
      };
      setStudioNotice(`Loaded CAD model "${fileName}" (${size.x.toFixed(1)} × ${size.y.toFixed(1)} × ${size.z.toFixed(1)} raw units).`);
    },
    [applyShadingToCustomModel, viewMode]
  );

  const handleLegacy3dFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const lower = file.name.toLowerCase();
    const isObj = lower.endsWith(".obj");
    const isGltf = lower.endsWith(".gltf") || lower.endsWith(".glb");
    const isStl = lower.endsWith(".stl");

    if (!isObj && !isGltf && !isStl) {
      setStudioNotice("Unsupported CAD format. Upload .obj, .gltf, .glb, or .stl, or drop a PNG/JPG 2D plan above.");
      return;
    }

    if (cadObjectUrlRef.current) {
      URL.revokeObjectURL(cadObjectUrlRef.current);
      cadObjectUrlRef.current = null;
    }

    const objectUrl = URL.createObjectURL(file);
    cadObjectUrlRef.current = objectUrl;
    setIsLoadingCad(true);
    setStudioNotice(`Parsing 3D CAD file "${file.name}"...`);

    const onError = (err: unknown) => {
      setIsLoadingCad(false);
      const msg = err instanceof Error ? err.message : "Invalid or corrupted 3D model file.";
      setStudioNotice(`Failed to load "${file.name}": ${msg}`);
    };

    if (isGltf) {
      const loader = new GLTFLoader();
      loader.load(
        objectUrl,
        (gltf) => {
          setIsLoadingCad(false);
          mountLoadedCadObject(gltf.scene, file.name);
        },
        undefined,
        onError
      );
    } else if (isObj) {
      const loader = new OBJLoader();
      loader.load(
        objectUrl,
        (group) => {
          group.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.material = new THREE.MeshStandardMaterial({
                color: 0xcbd5e1,
                roughness: 0.45,
                metalness: 0.25,
                side: THREE.DoubleSide,
              });
            }
          });
          setIsLoadingCad(false);
          mountLoadedCadObject(group, file.name);
        },
        undefined,
        onError
      );
    } else if (isStl) {
      const loader = new STLLoader();
      loader.load(
        objectUrl,
        (geometry) => {
          geometry.computeVertexNormals();
          const mat = new THREE.MeshStandardMaterial({
            color: 0x94a3b8,
            roughness: 0.38,
            metalness: 0.35,
          });
          const mesh = new THREE.Mesh(geometry, mat);
          setIsLoadingCad(false);
          mountLoadedCadObject(mesh, file.name);
        },
        undefined,
        onError
      );
    }
  };

  // Jarvis / Action Bus integration
  useEffect(() => {
    return subscribeTabActions("arch_studio_3d", (directive) => {
      const act = (directive.action || "").toLowerCase();
      const params = directive.parameters || {};
      if (act === "set_mode" && typeof params.mode === "string") {
        const mode = params.mode.toUpperCase();
        if (mode === "WIREFRAME" || mode === "SOLID" || mode === "THERMAL") {
          setViewMode(mode);
          setStudioNotice(`Switched 3D cutaway shading mode to ${mode}.`);
        }
      } else if (act === "parse_floorplan" && typeof params.prompt === "string") {
        setPromptInput(params.prompt);
        void handleParseFloorPlan({ overridePrompt: params.prompt });
      } else if (act === "generate_exterior") {
        void handleGenerateExterior(false);
      }
    });
  }, [handleGenerateExterior, handleParseFloorPlan]);

  return (
    <div className="space-y-5 text-slate-100">
      {/* Studio Header Bar */}
      <div className="rounded-2xl bg-[#0F172A] border border-slate-700/80 p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-950/90 border border-sky-400/50 flex items-center justify-center text-sky-400 shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
              2D Floor Plan to 3D Cutaway &amp; Exterior Studio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Gemini Vision spatial parsing · Interactive Three.js cutaway · Free Pollinations Flux exterior elevation
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700">
            {(["SOLID", "WIREFRAME", "THERMAL"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  viewMode === mode
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleGenerateExterior(false)}
            disabled={isGeneratingExterior}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            {isGeneratingExterior ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Home className="w-3.5 h-3.5" />
            )}
            <span>{isGeneratingExterior ? "Rendering Exterior..." : "Generate Photorealistic 3D Exterior"}</span>
          </button>

          <label className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer">
            {isLoadingCad ? (
              <Loader2 className="w-3.5 h-3.5 text-sky-400 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-sky-400" />
            )}
            <span>{customModelName ? `CAD: ${customModelName.slice(0, 14)}` : "Import CAD Mesh"}</span>
            <input
              type="file"
              accept=".obj,.gltf,.glb,.stl"
              className="hidden"
              onChange={handleLegacy3dFileUpload}
            />
          </label>
          {customModelName && (
            <button
              type="button"
              onClick={handleClearCustomCad}
              className="px-3 py-2 rounded-xl bg-rose-950/70 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-xs font-semibold flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
              title="Return to 3D floor plan cutaway"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cutaway</span>
            </button>
          )}
        </div>
      </div>

      {studioNotice && (
        <div className="rounded-xl bg-sky-950/50 border border-sky-500/40 px-4 py-2.5 text-xs text-sky-100 flex items-center justify-between gap-3">
          <span>{studioNotice}</span>
          <button
            type="button"
            onClick={() => setStudioNotice(null)}
            className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Two-Column Studio Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Sidebar: 2D Floor Plan Uploader + Prompt + Architectural Specs */}
        <div className="xl:col-span-4 space-y-4">
          <div className="rounded-2xl bg-[#0F172A] border border-slate-700/80 p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                <FileImage className="w-4 h-4 text-sky-400" />
                <span>Upload 2D Floor Plan</span>
              </h3>
              {uploadedPlanPreview && (
                <button
                  type="button"
                  onClick={() => {
                    setUploadedPlanPreview(null);
                    setUploadedPlanName(null);
                  }}
                  className="text-[11px] text-slate-400 hover:text-rose-400 whitespace-nowrap cursor-pointer"
                >
                  Clear Image
                </button>
              )}
            </div>

            {/* PNG/JPG Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingPlan(true);
              }}
              onDragLeave={() => setIsDraggingPlan(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingPlan(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handlePlanImageSelected(dropped);
              }}
              onClick={() => planFileInputRef.current?.click()}
              className={`rounded-xl border-2 border-dashed p-3.5 text-center transition-colors cursor-pointer ${
                isDraggingPlan
                  ? "border-sky-400 bg-sky-950/40"
                  : "border-slate-600 hover:border-sky-500/70 bg-slate-900/70"
              }`}
            >
              <input
                ref={planFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) handlePlanImageSelected(chosen);
                }}
              />
              {uploadedPlanPreview ? (
                <div className="space-y-2">
                  <img
                    src={uploadedPlanPreview}
                    alt="Uploaded 2D floor plan preview"
                    className="w-full h-36 object-contain rounded-lg bg-slate-950 border border-slate-700"
                  />
                  <div className="text-[11px] text-sky-300 font-medium truncate">
                    {uploadedPlanName}
                  </div>
                </div>
              ) : (
                <div className="py-3 space-y-1.5">
                  <Upload className="w-6 h-6 text-sky-400 mx-auto" />
                  <div className="text-xs font-semibold text-slate-200">
                    Drop 2D Floor Plan (PNG / JPG)
                  </div>
                  <div className="text-[11px] text-slate-400">
                    or click to browse architectural blueprint
                  </div>
                </div>
              )}
            </div>

            {/* Prompt Input */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-300 block">
                Architectural Brief / Room Notes
              </label>
              <textarea
                rows={3}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="e.g., 3BHK Kerala home with sit-out porch, living hall, modular kitchen, attached bathrooms..."
                className="w-full rounded-xl bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 resize-none"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleParseFloorPlan()}
              disabled={isParsingPlan}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
            >
              {isParsingPlan ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{isParsingPlan ? "Analyzing 2D Spatial Plan..." : "Analyze & Build 3D Cutaway"}</span>
            </button>

            {/* Quick Architectural Presets */}
            <div className="pt-1 border-t border-slate-800 space-y-1.5">
              <div className="text-[11px] text-slate-400 font-medium">Sample Floor Plans</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "kerala_3bhk", label: "Kerala 3BHK" },
                  { id: "courtyard_2bhk", label: "Courtyard 2BHK" },
                  { id: "duplex_contemporary", label: "Duplex Villa" },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => void handleParseFloorPlan({ presetId: preset.id })}
                    disabled={isParsingPlan}
                    className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-medium text-slate-200 whitespace-nowrap truncate transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Cutaway Controls & Parsed Room Manifest */}
          <div className="rounded-2xl bg-[#0F172A] border border-slate-700/80 p-4 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-200 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-sky-400" />
                <span>3D Cutaway Controls</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowRoomLabels((prev) => !prev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                  showRoomLabels
                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                    : "bg-slate-900 text-slate-400 border border-slate-700"
                }`}
              >
                <Tag className="w-3 h-3" />
                <span>Labels {showRoomLabels ? "On" : "Off"}</span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Wall Cutaway Height</span>
                <span className="font-mono text-slate-200">{Math.round(wallCutawayRatio * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1.0}
                step={0.05}
                value={wallCutawayRatio}
                onChange={(e) => setWallCutawayRatio(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-400">
                <span>Sun &amp; Ambient Exposure</span>
                <span className="font-mono text-slate-200">{lightIntensity.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.6}
                max={2.4}
                step={0.1}
                value={lightIntensity}
                onChange={(e) => setLightIntensity(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>

            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">Parsed Room Layout ({floorPlan.rooms.length})</span>
                <span className="font-mono text-sky-300">{totalFloorArea.toFixed(0)} m²</span>
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                {floorPlan.rooms.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-800 text-[11px]"
                  >
                    <span className="text-slate-200 font-medium truncate">{room.name}</span>
                    <span className="font-mono text-slate-400 shrink-0 ml-2">
                      {room.width.toFixed(1)}×{room.depth.toFixed(1)}m
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Workspace: Three.js 3D Cutaway Viewport + Exterior Elevation Studio */}
        <div className="xl:col-span-8 space-y-5">
          {/* Interactive 3D Cutaway Viewport */}
          <div className="rounded-2xl bg-[#0F172A] border border-slate-700/80 overflow-hidden flex flex-col">
            <div className="bg-slate-900/90 px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="font-bold text-white truncate">{floorPlan.title}</span>
              </div>
              <div className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                {floorPlan.widthMeters.toFixed(1)}m × {floorPlan.depthMeters.toFixed(1)}m · {floorPlan.furniture.length} fixtures · {planSourceLabel}
              </div>
            </div>

            {/* Isolated WebGL Mount — strictly no backdrop-blur overlays above WebGL */}
            <div
              ref={mountRef}
              className="w-full h-[360px] sm:h-[460px] bg-[#0b1220] relative overflow-hidden touch-none"
            />

            {/* Viewport Camera & Export Bar */}
            <div className="bg-slate-900/95 px-4 py-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-1 hidden sm:inline">Camera:</span>
                {[
                  { id: "isometric" as const, label: "Isometric Cutaway" },
                  { id: "top" as const, label: "Top-Down Plan" },
                  { id: "porch" as const, label: "Sit-Out View" },
                ].map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => applyCameraPreset(cam.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Camera className="w-3 h-3 text-sky-400" />
                    <span>{cam.label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportCutawaySnapshot}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-sky-400" />
                <span>Save Cutaway PNG</span>
              </button>
            </div>
          </div>

          {/* Photorealistic 3D Exterior Elevation Panel (Pollinations Flux) */}
          <div className="rounded-2xl bg-[#0F172A] border border-slate-700/80 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-amber-400" />
                  <span>Photorealistic 3D Exterior Elevation</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Modern Kerala tropical residential render synced to your parsed floor plan ({floorPlan.rooms.filter((r) => r.type === "bedroom").length || 3} BHK · {floorPlan.widthMeters.toFixed(1)}m × {floorPlan.depthMeters.toFixed(1)}m)
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {exteriorData && (
                  <button
                    type="button"
                    onClick={() => void handleGenerateExterior(true)}
                    disabled={isGeneratingExterior}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-amber-400 ${isGeneratingExterior ? "animate-spin" : ""}`} />
                    <span>New Angle</span>
                  </button>
                )}

                {exteriorImgSrc && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadExterior()}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Elevation</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={exteriorNotes}
                onChange={(e) => setExteriorNotes(e.target.value)}
                placeholder="Exterior style notes (roof tiles, stone pillars, wood cladding, palms...)"
                className="flex-1 rounded-xl bg-slate-900 border border-slate-700 focus:border-amber-400 focus:outline-none px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => void handleGenerateExterior(false)}
                disabled={isGeneratingExterior}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                {isGeneratingExterior
                  ? "Generating..."
                  : exteriorData
                  ? "Re-Render Photorealistic Exterior"
                  : "Generate Photorealistic 3D Exterior"}
              </button>
            </div>

            {exteriorImgSrc ? (
              <div className="space-y-2.5">
                <div className="relative rounded-xl overflow-hidden border border-slate-700 bg-slate-950 aspect-video flex items-center justify-center">
                  {exteriorImgLoading && (
                    <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center gap-2 z-10 text-xs text-slate-300">
                      <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                      <span>Rendering Modern Kerala Exterior Elevation (Flux HD)...</span>
                    </div>
                  )}
                  <img
                    src={exteriorImgSrc}
                    alt={`3D exterior elevation for ${floorPlan.title}`}
                    referrerPolicy="no-referrer"
                    onLoad={() => setExteriorImgLoading(false)}
                    onError={handleExteriorImageError}
                    className="w-full h-full object-cover"
                  />
                </div>
                {exteriorData?.prompt && (
                  <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-300 leading-relaxed">
                    <span className="font-semibold text-amber-300">Architectural Prompt: </span>
                    {exteriorData.prompt}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/50 p-6 text-center space-y-2">
                <p className="text-xs text-slate-300 font-medium">
                  Click &ldquo;Generate Photorealistic 3D Exterior&rdquo; to convert your parsed 2D floor plan into a photorealistic Modern Kerala tropical residence view.
                </p>
                <p className="text-[11px] text-slate-500">
                  Powered by Pollinations Flux (`1280×720`) · No paid API billing required
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
