<script setup>
import CollapsibleSection from "./CollapsibleSection.vue";
import MonacoBlock from "@shared/components/MonacoBlock.vue";

const codeSkillDir = `# Im SKILL.md referenzieren:
Nutze das Skript unter
\${CLAUDE_SKILL_DIR}/scripts/extract_pdf.py`;

const codeBad = `data = process_invoices(...)
# 500 KB JSON direkt auf stdout
print(json.dumps(data, indent=2))
print(f"DEBUG: {len(data)} Rechnungen")
print(f"Verarbeitung in {elapsed}s")`;

const codeGood = `data = process_invoices(...)
out = Path("/tmp/invoices.json")
out.write_text(json.dumps(data))

# Nur das Nötigste auf stdout
print(f"Ergebnis: {out}")
print(f"{len(data)} Rechnungen OK")`;

const codeDynamic = `# Statt:    !\`kubectl get pods -o json\`          (kann >100KB sein)
# Besser:   !\`kubectl get pods -o custom-columns=NAME:.metadata.name,STATUS:.status.phase\`
# Oder:     !\`./scripts/pod-summary.sh\`           (Wrapper, der filtert)`;
</script>

<template>
  <div>
    <CollapsibleSection
      id="patterns"
      title="Drei Implementierungsmuster"
      :open="false"
    >
      <div class="cmp-grid">
        <div class="cmp-card">
          <h4><span class="badge badge-opt">A</span> Prompt-Only</h4>
          <p>
            Nur Markdown-Anweisungen. Für Brand-Guidelines, Coding-Standards,
            Review-Checklisten.
          </p>
        </div>
        <div class="cmp-card">
          <h4><span class="badge badge-ext">B</span> Prompt + Scripts</h4>
          <p>
            Markdown plus Python/JS-Skripte. Für PDF/Excel-Manipulation,
            Datenverarbeitung.
          </p>
        </div>
      </div>
      <div class="cmp-grid">
        <div class="cmp-card cmp-full">
          <h4>
            <span class="badge badge-req">C</span> MCP / Subagent-Integration
          </h4>
          <p>
            Ruft externe Services auf. Nutzt <code>allowed-tools</code> und
            <code>context: fork</code>.
          </p>
        </div>
      </div>
    </CollapsibleSection>

    <CollapsibleSection id="references-folder" title="References-Ordner">
      Enthält Referenzmaterial, das Claude <b>bei Bedarf liest</b>:
      <div class="pill-row">
        <span class="pill">Markdown-Docs</span
        ><span class="pill">API-Referenzen</span
        ><span class="pill">Schema-Definitionen</span
        ><span class="pill">Code-Beispiele</span
        ><span class="pill">Style Guides</span
        ><span class="pill">Templates</span>
      </div>
      <hr class="sep" />
      <b>Best Practices:</b> Dateien &gt;300 Zeilen: Inhaltsverzeichnis
      einfügen. Maximal eine Ebene tief verlinkt. Ungenutztes Material: entweder
      unnötig oder schlecht signalisiert.
    </CollapsibleSection>

    <CollapsibleSection
      id="token-hygiene"
      title="Scripts — Ausführung & Token-Hygiene"
      :open="false"
    >
      Skills können beliebige ausführbare Skripte enthalten. Claude führt sie
      via Bash aus — nur das <b>Output</b> gelangt in den Kontext.
      <MonacoBlock :code="codeSkillDir" language="markdown" height="76px" />
      <div class="callout callout-d">
        <b>Token-Hygiene: stdout/stderr = Kontextverbrauch!</b><br />Alles, was
        ein Skript auf die Konsole schreibt, landet im Kontextfenster und frisst
        Token-Budget. Verbose Logging, Debug-Output, lange JSON-Dumps —
        häufigster stiller Budgetkiller.
      </div>
      <b>Regel:</b> Nur das absolute Minimum auf stdout/stderr. Umfangreiche
      Ergebnisse in Dateien schreiben, nur Pfad referenzieren.
      <div class="vs-row">
        <div class="vs-col">
          <div class="vs-label dng">Schlecht — alles auf stdout</div>
          <MonacoBlock :code="codeBad" language="python" height="120px" />
        </div>
        <div class="vs-mid">vs.</div>
        <div class="vs-col">
          <div class="vs-label succ">Gut — Datei schreiben, Pfad ausgeben</div>
          <MonacoBlock :code="codeGood" language="python" height="160px" />
        </div>
      </div>
      <div class="callout callout-i">
        <b>Tipp: Dateityp je nach Anwendungsfall</b><br />Logs →
        <code>.log</code> | Strukturierte Daten → <code>.json</code>,
        <code>.parquet</code> | Reports → <code>.pdf</code>, <code>.md</code> |
        Tabellen → <code>.csv</code><br />Auf stdout: nur Pfad + Zusammenfassung
        + Fehlermeldungen.
      </div>
      <p>
        Dasselbe gilt für
        <b>Dynamic Context Injection</b> (<code>!`command`</code>):
      </p>
      <MonacoBlock :code="codeDynamic" language="bash" height="76px" />
    </CollapsibleSection>

    <CollapsibleSection id="cross-refs" title="Querverweise zwischen Skills">
      Direkte Cross-Referencing-Mechanismen sind
      <span class="warn">nicht explizit spezifiziert</span>. Ansätze:
      <hr class="sep" />
      <b>1. Namentliche Referenz</b> im Markdown-Body<br />
      <b>2. @Import</b> in CLAUDE.md (max 5 Ebenen) — nicht in AGENTS.md
      verfügbar<br />
      <b>3. Invocation Control:</b> <code>user-invocable: false</code><br />
      <b>4. Plugin-Namespacing:</b> <code>plugin-name:skill-name</code>
    </CollapsibleSection>

    <!-- Quellen:
         - skill-creator SKILL.md + references/schemas.md, Fassung von
           claude.ai (Stand 24.11.2026, geprüft 2026-12-07): neue Tests als
           Fallordner ("Always write new tests this way."), evals.json ist
           "older format: read it, don't write it", Ordner gewinnt bei
           gleichem Fallnamen. Die GitHub-Kopien zeigten am 2026-12-07 noch
           evals.json (letzte Änderung 2026-04):
           https://github.com/anthropics/claude-plugins-official/tree/main/plugins/skill-creator
           https://github.com/anthropics/skills/tree/main/skills/skill-creator
         - Ablauf, grading.json, benchmark.json, Trigger-Evals mit 20 Queries,
           60/40-Split, 3 Läufe je Query (abgerufen 2026-12-06): dieselbe SKILL.md
         - Fallordner-Layout: https://code.claude.com/docs/en/plugin-evals
           (abgerufen 2026-12-07)
         - Spec, optionale Ordner nur scripts/, references/, assets/:
           https://agentskills.io/specification (abgerufen 2026-12-06)
         - Leitfaden mit evals/evals.json und "assertions":
           https://agentskills.io/skill-creation/evaluating-skills
           (unverändert am 2026-12-07) -->
    <CollapsibleSection id="evals" title="Evals — Skills testen" :open="false">
      Evals prüfen, ob ein Skill tut, was er soll. Der
      <b>skill-creator</b> von Anthropic schreibt neue Testfälle als
      <b>Fallordner</b> unter <code>evals/</code> im Skill-Verzeichnis, einen
      Ordner je Test.
      <div class="pill-row">
        <span class="pill"><code>evals/&lt;fall&gt;/</code></span
        ><span class="pill"><code>prompt.md</code></span
        ><span class="pill"><code>case.yaml</code></span
        ><span class="pill"><code>graders/</code></span
        ><span class="pill"><code>files/</code></span>
      </div>
      <div class="callout callout-i">
        <b>Älteres Format: <code>evals/evals.json</code>.</b> Alle Tests in
        einer Datei (<code>skill_name</code>, <code>evals[].id</code>,
        <code>prompt</code>, <code>expected_output</code>, <code>files</code>,
        <code>expectations</code>). Der skill-creator liest sie weiter und führt
        sie mit den Ordnern zusammen, schreibt sie aber nicht mehr. Hat ein
        Ordner den Namen eines Eintrags, gewinnt der Ordner. Nur die Fallordner
        führt <code>claude plugin eval</code> direkt aus.
      </div>
      <b>Von <code>evals.json</code> zum Fallordner:</b><br />
      <code>prompt</code> → Rumpf von <code>prompt.md</code>;
      <code>expected_output</code> → <code>expected_outcome</code> in
      <code>case.yaml</code>; <code>files</code> → <code>files/</code>; jede
      Erwartung → eine Datei in <code>graders/</code>.
      <hr class="sep" />
      <b>Ablauf:</b><br />
      <b>1.</b> Je Testfall starten zwei Subagenten im selben Turn: einer mit
      Skill, einer ohne (oder mit der alten Version).<br />
      <b>2.</b> Ein Grader prüft jede Erwartung und schreibt
      <code>grading.json</code> mit <code>text</code>, <code>passed</code>,
      <code>evidence</code>.<br />
      <b>3.</b> <code>benchmark.json</code> fasst Pass-Rate, Zeit, Tokens und
      Delta zusammen; ein Viewer zeigt die Läufe.
      <div class="callout callout-i">
        <b>Trigger-Evals sind getrennt:</b> etwa 20 Queries
        <code>{query, should_trigger}</code>, aufgeteilt in 60&nbsp;% Training
        und 40&nbsp;% Test, jede Query 3-mal. Damit schärft der skill-creator
        die <code>description</code>.
      </div>
      <div class="callout">
        <b>Konvention, kein Standard:</b> Die Spec nennt als optionale Ordner
        nur <code>scripts/</code>, <code>references/</code> und
        <code>assets/</code>. Der Leitfaden auf agentskills.io beschreibt weiter
        <code>evals/evals.json</code>; dort heißt das letzte Feld
        <code>assertions</code>.
      </div>
    </CollapsibleSection>

    <!-- Quellen (alle abgerufen 2026-12-06):
         - Zweck: https://claude.com/resources/articles/improving-skill-creator-test-measure-and-refine-agent-skills
           ("testing turns a skill that seems to work into one you know works";
           Basismodell besteht ohne Skill -> Skill evtl. überflüssig)
         - claude plugin eval (ab Claude Code v2.1.269; Grader regex,
           tool_used, tool_order, file_exists, llm, baseline; 3 Läufe je Arm;
           WITH, W/OUT, Δ; CI-Gate): https://code.claude.com/docs/en/plugin-evals
         - Claude-Code-Doku, Stand 2026-12-07: "The two formats aren't
           interchangeable" (https://code.claude.com/docs/en/skills) und
           "neither tool reads the other's case files"
           (https://code.claude.com/docs/en/plugin-evals). Der skill-creator
           von claude.ai schreibt inzwischen das Fallordner-Layout der CLI
           (schemas.md); die Doku nennt das nicht.
         - skill-creator, Fassung claude.ai (Stand 2026-11-24): "(it does not
           read evals.json)" zu claude plugin eval, schemas.md
         - NVIDIA: https://docs.nvidia.com/skills/skillevaluator/eval-datasets
         - OpenAI Codex: https://developers.openai.com/blog/eval-skills
         - Copilot Evals (Preview, .eval.yaml):
           https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-evals
         Für Cursor, Gemini CLI und Antigravity fand die Recherche keine
         Skill-Evals; die Tabelle nennt sie deshalb nicht. -->
    <CollapsibleSection
      id="eval-variants"
      title="Eval-Varianten im Vergleich"
      :open="false"
    >
      Evals machen aus einem Skill, der zu funktionieren scheint, einen, der
      nachweislich funktioniert. Sie zeigen Regressionen nach Modell-Updates —
      und wann das Basismodell die Aufgabe auch ohne Skill löst.
      <table class="tbl">
        <thead>
          <tr>
            <th>Variante</th>
            <th>Datei / Format</th>
            <th>prüft was</th>
            <th>wozu</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>skill-creator: Output</td>
            <td>
              Fallordner <code>evals/&lt;fall&gt;/</code> mit
              <code>prompt.md</code>, <code>case.yaml</code>,
              <code>graders/</code>
            </td>
            <td>Ausgabe mit vs. ohne Skill; Pass-Rate, Zeit, Tokens</td>
            <td>Skill verbessern, Regressionen</td>
          </tr>
          <tr>
            <td>skill-creator: Output (älter)</td>
            <td><code>evals/evals.json</code> (<code>expectations</code>)</td>
            <td>wie oben; der skill-creator liest die Datei nur noch</td>
            <td>bestehende Tests weiter nutzen</td>
          </tr>
          <tr>
            <td>skill-creator: Trigger</td>
            <td>JSON-Liste <code>{query, should_trigger}</code></td>
            <td>Löst der Skill richtig aus? 60/40-Split, 3 Läufe</td>
            <td><code>description</code> schärfen</td>
          </tr>
          <tr>
            <td>agentskills.io-Leitfaden</td>
            <td><code>evals/evals.json</code> (<code>assertions</code>)</td>
            <td>Ausgabe mit vs. ohne Skill</td>
            <td>werkzeugneutral, nicht in der Spec</td>
          </tr>
          <tr>
            <td><code>claude plugin eval</code></td>
            <td>
              <code>evals/&lt;case&gt;/prompt.md</code> |
              <code>case.yaml</code> + <code>graders/</code>
            </td>
            <td>
              Grader <code>regex</code>, <code>tool_used</code>,
              <code>file_exists</code>, <code>llm</code> u.&nbsp;a.; WITH,
              W/OUT, Δ
            </td>
            <td>ganzes Plugin samt Skills, CI-Gate</td>
          </tr>
          <tr>
            <td>NVIDIA SkillEvaluator</td>
            <td>liest <code>evals/evals.json</code></td>
            <td>Ausgabe mit vs. ohne Skill</td>
            <td>externer Harness</td>
          </tr>
          <tr>
            <td>OpenAI Codex</td>
            <td>CSV-Prompts + <code>codex exec --json</code></td>
            <td>Verhalten aus den JSONL-Events</td>
            <td>eigenes Eval-Rezept</td>
          </tr>
          <tr>
            <td>GitHub Copilot Evals</td>
            <td><code>.eval.yaml</code></td>
            <td>erwartete Ausgabe und Dateiänderungen</td>
            <td>Projekt-Skills, VS-Code-Extension</td>
          </tr>
        </tbody>
      </table>
      <div class="note">
        Der skill-creator schreibt inzwischen das Fallordner-Layout, das
        <code>claude plugin eval</code> liest. <code>evals.json</code> liest nur
        der skill-creator, die CLI nicht. Die GitHub-Kopien des skill-creator
        zeigten am 07.12.2026 noch <code>evals.json</code>. Stand: 07.12.2026.
      </div>
    </CollapsibleSection>
  </div>
</template>

<style scoped>
.cmp-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 10px 0;
}
.cmp-card {
  border: 0.5px solid var(--color-border-tertiary);
  border-radius: var(--sk-radm);
  padding: 12px;
}
.cmp-card h4 {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 6px;
}
.cmp-card p {
  font-size: 12px;
  color: var(--color-text-secondary);
  line-height: 1.5;
}
.cmp-full {
  grid-column: 1 / -1;
}
.badge {
  display: inline-block;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: var(--sk-radm);
  font-weight: 500;
  margin-right: 4px;
}
.badge-req {
  background: var(--color-background-danger);
  color: var(--color-text-danger);
}
.badge-opt {
  background: var(--color-background-info);
  color: var(--color-text-info);
}
.badge-ext {
  background: var(--color-background-warning);
  color: var(--color-text-warning);
}
.pill-row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin: 6px 0;
}
.pill {
  font-size: 11px;
  padding: 3px 10px;
  border-radius: 20px;
  border: 0.5px solid var(--color-border-tertiary);
  color: var(--color-text-secondary);
}
.sep {
  border: none;
  border-top: 0.5px solid var(--color-border-tertiary);
  margin: 12px 0;
}
.callout {
  border-left: 3px solid var(--color-border-warning);
  background: var(--color-background-warning);
  padding: 10px 14px;
  border-radius: 0 var(--sk-radm) var(--sk-radm) 0;
  margin: 10px 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--color-text-warning);
}
.callout-d {
  border-left-color: var(--color-border-danger);
  background: var(--color-background-danger);
  color: var(--color-text-danger);
}
.callout-i {
  border-left-color: var(--color-border-info);
  background: var(--color-background-info);
  color: var(--color-text-info);
}
.vs-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 8px;
  align-items: start;
  margin: 10px 0;
}
.vs-col {
  font-size: 12px;
  line-height: 1.6;
}
.vs-label {
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.3px;
  margin-bottom: 4px;
}
.vs-mid {
  color: var(--color-text-tertiary);
  font-size: 18px;
  padding-top: 18px;
}
.dng {
  color: var(--color-text-danger);
}
.succ {
  color: var(--color-text-success);
}
.warn {
  color: var(--color-text-warning);
}
/* .tbl und .note wie in SkillMdPanel.vue */
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  margin: 8px 0;
}
.tbl th {
  text-align: left;
  padding: 6px 10px;
  border-bottom: 0.5px solid var(--color-border-tertiary);
  color: var(--color-text-tertiary);
  font-weight: 500;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}
.tbl td {
  padding: 6px 10px;
  border-bottom: 0.5px solid var(--color-border-tertiary);
  vertical-align: top;
}
.tbl tr:last-child td {
  border-bottom: none;
}
.note {
  font-size: 12px;
  color: var(--color-text-tertiary);
  font-style: italic;
  margin-top: 6px;
}
</style>
