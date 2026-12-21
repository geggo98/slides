import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AA_ROWS } from "../../aaData";
import { familyKey } from "../../catalogMatch";
import { dominators, paretoFront, type Pt } from "../../paretoData";
import { footnoteFor, leadFor } from "../../paretoText";
import { VARIANT_ORDER, VARIANTS, type VariantId } from "../../paretoVariants";
import { coverage, missingByReason, summarize } from "../../productCoverage";
import { presetModels, type ToolId } from "../../providerFilter";

const pt = (label: string, x: number, y: number): Pt => ({
  label,
  x,
  y,
  eur: String(x),
});

describe("dominators", () => {
  const a = pt("a", 1, 40);
  const b = pt("b", 2, 50);
  const c = pt("c", 3, 45);
  const d = pt("d", 2, 50); // gleich wie b

  it("nennt Punkte, die höchstens so teuer und mindestens so gut sind — einer echt besser", () => {
    expect(dominators(c, [a, b, c]).map((p) => p.label)).toStrictEqual(["b"]);
    expect(dominators(b, [a, b, c])).toStrictEqual([]); // a ist billiger, aber schwächer
  });

  it("zählt einen Punkt nicht als Dominator seiner selbst und nicht bei völliger Gleichheit", () => {
    expect(dominators(b, [b, d])).toStrictEqual([]);
  });

  it("sortiert den billigsten zuerst", () => {
    const e = pt("e", 5, 40);
    expect(dominators(e, [b, a, c]).map((p) => p.label)).toStrictEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("stimmt mit `paretoFront` überein: dominiert genau dann, wenn ein Dominator existiert", () => {
    for (const id of VARIANT_ORDER) {
      const V = VARIANTS[id];
      const uni = [...V.pts, ...V.extras];
      const { front, dom } = paretoFront(uni);
      for (const p of front)
        expect(dominators(p, uni), `${id} ${p.label}`).toStrictEqual([]);
      for (const p of dom)
        expect(dominators(p, uni).length, `${id} ${p.label}`).toBeGreaterThan(
          0,
        );
    }
  });
});

// Die Zahlen, die in der Fußzeile stehen: „21 von 41 Modellen mit Messwert“. Sie
// werden hier aus Katalogen (29.09.2026) und AA-Snapshot (28.10.2026, v5 plus
// umgerechnete v4-Werte)
// nachgerechnet; bewegt sich einer der beiden, stimmt die Fußzeile nicht mehr, und dieser Test sagt es.
describe("coverage", () => {
  const erwartet: Record<VariantId, Record<ToolId, [number, number]>> = {
    // [Familien des Produkts, davon gezeichnet]
    // Windsurf seit 09.11.2026 nur mit den 259 Einträgen der Seite: 53 statt
    // 74 Familien. Von den 21 entfallenen waren gezeichnet: Kosten 5
    // (claude-haiku-4.5, claude-sonnet-4.5, gemini-2.5-pro, gemini-3.1-pro,
    // grok-4.5), Tempo 3 (o3, gemini-3.1-pro, gpt-5.3-codex), DesignArena
    // Preis 11, Zeit 7.
    // 16.11.2026: Cursor +3 Familien (claude-fable-5.2, gemini-4-carbon,
    // gemini-4-hydrogen), Windsurf +1 (claude-fable-5.2), Junie +4 (dazu
    // gpt-6.1-sol). Seit dem AA-Stand 16.11.2026 misst AA auch claude-fable-5.2
    // und gemini-4-hydrogen: Cursor zeichnet 39 statt 37, Windsurf 37 statt 36,
    // Junie alle 17. Im Tempo-Chart fehlt nur Junies gpt-6-astra-Verwandtschaft
    // nicht mehr; claude-fable-5.1 fiel aus dem v5-Stand und zählt bei
    // JetBrains AI (Kosten, Tempo) nicht mehr als gezeichnet.
    // 23.11.2026: Cursor und Windsurf +1 Familie (gemini-4-neon), Junie +3
    // (dazu gpt-6.2-astra und gpt-6.2-sol); AA misst alle drei. Im Tempo-Chart
    // fallen gemini-3.8-flash, gpt-6-astra und gpt-6.1-sol heraus: AA führt sie
    // nicht mehr, umgerechnete v4-Zeilen tragen kein Tempo.
    // 30.11.2026: Windsurf +2 Familien (swe-2.1, swe-2.1-ultrafast), beide
    // ohne AA-Messung; gezeichnet bleibt dieselbe Zahl.
    // 07.12.2026: glm-5.3 (Cursor, Windsurf) steht nur noch umgerechnet im
    // Chart; gezeichnet bleibt dieselbe Zahl.
    // 07.12.2026: Cursor führt die GPT-6-Familie (+7 Familien: gpt-6-astra,
    // -luna, -sol, 6.1-sol, 6.1-terra, 6.2-astra, 6.2-sol); alle sieben mit
    // Kosten, drei davon nur umgerechnet (≈).
    // 07.12.2026, später am Tag: GPT-5.x und GPT-5.6 stehen nicht mehr im
    // Cursor-Katalog (−16 Familien: gpt-5, -5-codex, -5-mini, -5.1-codex(-max,
    // -mini), -5.2(-codex), -5.3-codex, -5.4(-mini, -nano), -5.5, 5.6-luna,
    // -sol, -terra). Gezeichnet entfallen Kosten 7, Tempo 1, DesignArena 10.
    // 14.12.2026: Cursor +1 Familie (gpt-6.3-astra, bei AA gemessen),
    // Windsurf +2 (gpt-6.2-astra, gpt-6.2-sol). AA führt gpt-6.2-astra nicht
    // mehr, und der v4-Stand kennt es nicht: Bei Windsurf und Junie ist es
    // ungezeichnet (Junie 19 von 20), gpt-6.2-sol zeichnet Windsurf.
    // 14.12.2026 (später): Cursor +1 Familie (muse-ember-1.1, „input free“,
    // von AA mit Kosten, Tempo und von DesignArena gemessen): überall +1/+1.
    // 21.12.2026: Cursor +1 Familie (gemini-helium, von AA mit Kosten und
    // Tempo und von DesignArena gemessen): überall +1/+1. Sonst nur
    // Wechsel: deepseek-v4.1-flash löst -1017 ab (Cursor, Windsurf),
    // gpt-6-luna steht unter dem Boden und kommt als Extra (alle).
    "aa-cost": {
      cursor: [52, 42],
      windsurf: [59, 39],
      "jetbrains-ai": [42, 25],
      junie: [20, 19],
    },
    // Seit 09.11.2026 ohne Tempo für Modelle, die nur der v4-Stand kennt: deren
    // Wert stammt aus der alten AA-Methodik (`aaData.ts`, „Tempo seit 03.11.2026“).
    // 07.12.2026: AA führt glm-5.3 nicht mehr; umgerechnet hat es kein Tempo,
    // Cursor und Windsurf zeichnen je eines weniger.
    // 07.12.2026: Cursor +7 GPT-6-Familien, vier davon mit Tempo (gpt-6-luna,
    // gpt-6.1-terra, gpt-6.2-astra, gpt-6.2-sol); die drei umgerechneten nicht.
    // 14.12.2026: Cursor tauscht gpt-6.2-astra gegen gpt-6.3-astra (19 bleibt),
    // Windsurf +1 (gpt-6.2-sol), Junie −1 (gpt-6.2-astra).
    // 21.12.2026: Cursor +1 (gemini-helium). JetBrains AI −1: o3 hat bei AA
    // keinen Tempo-Wert mehr.
    "aa-speed": {
      cursor: [52, 21],
      windsurf: [59, 15],
      "jetbrains-ai": [42, 5],
      junie: [20, 12],
    },
    // DesignArena (16.11.2026): Preise hat jedes Modell des Boards, und seit
    // diesem Stand auch eine Zeit fast jedes (82 von 83; am 09.11.2026 nur 28
    // ältere). Die Tempoansicht zeigt deshalb fast so viele Modelle wie die
    // Preisansicht; Junie 17 statt 1.
    // 23.11.2026: neu bei DesignArena claude-haiku-5.5 und glm-5.3-flash
    // (Cursor, Windsurf) sowie nemotron-3-ultra (Windsurf); Junie führt jetzt
    // gpt-6.2-astra und gpt-6.2-sol, beide auf dem Board. gemini-4-neon führt
    // DesignArena noch nicht: Junie 19 von 20.
    // 30.11.2026: DesignArena führt gemini-4-neon (Cursor, Windsurf, Junie:
    // Junie jetzt 20 von 20). deepseek-v4-pro (Windsurf, Preis ohne Zeit)
    // steht nicht mehr auf dem Board; Windsurf zeichnet im Preis deshalb
    // weiter 37, in der Zeit 37 statt 36.
    // 07.12.2026: Cursor +7 GPT-6-Familien, alle sieben bei DesignArena.
    // 14.12.2026: gpt-6.3-astra ist neu bei DesignArena (Cursor +1);
    // Windsurf +2 (gpt-6.2-astra, gpt-6.2-sol), beide auf dem Board.
    // 21.12.2026: gemini-helium ist neu bei DesignArena (Cursor +1).
    "da-cost": {
      cursor: [52, 45],
      windsurf: [59, 39],
      "jetbrains-ai": [42, 27],
      junie: [20, 20],
    },
    "da-speed": {
      cursor: [52, 45],
      windsurf: [59, 39],
      "jetbrains-ai": [42, 27],
      junie: [20, 20],
    },
  };

  for (const view of Object.keys(erwartet) as VariantId[])
    for (const id of Object.keys(erwartet[view]) as ToolId[])
      it(`${view} · ${id}: ${erwartet[view][id][1]} von ${erwartet[view][id][0]}`, () => {
        const c = coverage(id, VARIANTS[view]);
        expect([c.total, c.plotted]).toStrictEqual(erwartet[view][id]);
        expect(c.missing.length).toBe(c.total - c.plotted);
      });

  // Ein Katalogeintrag kann mehrere Chart-Punkte treffen (GPT 6.1 Terra:
  // gpt-6.1-terra und -non-reasoning); coverage zählt Familien, also zählt der
  // Vergleich Familien.
  it("zeichnet genau so viele Modelle, wie das Preset auswählt", () => {
    for (const view of VARIANT_ORDER) {
      const V = VARIANTS[view];
      const uni = [...V.pts, ...V.extras];
      for (const id of ["cursor", "windsurf", "jetbrains-ai", "junie"] as const)
        expect(
          new Set(presetModels(id, uni, V.pts).map(familyKey)).size,
          `${view} ${id}`,
        ).toBe(coverage(id, V).plotted);
    }
  });

  it("nennt je Ansicht den Grund: Kosten, Tempo oder Index", () => {
    const jb = coverage("jetbrains-ai", VARIANTS["aa-cost"]);
    expect(missingByReason(jb)).toStrictEqual([
      [
        "kein Kostenwert bei AA",
        expect.arrayContaining(["GPT-5.4", "o3", "Claude 4.7 Opus"]),
      ],
    ]);
    const cur = coverage("cursor", VARIANTS["aa-cost"]);
    const gruende = new Map(missingByReason(cur));
    expect(gruende.get("kein Index bei AA")).toContain("Composer 2.5");
  });

  it("nennt bei DesignArena, ob das Modell fehlt oder nur seine Zeit", () => {
    // Seit 16.11.2026 trägt fast jedes DesignArena-Modell eine Zeit; bei
    // Cursor fehlt keines mehr nur wegen der Zeit (bis 09.11.: Opus 5.5).
    const cur = new Map(
      missingByReason(coverage("cursor", VARIANTS["da-speed"])),
    );
    expect(cur.get("nicht bei DesignArena")).toContain("Composer 2.5");
    // Seit 30.11.2026 trägt jedes Modell des Boards eine Zeit (102 von 102),
    // und deepseek-v4-pro, bis dahin das Beispiel für „nur die Zeit fehlt“,
    // steht nicht mehr auf dem Board. Fehlt wieder einem Modell nur die Zeit,
    // wird das hier rot und braucht wieder ein Beispiel.
    const ws = new Map(
      missingByReason(coverage("windsurf", VARIANTS["da-speed"])),
    );
    expect(ws.get("nicht bei DesignArena")).toEqual(
      expect.arrayContaining([expect.stringMatching(/DeepSeek V4 Pro/)]),
    );
    for (const id of ["cursor", "windsurf", "jetbrains-ai", "junie"] as const)
      expect(
        missingByReason(coverage(id, VARIANTS["da-speed"])).map(([r]) => r),
        id,
      ).not.toContain("keine Zeitangabe bei DesignArena");
  });
});

describe("summarize", () => {
  const V = VARIANTS["aa-cost"];
  const uni = [...V.pts, ...V.extras];

  it("erkennt den Standard und kein Produkt", () => {
    const s = summarize(V, new Set(V.pts.map((p) => p.label)));
    expect(s.isDefault).toBe(true);
    expect(s.tool).toBeNull();
    expect(s.coverage).toBeNull();
  });

  it("erkennt ein Produkt-Preset samt Front und Zahl der Übertroffenen", () => {
    const s = summarize(V, new Set(presetModels("jetbrains-ai", uni, V.pts)));
    expect(s.isDefault).toBe(false);
    expect(s.tool?.id).toBe("jetbrains-ai");
    expect(s.base.length).toBe(25);
    // 23.11.2026: claude-sonnet-5.5 kommt als fünfte Sprosse dazu (aaExtras).
    // 21.12.2026: Sonnet 5.5 fällt wieder heraus, 2 Cent teurer als Opus 5.5.
    expect(s.front.length).toBe(4);
    expect(s.dominated).toBe(21);
    expect(s.coverage?.plotted).toBe(25);
  });

  it("kennt bei einer eigenen Auswahl kein Produkt", () => {
    const s = summarize(V, new Set([V.pts[0]!.label, V.pts[4]!.label]));
    expect(s.tool).toBeNull();
    expect(s.isDefault).toBe(false);
  });
});

describe("Texte für eine Auswahl", () => {
  const cost = VARIANTS["aa-cost"];
  const uni = [...cost.pts, ...cost.extras];
  const jb = summarize(
    cost,
    new Set(presetModels("jetbrains-ai", uni, cost.pts)),
  );
  const text = (segs: { t: string }[]) => segs.map((s) => s.t).join("");

  it("der Absatz nennt die berechnete Leiter des Produkts, billigste zuerst, und die Zahlen", () => {
    const t = text(leadFor(cost, jb));
    // 23.11.2026: gpt-5-mini 0,12 € statt 0,11 € — der Kostenfit der
    // v4-Umrechnung ist mit dem neuen Stand neu bestimmt.
    // 14.12.2026: gpt-5-mini 0,13 € (Kostenfit neu bestimmt), gpt-6-luna
    // 0,18 € statt 0,13 € (AA: 0,20 statt 0,15 USD je Durchlauf, Index und
    // Listenpreis gleich).
    // 21.12.2026: Index v5.1, Kosten neu (siehe Notizen „INDEX v5“).
    expect(t).toContain("gpt-5-mini 0,15 € (≈ 7,3) → gpt-6-luna 0,24 € (24,4)");
    expect(t).toContain("claude-opus-5.5 10,71 € (55,1)");
    expect(t).toContain("JetBrains AI: 4 von 25 auf der Front, die übrigen 21");
  });

  it("die Tempo-Ansicht beginnt beim Langsamsten und kennzeichnet geschätzte Werte", () => {
    const V = VARIANTS["aa-speed"];
    const u = [...V.pts, ...V.extras];
    // Seit dem Katalog vom 28.10. hat kein Produkt mehr eine Leiter über acht
    // Sprossen (JetBrains AI: vier). Die kompakte Form prüft deshalb eine
    // Front aus neun echten Punkten des Universums.
    const s = summarize(V, new Set(u.map((p) => p.label)));
    const front = u.filter((p) => p.tps).slice(0, 9);
    const t = text(leadFor(V, { ...s, front }));
    expect(t).toContain("Wo Du wartest");
    // neun Sprossen: kompakt, ohne Scores (sonst läuft die Folie über)
    // Stand 21.12.2026; die Auswahl sind die ersten neun Modelle mit Tempo.
    expect(t).toContain(
      "mistral-5.0-flash 175 tok/s → ernie-5.5-flash 178 tok/s → gemini-4-hydrogen 213 tok/s → gemini-helium 244 tok/s",
    );
    expect(t).not.toContain("(≈");
    expect(t.indexOf("gemini-4-hydrogen")).toBeGreaterThan(-1);
    expect(t.indexOf("gemini-4-hydrogen")).toBeLessThan(
      t.indexOf("claude-haiku-5.5"),
    );
  });

  it("zeigt Scores bei kurzen Leitern, auch geschätzte mit ≈", () => {
    const V = VARIANTS["aa-speed"];
    const u = [...V.pts, ...V.extras];
    const s = summarize(V, new Set(presetModels("cursor", u, V.pts)));
    expect(s.front.length).toBeLessThanOrEqual(8);
    expect(text(leadFor(V, s))).toMatch(/tok\/s \(\d/);
  });

  it("nennt Sonderfälle: leer, ein Modell", () => {
    expect(text(leadFor(cost, summarize(cost, new Set())))).toContain(
      "Kein Modell ausgewählt",
    );
    expect(
      text(leadFor(cost, summarize(cost, new Set([cost.pts[0]!.label])))),
    ).toContain("keine Front");
  });

  it("die Fußzeile nennt Katalogdatum, Abdeckung und legt die Liste in den Hover", () => {
    const segs = footnoteFor(cost, jb);
    const t = text(segs);
    expect(t).toContain(
      "JetBrains AI (Katalog 28.10.2026): 25 von 42 mit Messwert",
    );
    expect(t).toContain("17 ohne Wert (Hover)");
    expect(t).toContain(
      "Achsen und Quadranten-Linien (Median) folgen der Auswahl",
    );
    expect(t).not.toContain("Quadranten redaktionell");
    const liste = segs.find((s) => s.title)?.title ?? "";
    expect(liste).toContain("kein Kostenwert bei AA: ");
    expect(liste).toContain("GPT-5.4");
  });

  it("die Fußzeile erklärt „≈“ nur, wenn ein Punkt geschätzt oder umgerechnet ist", () => {
    expect(text(footnoteFor(cost, jb))).toContain(
      "≈ = geschätzt oder aus Index v4 umgerechnet",
    );
    const gemessen = cost.pts.filter((p) => !p.est).slice(0, 3);
    const nur = summarize(cost, new Set(gemessen.map((p) => p.label)));
    expect(text(footnoteFor(cost, nur))).not.toContain("≈");
  });
});

// Die Sprechernotizen und der ⓘ-Dialog nennen Leitern und Zahlen. Sie stehen von
// Hand dort — dieser Test rechnet sie aus den Daten nach, damit ein neuer Katalog
// oder AA-Snapshot nicht still falsche Notizen hinterlässt.
describe("Notizen und Dialog gegen die Berechnung", () => {
  const dir = join(import.meta.dirname, "../..");
  const notes = readFileSync(join(dir, "../slides.md"), "utf8").replace(
    /\s+/g,
    " ",
  );
  const dialog = readFileSync(join(dir, "ModelRoutingSources.vue"), "utf8");
  const tools = ["jetbrains-ai", "junie", "cursor", "windsurf"] as const;

  for (const view of ["aa-cost", "aa-speed"] as const)
    for (const id of tools) {
      const V = VARIANTS[view];
      const u = [...V.pts, ...V.extras];
      const s = summarize(V, new Set(presetModels(id, u, V.pts)));

      it(`${view} · ${id}: die Leiter in den Notizen ist die berechnete`, () => {
        const segs = leadFor(V, s);
        const leiter = segs
          .slice(2, -1)
          .map((x) => x.t)
          .join("");
        expect(leiter.length).toBeGreaterThan(20);
        expect(notes).toContain(leiter);
      });

      it(`${view} · ${id}: „${s.coverage!.plotted} von ${s.coverage!.total}“ steht in den Notizen`, () => {
        const { plotted, total } = s.coverage!;
        expect(notes).toContain(`(${plotted} von ${total}`);
      });
    }

  it("nennt im Dialog die Zahl der geschätzten AA-Einträge ohne Kosten", () => {
    const schaetz = AA_ROWS.filter((r) => r.intelligenceIndexIsEstimated);
    expect(dialog).toContain(`(0 von ${schaetz.length})`);
  });

  it("führt Junie im Dialog mit beiden Quellen", () => {
    expect(dialog).toContain("https://junie.jetbrains.com/whats-new");
    expect(dialog).toContain("https://junie.jetbrains.com/");
  });
});
