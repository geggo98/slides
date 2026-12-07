// Datenbasis der Modell-Routing-Charts: DeepSWE-Pass@1 gegen Ø-Kosten pro
// Task. `ModelRoutingPareto.vue` zeigt den letzten Stand, `ModelRoutingHistory.vue`
// klickt durch die neun Stände von `SNAPSHOTS` und, auf der Bonusfolie, durch
// die zwei von `V1_COMPARE`.
//
// Herkunft der Zahlen
// -------------------
// Board: https://deepswe.datacurve.ai/ (v1.1, Stand 03.09.2026 laut dem
// `generated_at` der Payload). Maßgeblich ist die in die Seite eingebettete
// SSR-Payload — die Datei unter
// /artifacts/v1.1/leaderboard-live.json ist eine veraltete CDN-Kopie. Am
// 01.09.2026 nachgemessen: sie führt sol zu $8,39 (Preis vor dem 21.08.), luna
// zu $3,03 (vor dem 30.07.), gemini-3.6-flash zu $4,42 (vor der Zählfehler-
// Korrektur) und terra zu $4,95 gegen $3,96 in der SSR-Payload. Der Fehler wäre
// in jede Richtung gegangen — also curl auf die Seite und die
// `$R[n]={model:…}`-Objektliterale parsen, nicht die JSON ziehen.
//
// Die CDN-Kopie hat am 04.09.2026 DENSELBEN `generated_at` wie die SSR-Payload
// (2026-09-03T22:24:37.984682) und ist trotzdem bei 8 von 28 Modellen veraltet.
// `generated_at` taugt dort also NICHT als Frische-Signal — wer die Datei zieht,
// bekommt alte Zahlen mit frischem Datumsstempel. Das ist die gefährlichere
// Fassung der Warnung oben: die Datei sieht aktuell aus.
// (Nebenbei bestätigt dieselbe Datei die 0,42-€-Rechnung für glm-5.3-flash
// weiter unten — sie führt dessen Listenpreis statt des Aktionspreises.)
//
// Auswahlregel: je Modell die BESTE gemessene Konfiguration
// ---------------------------------------------------------
// Höchster Pass@1, bei Gleichstand die billigere Stufe. `bestByScore()` weiter
// unten rechnet es aus, `paretoData.test.ts` verriegelt es gegen die Punkte.
//
// Das Board macht es anders: es nimmt die höchste EFFORT-Stufe. Am 03.09.2026
// im Quellcode nachgesehen, `/assets/live-leaderboard-*.js`:
//
//   _t(s) = [...s].sort((a,b) => V(b.reasoning_effort) - V(a.reasoning_effort))[0]
//   V     = {none:0, minimal:1, low:2, medium:3, high:4, xhigh:5, max:6}
//
// also tatsächlich Effort-Rang, nicht Score. Diese Regel war ein Stellvertreter:
// Solange mehr Aufwand mehr Ergebnis hieß, zeigte sie jedes Modell von seiner
// besten Seite — und genau das braucht die Folie, die empfiehlt, den billigsten
// Frontpunkt zu nehmen, der die Aufgabe löst. Der Stellvertreter hält nicht
// mehr. Gegen alle acht abrufbaren Board-Zustände gerechnet, weichen die beiden
// Regeln in vier Fällen ab, und immer zugunsten der billigeren Stufe:
//
//   claude-fable-5    Board max   69,72 % 18,95 €   best xhigh  69,91 % 11,75 €
//   grok-4.6          Board xhigh 66,74 %  4,82 €   best medium 67,48 %  3,02 €
//   gemini-3.7-flash  Board high  65,27 %  1,91 €   best medium 65,49 %  1,77 €
//   gpt-6-astra       Board max   73,23 % 10,84 €   best xhigh  74,12 %  5,71 €
//
// In drei von vier Fällen ist die billigere Stufe auch die bessere. Bei astra
// kostet die höchste das Doppelte für keine einzige zusätzlich gelöste Aufgabe.
//
// Was die Umstellung NICHT ändert: die Front — in keinem der neun Stände und
// unter keinem Anbieter-Preset. Alle vier Punkte rücken nach links, keiner
// erreicht dabei eine Front. Die Front-Tests sind deshalb unverändert geblieben
// und grün; das ist die maschinelle Fassung dieser Aussage.
//
// Datiert ist die Abweichung, sie gilt nicht rückwirkend: fable-5 ab dem
// 14.06., grok-4.6 ab dem 13.08., gemini-3.7-flash ab dem 13.08. Alle Stände
// sind gegen das Archiv unter `data/deepswe/` nachgerechnet, nicht gegen die
// Erinnerung — `boardArchive.test.ts` tut es bei jedem Testlauf erneut.
//
// Wie nötig das ist, zeigt der 13.08.2026: Das Board hatte an dem Tag ZWEI
// Zustände. Der um 03:56 führt gemini-3.7-flash nur auf `high`, der um 16:11
// auch auf `medium` — und der Stand 14.08. dieses Decks gehört zum zweiten.
// Wer den erstbesten Crawl des Tages nimmt, bekommt 1,91 € statt 1,77 € und
// merkt nichts davon.
//
// Und die Default-Ausblendung ist
// dort hartcodiert:
//
//   mt = new Set(["gpt-5-6-terra","gpt-5-4","grok-4-5","kimi-k2-7-code",
//                 "claude-sonnet-4-6","gemini-3-1-pro-preview","muse-spark-1-1"])
//
// Default = alle Modelle mit best >= 5 % außer diesen sieben. Seit
// gpt-6-astra sind das 21 von 28; dieses Chart zeigt 22 (Default + terra).
//
// Stand 1 (v1.1, 15.06.) und Stand 2 (10.07.) stammen aus dem Archiv unter
// `data/deepswe/` (`aa99357b`, `2bc8cfe6`), die Stände 3–5 aus der
// Git-Historie dieses Charts (75a256c, 099c187, 94e26a2). Der v1-Stand der
// Bonusfolie kommt aus /artifacts/v1/leaderboard-live.json.
//
// Umrechnung durchgehend 1 USD = 0,876 € (Stand 21.07.2026), bewusst über alle
// Stände konstant: die Zeitreihe soll Modell- und Preisbewegungen zeigen, nicht
// Wechselkurs-Rauschen.
//
// Preissenkung gpt-5.6-sol vom 21.08.2026 — nachträglich bestätigt
// ---------------------------------------------------------------
// OpenAI senkte Input von $5 auf $4 (−20 %) und Output von $30 auf $20 (−33 %),
// befristet bis mindestens 21.11.2026. Das Board rechnete die Senkung damals
// noch nicht ein, also hier selbst:
//
//   Output-Anteil alt = 60 014 Tok × $30/Mtok = $1,800
//   Input-Anteil alt  = $8,386 − $1,800       = $6,586
//   neu = 6,586 × 0,8 + 1,800 × 20/30         = $6,469  →  5,67 €   (−22,9 %)
//
// Input, Cached-Input und Cache-Writes fallen alle um 20 %, der Long-Context-
// Zuschlag (> 272 k: 2× Input, 1,5× Output) skaliert mit beiden Raten — die
// Zerlegung ist deshalb exakt, ohne den Cache-Mix zu kennen. Gegenprobe: dieselbe
// Rechnung reproduziert für gpt-5.6-terra aus den Listenpreisen $2/$12 einen
// Uncached-Anteil von 7,5 % gegen 7,4 % bei sol. terra selbst wurde am 21.08.
// nicht gesenkt.
// Das Board hat inzwischen selbst nachgezogen und nennt $6,456 → 5,66 €. Die
// Herleitung lag also einen Cent daneben; der Wert unten ist jetzt der des
// Boards.
//
// DeepSeek-Preiserhöhung vom 16.08.2026
// -------------------------------------
// DeepSeek stellte am 16.08. um 16:00 UTC auf Peak/Off-Peak um und hob die
// Listenpreise dabei kräftig an (V4 Pro Output $0,87 → $3,96/Mtok zur Hauptzeit,
// V4 Flash $0,28 → $1,32). Datacurve rechnete am 21.08. nach — im selben
// Changelog-Eintrag wie die Sol-Senkung. Beim Übernehmen der Sol-Zahl ist das
// hier zunächst untergegangen; korrigiert am 01.09.2026:
//
//   deepseek-v4-pro    $0,24 → $1,666   →  0,21 € → 1,46 €   (×6,9)
//   deepseek-v4-flash  $0,10 → $0,464   →  0,09 € → 0,41 €   (×4,6)
//
// Beide fallen damit von der Front. WICHTIG für die Einordnung: das Board rechnet
// mit den Peak-Raten, off-peak ist die Hälfte — V4 Pro läge dann bei 0,73 €, auch
// dann noch von glm-5.3-flash dominiert.
//
// glm-5.3-flash, neu am 26.08.2026
// --------------------------------
// Erscheinungstag und Board-Aufnahme fallen zusammen. 63 % für 0,21 € — Score und
// Preis exakt der Platz, den deepseek-v4-pro fünf Tage vorher geräumt hat.
// Der Board-Preis ist ein Aktionspreis: Listenpreis $0,15/$0,50 pro Mtok, aktuell
// $0,07/$0,25 (Z.ai, 50 % befristet). Läuft die Aktion aus, verdoppelt sich der
// Punkt auf rund 0,42 € — er bliebe auf der Front, aber knapp hinter
// deepseek-v4-flash. Vor dem nächsten Vortrag nachsehen.
//
// Kosten sind `mean_cost_usd`, nicht `median_cost_usd`
// ----------------------------------------------------
// Jeder Punkt hier ist `mean_cost_usd × 0,876`. Das Board führt beide Spalten,
// und sie liegen weit auseinander — wer die falsche greift, bekommt eine Zahl,
// die plausibel aussieht und je nach Modell 10 bis 20 % danebenliegt.
//
// Gemessen am 04.09.2026 an der SSR-Payload:
//
//   gemini-3.8-flash high   mean $2,3623 → 2,07 €      median $2,1099 → 1,85 €
//   claude-opus-5    max    mean $11,838 → 10,37 €     median $10,4282 → 9,14 €
//   kimi-k2.7-code   —      mean $2,8155 → 2,47 €      median $2,1955 → 1,92 €
//
// Die ersten beiden zeigen, welche Spalte das Deck meint: 2,07 € und 10,37 €
// stehen unten so in den Punkten. Der dritte ist der Fall, an dem das schiefging.
//
// Am 04.09.2026 stand kimi-k2.7-code kurzzeitig auf 1,92 € (Commit 7abde48),
// begründet mit sechs Archivständen. Die Archivstände waren echt, die Spalte
// war falsch: 1,92 € ist kimis Median. Der ursprüngliche Wert 2,47 € war
// richtig und steht wieder da. Zwei Nebenbefunde derselben Fehlersuche kippen
// mit — beide waren als Beleg gemeint und trugen keinen:
//
//   * „Effort-Stufe `low`" — kimis Zeile trägt `reasoning_effort:null`. Das ist
//     kein Datenfehler, sondern ein Modell mit genau EINER Konfiguration
//     (`config:"mini_swe_agent_kimi_k2_7_code_default"`). Von 70 Zeilen ist es
//     die einzige ohne Stufe.
//   * „Die CDN-Kopie ist die Fehlerquelle" — sie führt für kimi $2,8155, also
//     denselben Wert wie die SSR-Payload. Für kimi ist sie unauffällig; die
//     Warnung oben gilt weiter für die acht Modelle, bei denen sie es nicht ist.
//
// Und die Gegenprobe von damals — „die übrigen 25 Modelle stimmen auf den Cent"
// — war in Wahrheit das Gegenteil eines Belegs: Die 25 stimmten, WEIL sie aus
// `mean` kommen. Genau das hätte den einen Ausreißer erklären müssen, statt ihn
// zu bestätigen.
//
// Folge für die Historie: kimi-k2.7-code liegt bei 2,47 € in den Ständen 22.07.
// und 25.07. NICHT auf der Front — dort ist muse-spark-1.1 mit 2,07 € billiger.
// In den Ständen v1.1 und 10.07. bleibt es der billigste Punkt, nur eben teurer.

/** Herkunft eines Punkts, wenn ihn eine Preisanpassung verschoben hat. */
export interface Origin {
  x: number; // €/Task vorher
  y?: number; // Pass@1 vorher — weglassen heißt „unverändert" (Normalfall)
  eur: string;
  why: string;
  /** Tooltip-Präfix statt „vorher" — für Ringe, die einen künftigen Stand zeigen. */
  pre?: string;
}

export interface Pt {
  x: number; // €/Task
  y: number; // Pass@1 in Prozent, gerundet wie das Board
  label: string;
  eur: string; // deutsches Zahlenformat für Tooltip und Fadenkreuz-Badge
  ci?: number; // halbes 95-%-Konfidenzintervall in Prozentpunkten
  /**
   * Story-Punkt: wird immer beschriftet, notfalls mit Führungslinie — wie die
   * Front und alles Gewanderte. Alle anderen Punkte bekommen nur dann einen
   * Namen, wenn direkt am Marker Platz ist; den Rest holt „alle Namen“ nach.
   * Wo ein Label steht, entscheidet `labelLayout.ts`, nicht diese Datei.
   */
  story?: boolean;
  old?: Origin;
  sub?: number; // €/Task unter dem Wochenkontingent, +50 % (bis 13.09., nur Stand 7)
  sub25?: number; // dasselbe mit den dauerhaften +25 % ab 14.09.
  /** Median-Output-Tokens/s (nur AA-Varianten) — Tooltip und Größen-Halo. */
  tps?: number;
  /** Der Index dieses Punkts ist von AA geschätzt, nicht gemessen (nur Extras). */
  est?: true;
  /** Index und Kosten aus AA-Index v4 umgerechnet (`migrateV4`, nur AA). */
  mig?: true;
  /** … und schon der v4-Index war von AA geschätzt, nicht gemessen. */
  v4est?: true;
}

export interface Snapshot {
  id: string;
  /** Kurzform für die Timeline-Station. */
  date: string;
  /** Überschrift des Erklärtexts. */
  title: string;
  /** Was sich an dieser Station geändert hat. */
  note: string;
  /**
   * Modelle des Vorstands, die in diesem Stand keinen Wert haben. Das Chart
   * zeichnet sie als Kreuze an ihrer alten Lage: nicht dominiert, sondern
   * nicht gemessen. Nur die Bonusfolie v1 gegen v1.1 braucht das.
   */
  gone?: Pt[];
  /** Warnhinweis im Chart (⚠️ oben links) samt Tooltip-Text. */
  warn?: string;
  /** Lupe als eigener Klickschritt nach dieser Station, siehe `Lens`. */
  lens?: Lens;
  /**
   * Schlusstext für den Detailschritt nach dieser Station, siehe `Closing`.
   * Nur der letzte Stand der Historie trägt einen.
   */
  closing?: Closing;
  pts: Pt[];
}

/**
 * Schlusstext: Der letzte Klickschritt der Historie (alle Namen + Fadenkreuz)
 * zeigt denselben Stand wie die Hauptfolie davor. Statt die Stationsnotiz zu
 * wiederholen, schließt er die Klammer dorthin: dieselbe Leiter, dieselbe
 * Regel — und die eine Lehre der zwei Monate, dass Namen verfallen, die Regel
 * nicht.
 */
export interface Closing {
  title: string;
  note: string;
}

/**
 * Lupe: ein Klickschritt, der einen Ausschnitt vergrößert und für EIN Modell
 * alle gemessenen Effort-Stufen zeigt. Zweck ist nicht die Entzerrung der
 * Punkte, sondern die Warnung vor einer teuren Fehlkonfiguration: „höherer
 * Effort ist besser" kann auch heißen „nur teurer, und das deutlich".
 */
export interface Lens {
  title: string;
  note: string;
  /** Ausschnitt in Datenkoordinaten, [von, bis] je Achse. */
  region: { x: [number, number]; y: [number, number] };
  /** Das Modell, dessen Stufen die Lupe zeigt. */
  focus: string;
  /** Alle gemessenen Stufen des Modells, aus `EFFORTS` abgeleitet. */
  ladder: readonly Cfg[];
}

export const fmt = (v: number) => v.toFixed(2).replace(".", ",");

/**
 * Kosten in €: ab 0,10 € zwei Nachkommastellen wie `fmt`, darunter zwei geltende
 * Ziffern — ältere Modelle kosten teils Bruchteile eines Cents (`0,0045`), und
 * „0,00 €“ wäre ein falscher Wert.
 */
export const fmtEur = (v: number) =>
  v >= 0.095 ? fmt(v) : String(Number(v.toPrecision(2))).replace(".", ",");

/**
 * Kompakter Konstruktor — `eur` kann so nicht von `x` abweichen. Exportiert,
 * damit `aaData.ts` und `aaExtras.ts` dieselbe Garantie bekommen.
 */
export function P(
  label: string,
  x: number,
  y: number,
  extra: {
    ci?: number;
    story?: boolean;
    old?: Omit<Origin, "eur">;
    sub?: number;
    sub25?: number;
    tps?: number;
    est?: true;
    mig?: true;
    v4est?: true;
  } = {},
): Pt {
  return {
    label,
    x,
    y,
    eur: fmtEur(x),
    ci: extra.ci,
    story: extra.story,
    sub: extra.sub,
    sub25: extra.sub25,
    tps: extra.tps,
    est: extra.est,
    mig: extra.mig,
    v4est: extra.v4est,
    old: extra.old ? { ...extra.old, eur: fmt(extra.old.x) } : undefined,
  };
}

// ---------------------------------------------------------------------------
// DeepSWE v1, Board-Stand 11.06.2026 (21 Modelle: 20 aus der SSR-Payload plus
// glm-5.2 aus dem JSON-Artefakt) — nur auf der Bonusfolie
// ---------------------------------------------------------------------------
// Andere Messung als alles Folgende, deshalb nicht in `SNAPSHOTS`: In v1 liefen
// die Tests im Container des Agenten, das Repo stand im Detached-HEAD-Modus,
// einige Tasks hatten instabile Tests und veraltete Abhängigkeiten. Datacurve
// nennt als Sorge, ein Agent könne eine ähnliche, upstream gemergte Lösung per
// `git log` finden (Blog „DeepSWE v1.1", 14.06.2026). v1.1 bewertet nur noch
// den committeten Patch in einem eigenen Container und zeigt keine späteren
// Commits mehr. Datacurve verglich die Upstream-Repos der Tasks (Stand
// 05.06.2026), fand keine ähnliche Implementierung und schreibt: „results
// from v1.0 remain free of this form of cheating“ — der Pfad war ein Risiko,
// kein beobachteter Fall.
//
// Wie groß der Effekt ist, sagt Datacurve selbst: „Scores stay close: the
// ordering at the top is unchanged, and most configurations land within a few
// points of their v1 result." Neun Konfigurationen liefen unter beiden
// Methoden, −3,8 bis +6,0 Punkte. Die sechs Modelle, die auch in `S_V11`
// stehen, tragen auf der Bonusfolie ihren v1-Wert als Geisterring.
//
// NICHT hierher gehört die Zahl „18 % der Opus-4.7-Treffer per git log --all":
// Sie stammt aus Datacurves SWE-Bench-Pro-Audit im Launch-Post „Introducing
// DeepSWE“ (26.05.2026, nicht im v1.1-Post), nicht aus DeepSWE v1. Bis
// 05.09.2026 stand sie trotzdem in der Stationsnotiz.
const S_V1: Pt[] = [
  P("minimax-m2.7", 0.62, 0),
  P("claude-haiku-4.5", 0.73, 0),
  P("gemini-3-flash", 1.34, 5),
  P("gemini-3.1-pro", 1.61, 10),
  P("mimo-v2.5-pro", 1.74, 19),
  P("qwen3.7-max", 1.86, 18),
  P("gpt-5.4-mini", 1.83, 24),
  P("kimi-k2.6", 2.77, 24),
  P("glm-5.2", 3.46, 42),
  P("deepseek-v4-pro", 3.7, 8),
  P("qwen3.6-plus", 3.73, 3),
  P("gpt-5.4", 3.83, 56),
  P("claude-opus-4.6", 4.73, 28),
  P("claude-sonnet-4.6", 4.83, 32),
  P("minimax-m3", 4.88, 20),
  P("grok-build-0.1", 5.78, 13),
  P("gpt-5.5", 5.79, 70),
  P("gemini-3.5-flash", 6.5, 28),
  P("glm-5.1", 6.54, 18),
  // Opus 4.8 ist „Anthropics bestes Modell" der Stationsnotiz.
  P("claude-opus-4.8", 11.02, 58, { story: true }),
  P("claude-opus-4.7", 15.93, 54),
];

// ---------------------------------------------------------------------------
// Stand 1 — DeepSWE v1.1, Start am 15.06.2026 (8 Modelle), Archiv aa99357b
// ---------------------------------------------------------------------------
// Changelog 15.06.: „DeepSWE v1.1 released: 113 tasks with isolated
// verification and structured test reports." Die acht Modelle sind die
// „Initial leaderboard"-Liste dieses Eintrags, die Werte stammen aus dem
// archivierten Board-Zustand vom 14.06. 23:05 UTC. Von den 21 v1-Modellen
// laufen sechs weiter, 13 werden nie wieder gemessen, glm-5.2 (21.06.) und
// deepseek-v4-pro (12.08.) kommen später neu gemessen zurück.
const S_V11: Pt[] = [
  P("kimi-k2.7-code", 2.47, 31),
  P("claude-sonnet-4.6", 4.84, 30),
  P("gpt-5.4", 4.95, 52),
  P("gpt-5.5", 6.33, 67),
  P("gemini-3.5-flash", 6.43, 37),
  P("gemini-3.1-pro", 8.31, 12),
  P("claude-opus-4.8", 11.58, 59, { story: true }),
  P("claude-fable-5", 11.75, 70),
];

// ---------------------------------------------------------------------------
// Stand 3 — 22.07.2026 (16 Modelle), Git 75a256c
// ---------------------------------------------------------------------------
// Seit dem 10.07. dazugekommen: muse-spark-1.1 (14.07.), grok-4.5 (16.07.) und
// kimi-k3 (18.07.), alle drei auf der Front. kimi-k2.7-code fällt herunter.
const S_0722: Pt[] = [
  P("muse-spark-1.1", 2.07, 53),
  P("grok-4.5", 2.12, 54),
  P("kimi-k2.7-code", 2.47, 31),
  P("gpt-5.6-luna", 2.65, 67),
  P("glm-5.2", 3.43, 44),
  P("kimi-k3", 4.08, 69),
  P("gpt-5.6-terra", 4.33, 70),
  P("claude-sonnet-4.6", 4.84, 30),
  P("gpt-5.4", 4.95, 52),
  P("gpt-5.5", 6.33, 67),
  P("gemini-3.5-flash", 6.43, 37),
  P("gpt-5.6-sol", 7.35, 73),
  P("gemini-3.1-pro", 8.31, 12),
  P("claude-opus-4.8", 11.58, 59),
  P("claude-fable-5", 11.75, 70),
  P("claude-sonnet-5", 23.13, 54),
];

// ---------------------------------------------------------------------------
// Stand 2 — 10.07.2026 (13 Modelle), Archiv 2bc8cfe6
// ---------------------------------------------------------------------------
// Die gpt-5.6-Familie (luna, terra, sol) kommt an einem Tag und nimmt die
// Front. Dazu seit v1.1: glm-5.2 (21.06.) und claude-sonnet-5 (02.07.). Die
// Werte sind Punkt für Punkt die des 22.07., das Board hat dazwischen nichts
// nachgerechnet. Deshalb abgeleitet statt abgeschrieben, und deshalb NACH
// `S_0722` definiert, obwohl es in `SNAPSHOTS` davor steht.
// fable-5 ist hier Story-Punkt: gleicher Score wie terra, fast dreimal so teuer.
const S_0710: Pt[] = S_0722.filter(
  (p) => !["muse-spark-1.1", "grok-4.5", "kimi-k3"].includes(p.label),
).map((p) => (p.label === "claude-fable-5" ? { ...p, story: true } : p));

// ---------------------------------------------------------------------------
// Stand 4 — 25.07.2026 (18 Modelle), Git 099c187
// ---------------------------------------------------------------------------
// Claude Opus 5 (25.07.) und Gemini 3.6 Flash (22.07.) neu.
const S_0725: Pt[] = [
  P("muse-spark-1.1", 2.07, 53),
  P("grok-4.5", 2.12, 54),
  P("kimi-k2.7-code", 2.47, 31),
  P("gpt-5.6-luna", 2.65, 67),
  P("gemini-3.6-flash", 3.09, 49),
  P("glm-5.2", 3.43, 44),
  P("kimi-k3", 4.08, 69),
  P("gpt-5.6-terra", 4.33, 70),
  P("claude-sonnet-4.6", 4.84, 30),
  P("gpt-5.4", 4.95, 52),
  P("gpt-5.5", 6.33, 67),
  P("gemini-3.5-flash", 6.43, 37),
  P("gpt-5.6-sol", 7.35, 73),
  P("gemini-3.1-pro", 8.31, 12),
  P("claude-opus-5", 10.37, 74),
  P("claude-opus-4.8", 11.58, 59),
  P("claude-fable-5", 11.75, 70),
  P("claude-sonnet-5", 23.13, 54),
];

// ---------------------------------------------------------------------------
// Stand 5 — 30.07.2026 (18 Modelle), Git 94e26a2
// ---------------------------------------------------------------------------
// Kein neues Modell, nur Preise: OpenAI senkt luna um 80 % und terra um 20 %.
// Beide wandern waagerecht nach links und verdrängen dabei muse-spark-1.1,
// grok-4.5 und kimi-k3 von der Front.
const S_0730: Pt[] = [
  P("gpt-5.6-luna", 0.53, 67, {
    old: { x: 2.65, why: "OpenAI-Preissenkung 30.07.: −80 %" },
  }),
  P("muse-spark-1.1", 2.07, 53),
  P("grok-4.5", 2.12, 54),
  P("kimi-k2.7-code", 2.47, 31),
  P("gemini-3.6-flash", 3.09, 49),
  P("glm-5.2", 3.43, 44),
  P("gpt-5.6-terra", 3.47, 70, {
    old: { x: 4.33, why: "OpenAI-Preissenkung 30.07.: −20 %" },
  }),
  // Der prominenteste der drei verdrängten Punkte — die Station erzählt genau das.
  P("kimi-k3", 4.08, 69, { story: true }),
  P("claude-sonnet-4.6", 4.84, 30),
  P("gpt-5.4", 4.95, 52),
  P("gpt-5.5", 6.33, 67),
  P("gemini-3.5-flash", 6.43, 37),
  P("gpt-5.6-sol", 7.35, 73),
  P("gemini-3.1-pro", 8.31, 12),
  P("claude-opus-5", 10.37, 74),
  P("claude-opus-4.8", 11.58, 59),
  P("claude-fable-5", 11.75, 70),
  P("claude-sonnet-5", 23.13, 54),
];

// ---------------------------------------------------------------------------
// Stand 6 — 14.08.2026 (24 Modelle)
// ---------------------------------------------------------------------------
// Zwei Wochen Neuzugänge (qwen3.8-max 04.08., deepseek-v4-flash 06.08.,
// muse-spark-1.2 07.08., deepseek-v4-pro + grok-4.6 12.08., gemini-3.7-flash
// 13.08.) plus zwei Abrechnungskorrekturen am 13./14.08.: LiteLLM hatte
// Gemini-Tokens doppelt gezählt, DeepSeek V4 Pro war doppelt rabattiert
// abgerechnet. Die drei Gemini-Modelle wurden dabei neu gefahren, ihre Scores
// verschieben sich deshalb um bis zu zwei Punkte mit.
// Archiviert als `3d468f23` (13.08. 16:11 UTC, der zweite Zustand des Tages).
const S_0814: Pt[] = [
  P("deepseek-v4-flash", 0.09, 53),
  P("deepseek-v4-pro", 0.21, 63),
  P("gpt-5.6-luna", 0.53, 67),
  P("gemini-3.1-pro", 1.88, 12, {
    old: { x: 8.3, why: "Token-Zählfehler korrigiert, Re-Run 13.08." },
  }),
  P("gemini-3.7-flash", 1.77, 65),
  P("gemini-3.6-flash", 1.94, 47, {
    old: { x: 3.09, y: 49, why: "Token-Zählfehler korrigiert, Re-Run 13.08." },
  }),
  P("muse-spark-1.1", 2.07, 53),
  P("grok-4.5", 2.12, 54),
  P("kimi-k2.7-code", 2.47, 31),
  P("gemini-3.5-flash", 3.02, 36, {
    old: { x: 6.43, y: 37, why: "Token-Zählfehler korrigiert, Re-Run 13.08." },
  }),
  P("muse-spark-1.2", 3.24, 55),
  P("qwen3.8-max", 3.27, 57),
  P("glm-5.2", 3.43, 44),
  P("gpt-5.6-terra", 3.47, 70),
  P("kimi-k3", 4.08, 69),
  P("grok-4.6", 3.02, 67),
  P("claude-sonnet-4.6", 4.84, 30),
  P("gpt-5.4", 4.95, 52),
  P("gpt-5.5", 6.33, 67),
  P("gpt-5.6-sol", 7.35, 73),
  P("claude-opus-5", 10.37, 74),
  P("claude-opus-4.8", 11.58, 59),
  P("claude-fable-5", 11.75, 70),
  P("claude-sonnet-5", 23.13, 54),
];

// ---------------------------------------------------------------------------
// Stand 7 — 26.08.2026 (Board-Default + gpt-5.6-terra, 20 Modelle)
// ---------------------------------------------------------------------------
// Board-Stand 26.08. Das Board blendet per Default sieben von 26 Modellen aus;
// gpt-5.6-terra ist hier wieder eingeblendet, weil es bestellbar ist und auf der
// Front liegt. Die übrigen sechs (grok-4.5, muse-spark-1.1, gpt-5.4, kimi-k2.7-code,
// claude-sonnet-4.6, gemini-3.1-pro) bleiben nur auf der Historien-Folie
// stehen — dort geht es um Bewegung, hier um den aktuellen Stand.
//
// Drei Bewegungen gegenüber dem 14.08., alle vom Board übernommen: die beiden
// DeepSeek-Punkte sind durch die Preiserhöhung vom 16.08. nach rechts gewandert
// und von der Front gefallen, glm-5.3-flash ist am 26.08. neu dazugekommen —
// auf 0,21 € und 63 %, also Pixel für Pixel dem Platz, den deepseek-v4-pro
// geräumt hat —, und sol ist um 23 % billiger geworden (Ring unten). Von den
// beiden DeepSeek-Punkten trägt nur deepseek-v4-flash einen `old`-Geisterring
// (9 → 41 Cent): Ohne ihn fiel das Modell beim Durchklicken überraschend von
// der Front, gesehen am 05.09.2026. deepseek-v4-pro bewusst OHNE Ring: der läge exakt
// unter dem neuen glm-5.3-flash-Marker, und der Pfeil sähe dann so aus, als
// sei glm-5.3-flash teurer geworden. Seine Wanderung steht im Stationstext und
// im ⓘ-Dialog, nicht im Chart.
//
// `sub`/`sub25` = Kosten unter dem Claude-Code-Wochenkontingent. Modell:
// Abo-Preis fix, Wochenlimit bindend ⇒ €/Task ∝ 1/Kontingent. Basis = 100 %.
// Bis 13.09.2026 läuft die +50-%-Aktion (`sub`, ×2/3), ab 14.09. ersetzt
// Anthropic sie durch dauerhafte +25 % (`sub25`, ×0,8). Kein API-Preis, deshalb
// per Toggle abschaltbar.
//
// `story: true` an Opus 5, Fable 5, Sonnet 5 und sol: Die vier tragen die
// Erzählung der Folie (Opus 5 als Vergleichspreis der Leiter, sol als
// Fehlerbalken-Zwilling, Fable und Sonnet als „Leistung um jeden Preis“) und
// werden deshalb immer beschriftet.
const S_0826: Pt[] = [
  P("glm-5.3-flash", 0.21, 63, { ci: 4.4 }),
  P("deepseek-v4-flash", 0.41, 53, {
    ci: 3.6,
    old: {
      x: 0.09,
      why: "DeepSeek-Preiserhöhung 16.08. (Peak/Off-Peak), vom Board am 21.08. nachgerechnet",
    },
  }),
  P("gpt-5.6-luna", 0.53, 67, { ci: 4.0 }),
  P("deepseek-v4-pro", 1.46, 63, { ci: 6.3 }),
  P("gemini-3.7-flash", 1.77, 65, { ci: 1.8 }),
  P("gemini-3.6-flash", 1.94, 47, { ci: 3.7 }),
  P("gemini-3.5-flash", 3.02, 36, { ci: 4.0 }),
  P("muse-spark-1.2", 3.24, 55, { ci: 2.1 }),
  P("qwen3.8-max", 3.27, 57, { ci: 2.7 }),
  P("glm-5.2", 3.43, 44, { ci: 1.7 }),
  P("gpt-5.6-terra", 3.47, 70, { ci: 2.6 }),
  P("glm-5.3", 3.5, 69, { ci: 3.0 }),
  P("kimi-k3", 4.08, 69, { ci: 4.5 }),
  P("grok-4.6", 3.02, 67, { ci: 2.2 }),
  P("gpt-5.6-sol", 5.66, 73, {
    ci: 2.8,
    story: true,
    old: { x: 7.35, why: "OpenAI-Preissenkung 21.08.: −20 % / −33 %" },
  }),
  P("gpt-5.5", 6.33, 67, { ci: 6.5 }),
  P("claude-opus-5", 10.37, 74, {
    ci: 3.9,
    story: true,
    sub: 6.91,
    sub25: 8.3,
  }),
  P("claude-opus-4.8", 11.58, 59, { ci: 1.8, sub: 7.72, sub25: 9.26 }),
  P("claude-fable-5", 11.75, 70, {
    ci: 4.0,
    story: true,
    sub: 7.83,
    sub25: 9.4,
  }),
  P("claude-sonnet-5", 23.13, 54, {
    ci: 4.2,
    story: true,
    sub: 15.42,
    sub25: 18.5,
  }),
];

// Stand 7 der Historie: dieselben Messwerte, plus die sechs vom Board
// ausgeblendeten Modelle — auf der Historien-Folie soll kein einmal gemessenes
// Modell verschwinden, sonst liest sich die Ausblendung wie ein Rückzug.
// glm-5.3 ist dort Story-Punkt: die Station erzählt den Zwilling terra/glm-5.3.
const S_0826_HIST: Pt[] = [
  ...S_0826.map((p) => (p.label === "glm-5.3" ? { ...p, story: true } : p)),
  P("gemini-3.1-pro", 1.88, 12),
  P("muse-spark-1.1", 2.07, 53),
  P("grok-4.5", 2.12, 54),
  P("kimi-k2.7-code", 2.47, 31),
  P("claude-sonnet-4.6", 4.84, 30),
  P("gpt-5.4", 4.95, 52),
].sort((a, b) => a.x - b.x);

// ---------------------------------------------------------------------------
// Stand 8 — 02.09.2026 (Board-Default + gpt-5.6-terra, 21 Modelle)
// ---------------------------------------------------------------------------
// Eine einzige Zeile hat sich im Board geändert: Changelog „Sep 1, 2026 — Added
// Gemini 3.8 Flash results." Das Artefakt trägt `generated_at`
// 2026-09-02T15:18:19Z — deshalb sah die Messung vom 01.09. es noch nicht. Alle
// 26 bisherigen Modelle sind auf den Cent unverändert; Stand 8 wird deshalb aus
// Stand 7 abgeleitet statt abgeschrieben. Was gleich bleibt, kann so nicht
// versehentlich abweichen.
//
// Der Neuzugang ist der höchste Punkt des ganzen Boards — roh, nicht nur
// gerundet (73,83 % gegen 73,65 % bei Opus 5) — und hat mit ±1,4 den engsten
// Fehlerbalken im Feld. Für 2,07 € statt 10,37 €. Damit fallen terra, sol und
// Opus 5 von der Front; übrig bleiben drei Punkte statt fünf. Opus 5 fällt auch
// mit eingeschaltetem Kontingent-Overlay (6,91 € bzw. 8,30 € bei gleichem
// Score) — der Toggle rechnet die Front mit.
//
// WICHTIG für die Einordnung: Nach dem eigenen Kriterium („weniger als 5 Punkte
// Abstand = gleichauf") sind gemini-3.8-flash, Opus 5 und sol auf dem Score
// gleichauf. Der Unterschied ist der Preis, nicht die Qualität.
//
// Geisterring statt Sol-Pfeil
// ---------------------------
// Der Board-Preis ist ein Einführungspreis: Google nimmt bis 31.12.2026
// $0,75/$3,75/$0,075 pro Mtok (Input/Output/Cache) und ab 01.01.2027 exakt das
// Doppelte. Alle drei Raten verdoppeln sich, also verdoppelt sich der Punkt:
// 2,3623 × 2 × 0,876 = 4,14 €. Gegenprobe, dass das Board wirklich auf den
// Aktionsraten rechnet:
//
//   0,278 M Input (unc.) × $0,75  = $0,209
//  21,456 M Cache        × $0,075 = $1,609
//   0,143 M Output       × $3,75  = $0,537
//                          Summe  = $2,355   gegen $2,362 gemeldet
//
// Zum Listenpreis bliebe der Punkt auf der Front — dann hinter terra, das
// zurückkäme. Deshalb der Ring: er zeigt, dass der Befund die Verdopplung
// überlebt.
//
// Sol und deepseek-v4-flash verlieren hier ihr `old`. Beide Wanderungen sind
// die Pointe von Stand 7 und stehen dort weiter; auf der aktuellen Folie lägen
// Sols Pfeil und der von gemini-3.8-flash auf derselben Höhe (py(74) = 29,7
// gegen py(73) = 32,9, also 3 px auseinander) und zeigten beide nach links —
// zwei gestrichelte Waagerechte, die wie eine aussehen. So bedeutet der eine
// verbliebene Ring eindeutig einen KÜNFTIGEN Stand, nicht eine vergangene
// Wanderung.
const PAST_GHOSTS = new Set(["gpt-5.6-sol", "deepseek-v4-flash"]);
const withoutPastGhosts = (p: Pt): Pt =>
  PAST_GHOSTS.has(p.label) ? { ...p, old: undefined } : p;

const S_0902: Pt[] = [
  ...S_0826.map(withoutPastGhosts),
  P("gemini-3.8-flash", 2.07, 74, {
    ci: 1.4,
    old: {
      x: 4.14,
      pre: "ab 01.01.",
      why: "Einführungspreis endet am 31.12.2026 — Listenpreis ist das Doppelte",
    },
  }),
].sort((a, b) => a.x - b.x);

// Historien-Variante OHNE den Zukunfts-Ring. Die Historie zeigt, was war — ein
// Ring, der auf 2027 zeigt, läse sich dort als vergangene Wanderung. Gleiche
// Entscheidung wie bei glm-5.3-flash in Stand 7.
const S_0902_HIST: Pt[] = [
  ...S_0826_HIST.map(withoutPastGhosts),
  P("gemini-3.8-flash", 2.07, 74, { ci: 1.4 }),
].sort((a, b) => a.x - b.x);

// ---------------------------------------------------------------------------
// Stand 9 — 03.09.2026 (Board-Default + gpt-5.6-terra, 22 Modelle)
// ---------------------------------------------------------------------------
// Board-Payload `generated_at` 2026-09-03T22:24:37.984682. Der Stand ist gegen
// den archivierten Board-Zustand vom 02.09. (Stand 8, `generated_at`
// 2026-09-02T15:18:19Z) gediffed, nicht abgeschrieben. Ergebnis des Diffs:
//
//   nur heute:     gpt-6-astra, fünf Effort-Zeilen
//   verschwunden:  —
//   geändert:      —
//
// Kein Score, kein Preis, keine Zeile sonst. Deshalb ist Stand 9 wieder aus
// Stand 8 abgeleitet: was gleich bleibt, kann so nicht versehentlich abweichen.
//
// DIE FRONT BLEIBT: glm-5.3-flash, luna, gemini-3.8-flash. Der Neuzugang ist
// dominiert — und das ist die Pointe der Station, nicht ihr Nebensatz.
//
// gpt-6-astra: der teuerste Punkt der Folie, und trotzdem dominiert
// -----------------------------------------------------------------
// Dieses Chart zeigt je Modell die BESTE gemessene Konfiguration (siehe Kopf
// dieser Datei), das Board die höchste Effort-Stufe. Bei astra fallen die
// beiden zum ersten Mal weit auseinander:
//
//   low     67,04 %  303/452  ±1,30   1,92 €
//   medium  72,79 %  329/452  ±2,59   3,84 €
//   high    73,23 %  331/452  ±3,42   5,01 €
//   xhigh   74,12 %  335/452  ±2,87   5,71 €   ← hier geplottet, bester Score
//   max     73,23 %  331/452  ±0,83  10,84 €   ← das Board zeigt DIESE Zeile
//
// `xhigh` ist besser UND billiger als `max`, und `high` löst dieselben 331
// Aufgaben wie `max` für die Hälfte. Die höchste Stufe ist hier also die
// schlechteste Wahl in beiden Achsen — genau der Fall, an dem die alte Regel
// zerbrochen ist.
//
// Und die Pointe der Station: Auch mit seiner besten Konfiguration erreicht
// astra die Front NICHT. 74,12 % ist der höchste Rohwert des ganzen Boards,
// aber gemini-3.8-flash steht bei 73,83 % — auf ganze Prozent gerundet, wie
// dieses Chart es tut, sind das beide 74 %, und gemini kostet 2,07 € statt
// 5,71 €. Die 0,29 Punkte Unterschied liegen tief in den Konfidenzintervallen
// (±2,87 gegen ±1,42). Wer der Empfehlung dieser Folie folgt — den billigsten
// Frontpunkt nehmen, der die Aufgabe löst —, landet nicht bei astra.
//
// Preisvorbehalt: astra ist das EINZIGE Modell des Boards mit einem
// `cost_basis`-Feld, und dort steht „Expected launch pricing at all context
// lengths: $12/M uncached input, $15/M cache writes, $1.20/M cache reads,
// $50/M output, $2/M compute units." Das sind angekündigte, nicht abgerechnete
// Preise — die Position „compute units" gibt es bei keinem anderen Modell.
// Deshalb KEIN Geisterring: ein Ring behauptet einen zweiten, bekannten Preis.
// Hier ist der eine bekannte Preis selbst vorläufig, und das gehört in den
// Text, nicht in die Geometrie.
//
// astra (5,71 €/74 %) liegt fast auf gpt-5.6-sol (5,66 €/73 %): auf der
// log-Achse 1 px daneben, 3 px darüber. Seit dem 05.09.2026 rückt
// `dodgeMarkers` (paretoChrome.ts) die beiden waagerecht auseinander — sol
// nach links, astra nach rechts, je rund 6 px — damit beide Marker und beide
// Klickziele sichtbar sind. Der Wächter hält astra dabei auf 74 %: über
// gemini-3.8-flash darf es nicht rutschen.
//
// Auf DIESER Folie ist astra kein Story-Punkt. Der Platzierer findet für sein
// Label dort keinen freien Platz — zwischen dem Zwilling sol, gpt-5.5, kimi-k3,
// dem Geisterring von gemini-3.8-flash und dem Klickziel von Opus 5 fehlen in
// jeder Richtung 1–15 px, nachgerechnet am 04.09.2026. Der Name kommt per
// Hover, Pin und „alle Namen“; die Pointe steht im Folientext, im ⓘ und im
// Vorlesetext. In der Historie (Station 9) IST astra der Story-Punkt und wird
// beschriftet — dort ist mehr Platz, weil das Chart keine Quadranten-
// Überschriften trägt und kein Kontingent-Overlay kennt.
const S_0903: Pt[] = [...S_0902, P("gpt-6-astra", 5.71, 74, { ci: 0.83 })].sort(
  (a, b) => a.x - b.x,
);

const S_0903_HIST: Pt[] = [
  ...S_0902_HIST,
  P("gpt-6-astra", 5.71, 74, { ci: 0.83, story: true }),
].sort((a, b) => a.x - b.x);

export const SNAPSHOTS: Snapshot[] = [
  {
    id: "v11",
    date: "15.06.",
    title: "Start: v1.1 mit acht Modellen",
    note: "Datacurve misst seit dem 15.06. neu: eigener Container für die Tests, keine späteren Commits im Repo, instabile Tests raus. Acht Modelle auf denselben 113 Tasks, 13 ältere v1-Modelle nicht neu gefahren. Deshalb beginnt die Serie hier, den Vergleich zeigt die Bonusfolie. claude-fable-5 führt mit 70 % für 11,75 €, kimi-k2.7-code ist mit 2,47 € der billigste Punkt.",
    pts: S_V11,
  },
  {
    id: "0710",
    date: "10.07.",
    title: "Die gpt-5.6-Familie nimmt die Front",
    note: "OpenAI bringt luna, terra und sol an einem Tag: 67 % für 2,65 €, 70 % für 4,33 €, 73 % für 7,35 €. claude-fable-5 hat denselben Score wie terra und kostet fast das Dreifache, es ist damit dominiert. Anthropic ist auf der Front nicht mehr vertreten. Nur kimi-k2.7-code bleibt als billigster Punkt.",
    pts: S_0710,
  },
  {
    id: "0722",
    date: "22.07.",
    title: "Das billige Ende füllt sich",
    note: "muse-spark-1.1 (53 % für 2,07 €), grok-4.5 (54 % für 2,12 €) und kimi-k3 (69 % für 4,08 €) kommen dazu und besetzen drei neue Frontpunkte. kimi-k2.7-code fällt von der Front. Die gpt-5.6-Familie bleibt.",
    pts: S_0722,
  },
  {
    id: "0725",
    date: "25.07.",
    title: "Opus 5 steigt ein",
    note: "74 % für 10,37 €: Ein Claude-Modell ist zurück auf der Front, nachdem terra am 10.07. claude-fable-5 verdrängt hatte. Der Vorsprung auf sol beträgt einen Punkt bei ±3 bis ±4 Punkten Konfidenzintervall.",
    pts: S_0725,
  },
  {
    id: "0730",
    date: "30.07.",
    title: "Preise, keine Releases",
    note: "OpenAI senkt luna um 80 % und terra um 20 %. Beide wandern waagerecht nach links und verdrängen muse-spark-1.1, grok-4.5 und kimi-k3 von der Front — ohne dass sich ein einziger Score geändert hat.",
    pts: S_0730,
  },
  {
    id: "0814",
    date: "14.08.",
    title: "Sechs Neuzugänge, zwei Korrekturen",
    note: "In zwei Wochen kommen sechs Modelle dazu, darunter zwei von DeepSeek für 9 und 21 Cent — die Front bekommt ein billiges Ende. Parallel korrigiert Datacurve zwei Abrechnungsfehler im DeepSWE-Benchmark: Gemini-Tokens doppelt gezählt, DeepSeek V4 Pro doppelt rabattiert. Die drei Gemini-Punkte wandern dadurch nach links, ohne die Front zu berühren — geändert hatte sich nicht das Modell, sondern die Rechnung des Benchmarks.",
    pts: S_0814,
  },
  {
    id: "0826",
    date: "26.08.",
    title: "Der billige Boden wechselt den Besitzer",
    note: "Am billigen Ende passieren zwei Dinge, die einander fast aufheben. DeepSeek stellt am 16.08. auf Peak/Off-Peak um und hebt die Preise an. Das Board rechnet am 21.08. nach: Beide DeepSeek-Punkte wandern von 9 und 21 Cent auf 41 Cent und 1,46 € und fallen von der Front, ohne dass sich ein Score geändert hätte. Fünf Tage später kommt glm-5.3-flash und landet auf 63 % für 21 Cent: exakt der Platz, den deepseek-v4-pro geräumt hat. Dazu wird sol um 23 % billiger und rückt von Opus 5 weg. Für dessen einen Punkt Vorsprung zahlst Du jetzt rund 80 % Aufpreis statt rund 40 %. Fünf Punkte auf der Front, von 21 Cent bis 10,37 €.",
    pts: S_0826_HIST,
  },
  {
    id: "0902",
    date: "02.09.",
    title: "Die halbe Front verschwindet",
    note: "Ein einziger Neuzugang räumt drei der fünf Frontpunkte ab. gemini-3.8-flash kommt am 01.09. auf 74 % für 2,07 €: derselbe Score wie Opus 5 zu einem Fünftel des Preises, und mit ±1,4 der engste Fehlerbalken im Feld. terra, sol und Opus 5 sind damit dominiert. Übrig bleiben glm-5.3-flash, luna und der Neuzugang. Gleichauf heißt dabei wirklich gleichauf: Nach dem eigenen 5-Punkte-Kriterium liegen gemini-3.8-flash, Opus 5 und sol auf einem Niveau. Geändert hat sich der Preis, nicht die Qualität. Kein anderes Modell hat sich bewegt, kein Preis wurde korrigiert.",
    pts: S_0902_HIST,
  },
  {
    id: "0903",
    date: "03.09.",
    title: "Die Front hält",
    note: "Ein Neuzugang mit dem höchsten Rohwert, den dieses Board je ausgewiesen hat — und die Front bleibt Zeichen für Zeichen dieselbe. gpt-6-astra erreicht auf `xhigh` 74,12 % für 5,71 €, gemini-3.8-flash 73,83 % für 2,07 €. Gerundet sind das beide 74 %. Die 0,29 Punkte dazwischen liegen tief in den Fehlerbalken (±2,9 gegen ±1,4): Das teurere Modell kauft nichts, was man messen könnte. Genau dafür ist die Front da: Sie beantwortet nicht „welches ist das beste“, sondern „was ist das billigste, das reicht“. Nebenbei zeigt astra, warum dieses Chart die beste Stufe nimmt statt der höchsten: Seine höchste (`max`, 10,84 €) löst dieselben 331 Aufgaben wie `high` für 5,01 €. Der Preis ist ohnehin vorläufig — „expected launch pricing“.",
    pts: S_0903_HIST,
    // Zehnter Klick: dasselbe Bild wie die Hauptfolie davor, jetzt mit allen
    // Namen. Nur eine Zahl („siebenmal"), und die rechnet paretoData.test.ts
    // nach; die drei Sprossen hält derselbe Test gegen die Front des Stands.
    closing: {
      title:
        "Aktueller Stand: dieselbe Leiter wie in der DeepSWE-Ansicht der Folie davor",
      note: "Das ist der Stand vom 03.09., den die DeepSWE-Ansicht der Folie davor zeigt, jetzt mit allen Namen. Drei Sprossen: glm-5.3-flash 0,21 €, gpt-5.6-luna 0,53 €, gemini-3.8-flash 2,07 €. In zwei Monaten hat sich die Front siebenmal verschoben, auch durch bloße Preisänderungen. Die Namen haben ein Verfallsdatum, die Regel nicht: der billigste Frontpunkt, der Deine Aufgaben löst. Suche Dein Modell im Chart — das Fadenkreuz zeigt, was die nächste Sprosse kostet.",
    },
  },
];

// ---------------------------------------------------------------------------
// Bonusfolie: v1 gegen v1.1
// ---------------------------------------------------------------------------
// Zwei Stationen, dieselbe Komponente wie die Historie. Stand 2 trägt für die
// sechs doppelt gemessenen Modelle den v1-Wert als Geisterring (`old`) und
// die 15 v1-Modelle ohne v1.1-Wert als Kreuze (`gone`). Beides ist aus `S_V1`
// und `S_V11` abgeleitet, damit die Bonusfolie nicht driftet, wenn oben ein
// Wert korrigiert wird.
const V11_VS_V1: Pt[] = S_V11.map((p) => {
  const v1 = S_V1.find((q) => q.label === p.label);
  return v1
    ? P(p.label, p.x, p.y, {
        old: { x: v1.x, y: v1.y, pre: "v1", why: "v1-Wert, andere Messung" },
      })
    : p;
});

export const V1_COMPARE: Snapshot[] = [
  {
    id: "v1",
    date: "v1 · 11.06.",
    title: "v1: 21 Modelle, Tests im Agenten-Container",
    note: "gpt-5.5 führt mit 70 %, Anthropics bestes Modell kommt auf 58 % für 11 €. Acht Frontpunkte von 0,62 € bis 5,79 €. Die Tests laufen im Container des Agenten, das Repo steht im Detached-HEAD-Modus mit sichtbarer Historie. Datacurve sah darin einen Cheat-Pfad: Eine ähnliche, upstream gemergte Lösung wäre per `git log` zu finden.",
    warn: "DeepSWE v1: Tests im Container des Agenten, Repo im Detached-HEAD-Modus, instabile Tests und veraltete Abhängigkeiten bei einigen Tasks. Nur mit Vorbehalt mit v1.1 vergleichbar.",
    pts: S_V1,
  },
  {
    id: "v11-vs-v1",
    date: "v1.1 · 15.06.",
    title: "v1.1: acht Modelle, sechs davon neu gemessen",
    note: "Sechs Modelle liefen unter beiden Methoden, die Pfeile zeigen den Sprung: Scores um −4 bis +9 Punkte (gerundete Board-Werte, Datacurve nennt für neun Konfigurationen −3,8 bis +6,0), gpt-5.4 wird 29 % teurer, gemini-3.1-pro fünfmal so teuer. Die Front verliert ihr billiges Ende, weil die 15 Kreuze nie neu gefahren wurden, nicht weil sie schlechter wären. Neu dabei: claude-fable-5 und kimi-k2.7-code.",
    gone: S_V1.filter((p) => !S_V11.some((q) => q.label === p.label)),
    pts: V11_VS_V1,
  },
];

/** Der Stand, den die Hauptfolie zeigt. */
export const CURRENT: Pt[] = S_0903;

// ---------------------------------------------------------------------------
// Effort-Stufen — die Auswahlregel nachrechenbar machen
// ---------------------------------------------------------------------------
// Bis Stand 8 stand die Board-Regel („höchste Effort-Stufe je Modell") nur als
// Satz im Kopf dieser Datei. Mit gpt-6-astra reicht das nicht mehr: Dort ist die
// gezeigte Stufe von einer eigenen, billigeren geschlagen, und die Front sähe
// unter einer anderen Regel anders aus. Eine Behauptung dieser Größe gehört
// gerechnet, nicht geschrieben.
//
// Deshalb hier ALLE 63 Konfigurationen der 22 gezeigten Modelle, so wie die
// SSR-Payload sie am 03.09.2026 führt. Vollständig und nicht nur die vier
// auffälligen: Nur so lässt sich `bestByEffort()` gegen `CURRENT` verriegeln —
// der Test, der beweist, dass diese Tabelle dieselbe Quelle meint wie die
// Punkte oben.
//
// `y` ist hier der ROHwert, nicht auf ganze Prozent gerundet wie in `Pt`. Die
// interessanten Abstände liegen unter einem Prozentpunkt: astra trennt `xhigh`
// von `max` um 0,89 Punkte, und gerundet wären beide 73 %.

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface Cfg {
  /** Modellname wie im Chart. */
  label: string;
  effort: Effort;
  /** Pass@1 in Prozent, ungerundet. */
  y: number;
  /** halbes 95-%-Konfidenzintervall in Prozentpunkten. */
  ci: number;
  /** €/Task, mit demselben Kurs wie alle Punkte oben. */
  x: number;
}

const C = (
  label: string,
  effort: Effort,
  y: number,
  ci: number,
  x: number,
): Cfg => ({
  label,
  effort,
  y,
  ci,
  x,
});

export const EFFORTS: readonly Cfg[] = [
  C("claude-fable-5", "low", 59.58, 2.79, 3.29),
  C("claude-fable-5", "medium", 65.37, 4.42, 5.33),
  C("claude-fable-5", "high", 68.6, 1.12, 8.04),
  C("claude-fable-5", "xhigh", 69.91, 3.24, 11.75),
  C("claude-fable-5", "max", 69.72, 4.03, 18.95),
  C("claude-opus-4.8", "low", 40.8, 1.46, 2.01),
  C("claude-opus-4.8", "medium", 48.67, 2.24, 3.02),
  C("claude-opus-4.8", "high", 51.77, 4.56, 3.75),
  C("claude-opus-4.8", "xhigh", 54.36, 3.71, 7.01),
  C("claude-opus-4.8", "max", 58.97, 1.76, 11.58),
  C("claude-opus-5", "low", 58.13, 2.33, 1.46),
  C("claude-opus-5", "medium", 68.9, 1.17, 2.88),
  C("claude-opus-5", "high", 72.83, 1.95, 5.32),
  C("claude-opus-5", "xhigh", 73.15, 3.06, 7.95),
  C("claude-opus-5", "max", 73.65, 3.87, 10.37),
  C("claude-sonnet-5", "medium", 39.78, 3.13, 3.57),
  C("claude-sonnet-5", "high", 48.23, 4.51, 6.5),
  C("claude-sonnet-5", "xhigh", 49.67, 3.45, 10.42),
  C("claude-sonnet-5", "max", 53.85, 4.24, 23.13),
  C("deepseek-v4-flash", "max", 53.32, 3.57, 0.41),
  C("deepseek-v4-pro", "max", 62.83, 6.33, 1.46),
  C("gemini-3.5-flash", "high", 36.06, 3.97, 3.02),
  C("gemini-3.6-flash", "high", 46.68, 3.7, 1.94),
  C("gemini-3.7-flash", "low", 53.76, 2.59, 1.61),
  C("gemini-3.7-flash", "medium", 65.49, 3.09, 1.77),
  C("gemini-3.7-flash", "high", 65.27, 1.79, 1.91),
  C("gemini-3.8-flash", "medium", 71.02, 2.28, 1.72),
  C("gemini-3.8-flash", "high", 73.83, 1.42, 2.07),
  C("glm-5.2", "high", 36.28, 4.75, 2.48),
  C("glm-5.2", "max", 43.78, 1.73, 3.43),
  C("glm-5.3", "max", 68.96, 3.02, 3.5),
  C("glm-5.3-flash", "max", 63.39, 4.38, 0.21),
  C("gpt-5.5", "low", 26.99, 2.29, 1.05),
  C("gpt-5.5", "medium", 53.98, 2.55, 2.41),
  C("gpt-5.5", "high", 64.38, 3.12, 4.47),
  C("gpt-5.5", "xhigh", 67.04, 6.47, 6.33),
  C("gpt-5.6-luna", "low", 1.55, 0.83, 0.01),
  C("gpt-5.6-luna", "medium", 11.28, 0.83, 0.04),
  C("gpt-5.6-luna", "high", 44.25, 2.92, 0.14),
  C("gpt-5.6-luna", "xhigh", 56.86, 2.17, 0.27),
  C("gpt-5.6-luna", "max", 67.19, 3.99, 0.53),
  C("gpt-5.6-sol", "low", 45.35, 2.39, 0.72),
  C("gpt-5.6-sol", "medium", 61.06, 1.58, 1.24),
  C("gpt-5.6-sol", "high", 69.4, 1.43, 2.33),
  C("gpt-5.6-sol", "xhigh", 70.73, 0.82, 3.15),
  C("gpt-5.6-sol", "max", 72.67, 2.83, 5.66),
  C("gpt-5.6-terra", "low", 24.05, 0.78, 0.3),
  C("gpt-5.6-terra", "medium", 35.11, 3.38, 0.41),
  C("gpt-5.6-terra", "high", 53.76, 4.33, 0.79),
  C("gpt-5.6-terra", "xhigh", 60.18, 2.12, 1.49),
  C("gpt-5.6-terra", "max", 69.62, 2.56, 3.47),
  C("gpt-6-astra", "low", 67.04, 1.3, 1.92),
  C("gpt-6-astra", "medium", 72.79, 2.59, 3.84),
  C("gpt-6-astra", "high", 73.23, 3.42, 5.01),
  C("gpt-6-astra", "xhigh", 74.12, 2.87, 5.71),
  C("gpt-6-astra", "max", 73.23, 0.83, 10.84),
  C("grok-4.6", "low", 41.65, 2.32, 0.91),
  C("grok-4.6", "medium", 67.48, 2.28, 3.02),
  C("grok-4.6", "high", 65.19, 1.53, 3.84),
  C("grok-4.6", "xhigh", 66.74, 2.18, 4.82),
  C("kimi-k3", "max", 68.51, 4.54, 4.08),
  C("muse-spark-1.2", "xhigh", 54.87, 2.12, 3.24),
  C("qwen3.8-max", "xhigh", 57.46, 2.66, 3.27),
];

/** Effort-Rang wie im Board-Bundle (`/assets/live-leaderboard-*.js`). */
export const EFFORT_ORDER: readonly Effort[] = [
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

// ---------------------------------------------------------------------------
// Lupe „Die Effort-Falle" — Stand 03.09.2026, nur noch für die Konsistenz-
// Prüfungen (`lens.test.ts`)
// ---------------------------------------------------------------------------
// Bis 22.09.2026 der neunte Klick der Historien-Folie; seit der eigenen
// „Effort-Falle"-Folie (routeAlias `effort-falle`, zeigt `ASTRA_LENS_TODAY`
// weiter unten) hängt sie an KEINEM Snapshot mehr und wird nirgends mehr
// angezeigt. Bleibt trotzdem stehen — dieselbe Herleitung aus `EFFORTS`, an
// der `lens.test.ts` die Lupen-Geometrie (`lensView`) isoliert prüft, ohne
// dafür den heutigen Preis zu brauchen. Die Leiter ist nicht abgetippt:
// Ändert sich astras Zeile in `EFFORTS`, ändert sich die Lupe mit.
export const ASTRA_LENS: Lens = {
  title: "Die Effort-Falle: mehr ist nicht besser, nur teurer",
  note: "gpt-6-astra auf max kostet 10,84 € und löst 331 von 452 Aufgaben. high löst dieselben 331 für 5,01 €, xhigh 335 für 5,71 €. Das Board zeigt max, weil seine Regel die höchste Stufe nimmt. Wer die höchste Stufe bucht, zahlt mehr als das Doppelte für nichts. Vor dem Buchen die Stufen vergleichen: Bei vier von 22 Modellen ist die billigere Stufe auch die bessere.",
  region: { x: [1.5, 13], y: [62, 78] },
  focus: "gpt-6-astra",
  ladder: EFFORT_ORDER.flatMap((e) =>
    EFFORTS.filter((c) => c.label === "gpt-6-astra" && c.effort === e),
  ),
};

// ---------------------------------------------------------------------------
// astra heute — dieselbe Messung, korrigierter Preis (Grundlage der eigenen
// „Effort-Falle"-Folie)
// ---------------------------------------------------------------------------
// Kein Rerun, keine neuen Modelle: Live-Fetch 23.09.2026 gegen den Stand vom
// 03.09. verglichen (70 Datensätze, 28 Modelle, IDENTISCH bis auf diese fünf
// Zeilen) — Score und Konfidenzintervall jeder astra-Stufe sind unverändert
// zu `EFFORTS`, nur `cost_basis` und `mean_cost_usd` haben sich bewegt.
// Zwischen dem Wayback-Crawl vom 17.09. (noch alt) und dem vom 22.09. 08:52
// UTC (schon neu) hat das Board `cost_basis` umgestellt:
//
//   vorher: „Expected launch pricing at all context lengths: $12/M uncached
//            input, $15/M cache writes, $1.20/M cache reads, $50/M output,
//            $2/M compute units."
//   jetzt:  „Current pricing at all context lengths: $10/M uncached input,
//            $12.50/M cache writes, $1/M cache reads, $50/M output; no
//            separate compute-unit fee."
//
// Damit ist die einzige-Sonderfall-Eigenschaft, die die Historien-Folie astra
// noch am 03.09. zuschrieb (einziger Punkt mit „expected launch pricing" und
// einer compute-units-Position), nicht mehr aktuell — astra rechnet jetzt wie
// jedes andere Modell. Kosten fallen um 27 % (low) bis 39 % (max) — nicht
// gleichmäßig, die teuerste Stufe profitiert am meisten (× 0,876 €,
// `mean_cost_usd` wie überall in dieser Datei). Nachgerechnet gegen
// `data/deepswe/board-20260922T062715Z-e9886184.ndjson` in
// `boardArchive.test.ts`.
export const ASTRA_TODAY: readonly Cfg[] = [
  C("gpt-6-astra", "low", 67.04, 1.3, 1.4),
  C("gpt-6-astra", "medium", 72.79, 2.59, 2.69),
  C("gpt-6-astra", "high", 73.23, 3.42, 3.44),
  C("gpt-6-astra", "xhigh", 74.12, 2.87, 3.88),
  C("gpt-6-astra", "max", 73.23, 0.83, 6.57),
];

/** Dieselbe Lupe wie `ASTRA_LENS`, nur mit den heutigen Preisen — Basis der
 * eigenen „Effort-Falle"-Folie (`EffortFalle.vue`, routeAlias `effort-falle`).
 * max/high ist jetzt 1,9× statt 2,2× teurer: dieselbe Pointe (0 zusätzlich
 * gelöste Aufgaben), etwas kleinerer Faktor. */
export const ASTRA_LENS_TODAY: Lens = {
  title: "Die Effort-Falle: mehr ist nicht besser, nur teurer",
  note: "gpt-6-astra auf max kostet 6,57 € und löst 331 von 452 Aufgaben. high löst dieselben 331 für 3,44 €, xhigh 335 für 3,88 €. Das Board zeigt max, weil seine Regel die höchste Stufe nimmt. Wer die höchste Stufe bucht, zahlt fast das Doppelte für nichts. Vor dem Buchen die Stufen vergleichen: Bei vier von 22 Modellen ist die billigere Stufe auch die bessere.",
  // x reicht bis 14 €, nicht bis knapp über max (6,57 €): Die Nachbarn liegen
  // heute dichter an astras Leiter als am 03.09. (max saß damals bei 10,84 €,
  // jenseits der meisten Nachbarn; heute bei 6,57 €, mitten im Nachbar-
  // Cluster) — ohne den zusätzlichen Raum kollidiert das Label von xhigh mit
  // Nachbarn oder verschwindet ganz. Nachgerechnet in lens.test.ts.
  region: { x: [1, 14], y: [62, 78] },
  focus: "gpt-6-astra",
  ladder: EFFORT_ORDER.flatMap((e) =>
    ASTRA_TODAY.filter((c) => c.effort === e),
  ),
};

/**
 * `CURRENT`, aber der astra-Punkt trägt den heutigen `xhigh`-Preis statt den
 * vom 03.09. — nur als `pts`-Argument für `lensView(ASTRA_LENS_TODAY, …)`.
 * `lensView` markiert die Ladder-Stufe als „gezeigt“, deren Preis/Score exakt
 * den `focus`-Punkt in `pts` trifft; mit dem unveränderten `CURRENT` (astra
 * bei 5,71 €, dem 03.09.-Preis) träfe das keine der heutigen Stufen. Die
 * anderen 21 Punkte bleiben unverändert — nur astras eigener Preis hat sich
 * bewegt, siehe `ASTRA_TODAY` oben.
 */
export const CURRENT_ASTRA_TODAY: readonly Pt[] = CURRENT.map((p) => {
  if (p.label !== "gpt-6-astra") return p;
  const xhigh = ASTRA_TODAY.find((c) => c.effort === "xhigh")!;
  return { ...p, x: xhigh.x, eur: fmt(xhigh.x) };
});

const RANG: Record<Effort, number> = {
  low: 2,
  medium: 3,
  high: 4,
  xhigh: 5,
  max: 6,
};

/**
 * Die Board-Regel: je Modell die höchste Effort-Stufe. Steht hier als Beleg,
 * nicht als Auswahl — dieses Chart benutzt `bestByScore()`.
 */
export function bestByEffort(cfgs: readonly Cfg[] = EFFORTS): Cfg[] {
  const best = new Map<string, Cfg>();
  for (const c of cfgs) {
    const da = best.get(c.label);
    if (!da || RANG[c.effort] > RANG[da.effort]) best.set(c.label, c);
  }
  return [...best.values()].sort((a, b) => a.x - b.x);
}

/**
 * Die Regel dieses Charts: je Modell die BESTE gemessene Konfiguration —
 * höchster Pass@1, bei Gleichstand die billigere. Reproduziert `CURRENT` bis
 * auf die Rundung; `paretoData.test.ts` prüft genau das.
 *
 * Sie ist per Konstruktion nie selbst-dominiert: nichts desselben Modells hat
 * einen höheren Score, und bei gleichem Score ist nichts billiger. Genau das
 * macht sie zur richtigen Grundlage für die Empfehlung auf der Folie — wer die
 * Front hochsteigt, soll auf jeder Sprosse das Beste bekommen, was das Modell
 * hergibt, und nicht die teuerste Einstellung.
 */
export function bestByScore(cfgs: readonly Cfg[] = EFFORTS): Cfg[] {
  const best = new Map<string, Cfg>();
  for (const c of cfgs) {
    const da = best.get(c.label);
    if (!da || c.y > da.y || (c.y === da.y && c.x < da.x)) best.set(c.label, c);
  }
  return [...best.values()].sort((a, b) => a.x - b.x);
}

/** Konfigurationen eines Modells, die keine andere desselben Modells schlägt. */
export function ownFront(label: string, cfgs: readonly Cfg[] = EFFORTS): Cfg[] {
  const meins = cfgs.filter((c) => c.label === label).sort((a, b) => a.x - b.x);
  const out: Cfg[] = [];
  let bestY = -Infinity;
  for (const c of meins)
    if (c.y > bestY) {
      out.push(c);
      bestY = c.y;
    }
  return out;
}

export interface SelfDom {
  label: string;
  /** Was das Board zeigt. */
  gezeigt: Cfg;
  /** Die billigste eigene Stufe, die mindestens so gut ist. */
  besser: Cfg;
  /** €/Task, die die Board-Regel liegen lässt. */
  spart: number;
  /** dasselbe in Prozent des gezeigten Preises. */
  prozent: number;
}

/**
 * Modelle, deren GEZEIGTE Stufe von einer eigenen, billigeren geschlagen wird —
 * gleicher oder höherer Score für weniger Geld. Das ist der Kern des
 * Effort-Overlays: nicht „billiger ist schlechter", sondern „die Regel greift
 * bei diesen Modellen daneben".
 */
export function selfDominated(cfgs: readonly Cfg[] = EFFORTS): SelfDom[] {
  return bestByEffort(cfgs)
    .flatMap((gezeigt) => {
      const besser = cfgs
        .filter(
          (c) =>
            c.label === gezeigt.label && c.y >= gezeigt.y && c.x < gezeigt.x,
        )
        .sort((a, b) => a.x - b.x)[0];
      if (!besser) return [];
      const spart = gezeigt.x - besser.x;
      return [
        {
          label: gezeigt.label,
          gezeigt,
          besser,
          spart,
          prozent: (100 * spart) / gezeigt.x,
        },
      ];
    })
    .sort((a, b) => b.spart - a.spart);
}

/**
 * Front über ALLE Konfigurationen statt über eine je Modell — die Antwort auf
 * „was, wenn man die beste statt der höchsten Stufe nimmt".
 *
 * `boden` ist redaktionell und nötig: Ohne ihn besteht das billige Ende aus
 * entarteten Punkten, die zwar pareto-optimal, als Empfehlung aber unsinnig
 * sind — gpt-5.6-luna auf `low` erreicht 1,55 % für einen Cent. 60 % ist die
 * Höhe, ab der das Hauptchart überhaupt Frontpunkte hat (glm-5.3-flash, 63 %).
 */
export function configFront(boden = 60, cfgs: readonly Cfg[] = EFFORTS): Cfg[] {
  const out: Cfg[] = [];
  let bestY = -Infinity;
  for (const c of [...cfgs]
    .filter((c) => c.y >= boden)
    .sort((a, b) => a.x - b.x))
    if (c.y > bestY) {
      out.push(c);
      bestY = c.y;
    }
  return out;
}

// ---------------------------------------------------------------------------
// Labs
// ---------------------------------------------------------------------------
// Welches Labor hinter einem Modellnamen steckt. Die Präfixregeln sind 1:1 die
// des Boards (`/assets/stats-*.js`, Funktion `B()`) — bewusst abgeschrieben und
// nicht selbst erfunden, damit die Zuordnung dieselbe ist wie dort. Vier Fälle
// errät man sonst falsch: `muse-` ist Meta, `glm-` ist Zhipu, `mimo-` ist
// Xiaomi, `composer-` ist Cursor.
//
// Die Reihenfolge ist Teil der Regel: das Board prüft `gpt-` zuerst. Für die
// heutigen Namen ist das folgenlos, aber ein künftiges „gpt-oss-qwen" landete so
// bei OpenAI und nicht bei Alibaba — genau wie dort.

export type Lab =
  | "OpenAI"
  | "Anthropic"
  | "Google"
  | "xAI"
  | "Meta"
  | "Zhipu"
  | "Moonshot"
  | "DeepSeek"
  | "Mistral"
  | "Alibaba"
  | "Xiaomi"
  | "MiniMax"
  | "StepFun"
  | "InclusionAI"
  | "Tencent"
  | "Thinking Machines"
  | "Baidu"
  | "Amazon"
  | "Cursor"
  | "Andere";

const LAB_PREFIXES: ReadonlyArray<readonly [string, Lab]> = [
  ["gpt-", "OpenAI"],
  ["o1-", "OpenAI"],
  ["o3-", "OpenAI"],
  ["o4-", "OpenAI"],
  ["claude-", "Anthropic"],
  ["gemini-", "Google"],
  ["grok-", "xAI"],
  ["muse-", "Meta"],
  ["glm-", "Zhipu"],
  ["kimi-", "Moonshot"],
  ["deepseek-", "DeepSeek"],
  ["mistral-", "Mistral"],
  ["mimo-", "Xiaomi"],
  ["minimax", "MiniMax"],
  ["step-", "StepFun"],
  ["ling-", "InclusionAI"],
  // Seit AA 09.11.2026 im Chart; Lab laut `modelCreatorName` dort.
  ["tencent-", "Tencent"],
  ["inkling", "Thinking Machines"],
  // Seit AA 30.11.2026 im Chart (ERNIE 5.5 Flash Preview).
  ["ernie-", "Baidu"],
  // Seit AA 07.12.2026 im Chart (Amazon Ergo, `modelCreatorName` „Amazon“).
  ["amazon-", "Amazon"],
  ["qwen", "Alibaba"],
  ["composer-", "Cursor"],
];

export function labOf(label: string): Lab {
  const l = label.toLowerCase();
  // Die o-Reihe von OpenAI heißt `o1`, `o3`, `o4-mini` — ohne Bindestrich nach dem
  // Buchstaben, deshalb greift die Präfixliste unten dort nicht.
  if (/^o[134](-|$)/.test(l)) return "OpenAI";
  for (const [prefix, lab] of LAB_PREFIXES) if (l.includes(prefix)) return lab;
  return "Andere";
}

// ---------------------------------------------------------------------------
// Geometrie
// ---------------------------------------------------------------------------

export interface ScaleOpts {
  W: number;
  H: number;
  L: number;
  R: number;
  T: number;
  B: number;
  xMax: number;
  yMax: number;
  /** Untere Grenze der y-Achse, Default 0 — die Lupe zeigt einen Ausschnitt. */
  yMin?: number;
  /**
   * Logarithmische x-Achse von `min` bis `xMax`. Die Kosten reichen von 0,09 €
   * bis 23 € — linear lagen 17 von 22 Markern auf einem Viertel der Breite,
   * und die Sprossen 1 und 2 der Leiter (0,21 € und 0,53 €) 11 px auseinander.
   * Werte unter `min` werden auf `min` geklemmt; einen Punkt bei 0 € gibt es
   * in keinem Stand.
   */
  xLog?: { min: number };
}

export interface Scale extends ScaleOpts {
  px: (v: number) => number;
  py: (v: number) => number;
}

export function makeScale(o: ScaleOpts): Scale {
  const span = o.W - o.L - o.R;
  const px = o.xLog
    ? (v: number) =>
        o.L +
        (Math.log10(Math.max(v, o.xLog!.min) / o.xLog!.min) /
          Math.log10(o.xMax / o.xLog!.min)) *
          span
    : (v: number) => o.L + (v / o.xMax) * span;
  const yMin = o.yMin ?? 0;
  return {
    ...o,
    px,
    py: (v) => o.H - o.B - ((v - yMin) / (o.yMax - yMin)) * (o.H - o.T - o.B),
  };
}

/**
 * Teilt die Punkte in Pareto-Front und dominierte auf. Die Front ist nach x
 * aufsteigend sortiert, damit die Polyline sie ohne Zickzack verbindet.
 *
 * Generisch über `{ x, y }` gehalten (statt fest auf `Pt`), damit
 * `harnessTaxData.ts` dieselbe Funktion auf `HPt` anwenden kann, ohne ein
 * `eur`-Feld vorzutäuschen, das dort semantisch falsch wäre. Rein strukturell,
 * ändert an keinem bestehenden Aufrufer etwas.
 */
export function paretoFront<T extends { x: number; y: number }>(
  pts: readonly T[],
): { front: T[]; dom: T[] } {
  // Bei gleichem x zuerst der bessere: sonst landet der schwächere von zwei
  // gleich teuren Punkten auf der Front, obwohl der andere ihn strikt übertrifft
  // (DesignArena-Listenpreise: 4 $ für claude-sonnet-5.5 und gemini-4-argon).
  const sorted = [...pts].sort((a, b) => a.x - b.x || b.y - a.y);
  const front: T[] = [];
  const dom: T[] = [];
  let bestY = -Infinity;
  for (const p of sorted) {
    if (p.y > bestY) {
      front.push(p);
      bestY = p.y;
    } else {
      dom.push(p);
    }
  }
  return { front, dom };
}

/**
 * Die Punkte, die `p` strikt übertreffen: höchstens so teuer (bzw. langsam) UND
 * mindestens so gut, in einem von beiden echt besser — dieselbe Regel, nach der
 * `paretoFront` einen Punkt als dominiert aussortiert. Billigster zuerst.
 */
export function dominators<T extends { x: number; y: number }>(
  p: T,
  pts: readonly T[],
): T[] {
  return pts
    .filter(
      (q) => q !== p && q.x <= p.x && q.y >= p.y && (q.x < p.x || q.y > p.y),
    )
    .sort((a, b) => a.x - b.x || b.y - a.y);
}

export const tip = (p: Pt) =>
  `${p.label}: ${p.y} %${p.ci ? ` ± ${fmt(p.ci).replace(",00", "")}` : ""} · ${p.eur} €/Task` +
  (p.old
    ? ` (${p.old.pre ?? "vorher"} ${p.old.y !== undefined ? `${p.old.y} % · ` : ""}${p.old.eur} €)`
    : "");

export interface MovedSeg {
  label: string;
  eur: string;
  /** Tooltip-Präfix, siehe `Origin.pre` — „vorher“, wenn nichts gesetzt ist. */
  pre: string;
  /** Pass@1 am Geisterring, nur wenn er sich vom Punkt unterscheidet. */
  y?: number;
  why: string;
  gx: number;
  gy: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  head: string;
}

/**
 * Wanderung durch eine Preisanpassung: Geisterring an der alten Position,
 * gestrichelte Linie zur neuen, Pfeilspitze am Ziel. Die Strecke setzt 6 px
 * hinter dem Geisterring an und endet 9 px vor dem Marker, damit weder Ring
 * noch Punkt überzeichnet werden.
 *
 * `at` liefert das Pfeilende in Chart-Pixeln — die ANGEZEIGTE Lage des
 * Markers, die nach der Entzerrung (`dodgeMarkers`) von der wahren abweichen
 * kann. Der Geisterring bleibt an der wahren alten Lage.
 */
export function movedSegments(
  pts: readonly Pt[],
  s: Scale,
  pick: (p: Pt) => Origin | undefined = (p) => p.old,
  at: (p: Pt) => { px: number; py: number } = (p) => ({
    px: s.px(p.x),
    py: s.py(p.y),
  }),
): MovedSeg[] {
  return pts.flatMap((p) => {
    const o = pick(p);
    if (!o) return [];
    const t = at(p);
    const gx = s.px(o.x);
    const gy = s.py(o.y ?? p.y);
    const tx = t.px;
    const ty = t.py;
    const len = Math.hypot(tx - gx, ty - gy) || 1;
    const ux = (tx - gx) / len;
    const uy = (ty - gy) / len;
    const x2 = tx - ux * 9;
    const y2 = ty - uy * 9;
    const bx = x2 - ux * 8;
    const by = y2 - uy * 8;
    return [
      {
        label: p.label,
        eur: o.eur,
        pre: o.pre ?? "vorher",
        y: o.y,
        why: o.why,
        gx,
        gy,
        x1: gx + ux * 6,
        y1: gy + uy * 6,
        x2,
        y2,
        head: `${x2},${y2} ${bx - uy * 4},${by + ux * 4} ${bx + uy * 4},${by - ux * 4}`,
      },
    ];
  });
}
