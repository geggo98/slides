// Gitter für die DesignArena-Preisansicht: Skala × Pfeilcluster, geprüft wie
// paretoVariants.test.ts (Punkte im Plot, Labels ohne Kollision, Pfeile frei).
// Usage: bun run playwright-tests/da-cost-grid.ts
import {
  collisions,
  layoutLabels,
  markerBoxes,
  type Obstacle,
} from "../20260408-agents-details/components/labelLayout";
import {
  arrowCluster,
  dodgeMarkers,
  frontUnion,
  HIT_R,
  LABEL_FONT,
  plotBounds,
  quadrantBoxes,
  toLayoutPoints,
  visiblePoints,
} from "../20260408-agents-details/components/paretoChrome";
import {
  makeScale,
  type Scale,
} from "../20260408-agents-details/components/paretoData";
import {
  VARIANTS,
  type ParetoVariant,
} from "../20260408-agents-details/components/paretoVariants";
import { presetModels } from "../20260408-agents-details/components/providerFilter";

const base = VARIANTS["da-cost"];

function check(V: ParetoVariant): string[] {
  const errs: string[] = [];
  const S = V.scale;
  const b = plotBounds(S);
  for (const p of V.pts) {
    const x = S.px(p.x);
    if (!(x > b.x && x < b.x + b.w)) errs.push(`plot ${p.label}`);
  }
  for (const t of V.xTicks) {
    const x = S.px(t);
    if (!(x > b.x && x < b.x + b.w)) errs.push(`tick ${t}`);
  }
  const all = new Set(presetModels("all", V.pts));
  const pos = dodgeMarkers(
    visiblePoints(V.pts, all, false, { ghost: false }),
    S,
    "pareto",
    (p) => p.sub !== undefined,
    {
      horizontalOnly: frontUnion(V.pts),
      yieldFixed: true,
    },
  );
  const lp = toLayoutPoints(V.pts, S, {
    overlay: V.features.subOverlay,
    ghost: false,
    subOn: false,
    story: (p) => p.story === true,
    presets: true,
    pos,
  });
  const cluster = arrowCluster(S, V.arrows);
  for (const c of cluster.boxes)
    if (
      c.x < b.x ||
      c.y < b.y ||
      c.x + c.w > b.x + b.w ||
      c.y + c.h > b.y + b.h
    )
      errs.push(`out ${c.name}`);
  const obstacles: Obstacle[] = [
    ...quadrantBoxes(S, undefined, V.quadrants),
    ...cluster.boxes,
  ];
  const layout = layoutLabels(lp, {
    font: LABEL_FONT.pareto,
    bounds: b,
    hitR: HIT_R,
    obstacles,
  });
  const blocks = [...obstacles, ...markerBoxes(lp, HIT_R)];
  errs.push(
    ...collisions(layout.core.values(), blocks, b).map(
      (c) => `coll ${JSON.stringify(c)}`,
    ),
  );
  errs.push(...layout.missing.map((m) => `missing ${m}`));
  const qb = [
    ...quadrantBoxes(S, undefined, V.quadrants),
    ...markerBoxes(lp, HIT_R),
  ];
  const hit = (a: Obstacle, c: Obstacle) =>
    a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
  for (const c of cluster.boxes)
    for (const q of qb) if (hit(c, q)) errs.push(`arrow ${c.name} × ${q.name}`);
  return errs;
}

const mode = process.argv[2] ?? "grid";
if (mode === "now") {
  console.log(check(base));
  process.exit(0);
}
const res: string[] = [];
for (const min of [0.1, 0.09, 0.08])
  for (const xMax of [40, 50])
    for (const hubX of [12, 16, 20, 25])
      for (const hubY of [1030, 1040, 1048, 1060])
        for (const tx of [2, 2.5, 3, 3.5])
          for (const ty of [1140, 1154, 1165, 1175]) {
            const scale: Scale = makeScale({
              ...base.scale,
              xLog: { min },
              xMax,
            });
            const V: ParetoVariant = {
              ...base,
              scale,
              arrows: {
                ...base.arrows,
                hubX: (s) => s.px(hubX),
                hubY: (s) => s.py(hubY),
                target: (s) => ({ x: s.px(tx), y: s.py(ty) }),
              },
            };
            const e = check(V);
            if (e.length === 0)
              res.push(
                `OK min=${min} xMax=${xMax} hub=(${hubX},${hubY}) target=(${tx},${ty})`,
              );
          }
console.log(res.length, "Treffer");
console.log(res.join("\n"));
