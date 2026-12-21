// Gitter für die AA-Kostenansicht (Hauptfolie pareto-heute): Skala (yMin, yMax,
// xMax, xLog.min) × sechs Pfeillagen. Prüfungen wie in aa-cost-grid.ts.
// Herkunft: 07.12.2026, gpt-6.1-terra-non-reasoning ohne Labelplatz.
// Seit 14.12.2026 prüft es auch, dass das Kontingent-Overlay kein festes
// Label verschiebt (CARBON_FREE=1: und dass gemini-4-carbon nicht ausweicht).
// 14.12.2026: Bereiche zuerst auf yMin 22–25 × yMax 68–78 × xMax 30–60 ×
// xLog.min 0,055–0,08 gesetzt (claude-fable-5.2 ohne Labelplatz, kimi-k3.1-pro
// nur mit Overlay beschriftet); die Ticks folgen der Skala (nur Ticks ≤ yMax).
// Nach dem Wegfall von gpt-6.3-astra-persistent (Effort-Stufe, dominiert)
// fand dieses Gitter keinen Treffer. Jetzt yMin 22–26 × yMax 66–80 ×
// xMax 25–70 × xLog.min 0,05–0,08: 428 Treffer, gewählt 25–66, 0,065–25 €.
// 21.12.2026 (Index v5.1, claude-fable-5.2 bei 28,58 €): yMax 62–74 ×
// xMax 32–70, sonst gleich: 2384 Treffer, gewählt 25–68, 0,075–40 €.
// (Kopf von aa-cost-grid.ts:) yMax × Pfeilknoten
// × Ziel, geprüft wie paretoVariants.test.ts und labelLayout.test.ts (beide
// Overlay-Zustände, Rang 0/1 beschriftet, Preset-Fronten beschriftet, Pfeile
// ganz im Plot und über keinem Marker / keiner Quadranten-Überschrift).
// Usage: bun run playwright-tests/aa-cost-scale-grid.ts [now]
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

const base = VARIANTS["aa-cost"];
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
  // labelLayout.test.ts „Kontingent-Overlay: nur die verschiebbaren Labels
  // wandern“: Ohne die Claude-Punkte und die festen Marker, die ihnen
  // ausweichen, stehen mit und ohne Overlay dieselben Labels am selben Ort.
  const U = [...V.pts, ...V.extras];
  const ALL = new Set(V.pts.map((p) => p.label));
  const [aus, an] = [false, true].map((on) => chartGeometry(V, U, ALL, on));
  const movable = new Set(
    aus!.layoutPts
      .filter(
        (p) =>
          p.movable ||
          JSON.stringify(aus!.dodge.pos.get(p.id)) !==
            JSON.stringify(an!.dodge.pos.get(p.id)),
      )
      .map((p) => p.id),
  );
  const key = (g: typeof aus) =>
    [...g!.layout.core.entries()]
      .filter(([id]) => !movable.has(id))
      .map(([id, p]) => `${id}@${p.x},${p.y},${p.ax}`)
      .sort()
      .join("|");
  if (key(aus) !== key(an)) errs.push("overlay moves a fixed label");
  if (process.env.CARBON_FREE && movable.has("gemini-4-carbon"))
    errs.push("carbon yields");
  return errs;
}

if (process.argv[2] === "now") {
  console.log(check(base));
  process.exit(0);
}
const res: string[] = [];
for (const yMin of [22, 23, 24, 25, 26])
  for (const yMax of [62, 63, 64, 65, 66, 67, 68, 69, 70, 72, 74])
    for (const xMax of [32, 35, 40, 45, 50, 60, 70])
      for (const xmin of [0.05, 0.055, 0.06, 0.065, 0.07, 0.075, 0.08])
        for (const [hx, hy, tx, ty] of [
          [0.5, 50, 0.13, 56],
          [0.5, 48, 0.13, 56],
          [0.6, 50, 0.13, 56],
          [0.5, 50, 0.1, 56],
          [0.5, 50, 0.13, 58],
          [0.6, 48, 0.16, 58],
        ] as const) {
          const scale: Scale = makeScale({
            ...base.scale,
            yMin,
            yMax,
            xMax,
            xLog: { min: xmin },
          });
          const V: ParetoVariant = {
            ...base,
            yTicks: base.yTicks.filter((t) => t >= yMin && t <= yMax),
            scale,
            arrows: {
              ...base.arrows,
              hubX: (s) => s.px(hx),
              hubY: (s) => s.py(hy),
              target: (s) => ({ x: s.px(tx), y: s.py(ty) }),
            },
          };
          const e = check(V);
          if (e.length === 0)
            res.push(
              `OK yMin=${yMin} yMax=${yMax} xMax=${xMax} xmin=${xmin} hub=(${hx},${hy}) target=(${tx},${ty})`,
            );
        }
console.log(res.length, "Treffer");
console.log(res.join("\n"));
