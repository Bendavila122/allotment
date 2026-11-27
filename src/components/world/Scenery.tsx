"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { COLS, SPACING } from "@/lib/types";
import { rng } from "./Plant";

/** Floating island: grass top, earthy underside, gravel yard for the beds, fence, trees, shed, pond. */
export function Island({ radius, rows }: { radius: number; rows: number }) {
  const yardW = COLS * SPACING + 0.8;
  const yardD = rows * SPACING + 0.8;
  return (
    <group>
      <mesh position={[0, -0.5, 0]} receiveShadow>
        <cylinderGeometry args={[radius, radius * 0.92, 1, 48]} />
        <meshStandardMaterial color="#6ab04c" roughness={1} />
      </mesh>
      <mesh position={[0, -1.15, 0]}>
        <cylinderGeometry args={[radius * 0.93, radius * 0.75, 0.6, 48]} />
        <meshStandardMaterial color="#8d6040" roughness={1} />
      </mesh>
      <mesh position={[0, -4.2, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[radius * 0.76, 6.5, 12, 1]} />
        <meshStandardMaterial color="#6e4a31" roughness={1} flatShading />
      </mesh>
      <Rocks radius={radius} />
      {/* gravel yard */}
      <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[yardW, yardD]} />
        <meshStandardMaterial color="#d8c8a2" roughness={1} />
      </mesh>
      <Fence w={yardW + 0.6} d={yardD + 0.6} />
      <GrassTufts radius={radius} yardW={yardW} yardD={yardD} />
      <Trees radius={radius} />
      <Shed position={[yardW / 2 + 3, 0, -yardD / 2 + 1.5]} />
      <Pond position={[-yardW / 2 - 3.4, 0, yardD / 2 - 2]} />
    </group>
  );
}

function Rocks({ radius }: { radius: number }) {
  const list = useMemo(() => {
    const r = rng("rocks");
    return Array.from({ length: 14 }, () => {
      const a = r() * Math.PI * 2;
      return { p: [Math.cos(a) * radius * 0.6, -2.2 - r() * 3.5, Math.sin(a) * radius * 0.6] as [number, number, number], s: 0.6 + r() * 1.2 };
    });
  }, [radius]);
  return (
    <>
      {list.map((k, i) => (
        <mesh key={i} position={k.p} scale={k.s}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#7d5a3c" flatShading roughness={1} />
        </mesh>
      ))}
    </>
  );
}

function Fence({ w, d }: { w: number; d: number }) {
  const posts = useMemo(() => {
    const out: [number, number][] = [];
    const step = 1.3;
    for (let x = -w / 2; x <= w / 2 + 0.01; x += step) out.push([x, -d / 2], [x, d / 2]);
    for (let z = -d / 2 + step; z < d / 2 - 0.01; z += step) out.push([-w / 2, z], [w / 2, z]);
    return out.filter(([x, z]) => !(Math.abs(x) < 1.4 && z > 0)); // gate gap at the front
  }, [w, d]);
  const rail = (x: number, z: number, len: number, rot: number) => (
    <mesh position={[x, 0.55, z]} rotation={[0, rot, 0]} castShadow>
      <boxGeometry args={[len, 0.08, 0.06]} />
      <meshStandardMaterial color="#c79a6b" />
    </mesh>
  );
  return (
    <group>
      {posts.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.4, z]} castShadow>
          <boxGeometry args={[0.12, 0.8, 0.12]} />
          <meshStandardMaterial color="#b88757" />
        </mesh>
      ))}
      {rail(0, -d / 2, w, 0)}
      {rail(-w / 2 / 2 - 0.7, d / 2, w / 2 - 1.4, 0)}
      {rail(w / 2 / 2 + 0.7, d / 2, w / 2 - 1.4, 0)}
      {rail(-w / 2, 0, d, Math.PI / 2)}
      {rail(w / 2, 0, d, Math.PI / 2)}
    </group>
  );
}

function GrassTufts({ radius, yardW, yardD }: { radius: number; yardW: number; yardD: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = 420;
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const r = rng("grass");
    const o = new THREE.Object3D();
    const col = new THREE.Color();
    let n = 0;
    while (n < count) {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (radius - 0.6);
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      if (Math.abs(x) < yardW / 2 + 0.6 && Math.abs(z) < yardD / 2 + 0.6) continue;
      o.position.set(x, 0.12, z);
      o.rotation.set(0, r() * 6, 0);
      const s = 0.12 + r() * 0.18;
      o.scale.set(s, s * (1.5 + r()), s);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
      m.setColorAt(n, col.setHSL(0.27 + r() * 0.06, 0.55, 0.32 + r() * 0.12));
      n++;
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [radius, yardW, yardD]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow>
      <coneGeometry args={[1, 1, 4]} />
      <meshStandardMaterial flatShading />
    </instancedMesh>
  );
}

function Trees({ radius }: { radius: number }) {
  const trees = useMemo(() => {
    const r = rng("trees");
    const n = Math.round(radius * 1.9);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + r() * 0.2;
      const d = radius - 1.2 - r() * 1.4;
      return { p: [Math.cos(a) * d, 0, Math.sin(a) * d] as [number, number, number], s: 0.55 + r() * 0.5, kind: r() > 0.45 ? 0 : 1, hue: r() };
    });
  }, [radius]);
  return (
    <>
      {trees.map((t, i) => (
        <group key={i} position={t.p} scale={t.s}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.18, 1.2, 6]} />
            <meshStandardMaterial color="#7a5232" />
          </mesh>
          {t.kind === 0 ? (
            <>
              <mesh position={[0, 1.6, 0]} castShadow>
                <coneGeometry args={[0.9, 1.4, 7]} />
                <meshStandardMaterial color={t.hue > 0.5 ? "#2f7d4a" : "#3c8f4f"} flatShading />
              </mesh>
              <mesh position={[0, 2.3, 0]} castShadow>
                <coneGeometry args={[0.65, 1.1, 7]} />
                <meshStandardMaterial color="#47a35b" flatShading />
              </mesh>
            </>
          ) : (
            <mesh position={[0, 1.8, 0]} castShadow>
              <icosahedronGeometry args={[0.95, 0]} />
              <meshStandardMaterial color={t.hue > 0.7 ? "#e8a33d" : "#58b368"} flatShading />
            </mesh>
          )}
        </group>
      ))}
    </>
  );
}

function Shed({ position }: { position: [number, number, number] }) {
  return (
    <group position={position} rotation={[0, -0.5, 0]}>
      <mesh position={[0, 1, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 2, 2]} />
        <meshStandardMaterial color="#3d6b8c" />
      </mesh>
      <mesh position={[0, 2.45, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.05, 1, 4]} />
        <meshStandardMaterial color="#c0392b" flatShading />
      </mesh>
      <mesh position={[0, 0.75, 1.01]}>
        <planeGeometry args={[0.8, 1.5]} />
        <meshStandardMaterial color="#f5e6c8" />
      </mesh>
      <mesh position={[0.75, 1.3, 1.01]}>
        <planeGeometry args={[0.45, 0.45]} />
        <meshStandardMaterial color="#ffe8a3" emissive="#ffcf66" emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

function Pond({ position }: { position: [number, number, number] }) {
  const water = useRef<THREE.Mesh>(null);
  useFrame((st) => {
    if (water.current) (water.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + Math.sin(st.clock.elapsedTime * 1.5) * 0.05;
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2, 32]} />
        <meshStandardMaterial color="#8d7b62" />
      </mesh>
      <mesh ref={water} position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.7, 32]} />
        <meshStandardMaterial color="#3a9ad9" emissive="#1c6ea4" emissiveIntensity={0.15} roughness={0.1} metalness={0.2} />
      </mesh>
      {[0, 2.1, 4.2].map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 0.9, 0.08, Math.sin(a) * 0.7]} rotation={[-Math.PI / 2, 0, a]}>
          <circleGeometry args={[0.28, 12, 0, 5.6]} />
          <meshStandardMaterial color="#5cb85c" />
        </mesh>
      ))}
    </group>
  );
}

/** Puffy low-poly clouds drifting around and below the island. */
export function Clouds({ radius, night }: { radius: number; night: boolean }) {
  const group = useRef<THREE.Group>(null);
  const clouds = useMemo(() => {
    const r = rng("clouds");
    return Array.from({ length: 11 }, (_, i) => {
      const a = (i / 11) * Math.PI * 2;
      const d = radius + 5 + r() * 14;
      return {
        p: [Math.cos(a) * d, -3 + r() * 12, Math.sin(a) * d] as [number, number, number],
        puffs: Array.from({ length: 4 + Math.floor(r() * 3) }, (_, j) => ({ x: j * 1.3 - 2, y: r() * 0.7, z: r() * 1.2 - 0.6, s: 1 + r() * 0.9 })),
      };
    });
  }, [radius]);
  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.012;
  });
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={c.p}>
          {c.puffs.map((p, j) => (
            <mesh key={j} position={[p.x, p.y, p.z]} scale={p.s}>
              <icosahedronGeometry args={[1, 1]} />
              <meshStandardMaterial color={night ? "#5b6b8c" : "#ffffff"} flatShading roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
