"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Stage } from "@/lib/types";

const LEVEL: Record<Stage, number> = { seed: 0, sprout: 1, growing: 2, blooming: 3, harvest: 4, compost: 0 };
const HEIGHT = [0.12, 0.55, 1.25, 1.6, 1.85];
const LEAVES = [0, 2, 6, 8, 10];

const sphere = new THREE.SphereGeometry(1, 10, 8);
const ico = new THREE.IcosahedronGeometry(1, 0);

/** Small deterministic random from a string, so each plant keeps its own shape. */
export function rng(seedStr: string) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export default function Plant({
  stage,
  colour,
  wilting,
  id,
  scale = 1,
}: {
  stage: Stage;
  colour: string;
  wilting: boolean;
  id: string;
  scale?: number;
}) {
  const lvl = LEVEL[stage];
  const h = HEIGHT[lvl];
  const g = useRef<THREE.Group>(null);
  const grow = useRef(0.01);
  const leafCol = wilting ? "#a39248" : "#4caf50";
  const leafCol2 = wilting ? "#8c7a3a" : "#2e8b3e";

  const shape = useMemo(() => {
    const r = rng(id + stage);
    const leaves = Array.from({ length: LEAVES[lvl] }, (_, i) => ({
      y: 0.18 + (i / Math.max(1, LEAVES[lvl])) * h * 0.8,
      a: i * 2.4 + r() * 0.6,
      len: (0.55 - (i / Math.max(1, LEAVES[lvl])) * 0.25) * (lvl === 1 ? 0.7 : 1),
      tilt: 0.35 + r() * 0.25,
    }));
    const fruits = lvl === 4 ? Array.from({ length: 7 }, (_, i) => ({ a: i * 0.9 + r(), y: 0.45 + r() * h * 0.6, d: 0.28 + r() * 0.12 })) : [];
    return { leaves, fruits, phase: r() * 6.28 };
  }, [id, stage, lvl, h]);

  useFrame((st, dt) => {
    if (!g.current) return;
    grow.current = THREE.MathUtils.damp(grow.current, 1, 2.6, dt);
    const s = grow.current * scale;
    g.current.scale.set(s, s, s);
    const t = st.clock.elapsedTime + shape.phase;
    g.current.rotation.z = Math.sin(t * 1.3) * 0.045 + (wilting ? 0.38 : 0);
    g.current.rotation.x = Math.cos(t * 1.1) * 0.03;
  });

  if (lvl === 0)
    return (
      <group ref={g}>
        <mesh geometry={sphere} scale={[0.32, 0.12, 0.32]} position={[0, 0.02, 0]} castShadow>
          <meshStandardMaterial color="#6b4529" roughness={1} />
        </mesh>
        <mesh geometry={sphere} scale={[0.09, 0.07, 0.07]} position={[0, 0.12, 0]} castShadow>
          <meshStandardMaterial color="#d9a86c" roughness={0.6} />
        </mesh>
        <mesh geometry={sphere} scale={[0.1, 0.02, 0.05]} position={[0.07, 0.2, 0]} rotation={[0, 0, 0.6]}>
          <meshStandardMaterial color={leafCol} flatShading />
        </mesh>
      </group>
    );

  return (
    <group ref={g}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.06, h, 6]} />
        <meshStandardMaterial color={leafCol2} flatShading />
      </mesh>
      {shape.leaves.map((l, i) => (
        <group key={i} position={[0, l.y, 0]} rotation={[0, l.a, 0]}>
          <mesh geometry={sphere} position={[l.len * 0.5, 0.04, 0]} rotation={[0, 0, l.tilt]} scale={[l.len * 0.5, 0.035, l.len * 0.2]} castShadow>
            <meshStandardMaterial color={i % 2 ? leafCol : leafCol2} flatShading roughness={0.8} />
          </mesh>
        </group>
      ))}
      {lvl >= 3 && (
        <group position={[0, h + 0.05, 0]}>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} geometry={sphere} position={[Math.cos((i / 6) * 6.283) * 0.2, 0, Math.sin((i / 6) * 6.283) * 0.2]} scale={[0.17, 0.06, 0.12]} rotation={[0, -(i / 6) * 6.283, 0]} castShadow>
              <meshStandardMaterial color={wilting ? "#b8a27a" : colour} roughness={0.5} />
            </mesh>
          ))}
          <mesh geometry={sphere} scale={0.11} position={[0, 0.04, 0]}>
            <meshStandardMaterial color="#ffd166" emissive="#ffb703" emissiveIntensity={0.35} />
          </mesh>
        </group>
      )}
      {shape.fruits.map((f, i) => (
        <mesh key={i} geometry={ico} position={[Math.cos(f.a) * f.d, f.y, Math.sin(f.a) * f.d]} scale={0.12} castShadow>
          <meshStandardMaterial color={colour} roughness={0.35} emissive={colour} emissiveIntensity={0.15} flatShading />
        </mesh>
      ))}
    </group>
  );
}
