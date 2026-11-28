import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OCULUS_VISEMES, sampleVisemeAtTime } from "../utils/avatarLipSync";

const PERSONA_3D_PRESETS = {
  friendly: {
    url: "/avatars/priya.glb",
    rimColor: "#10b981",
    accentHex: 0x10b981,
    smileRest: 0.24,
    headTilt: 0.025,
  },
  strict: {
    url: "/avatars/marcus.glb",
    rimColor: "#f43f5e",
    accentHex: 0xf43f5e,
    smileRest: 0.0,
    headTilt: -0.02,
  },
  technical: {
    url: "/avatars/sarah.glb",
    rimColor: "#6366f1",
    accentHex: 0x6366f1,
    smileRest: 0.14,
    headTilt: 0.015,
  },
};

function isWebGLAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

class CanvasErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function disposeSceneResources(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (!mat) return;
        for (const value of Object.values(mat)) {
          if (value && value.isTexture) value.dispose();
        }
        mat.dispose();
      });
    }
  });
}

function CameraRig({ targetY }) {
  const { camera } = useThree();
  const desiredPos = useMemo(() => new THREE.Vector3(0, targetY - 0.02, 0.76), [targetY]);
  const lookTarget = useMemo(() => new THREE.Vector3(0, targetY - 0.055, 0), [targetY]);

  useEffect(() => {
    camera.position.copy(desiredPos);
    camera.lookAt(lookTarget);
    camera.updateProjectionMatrix();
  }, [camera, desiredPos, lookTarget]);

  useFrame((_, delta) => {
    const step = Math.min(1, delta * 4);
    camera.position.lerp(desiredPos, step);
    camera.lookAt(lookTarget);
  });

  return null;
}

function AvatarModel({
  persona,
  aiState,
  isSpeaking,
  speechTimelineRef,
  isMotionPaused,
  reducedMotion,
  onReady,
  onError,
}) {
  const preset = PERSONA_3D_PRESETS[persona] || PERSONA_3D_PRESETS.friendly;
  const [gltfScene, setGltfScene] = useState(null);

  const morphMeshesRef = useRef([]);
  const bonesRef = useRef({});
  const baseRotRef = useRef({});
  const blinkStateRef = useRef({ nextBlinkAt: 2.2, progress: -1, doubleBlink: false });
  const rimLightRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();

    loader.load(
      preset.url,
      (gltf) => {
        if (cancelled) {
          disposeSceneResources(gltf.scene);
          return;
        }

        const scene = gltf.scene;
        const morphMeshes = [];
        const bones = {};
        const baseRot = {};

        scene.traverse((node) => {
          if (node.isMesh) {
            // Keep animated skinned parts visible under tight portrait camera framing
            node.frustumCulled = false;
            node.castShadow = false;
            node.receiveShadow = false;
            if (node.morphTargetDictionary && node.morphTargetInfluences) {
              morphMeshes.push(node);
            }
          }
          if (
            node.isBone ||
            ["Head", "Neck", "Spine2", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm"].includes(node.name)
          ) {
            if (["Head", "Neck", "Spine2", "LeftShoulder", "RightShoulder", "LeftArm", "RightArm"].includes(node.name)) {
              bones[node.name] = node;
              baseRot[node.name] = { x: node.rotation.x, y: node.rotation.y, z: node.rotation.z };
            }
          }
        });

        scene.updateMatrixWorld(true);
        let headY = 1.56;
        if (bones.Head) {
          const headPos = new THREE.Vector3();
          bones.Head.getWorldPosition(headPos);
          if (Number.isFinite(headPos.y) && headPos.y > 0.5) {
            headY = headPos.y + 0.045;
          }
        }

        morphMeshesRef.current = morphMeshes;
        bonesRef.current = bones;
        baseRotRef.current = baseRot;
        setGltfScene((prev) => {
          if (prev && prev !== scene) disposeSceneResources(prev);
          return scene;
        });
        onReady?.(headY);
      },
      undefined,
      (err) => {
        if (!cancelled) onError?.(err);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [preset.url, onReady, onError]);

  useEffect(() => {
    return () => {
      if (gltfScene) disposeSceneResources(gltfScene);
    };
  }, [gltfScene]);

  const lerpMorphTarget = (name, target, speed) => {
    for (const mesh of morphMeshesRef.current) {
      const idx = mesh.morphTargetDictionary?.[name];
      if (idx === undefined) continue;
      const cur = mesh.morphTargetInfluences[idx] ?? 0;
      mesh.morphTargetInfluences[idx] = THREE.MathUtils.lerp(cur, target, speed);
    }
  };

  useFrame((state, rawDelta) => {
    if (!gltfScene) return;
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();
    const nowMs = performance.now();
    const staticPose = isMotionPaused;

    // 1. Lip-sync visemes (active while AI is speaking, smoothly decays to rest when silent)
    const activeLipSample = isSpeaking
      ? sampleVisemeAtTime(speechTimelineRef?.current, nowMs)
      : { viseme: "viseme_sil", weight: 0, openness: 0 };

    const mouthSpeed = Math.min(1, delta * (isSpeaking ? 24 : 14));
    for (const visemeName of OCULUS_VISEMES) {
      const isActive = isSpeaking && visemeName === activeLipSample.viseme;
      lerpMorphTarget(visemeName, isActive ? activeLipSample.weight : 0, mouthSpeed);
    }
    lerpMorphTarget("mouthOpen", isSpeaking ? activeLipSample.openness * 0.45 : 0, mouthSpeed);
    lerpMorphTarget("jawOpen", isSpeaking ? activeLipSample.openness * 0.35 : 0, mouthSpeed);

    // 2. Subtle persona expression + listening/thinking cues
    const isThinking = aiState === "thinking" || aiState === "evaluating";
    const exprSpeed = Math.min(1, delta * 4);
    const targetSmile = isThinking ? 0.04 : isSpeaking ? preset.smileRest * 0.75 : preset.smileRest;
    lerpMorphTarget("mouthSmile", targetSmile, exprSpeed);
    lerpMorphTarget("mouthSmileLeft", targetSmile, exprSpeed);
    lerpMorphTarget("mouthSmileRight", targetSmile, exprSpeed);
    lerpMorphTarget("browInnerUp", isThinking ? 0.25 : 0.04, exprSpeed);
    lerpMorphTarget("browDownLeft", persona === "strict" && !isSpeaking ? 0.14 : 0, exprSpeed);
    lerpMorphTarget("browDownRight", persona === "strict" && !isSpeaking ? 0.14 : 0, exprSpeed);
    lerpMorphTarget("eyeLookUpLeft", isThinking ? 0.24 : 0, exprSpeed);
    lerpMorphTarget("eyeLookUpRight", isThinking ? 0.24 : 0, exprSpeed);

    // 3. Natural blinking (3s-5s interval) unless static pause requested
    let blinkWeight = 0;
    if (!staticPose && !reducedMotion) {
      const bs = blinkStateRef.current;
      if (bs.progress < 0 && t >= bs.nextBlinkAt) {
        bs.progress = 0;
        bs.doubleBlink = Math.random() < 0.22;
      }
      if (bs.progress >= 0) {
        bs.progress += delta * 7.2;
        if (bs.progress <= 1) {
          blinkWeight = Math.sin(bs.progress * Math.PI);
        } else if (bs.doubleBlink && bs.progress <= 2.1) {
          blinkWeight = Math.sin(Math.max(0, bs.progress - 1.1) * Math.PI);
        } else {
          bs.progress = -1;
          bs.nextBlinkAt = t + 2.8 + Math.random() * 2.6;
        }
      }
    }
    lerpMorphTarget("eyeBlinkLeft", blinkWeight, 0.7);
    lerpMorphTarget("eyeBlinkRight", blinkWeight, 0.7);

    // 4. Head, neck, and breathing deltas added safely onto skeleton rest pose
    const bones = bonesRef.current;
    const base = baseRotRef.current;
    const motionAmp = staticPose || reducedMotion ? 0 : 1;

    let headPitch = 0;
    let headYaw = 0;
    let headRoll = 0;
    let chestPitch = 0;

    if (motionAmp > 0) {
      chestPitch = Math.sin(t * 1.5) * 0.012;
      if (isSpeaking || aiState === "asking") {
        headPitch = Math.sin(t * 3.1) * 0.028 + Math.sin(t * 1.2) * 0.014;
        headYaw = Math.sin(t * 1.45) * 0.036;
        headRoll = Math.cos(t * 1.1) * 0.018;
      } else if (isThinking) {
        headPitch = -0.045 + Math.sin(t * 0.8) * 0.012;
        headYaw = 0.065 + Math.sin(t * 0.6) * 0.02;
        headRoll = 0.045;
      } else {
        // Listening: attentive tilt and occasional micro-nod
        const nodPulse = Math.max(0, Math.sin(t * 0.9)) ** 6;
        headPitch = nodPulse * 0.045 + Math.sin(t * 0.8) * 0.008;
        headYaw = Math.sin(t * 0.55) * 0.022;
        headRoll = preset.headTilt + Math.sin(t * 0.45) * 0.01;
      }
    }

    const poseSpeed = Math.min(1, delta * 5.5);
    if (bones.Head && base.Head) {
      bones.Head.rotation.x = THREE.MathUtils.lerp(bones.Head.rotation.x, base.Head.x + headPitch, poseSpeed);
      bones.Head.rotation.y = THREE.MathUtils.lerp(bones.Head.rotation.y, base.Head.y + headYaw, poseSpeed);
      bones.Head.rotation.z = THREE.MathUtils.lerp(bones.Head.rotation.z, base.Head.z + headRoll, poseSpeed);
    }
    if (bones.Neck && base.Neck) {
      bones.Neck.rotation.x = THREE.MathUtils.lerp(bones.Neck.rotation.x, base.Neck.x + headPitch * 0.35, poseSpeed);
      bones.Neck.rotation.y = THREE.MathUtils.lerp(bones.Neck.rotation.y, base.Neck.y + headYaw * 0.35, poseSpeed);
    }
    if (bones.Spine2 && base.Spine2) {
      bones.Spine2.rotation.x = THREE.MathUtils.lerp(bones.Spine2.rotation.x, base.Spine2.x + chestPitch, poseSpeed);
    }

    // Subtle rim light breath when speaking
    if (rimLightRef.current) {
      const targetIntensity = isSpeaking ? 4.2 + Math.sin(t * 5) * 0.5 * motionAmp : 2.6;
      rimLightRef.current.intensity = THREE.MathUtils.lerp(rimLightRef.current.intensity, targetIntensity, Math.min(1, delta * 6));
    }
  });

  if (!gltfScene) return null;

  return (
    <>
      <primitive object={gltfScene} />
      <pointLight
        ref={rimLightRef}
        position={[-0.65, 1.85, -0.85]}
        color={preset.rimColor}
        intensity={2.6}
        distance={4}
      />
    </>
  );
}

export function AvatarInterviewer3D({
  persona = "friendly",
  aiState = "listening",
  isSpeaking = false,
  speechTimelineRef,
  fallbackImage,
  name = "AI Interviewer",
  isMotionPaused = false,
}) {
  const [webglOk] = useState(() => isWebGLAvailable());
  const [loadFailed, setLoadFailed] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [headY, setHeadY] = useState(1.58);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false : false
  );

  useEffect(() => {
    setLoadFailed(false);
    setIsLoaded(false);
  }, [persona]);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return undefined;
    const onChange = (e) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const preset = PERSONA_3D_PRESETS[persona] || PERSONA_3D_PRESETS.friendly;

  const fallbackPortrait = (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-zinc-900 to-black">
      {fallbackImage && (
        <img
          src={fallbackImage}
          alt={`${name} interviewer portrait`}
          className="w-32 h-32 rounded-full object-cover border-2 border-white/20 shadow-2xl"
        />
      )}
    </div>
  );

  if (!webglOk || loadFailed) {
    return fallbackPortrait;
  }

  return (
    <div
      className="relative w-full h-full select-none"
      role="img"
      aria-label={`Live 3D avatar of interviewer ${name}, currently ${isSpeaking ? "speaking" : aiState}`}
    >
      {!isLoaded && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-950/90 backdrop-blur-sm">
          {fallbackImage && (
            <img
              src={fallbackImage}
              alt=""
              aria-hidden="true"
              className="w-20 h-20 rounded-full object-cover border border-white/15 mb-3 opacity-80"
            />
          )}
          <span className="text-[11px] font-bold uppercase tracking-widest text-white/50">
            Initializing 3D Studio...
          </span>
        </div>
      )}

      <CanvasErrorBoundary fallback={fallbackPortrait}>
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, headY - 0.02, 0.76], fov: 28, near: 0.1, far: 25 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = 1.08;
            gl.outputColorSpace = THREE.SRGBColorSpace;
          }}
        >
          <CameraRig targetY={headY} />

          {/* Studio 3-point portrait lighting */}
          <ambientLight intensity={0.75} color="#eef2ff" />
          <hemisphereLight intensity={0.55} color="#ffffff" groundColor="#1e1b4b" />
          <directionalLight position={[1.4, 2.3, 1.8]} intensity={2.1} color="#fff7ed" />
          <directionalLight position={[-1.6, 1.6, 1.2]} intensity={0.9} color="#c7d2fe" />
          <pointLight position={[0.7, 1.8, -0.9]} intensity={1.8} color={preset.rimColor} distance={4} />

          <Suspense fallback={null}>
            <AvatarModel
              persona={persona}
              aiState={aiState}
              isSpeaking={isSpeaking}
              speechTimelineRef={speechTimelineRef}
              isMotionPaused={isMotionPaused}
              reducedMotion={reducedMotion}
              onReady={(detectedY) => {
                setHeadY(detectedY);
                setIsLoaded(true);
              }}
              onError={() => setLoadFailed(true)}
            />
          </Suspense>
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}

export default AvatarInterviewer3D;
