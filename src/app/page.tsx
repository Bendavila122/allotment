"use client";
import dynamic from "next/dynamic";
import { useEffect } from "react";
import Hud from "@/components/hud/Hud";
import { bootGarden, useGarden } from "@/lib/store";

const World = dynamic(() => import("@/components/world/World"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center font-display text-2xl text-white/80">Growing your garden…</div>,
});

export default function Home() {
  useEffect(() => {
    bootGarden();
    // Arriving from Explore with an idea to plant.
    try {
      const raw = localStorage.getItem("allotment.inspire");
      if (raw) {
        localStorage.removeItem("allotment.inspire");
        const pre = JSON.parse(raw);
        useGarden.getState().setModal({ kind: "plant", plot: -1, prefill: { name: String(pre.name || ""), idea: String(pre.idea || ""), bed: String(pre.bed || "Business") } });
      }
    } catch {}
  }, []);
  return (
    <main className="fixed inset-0 bg-[#0e2416]">
      <World />
      <Hud />
    </main>
  );
}
