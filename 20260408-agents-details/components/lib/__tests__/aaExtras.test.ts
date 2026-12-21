import { describe, expect, it } from "vitest";
import { AA_COST, AA_ROWS, AA_SPEED, migrateV4, type Row } from "../../aaData";
import {
  AA_EXTRAS_COST,
  AA_EXTRAS_SPEED,
  aaFamily,
  bestCand,
  PRODUCT_FAMILIES,
  type Cand,
} from "../../aaExtras";
import { catalogHas, familyKey } from "../../catalogMatch";
import { fmtEur, paretoFront } from "../../paretoData";
import { matchingPreset, presetModels, PRESETS } from "../../providerFilter";
import { VARIANTS } from "../../paretoVariants";

const cand = (over: Partial<Cand>): Cand => ({
  slug: "x",
  name: "X",
  creator: "X",
  index: 30,
  estimated: false,
  migrated: false,
  deprecated: false,
  usd: 1,
  tps: 100,
  ...over,
});

describe("bestCand — welche Zeile eine Familie vertritt", () => {
  it("nimmt gemessen vor geschätzt, auch wenn die geschätzte höher liegt", () => {
    // gemini-3.5-flash am 29.09.: medium geschätzt 33,6, high gemessen 32,6
    const c = bestCand(
      [
        cand({ slug: "medium", index: 33.6, estimated: true }),
        cand({ slug: "high", index: 32.6 }),
      ],
      "speed",
    );
    expect(c?.slug).toBe("high");
  });

  it("nimmt dann den höchsten Index, bei Gleichstand billiger bzw. schneller", () => {
    const zeilen = [
      cand({ slug: "a", index: 50, usd: 3, tps: 60 }),
      cand({ slug: "b", index: 52, usd: 5, tps: 50 }),
      cand({ slug: "c", index: 52, usd: 4, tps: 70 }),
    ];
    expect(bestCand(zeilen, "cost")?.slug).toBe("c");
    expect(bestCand(zeilen, "speed")?.slug).toBe("c");
    expect(
      bestCand(
        [
          cand({ slug: "a", index: 52, usd: 4, tps: 40 }),
          cand({ slug: "b", index: 52, usd: 4, tps: 90 }),
        ],
        "speed",
      )?.slug,
    ).toBe("b");
  });

  it("verlangt in der Kostenansicht Kosten, in der Tempoansicht ein Tempo", () => {
    const ohneKosten = [cand({ usd: null })];
    expect(bestCand(ohneKosten, "cost")).toBeUndefined();
    expect(bestCand(ohneKosten, "speed")).toBeDefined();
    expect(bestCand([cand({ tps: null })], "speed")).toBeUndefined();
  });
});

describe("Extras", () => {
  it("kein von AA geschätzter Index hat Kosten; „≈“ in der Kostenansicht heißt also: aus v4 umgerechnet", () => {
    const schaetz = AA_ROWS.filter((r) => r.intelligenceIndexIsEstimated);
    expect(schaetz.length).toBeGreaterThan(400);
    expect(
      schaetz.filter((r) => typeof r.intelligenceIndexCostPerTask === "number"),
    ).toStrictEqual([]);
    for (const p of AA_EXTRAS_COST.filter((q) => q.est))
      expect(p.mig, p.label).toBe(true);
  });

  it("zählt, was die Folie in den Notizen und im ⓘ verspricht", () => {
    // 89 statt 96 seit 09.11.2026: sieben Familien standen nur in den 67
    // entfallenen Windsurf-Einträgen (gpt-5.3-codex-spark, grok-code-fast-1,
    // inkling, penguin, swe-1.7-lightning, xai-grok-3, xai-grok-3-mini).
    // 92 seit 16.11.2026: claude-fable-5.2 (Cursor, Windsurf, Junie),
    // gemini-4-carbon (Cursor, Junie) und gemini-4-hydrogen (Cursor, Junie).
    // 95 seit 23.11.2026: gemini-4-neon (Cursor, Windsurf, Junie), gpt-6.2-astra
    // und gpt-6.2-sol (Junie).
    // 97 seit 30.11.2026: swe-2.1 und swe-2.1-ultrafast (Windsurf).
    // 92 seit 07.12.2026 (später): GPT-5.x und GPT-5.6 sind aus dem
    // Cursor-Katalog entfallen; Windsurf, Junie und JetBrains AI führen sie
    // teils weiter, fünf Familien standen nur bei Cursor.
    // 93 seit 14.12.2026: gpt-6.3-astra (Cursor).
    // 94 seit 14.12.2026 (später): muse-ember-1.1 (Cursor, „input free“).
    // 95 seit 21.12.2026: gemini-helium (Cursor).
    expect(PRODUCT_FAMILIES.size).toBe(95);
    // 31 statt 32 und 7 statt 8: inkling (nur Windsurf, entfallen) hatte
    // Kosten- und Tempowert.
    // 32 seit 16.11.2026: claude-fable-5.1 fiel aus dem v5-Stand und steht nur
    // noch als umgerechneter v4-Wert unter den Extras.
    // 35 seit 23.11.2026: AA führt gpt-6-astra, gpt-6.1-sol und
    // gemini-3.8-flash nicht mehr; sie stehen als umgerechnete v4-Werte unter
    // den Extras.
    // 36 seit 07.12.2026: AA führt glm-5.3 nicht mehr (abgelöst von glm-5.4);
    // Cursor und Windsurf führen es, es steht umgerechnet unter den Extras.
    // 37 seit 21.12.2026: gpt-6-luna fällt mit Index v5.1 (24,4) unter den
    // Boden und steht unter den Extras.
    expect(AA_EXTRAS_COST.length).toBe(37);
    // Seit 09.11.2026 nur noch einstellig statt 50: Modelle, die nur der
    // v4-Stand kennt, haben kein Tempo mehr (alte AA-Methodik, `aaData.ts`).
    // 7 auch seit 21.12.2026: gpt-6-luna kommt dazu, o3 fällt weg (AA führt
    // keinen Tempo-Wert mehr).
    expect(AA_EXTRAS_SPEED.length).toBe(7);
  });

  for (const [view, kurat, extras] of [
    ["cost", AA_COST, AA_EXTRAS_COST],
    ["speed", AA_SPEED, AA_EXTRAS_SPEED],
  ] as const) {
    describe(view, () => {
      it("kollidiert nie mit dem kuratierten Feld und hat eindeutige Labels", () => {
        const labels = [...kurat, ...extras].map((p) => p.label);
        expect(new Set(labels).size).toBe(labels.length);
        const keys = new Set(kurat.map((p) => familyKey(p.label)));
        for (const p of extras)
          expect(keys.has(familyKey(p.label)), p.label).toBe(false);
      });

      it("trägt Labels, die der Katalogabgleich wiederfindet (Schlüssel ist idempotent)", () => {
        for (const p of extras)
          expect(familyKey(p.label), p.label).toBe(p.label);
      });

      it("führt nur Modelle, die irgendein Produkt anbietet", () => {
        for (const p of extras)
          expect(
            (["cursor", "windsurf", "jetbrains-ai", "junie"] as const).some(
              (id) => catalogHas(id, p.label),
            ),
            p.label,
          ).toBe(true);
      });

      it("hat Werte im Rahmen: positive Kosten bzw. Tempo, Index 0–100", () => {
        for (const p of extras) {
          expect(p.x, p.label).toBeGreaterThan(0);
          expect(p.y, p.label).toBeGreaterThan(0);
          expect(p.y, p.label).toBeLessThan(100);
          expect(p.tps === undefined || p.tps > 0, p.label).toBe(true);
        }
      });
    });
  }

  it("zeigt kleine Kosten nicht als 0,00 €", () => {
    // Am 28.10.2026 liegt kein Extra mehr unter 0,095 € (gemini-3.1-flash-lite
    // flog mit dem JetBrains-Katalog raus) — die Rundung prüft deshalb der
    // Formatierer selbst, die Extras zusätzlich, falls wieder welche dort liegen.
    for (const x of [0.04, 0.086, 0.094])
      expect(fmtEur(x), String(x)).not.toBe("0,00");
    for (const p of AA_EXTRAS_COST.filter((q) => q.x < 0.095))
      expect(p.eur, p.label).not.toBe("0,00");
  });

  it("gibt Claude-Extras das Kontingent ×0,8, allen anderen keines", () => {
    for (const p of AA_EXTRAS_COST) {
      if (p.label.startsWith("claude-")) expect(p.sub, p.label).toBeDefined();
      else expect(p.sub, p.label).toBeUndefined();
    }
  });
});

// Die Fronten je Produkt und Ansicht, gerechnet aus Katalogen vom 28.10.2026 und
// dem AA-Snapshot vom 28.10.2026 (v5, fehlende Werte aus v4 umgerechnet).
// Sie sind der Kern der neuen Folienaussage: jedes Produkt an sich selbst
// gemessen, nicht am Markt. Bricht einer dieser Werte, hat sich ein Katalog oder
// der AA-Snapshot bewegt und die Sprechernotizen müssen mit.
describe("Front je Produkt", () => {
  const universe = (view: "aa-cost" | "aa-speed") => [
    ...VARIANTS[view].pts,
    ...VARIANTS[view].extras,
  ];
  const front = (
    view: "aa-cost" | "aa-speed",
    id: (typeof PRESETS)[number]["id"],
  ) => {
    const V = VARIANTS[view];
    const sel = new Set(presetModels(id, universe(view), V.pts));
    return paretoFront(
      universe(view).filter((p) => sel.has(p.label)),
    ).front.map((p) => p.label);
  };

  it("Kosten: JetBrains AI führt seit 28.10. GPT-6 und Opus 5.5 bis zur Spitze", () => {
    // Seit 23.11.2026 misst AA gpt-6.1-sol nicht mehr (am 16.11. 54,6 bei
    // 1,11 €); im Preset steht es umgerechnet aus v4 (≈ 39,8 bei 1,37 €). Damit
    // kommt claude-sonnet-5.5 (54,5 bei 8,78 €, einen Cent unter Opus 5.5)
    // auf die Leiter.
    // 21.12.2026 (Index v5.1): Sonnet 5.5 kostet jetzt 10,73 €, Opus 5.5
    // 10,71 € bei höherem Index (55,1 gegen 52,0); Sonnet fällt heraus.
    expect(front("aa-cost", "jetbrains-ai")).toStrictEqual([
      "gpt-5-mini",
      "gpt-6-luna",
      "gpt-6.1-sol",
      "claude-opus-5.5",
    ]);
  });

  it("Kosten: Junie endet mit gemini-4-neon und Fable 5.2, Windsurf ebenfalls mit Fable 5.2", () => {
    // Junie führt seit 23.11.2026 auch gpt-6.2-sol und gpt-6.2-astra
    // (whats-new 18.11.2026). Beide standen wie in der Marktfront über
    // gpt-6.1-terra; gpt-6.2-astra (3,50 €, 62,1) verdrängte gemini-4-carbon
    // (6,79 €, 60,0), Fable 5.2 steht oben. Seit 14.12.2026 führt AA
    // gpt-6.2-astra nicht mehr (abgelöst von gpt-6.3-astra, das Junie nicht
    // nennt), und v4 kennt es nicht: Es fällt aus dem Preset, gemini-4-neon
    // (5,65 €, 61,5) rückt nach.
    expect(front("aa-cost", "junie")).toStrictEqual([
      "gpt-6-luna",
      "gpt-6.1-terra-non-reasoning",
      "gpt-6.1-terra",
      "gpt-6.2-sol",
      "gemini-4-neon",
      "claude-fable-5.2",
    ]);
    expect(front("aa-cost", "windsurf").at(-1)).toBe("claude-fable-5.2");
  });

  it("Kosten: Cursor endet seit 14.12. mit GPT-6.3 Astra und Fable 5.2", () => {
    // Bis 09.11.2026 endete die Leiter mit Sonnet 5.5 und Opus 5.5, am
    // 16.11.2026 mit gemini-4-carbon und claude-fable-5.2. Vom 23.11.2026
    // an führte Cursor gemini-4-neon (61,5 bei 5,65 €), es verdrängte Carbon
    // (60,1 bei 6,79 €). Seit dem Katalog vom 07.12.2026 führt Cursor die
    // GPT-6-Familie; gpt-6.2-astra (62,2 bei 3,50 €) verdrängt Neon. Seit
    // 14.12.2026 führen AA und Cursor gpt-6.3-astra (64,0 bei 5,37 €) an
    // seiner Stelle.
    const f = front("aa-cost", "cursor");
    expect(f.slice(-2)).toStrictEqual(["gpt-6.3-astra", "claude-fable-5.2"]);
  });

  it("Tempo: JetBrains AI hat seit 21.12. zwei Sprossen, Sonnet 5.5 vorn", () => {
    // Bis 02.11.2026 vier Sprossen mit gemini-3.7-flash vorn; das kannte nur
    // der v4-Stand und hat seit 09.11. kein Tempo mehr. Vom 09.11. bis 30.11.
    // zwei Sprossen mit Sonnet 5.5 vorn; seit 07.12.2026 ist gpt-6-luna
    // (154 tok/s, vorher 142) schneller als Sonnet 5.5 (142, vorher 153).
    // 21.12.2026: gpt-6-luna fällt auf 143 tok/s, Sonnet 5.5 bleibt bei 153;
    // wieder zwei Sprossen mit Sonnet 5.5 vorn.
    const f = front("aa-speed", "jetbrains-ai");
    expect(f).toStrictEqual(["claude-sonnet-5.5", "claude-opus-5.5"]);
  });

  it("hält die v4-Reihenfolge im eigenen Haus: glm-5.3-flash steigt nicht über das gemessene glm-5.3", () => {
    // Der Fall vom 28.10.2026 nachgebaut: Seit 31.10. misst AA glm-5.3-flash in
    // v5 selbst (27,8), am Board ist die Verankerung also nicht mehr zu sehen.
    // Ein globaler Fit, der 41,8 auf ≈ 33 hebt, darf das kleinere Modell nicht
    // über das gemessene größere (44,8 → 31,7) desselben Herstellers setzen.
    // Die Kappe ist `Math.min(f, oben)`: Gleichstand ist erlaubt, Überholen nicht.
    const row = (slug: string, creator: string, index: number | null): Row => ({
      slug,
      name: slug,
      deprecated: false,
      modelCreatorName: creator,
      intelligenceIndex: index,
      intelligenceIndexIsEstimated: false,
      intelligenceIndexCostPerTask: index === null ? null : 1,
      medianOutputTokensPerSecond: null,
    });
    // Zwölf Paare eines anderen Herstellers tragen den Fit: v5 = 0,8 · v4.
    const andere = Array.from({ length: 12 }, (_, i) => 30 + 2 * i);
    const v4 = [
      ...andere.map((x, i) => row(`m${i}`, "Other", x)),
      row("glm-5-3", "Z AI", 44.8),
      row("glm-5-3-flash", "Z AI", 41.8),
    ];
    const v5 = [
      ...andere.map((x, i) => row(`m${i}`, "Other", 0.8 * x)),
      row("glm-5-3", "Z AI", 31.7),
      row("glm-5-3-flash", "Z AI", null),
    ];
    const { rows } = migrateV4(v5, v4);
    const flash = rows.find((r) => r.slug === "glm-5-3-flash")!;
    expect(flash.migrated).toBe(true);
    expect(0.8 * 41.8).toBeGreaterThan(31.7); // ohne Verankerung läge es darüber
    expect(flash.intelligenceIndex!).toBeLessThanOrEqual(31.7);
  });

  it("nimmt in beiden Ansichten dieselbe Stufe, wo es eine gemessene gibt", () => {
    const kosten = new Map(AA_EXTRAS_COST.map((p) => [p.label, p.y]));
    // Die Kostenansicht kann nur gemessene Stufen nehmen (geschätzte haben
    // keine Kosten); die Tempoansicht muss dieselbe nehmen.
    for (const p of AA_EXTRAS_SPEED)
      if (kosten.has(p.label)) expect(p.y, p.label).toBe(kosten.get(p.label));
  });

  it("Junie: Tempoleiter mit dem neuesten Claude, seit 16.11. mit Hydrogen vorn und Fable 5.2 oben", () => {
    // gemini-4-carbon (62 tok/s) steht hinter claude-fable-5.2 (109 tok/s,
    // 64,6) nicht mehr auf der Leiter. Seit 14.12.2026 steht gemini-4-neon
    // (113 statt 96 tok/s, 61,5) zwischen Opus 5.5 und Fable 5.2.
    // 21.12.2026: gemini-4-neon (131 tok/s, 59,1) ist schneller und besser
    // als Opus 5.5 (119 tok/s, 55,1); Opus fällt heraus.
    expect(front("aa-speed", "junie")).toStrictEqual([
      "gemini-4-hydrogen",
      "claude-sonnet-5.5",
      "gemini-4-neon",
      "claude-fable-5.2",
    ]);
  });
});

describe("Universe und „Alle“", () => {
  it("wählt bei „Alle“ nur das kuratierte Feld, auch wenn das Universe größer ist", () => {
    for (const id of ["aa-cost", "aa-speed"] as const) {
      const V = VARIANTS[id];
      const uni = [...V.pts, ...V.extras];
      expect(uni.length).toBeGreaterThan(V.pts.length);
      expect(presetModels("all", uni, V.pts)).toStrictEqual(
        V.pts.map((p) => p.label),
      );
    }
  });

  it("erkennt ein Produkt-Preset über das Universe und „Alle“ über das Feld", () => {
    const V = VARIANTS["aa-cost"];
    const uni = [...V.pts, ...V.extras];
    const jb = new Set(presetModels("jetbrains-ai", uni, V.pts));
    expect(jb.size).toBe(25);
    expect(matchingPreset(jb, uni, V.pts)?.id).toBe("jetbrains-ai");
    expect(
      matchingPreset(new Set(V.pts.map((p) => p.label)), uni, V.pts)?.id,
    ).toBe("all");
  });

  it("findet zu jeder Extra-Familie mindestens eine AA-Zeile mit Index", () => {
    for (const p of [...AA_EXTRAS_COST, ...AA_EXTRAS_SPEED])
      expect(aaFamily(p.label).length, p.label).toBeGreaterThan(0);
  });
});
