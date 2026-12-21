<script setup lang="ts">
import { AA_STAND } from "./aaData";
import { DA_STAND, DA_URL } from "./daData";
import SourcesPopover from "./SourcesPopover.vue";

// Gemeinsames ⓘ-Modal von VIER Folien: ModelRoutingRoles (Rollen),
// ModelRoutingPareto (Datenlage), ModelRoutingHistory (Historie und die
// Bonusfolie v1 gegen v1.1).
//
// Regel für jeden Eintrag: er muss auf allen vier Folien stimmen. Kein „hier",
// kein „diese Folie". Der Kontingent-Schalter existiert nur im Pareto-Chart,
// Fehlerbalken nur in der Lupe der Historie, das Fadenkreuz in beiden Charts (dort opt-in über
// „alle Namen + Fadenkreuz") — wer sie erwähnt, benennt die Folie dazu.
// Folienspezifisches gehört in die jeweilige Host-Komponente, nicht hierher.
//
// Falls das je zu eng wird: ein `chart?: boolean` je Eintrag (Chart-Folien vs.
// Rollen-Folie), keine Fallunterscheidung je Folie — die würde 11 Einträge ×
// 4 Folien zu pflegen geben und bei jeder Folienverschiebung verrotten.
//
// Template und CSS liegen seit der HarnessTax-Ergänzung in `SourcesPopover.vue`
// — dieselbe Optik trägt jetzt auch `HarnessTaxSources.vue` mit eigenen Daten.
defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: "close"): void }>();

const sources = [
  {
    href: "https://quesma.com/blog/custom-deep-research-pipeline/",
    label: "Quesma: deep-research-pipeline",
    note: "Orchestrierungsmuster, run-cli",
  },
  {
    href: "https://deepswe.datacurve.ai/",
    label: "DeepSWE v1.1",
    note: "Pareto-Daten, Tokens, Steps (Stand 03.09.)",
  },
  {
    href: "https://deepswe.datacurve.ai/changelog",
    label: "DeepSWE-Changelog",
    note: "Neuzugänge und Preiskorrekturen je Datum",
  },
  {
    href: "https://deepswe.datacurve.ai/blog/deepswe-v1-1",
    label: "DeepSWE v1.1 (Blog, 14.06.2026)",
    note: "isolierte Verifikation, neun Konfigurationen doppelt gemessen",
  },
  {
    href: "https://artificialanalysis.ai/leaderboards/models",
    label: "Artificial Analysis: LLM-Leaderboard",
    note: `Ansichten „Intelligenz × Kosten/Tempo“, Stand ${AA_STAND} — Quellenangabe laut AA-Bedingungen`,
  },
  {
    href: DA_URL,
    label: "DesignArena: Overall Agentic",
    note: `Ansichten „Design-Elo × Preis/Tempo“, Stand ${DA_STAND} — Elo aus Blind-Duellen, Preis 3:1 gemischt`,
  },
  {
    href: "https://ai.google.dev/gemini-api/docs/pricing",
    label: "Google-Preisliste (Gemini)",
    note: "3.8 Flash 0,75/3,75 $ bis 31.12.2026, danach das Doppelte",
  },
  {
    href: "https://cursor.com/docs/models-and-pricing",
    label: "Grok Build (Cursor): Modelle und Preise",
    note: "Modell-Liste des Anbieter-Filters, Rohseite samt „Older models“ (bis 23.11. „Hidden by default“), abgerufen 21.12.2026 (60 Modelle; die Seite heißt seit 30.11. „Grok Build“ und führt sie als Liste; seit 07.12. neu: GPT-6-Familie, am 14.12. GPT-6.3 Astra und Muse Ember 1.1, am 21.12. Gemini Helium; entfallen: GPT-5.x und GPT-5.6)",
  },
  {
    href: "https://docs.devin.ai/desktop/models",
    label: "Windsurf: unterstützte Modelle",
    note: "dito; die Rohseite models.md lässt die Tabelle seit 28.10.2026 leer, Liste deshalb aus den Tabellendaten der HTML-Seite, im Browser gegengeprüft (Seite „as of November 9, 2026“, abgerufen 14.12.2026, 305 Modelle, Pro-Tarif; am 30.11. neu: SWE-2.1 und SWE-2.1 Ultrafast in je sechs Varianten, am 14.12. GPT-6.2 Astra und GPT-6.2 Sol in je zehn Varianten). Die Tabelle gilt als vollständig: 67 ältere Einträge früherer Abrufe, die dort fehlen, sind aus dem Filter entfernt; docs.windsurf.com leitet seit der Übernahme hierher",
  },
  {
    href: "https://www.jetbrains.com/help/ai-assistant/supported-llms.html",
    label: "JetBrains AI: Supported models",
    note: "dito, Seitenstand 05.10.2026 (laut „Last modified“), abgerufen 28.10.2026, unverändert am 31.10.; die Preisseite nennt nur Anbieter",
  },
  {
    href: "https://junie.jetbrains.com/",
    label: "JetBrains Junie",
    note: "Landingpage „Top performing models supported“ — keine vollständige Liste",
  },
  {
    href: "https://junie.jetbrains.com/whats-new",
    label: "Junie: What's new",
    note: "datierte Modell-Neuzugänge (04.09., 22.09., 29.09., 16.10., 28.10., 09.11., 10.11., 13.11., 18.11., 19.11.2026)",
  },
  {
    href: "https://news.ycombinator.com/item?id=49528037",
    label: "Erfahrungsbericht: Harness und Abbruch",
    note: "HN, 01.09.2026 — Hypothese, inzwischen gemessen: siehe HarnessTax, Kap. 7",
  },
  {
    href: "https://openai.com/index/advancing-the-price-performance-frontier-with-gpt-5-6/",
    label: "OpenAI-Preise, 30.07.2026",
    note: "Luna −80 %, Terra −20 %",
  },
  {
    href: "https://developers.openai.com/api/docs/models/gpt-5.6-sol",
    label: "OpenAI-Preise, 21.08.2026",
    note: "Sol $5/$30 → $4/$20, befristet bis 21.11.",
  },
  {
    href: "https://deepseek.ai/pricing",
    label: "DeepSeek-Preise ab 16.08.2026",
    note: "Peak/Off-Peak statt Flat — V4 Pro und Flash je rund 4×",
  },
  {
    href: "https://x.com/ClaudeDevs/status/2093742322525810912",
    label: "Claude-Code-Wochenlimits, 29.08.2026",
    note: "+50 % bis 13.09., ab 14.09. dauerhaft +25 % über der Basis",
  },
  {
    href: "https://support.claude.com/en/articles/15910845-claude-code-may-august-2026-weekly-limits-promotion",
    label: "Claude-Code-Aktion (Support)",
    note: "stand am 01.09.2026 noch auf „bis 31.08.“ — als Beleg überholt",
  },
  {
    href: "https://www.tbench.ai/",
    label: "Terminal-Bench 2.1",
    note: "Terminal-/Tool-Arbeit — belegt die Rollen-Karten",
  },
  {
    href: "https://benchlm.ai/benchmarks/browseComp",
    label: "BrowseComp (BenchLM)",
    note: "Web-Recherche — belegt die Rollen-Karten",
  },
  {
    href: "https://scale.com/leaderboard/swe_bench_pro_public",
    label: "SWE-bench Pro (Scale)",
    note: "kontaminationsresistent, n=1.865",
  },
  {
    href: "https://arxiv.org/abs/2510.11977",
    label: "HAL (arXiv)",
    note: "Multi-Scaffold-Methodik",
  },
  {
    href: "https://artificialanalysis.ai/",
    label: "Artificial Analysis",
    note: "Preise × Leistung, breit",
  },
];

const caveats = [
  {
    lead: "Anderer Harness, andere Zahlen:",
    text: "Zahlen aus mini-swe-agent gelten nicht für Claude Code oder Codex CLI — der Harness kann Scores um zweistellige Punkte verschieben. Gemessen (HarnessTax, 21 Modell×Harness-Paare, Kap. 7 „Der Harness als zweite Achse“): im Mittel bleibt der Effekt auf den Erfolg klein (±2 bis ±5 Prozentpunkte), aber die Kosten schwanken bis 5×. Läuft ein Anthropic-Modell deshalb im eigenen Harness am besten? Nur bei Claude Fable 5 — bei Opus, Sonnet und Haiku gewinnt auf beiden gemessenen Benchmarks ein fremder Harness. Der Score misst also Modell und Harness gemeinsam, nie das Modell allein.",
  },
  {
    lead: "113 Tasks, Streuung ±1,4–6,5 Punkte:",
    text: "Die Spanne zeigt, wie stark ein Modell zwischen Wiederholungsläufen schwankt — nicht den Stichprobenfehler über die 113 Tasks; der läge bei rund ±8 Punkten. Zwei Modelle mit weniger als 5 Punkten Abstand sind gleichauf. Belastbar ist nur die grobe Schichtung.",
  },
  {
    lead: "Höchste Effort-Stufe:",
    text: "Jedes Modell zählt hier mit seiner BESTEN gemessenen Konfiguration: höchster pass@1, bei Gleichstand die billigere Stufe. Das Board macht es anders — es nimmt je Modell die höchste Effort-Stufe. Das war dieselbe Sache, solange mehr Aufwand mehr Ergebnis hieß; bei vier der 22 Modelle stimmt das nicht mehr. gpt-6-astra löst auf high dieselben 331 von 452 Aufgaben wie auf max, für 5,01 € statt 10,84 €, und auf xhigh sogar 335 — den höchsten Rohwert des Boards — für 5,71 €. claude-fable-5 kostet auf max 18,95 € gegenüber 11,75 € auf xhigh, bei gleichem Score; grok-4.6 liegt auf medium höher als auf xhigh und kostet dort 3,02 € statt 4,82 €; gemini-3.7-flash entsprechend 1,77 € statt 1,91 €. Die Front ändert das in keinem der neun Stände — alle vier Punkte rücken nach links, keiner erreicht dabei eine Front. Nachgerechnet wird beides bei jedem Testlauf gegen die archivierten Board-Rohdaten unter data/deepswe. Die Lupe an Station 9 der Historien-Folie zeigt astras fünf Stufen als Leiter.",
  },
  {
    lead: "Quadranten:",
    text: "Die Trennlinien in den Charts bei 8 €/Task und 50 % Pass@1 haben wir selbst gewählt. Sie stecken nicht in den Daten.",
  },
  {
    lead: "Logarithmische Kostenachse:",
    text: "Die x-Achse beider Charts ist logarithmisch, 0,1–30 €. Gleiche Abstände sind gleiche Faktoren, nicht gleiche Euro: von 0,21 € auf 0,53 € ist optisch so weit wie von 2 € auf 5 €. Linear lagen 17 der 22 Modelle auf einem Viertel der Breite, die Sprossen 1 und 2 der Leiter 11 px auseinander. Euro-Differenzen stehen im Tooltip und im Fadenkreuz. Beschriftet ist im Default, was ohne Überschneidung Platz hat — Front und die genannten Modelle immer; den Rest zeigt der Hover oder „alle Namen“.",
  },
  {
    // Die Zahlen rechnet `markerDodge.test.ts` nach und hält sie gegen die
    // Speaker Notes der drei Chart-Folien; hier steht das Maximum über alle.
    lead: "Entzerrte Marker:",
    text: "Marker, die einander verdeckten (sol/astra, terra/glm-5.3, muse-spark/grok-4.5, muse-spark-1.2/qwen3.8-max), stehen bis 8 px auseinandergerückt: höchstens 2,0 Prozentpunkte senkrecht oder 4,7 % im Preis waagerecht, immer unter dem Fehlerbalken des Punkts. Frontpunkte rücken nur waagerecht, kein dominierter Punkt rückt über die Front. Fadenkreuz und Tooltip zeigen den wahren Wert; die Speaker Notes jeder Chart-Folie nennen ihr Maximum.",
  },
  {
    lead: "Artificial-Analysis-Ansichten:",
    text: "Nur auf der Folie „Welches Modell wofür?“, Menü „Ansicht“, beim Öffnen Intelligenz × Kosten. Der Intelligence Index mischt Wissen, Logik und Agenten-Aufgaben und misst kein Coding-Agenten-Verhalten wie DeepSWE; „Kosten pro Task“ heißt dort Ø Kosten eines Index-Durchlaufs (Listenpreis × Tokenverbrauch, USD, hier zu 0,876 €), kein SWE-Task — die €-Werte sind mit denen der DeepSWE-Historie nicht vergleichbar. DeepSWE selbst steht dort nicht mehr: Das Board wird seit September 2026 nicht mehr gepflegt. AA führt jede Effort-Stufe als eigenen Eintrag; das Chart nimmt je Modell die mit dem höchsten Index, bei Gleichstand die billigere, und zeigt 34 Modelle mit Index ≥ 25 (die Seite trägt 309 Einträge, 92 aktive mit Kosten; 37 weitere aus v4 umgerechnet). Seit Ende Oktober 2026 rechnet AA mit Intelligence Index v5, seit Dezember mit v5.1, und misst nur einen Teil der Modelle neu. Wo ein v5-Wert fehlt, kommen Index und Kosten aus dem letzten v4-Stand (01.10.2026), umgerechnet über ein Potenzgesetz, das aus den Modellen mit Werten in beiden Ständen gefittet ist — eine Näherung für die Präsentation, keine Messung: hohl und gestrichelt, die typische Abweichung steht im Tooltip. v4- und v5-Zahlen sind sonst nicht vergleichbar, v5.0 und v5.1 ebenso wenig. Der Index steht auf eine Nachkommastelle, weil auf ganze Punkte gerundet viele Modelle gleichauf lägen. Tempo = Ø Output-Tokens/s über alle Lastprofile, die AA misst, Ende zu Ende samt Wartezeit bis zum ersten Token. So rechnet AA seit 03.11.2026; vorher war es der Median eines Profils mit 10 000 Input-Tokens, und die neuen Werte liegen typisch rund 20 % darunter. Modelle ohne Tempo-Wert fehlen in der Tempo-Ansicht und haben in der Kostenansicht keinen Halo. Die Tempo-Ansicht rechnet intern mit der Zeit je 1 000 Tokens, damit die Front-Logik unverändert bleibt; die Achse trägt tok/s, schnell links. Der Kontingent-Schalter gilt dort mit ×0,8 (dauerhaft +25 % seit 14.09.). Der Anbieter-Filter gilt in beiden Ansichten mit derselben Katalogliste je Werkzeug (Stand 23.11.2026, Grok Build 21.12.2026, Windsurf 14.12.2026, JetBrains AI 28.10.2026); ein Modell, das ein Werkzeug nicht führt, fehlt dort in jeder Ansicht.",
  },
  {
    lead: "Board-Default:",
    text: "Das Board zeigt per Default 21 von 28 Modellen; sieben ältere blendet es aus — die Liste steckt hartcodiert im Board-Bundle. Im Historien-Chart bleibt jedes unter v1.1 gemessene Modell stehen.",
  },
  {
    lead: "Ältere Modelle bei AA:",
    text: "Ein Produkt bringt Modelle mit, die das aktuelle Feld nicht zeigt. Je Modellfamilie und Ansicht gilt die beste Konfiguration: gemessen vor geschätzt, dann höchster Index, dann billiger bzw. schneller — sonst hätte ein Label in zwei Ansichten zwei verschiedene Werte. Kein von AA geschätzter Index hat einen Kostenwert (0 von 485). AA liefert abgekündigte Modelle nicht mehr aus; ihre Werte sind der v4-Stand vom 01.10.2026, auf v5 umgerechnet, und können veraltet sein. In der Tempoansicht fehlen sie: AA misst Tempo seit 03.11.2026 anders, und ein v4-Tempo stünde neben Werten der neuen Methodik. Der Punkt ist die höchste Effort-Stufe der Familie; ein Produkt bietet nicht immer alle an (Windsurf führt jede einzeln).",
  },
  {
    lead: "Anbieter-Filter und Produkte:",
    text: "Nur auf der Folie „Welches Modell wofür?“. Die Labs sind Checkboxen auf dem aktuellen Feld und beliebig kombinierbar — einzeln sagt ein Lab wenig, interessant wird „bei uns sind OpenAI und Anthropic freigegeben“. Die Produkte (Grok Build, früher Cursor; Windsurf, JetBrains AI, Junie) sind Presets und überschreiben die Auswahl. Ein Produkt zeigt alle seine Modelle, für die es in der jeweiligen Ansicht einen Messwert gibt — auch ältere, von AA abgekündigte und solche mit von AA geschätztem Index (hohl, gestrichelt) — und rechnet die Front nur über diese, selbst wenn andere Produkte neuere Modelle haben. Achsen und Quadranten-Linien (Median) folgen der Auswahl; der Tooltip eines dominierten Punkts nennt das Modell, das ihn strikt übertrifft. Ein Preset setzt Modelle, keine Lab-Häkchen: JetBrains AI führt von Google nur Flash 3.6 bis 3.8, über Lab-Häkchen bekäme es auch gemini-3.5-flash; ein nur teilweise abgedecktes Lab steht deshalb auf „teilweise“ (3/4). Die Kataloge stammen aus den Rohseiten der Hersteller, abgerufen am 21.12.2026 (Grok Build, früher Cursor, samt „Older models“), am 14.12.2026 (Windsurf, Pro-Tarif) und am 28.10.2026 (JetBrains AI, die aktiven Modelle des Abos); Junie steht von Hand aus Landingpage und datierten Release-Notes im Archiv, weil es keine vollständige Liste veröffentlicht — das Produkt zeigt mit /model mehr, die Liste ist eine Untergrenze. Welches Chart-Label zu welchem Katalogeintrag gehört, entscheidet ein Namensabgleich: Effort-Stufen, Reasoning, Fast, Kontextvarianten und Datumsangaben zählen als dasselbe Modell, Flash und Flash-Lite nicht. Wie viele Modelle eines Produkts das Chart zeichnet, steht in der Fußzeile; die übrigen stehen mit Grund im Hover (kein Kostenwert, kein Tempo-Wert oder kein Index bei AA). Mit eigenem API-Schlüssel (BYOK, bei JetBrains AI und Junie möglich) das Lab des Schlüssels anhaken, bei OpenRouter „Alle“: Die Presets zeigen nur, was das JetBrains-Abo mitbringt. Der Filter zeigt Verfügbarkeit, nicht Preis: Alle Produkte rechnen nach eigenen Tarifen ab, geplottet bleibt der API-Listenpreis. Das jeweils eigene Modell (Cursors Composer, Windsurfs SWE-x) fehlt jeder Ansicht, weil kein Board es misst.",
  },

  {
    lead: "Kosten sind kein Messwert:",
    text: "Sie entstehen aus Tokens × Listenpreis. Datacurve hat sie mehrfach nachträglich korrigiert (Token-Zählfehler 13.08., Doppelrabatt 14.08., DeepSeek-Preiserhöhung 21.08.). Die Sol-Senkung vom 21.08. hatten wir zuerst selbst eingerechnet; das Board rechnet sie inzwischen auch — auf den Cent gleich. Ältere Datenstände zeigen den damals veröffentlichten Wert, jeder ist gegen einen archivierten Board-Zustand nachgerechnet. Umgerechnet wird konstant mit 1 USD = 0,876 € über alle Stände, damit die Zeitreihe Preisbewegungen zeigt und kein Wechselkurs-Rauschen.",
  },
  {
    lead: "Warum die Serie am 15.06. beginnt:",
    text: "DeepSWE v1 war eine andere Messung: Die Tests liefen im Container des Agenten, das Repo stand im Detached-HEAD-Modus mit sichtbarer Historie, einige Tasks hatten instabile Tests und veraltete Abhängigkeiten. v1.1 bewertet seit dem 15.06. nur noch den committeten Patch in einem eigenen Container und zeigt keine späteren Commits mehr. Datacurve nennt die Scores „close“: Neun doppelt gemessene Konfigurationen liegen −3,8 bis +6,0 Punkte auseinander. Nur acht Modelle liefen unter v1.1, sechs davon schon in v1, 13 ältere nie wieder. Die Historie beginnt deshalb mit v1.1. Die Bonusfolie am Ende zeigt v1 gegen v1.1.",
  },
  {
    lead: "Abo ist kein API-Preis:",
    text: "Der Abo-Preis ist fix, begrenzt wird die Arbeit über das Wochenlimit. Bis 13.09.2026 gibt Claude Code 50 % mehr Kontingent pro Woche, die Kosten pro Task sinken damit auf zwei Drittel; ab 14.09. ersetzt Anthropic die Aktion durch dauerhafte 25 % über der Basis, also vier Fünftel. Eine Rückkehr auf das Basislimit gibt es nicht. Das ist eine Kontingentrechnung, kein Listenpreis. Nur die Folie „Welches Modell wofür?“ kann sie zuschalten, normal ist sie aus; der Geisterring zeigt dort den Stand ab 14.09. Seit dem 02.09. dreht der Schalter die Front nicht mehr: Opus 5 ist auch zum Kontingentpreis von 6,91 € dominiert, weil gemini-3.8-flash denselben Score für 2,07 € liefert.",
  },
  {
    lead: "Peak-Raten und Aktionspreise:",
    text: "Das betrifft seit dem 02.09. auch den obersten Frontpunkt: gemini-3.8-flash läuft auf Googles Einführungspreis bis 31.12.2026 — Input, Output und Cache verdoppeln sich am 01.01.2027, der Punkt also von 2,07 € auf 4,14 €. Er bliebe auf der Front, dann hinter gpt-5.6-terra, das zurückkäme. Dieselbe Aktion tragen gemini-3.7-flash und -3.6-flash. Dazu zwei Punkte am billigen Ende. DeepSeek rechnet seit dem 16.08. nach Haupt- und Nebenzeit ab; das Board nimmt die Hauptzeit, off-peak ist die Hälfte — V4 Pro läge dann bei 0,73 € und wäre immer noch dominiert. Und glm-5.3-flash läuft auf einem befristeten 50-%-Aktionspreis; ohne ihn verdoppelt sich der Punkt auf rund 0,42 €.",
  },
  {
    lead: "Interessenkonflikte:",
    text: "Datacurve und Scale sind kommerzielle Anbieter mit eigenen Agenden. Daten offen, unabhängige Reproduktion steht aus.",
  },
  {
    lead: "Kein Planungs-Benchmark:",
    text: "„Planen/Judge“ ist nicht isoliert messbar — Zuordnung ist Proxy-Schluss aus End-to-End-Ergebnissen.",
  },
  {
    lead: "Zielfunktion:",
    text: "Optimierst Du API-Kosten oder das Kontingent eines Abos? Je nach Ziel sieht das beste Routing anders aus.",
  },
  {
    lead: "Verfallsdatum:",
    text: "Stand 03.09.2026 — und schon in sich veraltet: die Front hat sich seit Juni in acht Übergängen siebenmal verschoben, zwei davon durch Preisänderungen. Wie schnell das geht, zeigt der Stand davor: Ende August sagte diese Folie noch „Opus 5 führt mit 74 %“, dann kam ein einziger Board-Eintrag dazu und die Aussage war hinfällig. Die Gegenprobe steht daneben: Am 03.09. kam mit gpt-6-astra der höchste Rohwert des ganzen Boards dazu — und die Front blieb, weil derselbe gerundete Score woanders ein Drittel kostet. Nicht die Modellnamen sind die Empfehlung dieser Folie, sondern die Regel: der billigste Frontpunkt, der Deine Aufgaben löst. Die überlebt den nächsten Board-Eintrag, die Namen nicht. Wie die Modelle auf Deinen Aufgaben abschneiden, zeigen ohnehin nur eigene Evals.",
  },
];
</script>

<template>
  <SourcesPopover
    :open="open"
    scope="Gilt für alle vier Modell-Routing-Folien: Rollen, Datenlage, Historie und die Bonusfolie v1 gegen v1.1."
    :sources="sources"
    :caveats="caveats"
    @close="emit('close')"
  />
</template>
