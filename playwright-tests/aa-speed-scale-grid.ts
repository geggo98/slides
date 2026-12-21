// Gitter für die AA-Tempoansicht (Hauptfolie pareto-heute): Skala (yMin,
// yMax, xMax, xLog.min) × Pfeilknoten × Ziel. Dieselben Prüfungen wie
// aa-cost-scale-grid.ts (paretoVariants.test.ts und labelLayout.test.ts),
// dazu die Konvergenz der Marker-Entzerrung (markerDodge.test.ts).
// Herkunft: 14.12.2026, kimi-k3.1-pro (35 s) rechts außerhalb, Pfeilcluster
// über gemini-4-hydrogen.
// 21.12.2026: kimi-k3.1-pro unter dem Knoten, deepseek-v4.1-flash ohne
// Label; gewählt 25–65 × 2,6–30 s, Knoten (25 s, 42) → Ziel (17,5 s, 48).
// Usage: bun run playwright-tests/aa-speed-scale-grid.ts [now]
//   SCALES="yMin,yMax,xMax,xMin;…" HX=… HY=… VERBOSE=1 überschreiben das Gitter.
import {
  collisions,
  layoutLabels,
  markerBoxes,
  type Obstacle,
} from "../20260408-agents-details/components/labelLayout";
import {
  arrowCluster,
  DODGE,
  dodgeDetailed,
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
  paretoFront,
  type Scale,
} from "../20260408-agents-details/components/paretoData";
import { chartGeometry } from "../20260408-agents-details/components/paretoGeometry";
import {
  VARIANTS,
  type ParetoVariant,
} from "../20260408-agents-details/components/paretoVariants";
import {
  PRESETS,
  presetModels,
} from "../20260408-agents-details/components/providerFilter";

const base = VARIANTS["aa-speed"];
const hit = (a: Obstacle, c: Obstacle) =>
  a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;

function check(V: ParetoVariant): string[] {
  const errs: string[] = [];
  const S = V.scale;
  const b = plotBounds(S);
  for (const p of V.pts) {
    const x = S.px(p.x);
    const y = S.py(p.y);
    if (!(x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h))
      errs.push(`plot ${p.label}`);
  }
  for (const t of V.yTicks) {
    const y = S.py(t);
    if (!(y >= b.y && y <= b.y + b.h)) errs.push(`ytick ${t}`);
  }
  const cluster = arrowCluster(S, V.arrows);
  for (const c of cluster.boxes)
    if (
      c.x < b.x ||
      c.y < b.y ||
      c.x + c.w > b.x + b.w ||
      c.y + c.h > b.y + b.h
    )
      errs.push(`out ${c.name}`);
  // markerDodge.test.ts: konvergiert in höchstens fünf Durchgängen.
  const d = dodgeDetailed(
    visiblePoints(V.pts, new Set(V.pts.map((p) => p.label)), false, {
      ghost: false,
    }),
    S,
    "pareto",
    (p) => p.sub !== undefined,
    { horizontalOnly: frontUnion(V.pts), yieldFixed: true },
  );
  if (d.residual > DODGE.tol || d.sweeps > 5)
    errs.push(`dodge residual=${d.residual.toFixed(2)} sweeps=${d.sweeps}`);
  const all = new Set(presetModels("all", V.pts));
  for (const subOn of [false, true]) {
    // paretoVariants.test.ts
    const pos = dodgeMarkers(
      visiblePoints(V.pts, all, subOn, { ghost: false }),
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
      subOn,
      story: (p) => p.story === true,
      presets: true,
      pos,
    });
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
    errs.push(
      ...collisions(
        layout.core.values(),
        [...obstacles, ...markerBoxes(lp, HIT_R)],
        b,
      ).map((c) => `coll ${JSON.stringify(c)}`),
    );
    errs.push(...layout.missing.map((m) => `missing ${m}`));
    if (!subOn) {
      const qb = [
        ...quadrantBoxes(S, undefined, V.quadrants),
        ...markerBoxes(lp, HIT_R),
      ];
      for (const c of cluster.boxes)
        for (const q of qb)
          if (hit(c, q)) errs.push(`arrow ${c.name} × ${q.name}`);
    }
    // labelLayout.test.ts
    const g = chartGeometry(
      V,
      V.pts,
      new Set(V.pts.map((p) => p.label)),
      subOn,
    );
    errs.push(
      ...collisions(
        g.layout.core.values(),
        [...g.obstacles, ...markerBoxes(g.layoutPts, HIT_R)],
        g.layoutOpts.bounds,
      ).map((c) => `gcoll ${JSON.stringify(c)}`),
    );
    errs.push(...g.layout.missing.map((m) => `gmissing ${m}`));
    for (const p of g.layoutPts)
      if (p.rank < 2 && !g.layout.core.has(p.id)) errs.push(`grank ${p.id}`);
    if (!subOn)
      for (const pr of PRESETS) {
        const sel = new Set(presetModels(pr.id, V.pts));
        for (const on of [false, true])
          for (const f of paretoFront(
            visiblePoints(V.pts, sel, on, { ghost: false }),
          ).front)
            if (!g.layout.core.has(f.label))
              errs.push(`preset ${pr.id}/${on} ${f.label}`);
      }
  }
  return errs;
}

if (process.argv[2] === "now") {
  console.log(check(base));
  process.exit(0);
}
const res: string[] = [];
const scales = (
  process.env.SCALES ??
  "21,66,38,2.8;22,67,38,2.8;23,68,38,2.8;23,68,40,2.8;24,68,38,2.8"
)
  .split(";")
  .map((t) => t.split(",").map(Number));
const hubs: [number, number][] = [];
for (const hx of (process.env.HX ?? "4,5,6,20,25,30,34").split(",").map(Number))
  for (const hy of (process.env.HY ?? "34,38,42,45").split(",").map(Number))
    hubs.push([hx, hy]);
for (const [yMin, yMax, xMax, xmin] of scales as [
  number,
  number,
  number,
  number,
][])
  for (const [hx, hy] of hubs)
    for (const f of [0.6, 0.7])
      for (const dy of [6, 8]) {
        const [tx, ty] = [hx * f, hy + dy];
        const scale: Scale = makeScale({
          ...base.scale,
          yMin,
          yMax,
          xMax,
          xLog: { min: xmin },
        });
        const V: ParetoVariant = {
          ...base,
          scale,
          arrows: {
            ...base.arrows,
            hubX: (s) => s.px(hx),
            hubY: (s) => s.py(hy),
            target: (s) => ({ x: s.px(tx), y: s.py(ty) }),
          },
        };
        const e = check(V);
        if (process.env.VERBOSE)
          console.log(
            yMin,
            yMax,
            xMax,
            xmin,
            hx,
            hy,
            tx.toFixed(2),
            ty,
            e.length,
            e.slice(0, 3).join(" | "),
          );
        if (e.length === 0)
          res.push(
            `OK yMin=${yMin} yMax=${yMax} xMax=${xMax} xmin=${xmin} hub=(${hx},${hy}) target=(${tx.toFixed(2)},${ty})`,
          );
      }
console.log(res.length, "Treffer");
console.log(res.join("\n"));
