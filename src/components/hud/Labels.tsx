"use client";
import { useGarden } from "@/lib/store";
import { labels } from "@/lib/labels";
import { STAGE_LABEL, bedColour, isWilting, openTasks, plotCount, plotPosition } from "@/lib/types";

/** Name tags floating above each bed; positioned every frame by the 3D scene's LabelSync. */
export default function Labels() {
  const seeds = useGarden((s) => s.seeds);
  const selected = useGarden((s) => s.selected);
  const hovered = useGarden((s) => s.hovered);
  const all = Object.values(seeds);
  const total = plotCount(all);
  const live = all.filter((s) => s.stage !== "compost");
  const taken = new Set(live.map((s) => s.plot));
  const reg = (key: string, anchor: [number, number, number]) => (el: HTMLDivElement | null) => {
    if (el) labels.set(key, { el, anchor });
    else labels.delete(key);
  };
  return (
    <div className="pointer-events-none absolute inset-0 isolate z-0 overflow-hidden" aria-hidden="true">
      {live
        .filter((s) => !selected || s.id === selected || s.plot === hovered)
        .map((s) => {
          const [x, , z] = plotPosition(s.plot, total);
          const on = s.id === selected;
          const detail = on || s.plot === hovered;
          const wilt = isWilting(s);
          const todo = openTasks(s).length;
          return (
            <div key={s.id + total} ref={reg(s.id + total, [x, 3.1, z])} className={`label absolute left-0 top-0 ${on ? "label-on" : ""}`} style={{ visibility: "hidden" }}>
              <span className="dot" style={{ background: bedColour(s.bed) }} />
              <b>{s.name}</b>
              {detail && (
                <small>
                  {STAGE_LABEL[s.stage]}
                  {wilt ? " · needs water" : todo ? ` · ${todo} to do` : ""}
                </small>
              )}
            </div>
          );
        })}
      {hovered !== null && !taken.has(hovered) && hovered < total && (
        <div key={"h" + hovered + total} ref={reg("hover", (() => { const [x, , z] = plotPosition(hovered, total); return [x, 1.4, z] as [number, number, number]; })())} className="label label-plant absolute left-0 top-0" style={{ visibility: "hidden" }}>
          + Plant here
        </div>
      )}
    </div>
  );
}
