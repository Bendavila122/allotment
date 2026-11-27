"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Sparkles, Stars } from "@react-three/drei";
import { labels } from "@/lib/labels";
import * as THREE from "three";
import type { OrbitControls as OrbitImpl } from "three-stdlib";
import { useGarden } from "@/lib/store";
import { COLS, SPACING, islandRadius, plotCount, plotPosition, type Seed } from "@/lib/types";
import Bed from "./Bed";
import { Clouds, Island } from "./Scenery";

/** Flies the camera smoothly to whatever the store's `flight` points at; the player can grab control at any time. */
function CameraRig() {
  const flight = useGarden((s) => s.flight);
  const selected = useGarden((s) => s.selected);
  const controls = useThree((s) => s.controls) as unknown as OrbitImpl | null;
  const camera = useThree((s) => s.camera);
  const flying = useRef(true);
  const target = useMemo(() => new THREE.Vector3(), []);
  const dest = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    flying.current = true;
  }, [flight.n]);
  useEffect(() => {
    if (!controls) return;
    const stop = () => (flying.current = false);
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useFrame((_, dt) => {
    if (!controls) return;
    controls.autoRotate = !selected && !flying.current;
    if (!flying.current) return;
    target.set(...flight.target);
    dest.copy(target).add(new THREE.Vector3(...flight.offset));
    controls.target.lerp(target, 1 - Math.exp(-3.2 * dt));
    camera.position.lerp(dest, 1 - Math.exp(-2.2 * dt));
    controls.update();
    if (camera.position.distanceTo(dest) < 0.03 && controls.target.distanceTo(target) < 0.03) flying.current = false;
  });
  return null;
}

/** Moves the HUD's DOM labels to their 3D anchors every frame. */
function LabelSync() {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    labels.forEach(({ el, anchor }) => {
      v.set(anchor[0], anchor[1], anchor[2]).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) {
        el.style.visibility = "hidden";
        return;
      }
      el.style.visibility = "visible";
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -100%)`;
      el.style.zIndex = String(Math.round((1 - v.z) * 1e5));
    });
  });
  return null;
}

/** Real local time drives the sun: dawn, day, dusk and a starry night. */
function useSun() {
  const mode = useGarden((s) => s.sky);
  const [clock, setHour] = useState(12);
  const hour = mode === "day" ? 13 : mode === "night" ? 23 : clock;
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setHour(d.getHours() + d.getMinutes() / 60);
    };
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);
  const elev = Math.sin(((hour - 6) / 12) * Math.PI); // 1 at noon, <0 at night
  const az = ((hour - 6) / 12) * Math.PI;
  const sun: [number, number, number] = [Math.cos(az) * 40, Math.max(elev, -0.3) * 40, -20];
  return { sun, night: elev < -0.05, dusk: elev >= -0.05 && elev < 0.25, elev };
}

/** Lantern posts at the yard corners: they glow at dusk and night. */
function Lanterns({ rows, lit }: { rows: number; lit: boolean }) {
  const x = (COLS * SPACING) / 2 + 0.7;
  const z = (rows * SPACING) / 2 + 0.7;
  return (
    <>
      {[[-x, -z], [x, -z], [-x, z], [x, z]].map(([px, pz], i) => (
        <group key={i} position={[px, 0, pz]}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 2.2, 6]} />
            <meshStandardMaterial color="#3b2a1d" />
          </mesh>
          <mesh position={[0, 2.3, 0]}>
            <boxGeometry args={[0.32, 0.4, 0.32]} />
            <meshStandardMaterial color="#ffd98a" emissive="#ffb347" emissiveIntensity={lit ? 2.2 : 0.2} />
          </mesh>
          {lit && <pointLight position={[0, 2.3, 0]} intensity={14} distance={13} decay={1.6} color="#ffc46b" />}
        </group>
      ))}
    </>
  );
}

function Scene() {
  const seeds = useGarden((s) => s.seeds);
  const list = Object.values(seeds);
  const total = plotCount(list);
  const rows = Math.ceil(total / COLS);
  const radius = islandRadius(total);
  const { sun, night, dusk } = useSun();

  const byPlot = useMemo(() => {
    const m: Record<number, Seed> = {};
    list.filter((s) => s.stage !== "compost").forEach((s) => (m[s.plot] = s));
    return m;
  }, [list]);

  const bg = night ? "#0b1430" : dusk ? "#f6b48a" : "#8ecdf0";
  return (
    <>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, radius * 2.2, radius * 4.5]} />
      {night && <Stars radius={120} depth={40} count={2500} factor={4} fade speed={0.6} />}
      <hemisphereLight args={[night ? "#6d80c4" : "#ffffff", night ? "#1d2c1c" : "#4a6b3a", night ? 1.1 : 0.9]} />
      <directionalLight
        position={night ? [-20, 30, 10] : [Math.max(sun[0], -30), Math.max(sun[1], 12), 18]}
        intensity={night ? 1.1 : dusk ? 1.6 : 2.4}
        color={night ? "#9fb4ff" : dusk ? "#ffb46b" : "#fff6e0"}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-radius}
        shadow-camera-right={radius}
        shadow-camera-top={radius}
        shadow-camera-bottom={-radius}
        shadow-bias={-0.0004}
      />
      <Lanterns rows={rows} lit={night || dusk} />

      <Island radius={radius} rows={rows} />
      {Array.from({ length: total }, (_, i) => (
        <Bed key={i} index={i} position={plotPosition(i, total)} seed={byPlot[i] ?? null} />
      ))}
      <Clouds radius={radius} night={night} />
      <Sparkles count={night ? 90 : 40} scale={[radius * 1.6, 4, radius * 1.6]} position={[0, 2, 0]} size={night ? 5 : 2.5} speed={0.35} color={night ? "#fff3a0" : "#ffffff"} opacity={night ? 1 : 0.6} />
    </>
  );
}

export default function World() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [42, 34, 50], fov: 40, near: 0.1, far: 400 }}
      onPointerMissed={() => useGarden.getState().selected && useGarden.getState().overview()}
      gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}
    >
      <Scene />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={5} maxDistance={70} maxPolarAngle={1.32} autoRotateSpeed={0.35} />
      <CameraRig />
      <LabelSync />
    </Canvas>
  );
}
