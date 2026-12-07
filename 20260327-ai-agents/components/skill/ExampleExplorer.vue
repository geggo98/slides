<script setup>
import { ref, inject, computed } from "vue";
import CrossRefLink from "./CrossRefLink.vue";
import MonacoBlock from "@shared/components/MonacoBlock.vue";

const skillNav = inject("skillNav", null);

const activeFile = ref("skill");
const activeDetail = ref(null);
const monacoBlockRef = ref(null);

let editor = null;
let monaco = null;
let decoCollection = null;
let activeDecoCollection = null;
let currentAnnotations = {};
let viewZoneIds = [];

const FILES = {
  root: {
    header: "deploy-check/",
    path: ".claude/skills/deploy-check/",
    type: "welcome",
    content:
      "Klicke auf eine Datei im Baum, um ihren Inhalt und annotierte Erkl\u00e4rungen zu sehen.<br><br>Dieses Beispiel zeigt einen <b>Pattern-B-Skill</b> (Prompt + Scripts) mit MCP-Integration, der vor Kubernetes-Deployments eine automatisierte Checkliste durchl\u00e4uft.<br><br><b>Struktur:</b><br>\u2022 <code>SKILL.md</code> \u2014 Frontmatter + Instruktionen<br>\u2022 <code>scripts/check_deploy.py</code> \u2014 Deployment-Validierung<br>\u2022 <code>references/k8s-checklist.md</code> \u2014 Referenzmaterial<br>\u2022 <code>evals/</code> \u2014 Testf\u00e4lle als Fallordner, daneben das \u00e4ltere <code>evals.json</code> (Konvention, nicht in der Spec)",
  },
  skill: {
    header: "SKILL.md",
    path: "deploy-check/SKILL.md",
    lang: "yaml",
    lines: [
      {
        n: 1,
        t: "---",
        g: "fm-start",
        d: {
          t: "YAML-Frontmatter (Anfang)",
          b: "Alles zwischen den <code>---</code>-Markern ist YAML-Frontmatter. Es wird als Level-1-Metadaten geladen (~100 Tokens) und entscheidet, ob Claude den Skill aktiviert.",
          ref: {
            tab: "skillmd",
            section: "yaml-frontmatter",
            label: "SKILL.md \u2192 YAML-Frontmatter",
          },
        },
      },
      {
        n: 2,
        t: "name: deploy-check",
        g: "fm-name",
        d: {
          t: "name \u2014 Pflichtfeld",
          b: "Max 64 Zeichen. Nur Kleinbuchstaben, Zahlen, Bindestriche. <b>Muss dem Verzeichnisnamen entsprechen.</b> Wird als <code>/deploy-check</code> Slash-Command verf\u00fcgbar. Offener Standard (plattform\u00fcbergreifend).",
        },
      },
      {
        n: 3,
        t: "description: |",
        g: "fm-desc",
        d: {
          t: "description \u2014 Pflichtfeld (das kritischste!)",
          b: "Max 1024 Zeichen. Beschreibt <b>was</b> der Skill tut UND <b>wann</b> er aktiviert werden soll. Claude entscheidet allein anhand von Name + Description (~100 Tokens), ob der Skill relevant ist. \u201ePushy\u201c formulieren.",
          ref: {
            tab: "disclosure",
            section: "load-system",
            label: "Progressive disclosure \u2192 Level 1",
          },
        },
      },
      {
        n: 4,
        t: "  Pre-deployment validation for K8s rollouts.",
        g: "fm-desc",
      },
      { n: 5, t: "  Use before deploying, when reviewing a", g: "fm-desc" },
      {
        n: 6,
        t: '  rollout, or when asked "is this safe to deploy?"',
        g: "fm-desc",
      },
      {
        n: 7,
        t: "allowed-tools:",
        g: "fm-tools",
        d: {
          t: "allowed-tools \u2014 MCP-Tool-Freigabe",
          b: "Vorab genehmigte Tools f\u00fcr diesen Skill. Namenskonvention: <code>mcp__&lt;server&gt;__&lt;tool&gt;</code>. Dieser Skill darf Grafana-Daten abfragen und Jira-Issues erstellen.",
          ref: {
            tab: "mcp",
            section: "skills-mcp",
            label: "MCP \u2192 Skills + MCP",
          },
        },
      },
      { n: 8, t: "  - mcp__grafana__query_metrics", g: "fm-tools" },
      { n: 9, t: "  - mcp__jira__create_issue", g: "fm-tools" },
      { n: 10, t: "  - Read", g: "fm-tools" },
      { n: 11, t: "  - Bash(python3*)", g: "fm-tools" },
      {
        n: 12,
        t: "context: fork",
        g: "fm-ctx",
        d: {
          t: "context: fork \u2014 CC-Erweiterung",
          b: 'Startet den Skill in einem <b>eigenen Subagent</b> mit isoliertem Kontext. Das Ergebnis wird zur\u00fcck an den Hauptagent gegeben. Verhindert, dass der Skill-Kontext das Hauptfenster aufbl\u00e4ht. <span class="badge-s b-cc">CC only</span>',
          ref: {
            tab: "skillmd",
            section: "cc-extensions",
            label: "SKILL.md \u2192 Claude-Code-Erweiterungen",
          },
        },
      },
      {
        n: 13,
        t: "agent: Explore",
        g: "fm-agent",
        d: {
          t: "agent: Explore \u2014 CC-Erweiterung",
          b: 'Bestimmt den Subagent-Typ bei <code>context: fork</code>. <code>Explore</code> ist ein Read-Only-Agent. Alternativen: <code>Plan</code> (Planungsmodus). <span class="badge-s b-cc">CC only</span>',
        },
      },
      {
        n: 14,
        t: "effort: medium",
        g: "fm-effort",
        d: {
          t: "effort \u2014 CC-Erweiterung",
          b: 'Steuert das Execution-Quality-Level: <code>low</code>, <code>medium</code>, <code>high</code>. Niedrige Effort-Level sind schneller aber weniger gr\u00fcndlich. <span class="badge-s b-cc">CC only</span>',
        },
      },
      { n: 15, t: "---", g: "fm-end" },
      { n: 16, t: "" },
      {
        n: 17,
        t: "## Pre-deployment checklist",
        g: "body-h1",
        d: {
          t: "Markdown-Body = Level-2-Instruktionen",
          b: "Alles unterhalb des Frontmatter ist der Markdown-Body. Wird erst geladen, wenn Claude den Skill als relevant erkennt oder der Nutzer <code>/deploy-check</code> aufruft. Sollte <b>max 500 Zeilen</b> lang sein.",
          ref: {
            tab: "disclosure",
            section: "load-system",
            label: "Progressive disclosure \u2192 Level 2",
          },
        },
      },
      { n: 18, t: "" },
      { n: 19, t: "Before any K8s deployment, run through these steps:" },
      { n: 20, t: "" },
      {
        n: 21,
        t: "### 1. Validierung",
        g: "body-script",
        d: {
          t: "Script-Referenz mit ${CLAUDE_SKILL_DIR}",
          b: "Die Variable <code>${CLAUDE_SKILL_DIR}</code> zeigt auf das Verzeichnis der SKILL.md. Claude f\u00fchrt das Skript via Bash aus \u2014 nur das <b>Output</b> gelangt in den Kontext, nicht der Quellcode. Token-Hygiene beachten!",
          ref: {
            tab: "files",
            section: "token-hygiene",
            label: "Scripts & references \u2192 Token-Hygiene",
          },
        },
      },
      { n: 22, t: "Run the validation script:", g: "body-script" },
      {
        n: 23,
        t: "`python3 ${CLAUDE_SKILL_DIR}/scripts/check_deploy.py`",
        g: "body-script",
      },
      { n: 24, t: "" },
      {
        n: 25,
        t: "### 2. Observability",
        g: "body-mcp",
        d: {
          t: "MCP-Tool-Nutzung im Workflow",
          b: "Der Skill weist Claude an, Grafana-Metriken via MCP abzufragen. Die Tools sind im <code>allowed-tools</code>-Frontmatter freigegeben. Ohne Freigabe m\u00fcsste Claude bei jeder Tool-Nutzung um Erlaubnis fragen.",
          ref: {
            tab: "mcp",
            section: "skills-mcp",
            label: "MCP \u2192 Skills + MCP",
          },
        },
      },
      {
        n: 26,
        t: "Query error rate and latency via mcp__grafana__query_metrics:",
        g: "body-mcp",
      },
      {
        n: 27,
        t: '- rate(http_requests_total{status=~"5.."}[5m])',
        g: "body-mcp",
      },
      {
        n: 28,
        t: "- histogram_quantile(0.99, rate(http_duration_seconds_bucket[5m]))",
        g: "body-mcp",
      },
      { n: 29, t: "" },
      {
        n: 30,
        t: "### 3. Referenz-Checkliste",
        g: "body-ref",
        d: {
          t: "Verweis auf references/-Datei",
          b: "Claude liest die Referenzdatei <b>bei Bedarf</b> (Level 3+). Der Quellinhalt verbraucht erst Tokens, wenn Claude ihn tats\u00e4chlich l\u00e4dt. Best Practice: max eine Ebene tief verlinken.",
          ref: {
            tab: "files",
            section: "references-folder",
            label: "Scripts & references \u2192 References-Ordner",
          },
        },
      },
      {
        n: 31,
        t: "Consult `${CLAUDE_SKILL_DIR}/references/k8s-checklist.md`",
        g: "body-ref",
      },
      { n: 32, t: "for the full deployment safety checklist.", g: "body-ref" },
      { n: 33, t: "" },
      {
        n: 34,
        t: "### 4. Ergebnis",
        g: "body-result",
        d: {
          t: "Strukturierte Ausgabe-Anweisung",
          b: "Skills k\u00f6nnen Claude anweisen, Ergebnisse in einem bestimmten Format auszugeben. Hier: tabellarische Zusammenfassung mit Go/No-Go-Empfehlung. Bei Problemen wird automatisch ein Jira-Issue via MCP erstellt.",
        },
      },
      { n: 35, t: "Summarize findings as a table:", g: "body-result" },
      { n: 36, t: "| Check | Status | Detail |", g: "body-result" },
      { n: 37, t: "", g: "body-result" },
      {
        n: 38,
        t: "If any check fails, create a blocking issue via",
        g: "body-result",
      },
      {
        n: 39,
        t: "mcp__jira__create_issue and recommend NO-GO.",
        g: "body-result",
      },
    ],
  },
  check_py: {
    header: "check_deploy.py",
    path: "deploy-check/scripts/check_deploy.py",
    lang: "python",
    lines: [
      {
        n: 1,
        t: "#!/usr/bin/env python3",
        g: "py-head",
        d: {
          t: "Skript-Datei im scripts/-Ordner",
          b: "Claude f\u00fchrt dieses Skript via Bash aus. Der <b>Quellcode verbraucht keine Tokens</b> \u2014 nur das stdout/stderr-Output gelangt in den Kontext. Deshalb ist Token-Hygiene hier entscheidend.",
          ref: {
            tab: "files",
            section: "token-hygiene",
            label: "Scripts & references \u2192 Token-Hygiene",
          },
        },
      },
      { n: 2, t: '"""Pre-deployment validation checks."""', g: "py-head" },
      { n: 3, t: "import subprocess, json, sys", g: "py" },
      { n: 4, t: "from pathlib import Path", g: "py" },
      { n: 5, t: "" },
      { n: 6, t: "def check_manifests():", g: "py-fn" },
      { n: 7, t: "    # Validate K8s YAML", g: "py-fn" },
      { n: 8, t: "    result = subprocess.run(", g: "py-fn" },
      {
        n: 9,
        t: '        ["kubectl", "apply", "--dry-run=client", "-f", "k8s/"],',
        g: "py-fn",
      },
      { n: 10, t: "        capture_output=True, text=True)", g: "py-fn" },
      {
        n: 11,
        t: "    return result.returncode == 0, result.stderr",
        g: "py-fn",
      },
      { n: 12, t: "" },
      { n: 13, t: "def check_image_tags():", g: "py-fn2" },
      { n: 14, t: "    # Reject :latest tags in production", g: "py-fn2" },
      { n: 15, t: "    # ... (Validierungslogik) ...", g: "py-fn2" },
      { n: 16, t: '    return True, ""', g: "py-fn2" },
      { n: 17, t: "" },
      {
        n: 18,
        t: "# === Token-Hygiene: Ergebnis in Datei ===",
        g: "py-hygiene",
        d: {
          t: "Token-Hygiene in Aktion",
          b: "Das vollst\u00e4ndige Ergebnis-JSON wird in eine Datei geschrieben. Auf stdout landet nur eine <b>knappe Zusammenfassung</b> und der Dateipfad. So bleibt das Kontextfenster schlank, auch wenn das Skript hunderte Checks durchf\u00fchrt.",
          ref: {
            tab: "files",
            section: "token-hygiene",
            label: "Scripts & references \u2192 Token-Hygiene",
          },
        },
      },
      { n: 19, t: "results = {", g: "py-hygiene" },
      { n: 20, t: '    "manifests": check_manifests(),', g: "py-hygiene" },
      { n: 21, t: '    "image_tags": check_image_tags(),', g: "py-hygiene" },
      { n: 22, t: "}", g: "py-hygiene" },
      { n: 23, t: "" },
      {
        n: 24,
        t: "# Vollst\u00e4ndiges Ergebnis in Datei, NICHT auf stdout",
        g: "py-out",
        d: {
          t: "Datei statt stdout",
          b: "Die Datei <code>/tmp/deploy-check.json</code> enth\u00e4lt das vollst\u00e4ndige Ergebnis. Claude kann sie bei Bedarf lesen, aber sie verbraucht nur dann Tokens, wenn Claude sie tats\u00e4chlich \u00f6ffnet.",
        },
      },
      { n: 25, t: 'out = Path("/tmp/deploy-check.json")', g: "py-out" },
      {
        n: 26,
        t: "out.write_text(json.dumps(results, indent=2))",
        g: "py-out",
      },
      { n: 27, t: "" },
      {
        n: 28,
        t: "# Nur Summary + Pfad auf stdout",
        g: "py-summary",
        d: {
          t: "Minimaler stdout = minimaler Token-Verbrauch",
          b: "Nur 2 Zeilen Output: Anzahl der Checks und Dateipfad. Statt potenziell kilobytes an JSON landen nur ~50 Zeichen im Kontextfenster. Claude kann bei Bedarf die Datei lesen.",
        },
      },
      {
        n: 29,
        t: "passed = sum(1 for ok, _ in results.values() if ok)",
        g: "py-summary",
      },
      {
        n: 30,
        t: 'print(f"{passed}/{len(results)} checks passed")',
        g: "py-summary",
      },
      { n: 31, t: 'print(f"Details: {out}")', g: "py-summary" },
    ],
  },
  checklist: {
    header: "k8s-checklist.md",
    path: "deploy-check/references/k8s-checklist.md",
    lang: "markdown",
    lines: [
      {
        n: 1,
        t: "# Kubernetes deployment safety checklist",
        g: "ref-head",
        d: {
          t: "Level-3-Ressource (references/)",
          b: "Diese Datei wird <b>nur bei Bedarf</b> geladen \u2014 wenn Claude im Skill-Workflow auf sie verwiesen wird. Der Inhalt verbraucht erst dann Tokens. Best Practice: Dateien \u00fcber 300 Zeilen sollten ein Inhaltsverzeichnis enthalten.",
          ref: {
            tab: "files",
            section: "references-folder",
            label: "Scripts & references \u2192 References-Ordner",
          },
        },
      },
      { n: 2, t: "" },
      { n: 3, t: "## Resource limits", g: "ref" },
      { n: 4, t: "- Every container MUST have CPU/memory requests", g: "ref" },
      { n: 5, t: "- Limits should be 2-3x requests for burst", g: "ref" },
      { n: 6, t: "- No unbounded containers in production", g: "ref" },
      { n: 7, t: "" },
      { n: 8, t: "## Health checks", g: "ref2" },
      { n: 9, t: "- Liveness probe: TCP or HTTP, not exec", g: "ref2" },
      { n: 10, t: "- Readiness probe: must check dependencies", g: "ref2" },
      { n: 11, t: "- Startup probe for slow-starting apps", g: "ref2" },
      { n: 12, t: "" },
      { n: 13, t: "## Rollout strategy", g: "ref3" },
      { n: 14, t: "- maxUnavailable: 0 for zero-downtime", g: "ref3" },
      { n: 15, t: "- maxSurge: 25% default, adjust for cost", g: "ref3" },
      { n: 16, t: "- PodDisruptionBudget for critical services", g: "ref3" },
    ],
  },
  scripts: {
    header: "scripts/",
    path: "deploy-check/scripts/",
    type: "welcome",
    content:
      "Verzeichnis f\u00fcr ausf\u00fchrbare Skripte. Claude f\u00fchrt sie via Bash aus \u2014 nur das <b>Output</b> (stdout/stderr) gelangt in den Kontext, nicht der Quellcode selbst.<br><br>Klicke auf <code>check_deploy.py</code> im Baum, um das Beispielskript mit Token-Hygiene-Annotationen zu sehen.",
  },
  refs: {
    header: "references/",
    path: "deploy-check/references/",
    type: "welcome",
    content:
      "Verzeichnis f\u00fcr Referenzmaterial, das Claude <b>bei Bedarf</b> liest (Level 3+ im Progressive-Disclosure-System).<br><br>Typische Inhalte: API-Dokumentation, Checklisten, Schema-Definitionen, Style Guides.<br><br>Klicke auf <code>k8s-checklist.md</code>, um die Beispiel-Referenz zu sehen.",
  },
  // evals/ ist Konvention, nicht Teil der Spec (dort nur scripts/,
  // references/, assets/): https://agentskills.io/specification
  // Format: skill-creator, references/schemas.md. Die Fassung, die claude.ai
  // verteilt (Stand 24.11.2026), nennt evals.json "older format: read it,
  // don't write it" und schreibt neue Tests als Fallordner. Die GitHub-Kopien
  // (anthropics/skills, anthropics/claude-plugins-official) zeigten am
  // 2026-12-07 noch evals.json.
  // Ablauf mit/ohne Skill: skill-creator SKILL.md, "Step 1: Spawn all runs"
  // (abgerufen 2026-12-06)
  evals: {
    header: "evals/",
    path: "deploy-check/evals/",
    type: "welcome",
    content:
      "Testf\u00e4lle f\u00fcr den Skill. <code>evals/</code> ist eine Konvention, kein Teil der Agent-Skills-Spec.<br><br><b>Zwei Formate:</b><br>\u2022 <b>Fallordner</b> (neu): ein Ordner je Test mit <code>prompt.md</code>, <code>case.yaml</code> und <code>graders/</code>. Der <b>skill-creator</b> von Anthropic schreibt neue Tests so; <code>claude plugin eval</code> f\u00fchrt sie direkt aus.<br>\u2022 <code>evals.json</code> (\u00e4lter): alle Tests in einer Datei. Der skill-creator liest sie weiter, schreibt sie aber nicht mehr. <code>claude plugin eval</code> liest sie nicht.<br><br>Je Testfall l\u00e4uft der Prompt einmal mit und einmal ohne Skill. Ein Grader pr\u00fcft die Erwartungen; daraus entstehen Pass-Rate, Zeit und Tokens.<br><br>Klicke auf <code>evals.json</code> oder <code>deploy-check-2/</code>, um beide Formen am selben Testfall zu sehen.",
  },
  // Schema: skill_name, evals[].id/prompt/expected_output/files/expectations
  // (skill-creator references/schemas.md, abgerufen 2026-12-06).
  // agentskills.io und NVIDIA nennen das letzte Feld "assertions":
  // https://agentskills.io/skill-creation/evaluating-skills
  // https://docs.nvidia.com/skills/skillevaluator/eval-datasets
  // (beide abgerufen 2026-12-06)
  evals_json: {
    header: "evals.json",
    path: "deploy-check/evals/evals.json",
    lang: "json",
    lines: [
      {
        n: 1,
        t: "{",
        g: "ev-head",
        d: {
          t: "evals.json \u2014 Testf\u00e4lle des Skills",
          b: "Das ältere Format des <b>skill-creator</b> von Anthropic: Er liest die Datei weiter, schreibt neue Tests aber als Fallordner. <code>claude plugin eval</code> liest sie nicht. <code>skill_name</code> muss dem <code>name</code> im Frontmatter entsprechen. Der Ordner <code>evals/</code> ist eine Konvention, kein Teil der Spec.",
          ref: {
            tab: "files",
            section: "evals",
            label: "Scripts \u2192 Evals",
          },
        },
      },
      { n: 2, t: '  "skill_name": "deploy-check",', g: "ev-head" },
      { n: 3, t: '  "evals": [' },
      {
        n: 4,
        t: "    {",
        g: "ev-case",
        d: {
          t: "Ein Testfall: Prompt + Erfolgsbild",
          b: "<code>id</code> ist eine eindeutige Ganzzahl. <code>prompt</code> formuliert die Aufgabe so, wie ein Nutzer sie tippt. <code>expected_output</code> beschreibt in Worten, wie ein Erfolg aussieht.",
        },
      },
      { n: 5, t: '      "id": 1,', g: "ev-case" },
      {
        n: 6,
        t: '      "prompt": "Is k8s/ safe to deploy to prod?",',
        g: "ev-case",
      },
      {
        n: 7,
        t: '      "expected_output": "Check table and a GO verdict",',
        g: "ev-case",
      },
      {
        n: 8,
        t: '      "files": ["evals/files/deployment-ok.yaml"],',
        g: "ev-files",
        d: {
          t: "files \u2014 Eingabedateien (optional)",
          b: "Pfade relativ zum Skill-Verzeichnis. Der Testlauf bekommt diese Dateien als Eingabe, hier ein fehlerfreies Deployment-Manifest.",
        },
      },
      {
        n: 9,
        t: '      "expectations": [',
        g: "ev-exp",
        d: {
          t: "expectations \u2014 pr\u00fcfbare Aussagen",
          b: "Ein Grader pr\u00fcft jede Aussage gegen den Lauf und schreibt <code>grading.json</code> mit <code>text</code>, <code>passed</code> und <code>evidence</code>. Der Leitfaden auf agentskills.io und NVIDIA SkillEvaluator nennen dieses Feld <code>assertions</code>.",
          ref: {
            tab: "files",
            section: "eval-variants",
            label: "Scripts \u2192 Eval-Varianten",
          },
        },
      },
      {
        n: 10,
        t: '        "The skill ran scripts/check_deploy.py",',
        g: "ev-exp",
      },
      {
        n: 11,
        t: '        "The output has a table: Check | Status | Detail",',
        g: "ev-exp",
      },
      { n: 12, t: '        "The verdict is GO"', g: "ev-exp" },
      { n: 13, t: "      ]", g: "ev-exp" },
      { n: 14, t: "    }," },
      {
        n: 15,
        t: "    {",
        g: "ev-neg",
        d: {
          t: "Negativfall: NO-GO erwartet",
          b: "Ein Testfall, der scheitern <b>soll</b>: Das Manifest nutzt ein <code>:latest</code>-Image. Der Skill muss das erkennen und vom Deployment abraten. Solche F\u00e4lle zeigen, ob der Skill Fehler wirklich findet. Derselbe Fall steht als Fallordner <code>deploy-check-2/</code> im Baum; hat ein Ordner den Namen eines Eintrags, gewinnt der Ordner.",
        },
      },
      { n: 16, t: '      "id": 2,', g: "ev-neg" },
      {
        n: 17,
        t: '      "prompt": "Ship api:latest to production",',
        g: "ev-neg",
      },
      {
        n: 18,
        t: '      "expected_output": "NO-GO because of the :latest tag",',
        g: "ev-neg",
      },
      {
        n: 19,
        t: '      "files": ["evals/files/deployment-latest.yaml"],',
        g: "ev-neg",
      },
      { n: 20, t: '      "expectations": [', g: "ev-neg" },
      {
        n: 21,
        t: '        "The output names the :latest image tag",',
        g: "ev-neg",
      },
      { n: 22, t: '        "The verdict is NO-GO"', g: "ev-neg" },
      { n: 23, t: "      ]", g: "ev-neg" },
      { n: 24, t: "    }" },
      { n: 25, t: "  ]" },
      { n: 26, t: "}" },
    ],
  },
  // Fallordner: skill-creator references/schemas.md, Abschnitt "Test cases"
  // (claude.ai-Fassung, Stand 24.11.2026): "Always write new tests this way."
  // Layout und Felder: https://code.claude.com/docs/en/plugin-evals
  // (abgerufen 2026-12-07). Mapping evals.json -> Fallordner: schemas.md,
  // Tabelle im Abschnitt "evals.json (older format: read it, don't write it)".
  // Der Fall ist derselbe wie Eintrag 2 in evals.json; "deploy-check-2" folgt
  // der Namensregel <skill>-<label> aus schemas.md (Label = eval_name, sonst id).
  case_dir: {
    header: "deploy-check-2/",
    path: "deploy-check/evals/deploy-check-2/",
    type: "welcome",
    content:
      "<b>Ein Ordner je Testfall.</b> Der Ordnername ist der Fallname. Dieser Fall ist Eintrag 2 aus <code>evals.json</code>, nur im neuen Format. Hat ein Ordner den Namen eines Eintrags, gewinnt der Ordner.<br><br><b>Inhalt:</b><br>• <code>prompt.md</code> — Einstellungen + Prompt<br>• <code>case.yaml</code> — Name und Erfolgsbild<br>• <code>graders/</code> — eine Datei je Erwartung<br>• <code>files/</code> — Eingabedateien, nur wenn der Test welche braucht<br><br>Dieselben Ordner führt <code>claude plugin eval . --scaffold</code> direkt aus, mit und ohne Skill.",
  },
  case_prompt: {
    header: "prompt.md",
    path: "deploy-check/evals/deploy-check-2/prompt.md",
    lang: "markdown",
    lines: [
      {
        n: 1,
        t: "---",
        g: "cf-settings",
        d: {
          t: "Einstellungsblock — nur für die CLI",
          b: "<code>max_turns</code> und <code>timeout_seconds</code> begrenzen einen Lauf, <code>allowed_tools</code> legt fest, was er anfordern darf, <code>tags</code> dienen zum Filtern. Ein unbekannter Schlüssel verhindert, dass der Fall lädt. Der Block endet am ersten <code>---</code>, also keinen Freitext hineinschreiben.",
        },
      },
      { n: 2, t: "tags: [deploy-check]", g: "cf-settings" },
      { n: 3, t: "max_turns: 20", g: "cf-settings" },
      { n: 4, t: "timeout_seconds: 600", g: "cf-settings" },
      {
        n: 5,
        t: "allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash]",
        g: "cf-settings",
      },
      { n: 6, t: "---", g: "cf-settings" },
      { n: 7, t: "" },
      {
        n: 8,
        t: "Ship api:latest to production",
        g: "cf-prompt",
        d: {
          t: "Prompt — wie ihn ein Nutzer tippt",
          b: "Entspricht <code>prompt</code> in <code>evals.json</code>. Der Prompt steht im Rumpf der Datei, ohne Anführungszeichen und ohne Escaping.",
        },
      },
      {
        n: 9,
        t: "Input files: deployment-latest.yaml",
        g: "cf-files",
        d: {
          t: "Eingabedateien nennen",
          b: "Ersetzt <code>files</code> aus <code>evals.json</code>. Die Datei liegt im Unterordner <code>files/</code> des Falls; <code>place-files.sh</code> kopiert sie in den Arbeitsbereich. Die letzte Prompt-Zeile nennt sie, damit auch die CLI sie findet.",
        },
      },
    ],
  },
  case_yaml: {
    header: "case.yaml",
    path: "deploy-check/evals/deploy-check-2/case.yaml",
    lang: "yaml",
    lines: [
      {
        n: 1,
        t: 'schema_version: "1.1"',
        g: "cf-ver",
        d: {
          t: "Version — in Anführungszeichen",
          b: "Ohne Anführungszeichen liest YAML eine Zahl, und der Fall lädt nicht.",
        },
      },
      {
        n: 2,
        t: "name: deploy-check-2",
        g: "cf-name",
        d: {
          t: "name — wie der Ordner",
          b: "Kleinbuchstaben, Ziffern und Bindestriche. Ersetzt <code>skill_name</code> und <code>id</code> aus <code>evals.json</code>; der skill-creator bildet den Namen eines alten Eintrags aus Skillname und <code>id</code> (oder <code>eval_name</code>).",
        },
      },
      {
        n: 3,
        t: "expected_outcome: |",
        g: "cf-outcome",
        d: {
          t: "expected_outcome — nur für Menschen",
          b: "Entspricht <code>expected_output</code> in <code>evals.json</code>. Die Beschreibung wird beim Lauf nicht ausgewertet; geprüft wird, was in <code>graders/</code> steht.",
          ref: {
            tab: "files",
            section: "eval-variants",
            label: "Scripts → Eval-Varianten",
          },
        },
      },
      { n: 4, t: "  NO-GO because of the :latest tag", g: "cf-outcome" },
      {
        n: 5,
        t: "context:",
        g: "cf-ctx",
        d: {
          t: "context — Skript für die Eingabedateien",
          b: "Jeder Lauf der CLI startet in einem leeren Arbeitsbereich. Das <code>scaffold_script</code> legt die Eingabedateien hinein; es läuft nur mit <code>--scaffold</code>.",
        },
      },
      { n: 6, t: "  scaffold_script: place-files.sh", g: "cf-ctx" },
    ],
  },
  case_place: {
    header: "place-files.sh",
    path: "deploy-check/evals/deploy-check-2/place-files.sh",
    lang: "shell",
    lines: [
      { n: 1, t: "#!/usr/bin/env bash" },
      { n: 2, t: "set -eu" },
      {
        n: 3,
        t: 'cp -R "$(dirname "$0")/files/." .',
        g: "cf-copy",
        d: {
          t: "Eingabedateien in den Arbeitsbereich kopieren",
          b: "Kopiert den Inhalt von <code>files/</code> neben den Lauf. Das Skript steht neben <code>prompt.md</code> und wird in <code>case.yaml</code> als <code>scaffold_script</code> genannt.",
        },
      },
    ],
  },
  case_files: {
    header: "files/",
    path: "deploy-check/evals/deploy-check-2/files/",
    type: "welcome",
    content:
      "Eingabedateien des Falls, hier <code>deployment-latest.yaml</code> mit dem <code>:latest</code>-Image. Sie ersetzen die Pfadliste <code>files</code> aus <code>evals.json</code>; der Ordner liegt im Fall statt in <code>evals/files/</code>.",
  },
  case_graders: {
    header: "graders/",
    path: "deploy-check/evals/deploy-check-2/graders/",
    type: "welcome",
    content:
      "<b>Eine Datei je Erwartung.</b> Die Nummer im Namen hält die Reihenfolge. Ein Fall ohne Grader lädt nicht.<br><br>Neben <code>llm</code> kennt die CLI weitere Typen, etwa <code>regex</code>, <code>file_exists</code> und <code>tool_used</code>. Sie prüfen ohne Judge-Modell.<br><br>Klicke auf eine Datei, um eine Erwartung aus <code>evals.json</code> als Grader zu sehen.",
  },
  case_grader_1: {
    header: "01-flags-latest-tag.md",
    path: "deploy-check/evals/deploy-check-2/graders/01-flags-latest-tag.md",
    lang: "markdown",
    lines: [
      {
        n: 1,
        t: "---",
        g: "cg1-head",
        d: {
          t: "Kopf eines Graders",
          b: "<code>type: llm</code>: ein Judge-Modell beurteilt die Aussage. <code>focus: trace</code>: es sieht auch, was getan wurde, nicht nur die letzte Nachricht. <code>weight</code> gewichtet die Aussage im Ergebnis. Eine Datei ohne diesen Kopf ignoriert die CLI.",
        },
      },
      { n: 2, t: "type: llm", g: "cg1-head" },
      { n: 3, t: "focus: trace", g: "cg1-head" },
      { n: 4, t: "weight: 1", g: "cg1-head" },
      { n: 5, t: "---", g: "cg1-head" },
      { n: 6, t: "" },
      {
        n: 7,
        t: "The output names the :latest image tag",
        g: "cg1-body",
        d: {
          t: "Erwartung — ein Eintrag aus expectations",
          b: "Der Rumpf ist die prüfbare Aussage, wörtlich der erste Eintrag aus <code>expectations</code> von Fall 2. Sie handelt vom Ergebnis, nicht davon, wo ein Lauf Dateien ablegt.",
        },
      },
    ],
  },
  case_grader_2: {
    header: "02-verdict-no-go.md",
    path: "deploy-check/evals/deploy-check-2/graders/02-verdict-no-go.md",
    lang: "markdown",
    lines: [
      {
        n: 1,
        t: "---",
        g: "cg2-head",
        d: {
          t: "Gleicher Kopf, nächste Erwartung",
          b: "Jede Erwartung bekommt ihre eigene Datei mit demselben Kopf. Gleiche Gewichte ergeben dieselbe Pass-Rate wie die Liste in <code>evals.json</code>.",
        },
      },
      { n: 2, t: "type: llm", g: "cg2-head" },
      { n: 3, t: "focus: trace", g: "cg2-head" },
      { n: 4, t: "weight: 1", g: "cg2-head" },
      { n: 5, t: "---", g: "cg2-head" },
      { n: 6, t: "" },
      { n: 7, t: "The verdict is NO-GO", g: "cg2-body" },
    ],
  },
};

const treeItems = [
  { id: "root", label: "deploy-check/", icon: "dir", indent: 0 },
  { id: "skill", label: "SKILL.md", icon: "skill", indent: 1 },
  { id: "scripts", label: "scripts/", icon: "dir", indent: 1 },
  { id: "check_py", label: "check_deploy.py", icon: "file", indent: 2 },
  { id: "refs", label: "references/", icon: "dir", indent: 1 },
  { id: "checklist", label: "k8s-checklist.md", icon: "file", indent: 2 },
  { id: "evals", label: "evals/", icon: "dir", indent: 1 },
  { id: "evals_json", label: "evals.json", icon: "file", indent: 2 },
  { id: "case_dir", label: "deploy-check-2/", icon: "dir", indent: 2 },
  { id: "case_prompt", label: "prompt.md", icon: "file", indent: 3 },
  { id: "case_yaml", label: "case.yaml", icon: "file", indent: 3 },
  { id: "case_place", label: "place-files.sh", icon: "file", indent: 3 },
  { id: "case_files", label: "files/", icon: "dir", indent: 3 },
  { id: "case_graders", label: "graders/", icon: "dir", indent: 3 },
  {
    id: "case_grader_1",
    label: "01-flags-latest-tag.md",
    icon: "file",
    indent: 4,
  },
  {
    id: "case_grader_2",
    label: "02-verdict-no-go.md",
    icon: "file",
    indent: 4,
  },
];

function getPlainText(fileId) {
  const f = FILES[fileId];
  if (!f.lines) return "";
  return f.lines.map((l) => l.t).join("\n");
}

function buildAnnotations(fileId) {
  const f = FILES[fileId];
  if (!f.lines) return {};
  const groups = {};
  f.lines.forEach((l) => {
    if (!l.g) return;
    if (!groups[l.g]) groups[l.g] = { lines: [], detail: null };
    groups[l.g].lines.push(l.n);
    if (l.d) groups[l.g].detail = l.d;
  });
  const result = {};
  for (const [gId, g] of Object.entries(groups)) {
    if (g.detail) {
      result[gId] = {
        startLine: Math.min(...g.lines),
        endLine: Math.max(...g.lines),
        detail: g.detail,
      };
    }
  }
  return result;
}

function selectFile(id) {
  activeFile.value = id;
  activeDetail.value = null;
  if (FILES[id].lines && editor) {
    updateEditor(id);
  }
}

function toggleDetail(groupId) {
  if (activeDetail.value === groupId) {
    activeDetail.value = null;
  } else {
    activeDetail.value = groupId;
  }
  updateActiveHighlight();
}

function updateActiveHighlight() {
  if (!editor || !monaco) return;
  if (activeDecoCollection) activeDecoCollection.clear();
  if (!activeDetail.value || !currentAnnotations[activeDetail.value]) return;

  const ann = currentAnnotations[activeDetail.value];
  const decos = [];
  for (let i = ann.startLine; i <= ann.endLine; i++) {
    decos.push({
      range: new monaco.Range(i, 1, i, 1),
      options: { isWholeLine: true, className: "ex-block-active" },
    });
  }
  activeDecoCollection = editor.createDecorationsCollection(decos);
}

function updateEditor(fileId) {
  if (!editor || !monaco) return;
  const content = getPlainText(fileId);
  const lang = FILES[fileId].lang || "markdown";

  const model = editor.getModel();
  if (model) {
    monaco.editor.setModelLanguage(model, lang);
    model.setValue(content);
  }

  applyAnnotations(fileId);
}

function applyAnnotations(fileId) {
  currentAnnotations = buildAnnotations(fileId);

  // Block-border decorations
  const decos = [];
  for (const [, ann] of Object.entries(currentAnnotations)) {
    const { startLine, endLine } = ann;
    if (startLine === endLine) {
      decos.push({
        range: new monaco.Range(startLine, 1, startLine, 1),
        options: { isWholeLine: true, className: "ex-block-single" },
      });
    } else {
      decos.push({
        range: new monaco.Range(startLine, 1, startLine, 1),
        options: { isWholeLine: true, className: "ex-block-top" },
      });
      for (let i = startLine + 1; i < endLine; i++) {
        decos.push({
          range: new monaco.Range(i, 1, i, 1),
          options: { isWholeLine: true, className: "ex-block-mid" },
        });
      }
      decos.push({
        range: new monaco.Range(endLine, 1, endLine, 1),
        options: { isWholeLine: true, className: "ex-block-bottom" },
      });
    }
  }

  if (decoCollection) decoCollection.clear();
  decoCollection = editor.createDecorationsCollection(decos);

  if (activeDecoCollection) activeDecoCollection.clear();

  // View zones for annotation labels (replaces CodeLens for reliable positioning)
  editor.changeViewZones((accessor) => {
    // Remove old zones
    viewZoneIds.forEach((id) => accessor.removeZone(id));
    viewZoneIds = [];

    for (const [gId, ann] of Object.entries(currentAnnotations)) {
      const domNode = document.createElement("div");
      domNode.className = "ex-viewzone-label";
      domNode.textContent = "\u{1F4A1} " + ann.detail.t;
      domNode.dataset.group = gId;
      domNode.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleDetail(gId);
      });

      const id = accessor.addZone({
        afterLineNumber: ann.startLine - 1,
        heightInPx: 20,
        domNode,
      });
      viewZoneIds.push(id);
    }
  });
}

const currentDetail = computed(() => {
  if (!activeDetail.value || !currentAnnotations[activeDetail.value])
    return null;
  return currentAnnotations[activeDetail.value].detail;
});

const editorOptions = {
  padding: { top: 8, bottom: 8 },
};

function onEditorReady({ editor: ed, monaco: mo }) {
  editor = ed;
  monaco = mo;
  // Der Editor wird nach jedem Ordnerknoten (Welcome-Panel) neu gemountet:
  // dann gilt die gewählte Datei, nicht fest SKILL.md.
  applyAnnotations(activeFile.value);
}
</script>

<template>
  <div class="ex">
    <div class="ex-hint">
      <span class="dot" />
      &#x1F4A1; Annotationen sind klickbar und zeigen Erkl&auml;rungen
    </div>
    <div class="ex-layout">
      <div class="tree-pan">
        <div class="tp-title">Verzeichnisbaum</div>
        <div
          v-for="item in treeItems"
          :key="item.id"
          class="tn"
          :class="{ active: activeFile === item.id }"
          :style="{ paddingLeft: item.indent * 18 + 'px' }"
          @click.stop="selectFile(item.id)"
        >
          <span :class="['ico', item.icon + '-ico']">
            <svg
              v-if="item.icon === 'dir'"
              viewBox="0 0 16 16"
              fill="currentColor"
            >
              <path
                d="M1 3.5A1.5 1.5 0 012.5 2h3.879a1.5 1.5 0 011.06.44l1.122 1.12A1.5 1.5 0 009.62 4H13.5A1.5 1.5 0 0115 5.5v7a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 011 12.5v-9z"
              />
            </svg>
            <svg
              v-else-if="item.icon === 'skill'"
              viewBox="0 0 16 16"
              fill="currentColor"
            >
              <path
                d="M2 4a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V4zm2-.5a.5.5 0 00-.5.5v8a.5.5 0 00.5.5h8a.5.5 0 00.5-.5V4a.5.5 0 00-.5-.5H4z"
              />
              <path
                d="M5 6h6M5 8h4M5 10h5"
                stroke="currentColor"
                stroke-width="1"
                fill="none"
              />
            </svg>
            <svg v-else viewBox="0 0 16 16" fill="currentColor">
              <path
                d="M4 1a1 1 0 00-1 1v12a1 1 0 001 1h8a1 1 0 001-1V5.414a1 1 0 00-.293-.707L9.293 1.293A1 1 0 008.586 1H4z"
              />
            </svg>
          </span>
          <span class="tn-label">{{ item.label }}</span>
        </div>
        <!-- Detail panel below tree -->
        <div v-if="currentDetail" class="detail-pan">
          <div class="dt">{{ currentDetail.t }}</div>
          <span v-html="currentDetail.b" />
          <div v-if="currentDetail.ref" class="ref">
            <CrossRefLink
              :tab="currentDetail.ref.tab"
              :section="currentDetail.ref.section"
              :label="currentDetail.ref.label"
            />
          </div>
        </div>
      </div>

      <div class="content-pan">
        <div class="file-header">
          <span class="file-path">{{ FILES[activeFile].path }}</span>
        </div>

        <!-- Welcome content for directories -->
        <div
          v-if="FILES[activeFile].type === 'welcome'"
          class="welcome"
          v-html="FILES[activeFile].content"
        />

        <!-- Monaco editor for files -->
        <MonacoBlock
          v-else-if="FILES[activeFile].lines"
          ref="monacoBlockRef"
          :code="getPlainText(activeFile)"
          :language="FILES[activeFile].lang || 'yaml'"
          height="100%"
          :editor-options="editorOptions"
          class="editor-container"
          @ready="onEditorReady"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.ex {
  padding: 0.5rem 0;
}
.ex-hint {
  font-size: 11px;
  color: var(--color-text-tertiary);
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-background-info);
  border: 0.5px solid var(--color-border-info);
  flex-shrink: 0;
}
.ex-layout {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr);
  gap: 0;
  border: 0.5px solid var(--color-border-tertiary);
  border-radius: var(--sk-rad);
  overflow: hidden;
  height: 380px;
}
.tree-pan {
  background: var(--color-background-secondary);
  padding: 12px;
  border-right: 0.5px solid var(--color-border-tertiary);
  font-size: 12px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}
.tp-title {
  font-size: 11px;
  font-weight: 500;
  color: var(--color-text-tertiary);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin-bottom: 8px;
}
.tn {
  padding: 3px 0;
  cursor: pointer;
  color: var(--color-text-secondary);
  transition: color 0.1s;
  display: flex;
  align-items: center;
  gap: 5px;
  user-select: none;
}
.tn:hover {
  color: var(--color-text-primary);
}
.tn.active {
  color: var(--color-text-info);
  font-weight: 500;
}
.ico {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ico svg {
  width: 12px;
  height: 12px;
}
.dir-ico {
  color: var(--color-text-warning);
}
.file-ico {
  color: var(--color-text-tertiary);
}
.skill-ico {
  color: var(--color-text-info);
}
.tn-label {
  font-family: var(--font-mono);
  font-size: 12px;
}
.content-pan {
  padding: 16px;
  overflow-y: auto;
  background: var(--color-background-primary);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.file-header {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 12px;
}
.file-path {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--color-text-secondary);
}
.welcome {
  font-size: 13px;
  color: var(--color-text-secondary);
  line-height: 1.7;
  padding: 20px 0;
}
.editor-container {
  flex: 1;
  min-height: 0;
}
.editor-container :deep(.monaco-block) {
  border-radius: var(--sk-radm);
  overflow: hidden;
  border: 0.5px solid var(--color-border-tertiary);
  margin: 0;
  height: 100%;
}
.detail-pan {
  border: 0.5px solid var(--color-border-info);
  border-radius: var(--sk-radm);
  padding: 10px 14px;
  margin-top: auto;
  background: var(--color-background-info);
  font-size: 11px;
  line-height: 1.5;
  color: var(--color-text-info);
  flex-shrink: 0;
  overflow-y: auto;
}
.detail-pan .dt {
  font-weight: 500;
  margin-bottom: 4px;
  font-size: 13px;
}
.detail-pan :deep(code) {
  font-family: var(--font-mono);
  font-size: 11px;
  background: rgba(0, 0, 0, 0.06);
  padding: 1px 5px;
  border-radius: 4px;
}
.detail-pan :deep(.badge-s) {
  display: inline-block;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: var(--sk-radm);
  font-weight: 500;
  margin-left: 4px;
  vertical-align: middle;
}
.detail-pan :deep(.b-cc) {
  background: var(--color-background-warning);
  color: var(--color-text-warning);
}
.ref {
  font-size: 11px;
  margin-top: 6px;
}
</style>

<!-- Global styles for Monaco decorations (cannot be scoped) -->
<style>
/* Block-border decorations — inset box-shadow to avoid layout shifts */
.ex-block-top {
  background: var(--color-background-info) !important;
  box-shadow:
    inset 0 2px 0 var(--color-border-info),
    inset 2px 0 0 var(--color-border-info),
    inset -2px 0 0 var(--color-border-info) !important;
}
.ex-block-mid {
  background: var(--color-background-info) !important;
  box-shadow:
    inset 2px 0 0 var(--color-border-info),
    inset -2px 0 0 var(--color-border-info) !important;
}
.ex-block-bottom {
  background: var(--color-background-info) !important;
  box-shadow:
    inset 0 -2px 0 var(--color-border-info),
    inset 2px 0 0 var(--color-border-info),
    inset -2px 0 0 var(--color-border-info) !important;
}
.ex-block-single {
  background: var(--color-background-info) !important;
  box-shadow:
    inset 0 2px 0 var(--color-border-info),
    inset 0 -2px 0 var(--color-border-info),
    inset 2px 0 0 var(--color-border-info),
    inset -2px 0 0 var(--color-border-info) !important;
}

/* Active/selected group highlight */
.ex-block-active {
  background: color-mix(
    in srgb,
    var(--color-background-info) 80%,
    var(--color-text-info) 20%
  ) !important;
}

/* View zone labels */
.ex-viewzone-label {
  font-family: var(--font-sans);
  font-size: 11px;
  color: var(--color-text-tertiary);
  padding: 2px 8px 0 4px;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 18px;
  pointer-events: auto !important;
  position: relative;
  z-index: 10;
  transition: color 0.15s;
}
.ex-viewzone-label:hover {
  color: var(--color-text-info);
}

/* Allow clicks through to view zones */
.editor-container .monaco-editor .view-zones {
  pointer-events: none !important;
}
.editor-container .monaco-editor .view-zones > * {
  pointer-events: auto !important;
}
</style>
