"use client";
import { useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import Plant from "./Plant";
import { useGarden } from "@/lib/store";
import { bedColour, isWilting, net, type Seed } from "@/lib/types";

const W = 2.6;
const WOOD = "#9a6a3f";

export default function Bed({ index, position, seed }: { index: number; position: [number, number, number]; seed: Seed | null }) {
  const hovered = useGarden((s) => s.hovered === index);
  const selected = useGarden((s) => !!seed && s.selected === seed.id);
  const ring = useRef<THREE.Mesh>(null);
  const coin = useRef<THREE.Group>(null);
  const drop = useRef<THREE.Group>(null);

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    if (ring.current) {
      ring.current.rotation.z += dt * 0.6;
      const s = 1 + Math.sin(t * 3) * 0.03;
      ring.current.scale.set(s, s, s);
    }
    if (coin.current) {
      coin.current.rotation.y += dt * 2.2;
      coin.current.position.y = 2.6 + Math.sin(t * 2 + index) * 0.12;
    }
    if (drop.current) drop.current.position.y = 2.3 + Math.abs(Math.sin(t * 2.5)) * 0.25;
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    useGarden.getState().setHovered(index);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    if (useGarden.getState().hovered === index) useGarden.getState().setHovered(null);
    document.body.style.cursor = "";
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const g = useGarden.getState();
    if (seed) g.select(seed.id);
    else g.setModal({ kind: "plant", plot: index });
  };

  const colour = seed ? bedColour(seed.bed) : "#999";
  const wilting = seed ? isWilting(seed) : false;
  const glow = hovered || selected;
  const lush = seed && ["growing", "blooming", "harvest"].includes(seed.stage);

  return (
    <group position={position}>
      {/* raised wooden bed */}
      <group onPointerOver={over} onPointerOut={out} onClick={click}>
        {[
          [0, -W / 2, W + 0.2, 0.2],
          [0, W / 2, W + 0.2, 0.2],
          [-W / 2, 0, 0.2, W],
          [W / 2, 0, 0.2, W],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, 0.22, z]} castShadow receiveShadow>
            <boxGeometry args={[w, 0.44, d]} />
            <meshStandardMaterial color={WOOD} roughness={0.9} emissive={glow ? "#f2a52b" : "#000"} emissiveIntensity={glow ? 0.35 : 0} />
          </mesh>
        ))}
        <mesh position={[0, 0.3, 0]} receiveShadow>
          <boxGeometry args={[W - 0.15, 0.32, W - 0.15]} />
          <meshStandardMaterial color={seed ? "#5a3a22" : "#6b4a30"} roughness={1} />
        </mesh>
        {/* soil furrows */}
        {[-0.75, 0, 0.75].map((z) => (
          <mesh key={z} position={[0, 0.47, z]} rotation={[0, 0, Math.PI / 2]} receiveShadow>
            <cylinderGeometry args={[0.09, 0.09, W - 0.4, 6]} />
            <meshStandardMaterial color="#4a2f1b" roughness={1} />
          </mesh>
        ))}
      </group>

      {seed && (
        <group position={[0, 0.48, 0]}>
          <Plant id={seed.id} stage={seed.stage} colour={colour} wilting={wilting} />
          {lush && (
            <>
              <group position={[-0.8, 0, 0.75]}>
                <Plant id={seed.id + "a"} stage={seed.stage === "harvest" ? "blooming" : "sprout"} colour={colour} wilting={wilting} scale={0.6} />
              </group>
              <group position={[0.85, 0, -0.7]}>
                <Plant id={seed.id + "b"} stage="sprout" colour={colour} wilting={wilting} scale={0.7} />
              </group>
            </>
          )}
        </group>
      )}

      {selected && (
        <mesh ref={ring} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.95, 2.15, 48]} />
          <meshBasicMaterial color="#ffd166" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}

      {seed && net(seed) > 0 && !wilting && (
        <group ref={coin} position={[0.9, 2.6, 0.9]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.06, 20]} />
            <meshStandardMaterial color="#ffc93c" metalness={0.8} roughness={0.25} emissive="#b8860b" emissiveIntensity={0.3} />
          </mesh>
        </group>
      )}
      {wilting && (
        <group ref={drop} position={[0.9, 2.3, 0.9]}>
          <mesh scale={[0.16, 0.2, 0.16]}>
            <sphereGeometry args={[1, 12, 10]} />
            <meshStandardMaterial color="#4dabf7" emissive="#1971c2" emissiveIntensity={0.5} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <coneGeometry args={[0.13, 0.25, 12]} />
            <meshStandardMaterial color="#4dabf7" emissive="#1971c2" emissiveIntensity={0.5} />
          </mesh>
        </group>
      )}

    </group>
  );
}
