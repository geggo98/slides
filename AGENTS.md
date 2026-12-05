# Repository Guide for Coding Agents

**This is the repo-wide source.** `CLAUDE.md` is a one-line `@AGENTS.md`
include, so Claude Code, the Codex CLI and anything else that looks for one of
the two conventional names reads the same text. Put new guidance **here**, never
into `CLAUDE.md`.

One subtree carries its own, in the same shape: `shared/quiz/AGENTS.md` holds
the quiz-authoring conventions (option schema, difficulty pyramid, section
naming) and `shared/quiz/CLAUDE.md` includes it. Read it before touching a
deck's `components/quiz-questions.json`. Any further nested guidance follows the
same pattern — content in `AGENTS.md`, a one-line `CLAUDE.md` beside it.

## Project Overview

Multi-presentation Slidev setup. Each talk lives in its own top-level directory (e.g. `talk-a/`, `talk-b/`) containing a `slides.md`. Built presentations are deployed to GitHub Pages with a generated landing page.

## Development Environment

Uses **devenv** (Nix-based) to provide Bun. Enter the shell with `devenv shell`
or use direnv.

**Then run `devenv tasks run slides:install` once.** Both git hooks execute out
of `node_modules` (`bun run prettier`, `bun run eslint`), so on a fresh clone
every commit fails until it exists. That is the first thing to check when a
commit fails right after cloning.

### The `devenv` Input Is Pinned

`devenv.yaml` pins the devenv modules to a release tag:

```yaml
devenv:
  url: github:cachix/devenv/v2.4.0?dir=src/modules
```

Without that entry devenv injects `github:cachix/devenv?dir=src/modules` — no
ref, so every `devenv update` jumps to `main` HEAD. Modules from `main` may
call CLI primops (`loadDotenv`, for one) that an older installed CLI does not
provide, and evaluation then fails with an undefined-variable error. Modules
older than the CLI are the supported direction, so a release tag is the safe
pin: the tag must be **≤** the installed CLI (`devenv version`).

**CI's devenv CLI is pinned to the same commit**, by rev rather than a
movable tag (`.github/workflows/deploy.yml`, "Install devenv" step) — both for
supply-chain safety (a floating install can silently start running unreviewed
code; a signed, content-addressed store path can't) and to keep CI and this
machine's local nix-darwin-installed CLI (`devenv version`) on the exact same
build. Before this pin, that step ran the floating `nix profile add
nixpkgs#devenv`, which drifted past the devenv.yaml module pin sometime
between 2026-09-20 and 2026-09-24 and broke the build with a Nix eval error
unrelated to any change in the repo — the incident that prompted pinning it.

To raise it: put the new tag in `devenv.yaml`, then `devenv update devenv` —
naming the input keeps the bump to that one node — and read the new rev out
of `devenv.lock`'s `nodes.devenv.locked.rev` into the CI workflow's "Install
devenv" step (`github:cachix/devenv/<rev>#devenv`, with a `# vX.Y.Z` comment).
Before pushing, confirm the exact rev is actually prebuilt on
`devenv.cachix.org` (`curl -sf https://devenv.cachix.org/<32-char store-path
hash>.narinfo`, hash from `nix eval --raw
"github:cachix/devenv/<rev>#devenv.outPath"`) — otherwise CI compiles the
devenv CLI from source instead of fetching a signed binary. If raising the pin
also means the local machine should move, that CLI is nix-darwin-managed
outside this repo; bump it there separately, not here.

Run **`devenv update` without an argument only deliberately**: it also moves
`nixpkgs`, which changes `pkgs.playwright-driver` and silently breaks its
pairing with the pinned `playwright` npm version (see the Playwright section
below). It does **not** move the formatter — the prettier hook runs the repo's
own binary, so a `nixpkgs` bump can no longer reformat the tree behind your
back (see Formatting).

## Common Commands

**For anything the build pipeline does, prefer devenv tasks** over direct
`bun run` — they resolve their own dependencies and keep the Claude Code
allow-list small. Tests, linting and formatting have no task; call those
through `bun run`, which is what the git hooks do too.

```sh
devenv tasks run slides:deploy       # full build pipeline: install → build all talks → landing page
bun run test                         # vitest: shared/, deploy/ and the decks' components/lib/
bun run eslint --fix <files>         # same linter the pre-commit hook runs on *.vue
bun run typecheck                  # vue-tsc over decks, shared/ and the tracked scripts (~6 s)
```

Run `bun run test` before committing anything under `shared/`, `deploy/` or a
deck's `components/lib/`. It takes seconds; the slide overflow check is the one
that needs a running dev server, these do not.

### Type Checking (`vue-tsc`)

`bun run typecheck` checks every deck's `components/`, `layouts/`, `setup/` and
`data/`, `shared/`, `deploy/` and the **tracked** `playwright-tests/*.ts` against
the strict `tsconfig.json` (`noUncheckedIndexedAccess` included). It must report
zero errors; the pre-commit hook enforces that for staged `.vue`/`.ts` files and
CI only warns.

- **A new Playwright script that should stay** is picked up automatically once
  `git add -f`ed — it is then checked. Untracked scratch scripts are not part of
  the program on purpose (most of them predate the strict flags).
- **`@slidev/client` is typed by a stub**, `shared/types/slidev-client.d.ts`
  (via `paths` in `tsconfig.json`; Vite and Vitest ignore `paths`, so runtime is
  untouched). The real client ships `.ts` sources, and their ~70 strict-mode
  errors cannot be fixed from here. A component that needs another Slidev API
  member adds it to the stub; `shared/__tests__/slidev-client-stub.test.ts`
  checks every stub name against the installed client.
- **Fix an index access with `!` at the source** (the computed or const that
  the template reads) once you have checked why the index is in range — not with
  `?.`, `?? ""` or a `v-if` in the template, which add paths that never run and
  hide a real failure.
- **`aria-label` on a component** is typed as an HTML attribute, not as the
  `ariaLabel` prop: write `:ariaLabel=` when the prop is declared.
- The editor shows the same diagnostics: `Vue.volar` is in
  `.vscode/extensions.json`.

### Starting the Dev Server

The Slidev dev server requires a full TTY and **will not start as a sub-process of the agent**. Use this workflow instead:

1. **Check for a running server** using the `find-slidev-port.sh` script from the **/slidev** skill.
2. **If no server is running**, use the **/tmux** skill to start one in a persistent tmux session:
   ```sh
   bun run dev -- --port 3031 ./<talk-directory>/slides.md
   ```
   Always specify `--port` so the server URL is known.

**Dev console**: In the devenv tasks TUI, select a task with the cursor keys and press **Ctrl-e** to expand its logs.

## Architecture

- **Talk directories**: Any top-level directory containing a `slides.md` is treated as a presentation. The build script in `devenv.nix` auto-discovers them.
- **`playwright-tests/`**: Scratch directory for Playwright debug scripts and screenshots. Git-ignored by default; `git add -f` individual files to keep them.
- **`deploy/`**: Post-build step for GitHub Pages, run by the `slides:spa-redirect` task. `spa-scripts.ts` generates `dist/404.html` plus the per-deck restore script injected into each `index.html`; `inject-spa.ts` writes them out. Together they make a reload of a deep link (`/<base>/<talk>/41`, a `routeAlias`, `presenter/…`) survive on a host that can't rewrite URLs. The contract: the `__spa` parameter carries the **full** path including the base — `deploy/__tests__/spa-redirect.test.ts` round-trips it, `playwright-tests/spa-deep-link-check.ts` checks the built `dist/` end-to-end.
- **devenv.nix**: Defines the build pipeline as chained devenv tasks (`slides:install` → `slides:build` → `slides:spa-redirect` → `slides:landing-page` → `slides:deploy`). `SLIDES_BASE_PATH` env var controls the URL base path (defaults to `slides`, overridden in CI to the repo name).
- **CI**: `.github/workflows/deploy.yml` builds via `devenv tasks run slides` and deploys to GitHub Pages.
- **No file under `components/` may share a name with a component.** Slidev registers every `.vue`, `.md`, `.js`, `.ts`, `.jsx` and `.tsx` file there as a component, recursively and including `components/lib/`. The name is the file name without extension, ignoring case, `-` and `_`. A clash makes the dev server warn `has naming conflicts with other components, ignored.` and drop one of the files. Name logic modules with a suffix (`contextHygieneLogic.ts`, `codexEffortMath.ts`) or keep them outside `components/`; test files (`*.test.ts`) never clash. Origin: on 23.11.2026, `contextHygiene.ts` and `erosionChain.ts` clashed with `ContextHygiene.vue` and `ErosionChain.vue` in `agents-details` and were renamed. `shared/__tests__/componentNames.test.ts` guards every deck and local theme in `bun run test`. An ESLint rule would not fit: ESLint sees one file at a time and has no built-in check for name equivalence across files.

## Adding a New Talk

Create a new top-level directory with a `slides.md` file. It will be automatically discovered by the build pipeline. The frontmatter `title:` field is used for the landing page link text.

To use shared components via the `@shared/*` alias (e.g. `import MonacoBlock from "@shared/components/MonacoBlock.vue"`), **copy a `vite.config.ts` from an existing talk** into the new directory. Slidev merges a `vite.config.ts` from each root — theme, addons and the deck directory — never the repo root, so a plain deck needs its own copy for the alias to resolve at build/dev time. The alias-only file is identical across talks (it points `@shared` one level up to `shared/`); a lightning deck gets the alias from the theme and needs its own file only for extra settings such as `optimizeDeps.exclude` (see Lightning-Talk-Theme).

## Weekly Leaderboard Snapshots (Artificial Analysis, DesignArena)

The slide `pareto-heute` in `20260408-agents-details` (Artificial Analysis and
DesignArena data, and the product catalogs behind its presets) is refreshed weekly by a Claude Code cloud routine (`/schedule`) that follows
`20260408-agents-details/data/artificialanalysis/UPDATE.md` and opens a PR —
it never pushes to `main`. The runbook is the single source for that job;
change the procedure there, not in the routine's prompt.

- A snapshot switch touches one place: the board import, `AA_BOARD` and
  `AA_STAND` in `components/aaData.ts`. `paretoVariants.test.ts` fails until
  all three match the newest entry of `data/artificialanalysis/index.ndjson`,
  so a bare `fetch.ts` run leaves the suite red on purpose.
- `components/lib/codexEffortMath.ts` stays pinned to the 01.10.2026 board;
  its prices and notes are dated, and moving factors would contradict them.
- Since late October 2026 AA reports Intelligence Index **v5** for only part
  of the models. `migrateV4` in `aaData.ts` fills the gaps from the last v4
  board (01.10.2026) via a power-law fit refitted on every run; those points
  render hollow with „≈“. Never mix raw v4 and v5 numbers on one chart.
- The same run refreshes the product catalogs (`data/toolcatalogs/fetch.ts`).
  A source that no longer parses is researched by hand and archived with
  `fetch.ts --manual <tool> <list.json>` (evidence per model); Junie is
  hand-maintained in `junie.json`.
- The scraper reads only the page's public `initialModels`. The page also
  ships an encrypted data file; it is deliberately not read — the encryption
  is an anti-scraping measure.
- DesignArena (board „Overall Agentic“, Elo from blind votes) is the second
  source, views `da-cost` and `da-speed`. `data/designarena/fetch.ts` reads
  the leaderboard page's RSC payload — never `/api/`, which `robots.txt`
  disallows. A snapshot switch is the same one-place edit in
  `components/daData.ts` (import, `DA_BOARD`, `DA_STAND`), guarded by
  `daData.test.ts`. The time axis exists only for older models; that is the
  source, not a bug.
- Every fetched state of both boards is kept: `index.ndjson` keyed by content
  sha256, files listed in `.prettierignore`, and `daData.test.ts` checks that
  each indexed file still hashes to its entry. That archive is what a later
  time series (like the DeepSWE history slide) will be built from.
- The cloud has no browser for the overflow check. Before merging such a PR,
  run `check-slide-overflow.sh` for the slide locally (see below).

## Lightning-Talk-Theme

Lightning Talks bekommen ein eigenes Erscheinungsbild — ein lokales Slidev-Theme
unter `shared/slidev-themes/lightning/` (nicht `shared/theme/`, das ist das
Token-Vokabular aller Decks). Ein Deck schaltet es im Headmatter ein:

```yaml
theme: ../shared/slidev-themes/lightning
badgeNote: DuckDB als Beispiel # optional, Zusatz im Abzeichen der Titelfolie
```

Der Pfad wird relativ zum Deck-Verzeichnis aufgelöst. Verzeichnisname nach
Konvention `YYYYMMDD-lightning-talk-<thema>` — das Datumspräfix ist Pflicht
(`shared/__tests__/talks.test.ts` und der Overflow-Hook matchen darauf), und
kein Emoji: der Name ist URL-Pfad, PDF-Dateiname und Shell-Argument, und
`deploy/spa-scripts.ts` vergleicht ihn roh mit dem prozentkodierten
`location.pathname`.

Was das Theme mitbringt, damit ein Lightning-Deck **nichts davon selbst**
braucht:

- Fonts Inter/0xProto samt `@font-face` (relativer `url()` auf
  `shared/fonts/`, Vite hasht ihn) — kein `public/fonts`-Symlink, keine
  `style.css` dafür. Ausnahme: ein Deck mit `MonacoBlock` behält den Symlink,
  dessen scoped `@font-face` zeigt auf `/fonts/…`.
- Ein eigener, vollständiger Token-Satz in `styles/tokens.css` (dieselben
  `--color-*`-Namen wie `shared/theme/tokens.ts`, plus `--lt-*`). **Keine
  `setup/main.ts` mit `SlidevTokens.vue`-Import anlegen** — das Theme
  registriert `Callout`, `TalkXref` und `TalkXrefPanel` bereits global; eine
  zweite Registrierung gibt eine Vue-Warnung. `usePalette()` liest weiter
  `shared/theme/tokens.ts`, ist hier also nicht deckungsgleich.
- Den `@shared`-Alias (`vite.config.ts` des Themes). Die `vite.config.ts` des
  Decks bleibt nur nötig, wenn sie mehr tut (etwa `optimizeDeps.exclude`).
- Layouts `cover` (Abzeichen + Blitz; `badge: false` blendet aus, ein String
  ersetzt das Label), `section`, `end` (hell/dunkel). `intro`, `fact`, `quote`
  und `statement` bleiben verfügbar — Slidev bringt sie als Builtins mit, das
  Theme importiert nur ihre Gestaltung aus dem Default-Theme (`intro.ts` hält
  dessen zentrierende Variante fest).
- Fortschrittsbalken (Zeitbudget bis zur ersten `layout: end`-Folie) und
  Footer aus `global-top.vue`; Presenter-Timer als Countdown über die
  Defaults `duration: 8min`, `timer: countdown` — ein Deck überschreibt
  `duration:` im Headmatter, das Abzeichen liest denselben Wert.
- `themeConfig.badge` als Label. Achtung: `themeConfig:` im Headmatter ersetzt
  das Theme-Objekt komplett (Slidev merged nicht tief), also alle Keys setzen.

Der Kontrast-Wächter `shared/slidev-themes/lightning/__tests__/tokens.test.ts`
läuft mit `bun run test`. Nach einer Theme-Änderung den Overflow-Check gegen
**jedes** Deck fahren, das das Theme nutzt — der Stop-Hook listet sie auf,
von Hand findet sie `grep -l 'slidev-themes/lightning' */slides.md`. Commit-Scope für das Theme
ist `shared`, für das Deck sein Kurzname.

## Debugging with Playwright

Follow the guidelines in the **/slidev** skill for Playwright testing. Key rule: use the **Write tool** to create scripts in `playwright-tests/` and run them with `bun run` — never use heredocs, shell redirects, or `/tmp`.

### Textmaße erst nach dem Laden der Schrift messen

Der Code-Font 0xProto lädt asynchron und nur auf Anforderung. Wer direkt nach
`networkidle` eine `getBoundingClientRect()` von SVG- oder Code-Text nimmt,
misst mit einiger Wahrscheinlichkeit die Fallback-Monospace (Menlo/SF Mono:
Zelle 1,15 em, Vorschub 0,60 em) statt 0xProto (Zelle 1,51 em, Vorschub
0,62 em) — gemessen am 04.09.2026 in `agents-details`, wo die Labels bis
Station 4 einer Folie in der einen und ab Station 5 in der anderen Schrift
standen. Vor jeder Textmessung deshalb:

```js
await document.fonts.load('12px "0xProto"');
await document.fonts.ready;
// und prüfen: [...document.fonts].some(f => f.family.includes("0xProto") && f.status === "loaded")
```

Fehlt der Eintrag in `document.fonts` ganz, hat das Deck kein `@font-face`
für die Schrift — dann hilft kein Warten. Decks ohne Monaco-Block brauchen
die Regel in ihrer eigenen `style.css` (Muster: `20260711-sre-simulations`,
`20260408-agents-details`) — außer Lightning-Decks, dort liefert das Theme das
`@font-face` (`shared/slidev-themes/lightning/styles/fonts.css`). `playwright-tests/font-metrics.ts` misst Zelle
und Tinte, `playwright-tests/label-box-check.ts` hält ein Layout-Modell
gegen den Browser.

### Slide-Canvas-Skalierung und Overflow-Checks

Slidev rendert jede Slide auf einem **logischen Canvas** (Default `980×552` CSS-Pixel) und skaliert diesen per CSS-Transform auf die Viewport-Größe. Bei einem 1280×720-Viewport beträgt der Skalierungsfaktor ≈ **1.3** — d.h. `max-height: 480px` in einer Komponente wird real als `~624px` gerendert.

**Konsequenzen:**

- Vertikale `max-height`-Werte müssen in **logischen Pixeln** gerechnet werden, nicht in Viewport-Pixeln. Für den Default-Canvas stehen nach Abzug von Titel + Padding meist nur **~400px** für den Body zur Verfügung.
- `element.getBoundingClientRect()` liefert **reale** Pixel (post-scale); `getComputedStyle().maxHeight` liefert **logische**. Für Overflow-Debugging beide vergleichen.
- Content jenseits der Slide-Boundary wird im Präsentationsmodus **abgeschnitten** — ohne Scrollbar, ohne Warnung.

**Pflicht-Check für neue oder geänderte Slides mit viel Inhalt:**

Nutze den gebündelten Cross-Browser-Checker aus dem **/slidev**-Skill (die maßgebliche Quelle — bewusst **nicht** im Repo dupliziert). Er rendert jede Folie über **chromium + firefox + webkit** (Clipping ist layout-engine-spezifisch), prüft Light **und echtes Dark** (eigener `colorScheme:'dark'`-Browser-Context, den Monaco respektiert — ein bloßer `.dark`-Klassen-Toggle kippt Monaco **nicht**), cycelt alle Tabs, misst auch nackte Text-Nodes (Range-Geometrie) und meldet Code unter der Monaco-Fold:

```sh
CHECK="$HOME/.claude/skills/slidev/scripts/check-slide-overflow.sh"
zsh "$CHECK" 1-59 3037                                  # ganzes Deck, alle drei Engines, Light+Dark
zsh "$CHECK" 23 3037 --shot ./playwright-tests/qa       # eine Folie + Screenshots (Vision-QA)
zsh "$CHECK" 1-59 3037 --browsers chromium              # schnelle Iteration, nur eine Engine
```

`<range>` ist `23` oder `1-59`; Port default `3030`, via `find-slidev-port.sh` ermittelbar; Exit-Code ≠ 0 bei Overflow. Braucht `deno` (+ `nix` für die gepinnten Browser). Hintergrund & Technik: `references/testing-overflow.md` im Skill.

Bei komplexeren Szenarien (eigene Tab-/Scroll-Logik) ein Ad-hoc-Playwright-Script in `playwright-tests/` schreiben (via **Write tool**, mit `bun run`), das die Slide auf `http://localhost:<port>/<n>` öffnet, in beiden Themes screenshottet und Panel-Bottoms gegen `720px` prüft.

### Claude-Code-Stop-Hook: Overflow-Reminder

`.claude/hooks/slide-overflow-reminder.sh` (konfiguriert in `.claude/settings.json` als `Stop`-Hook) erinnert am Turn-Ende daran, den Overflow-Check zu fahren, sobald uncommittete Änderungen (staged oder nicht) an `<talk>/slides.md`, `<talk>/components/*.vue` oder `<talk>/layouts/*.vue` existieren. Änderungen unter `shared/slidev-themes/<theme>/` zählen ebenfalls; der Hook nennt dann jedes Deck, dessen `slides.md` eine Zeile `theme: ../shared/slidev-themes/<theme>` enthält (auch quotiert oder mit Kommentar dahinter). Der Hook läuft Playwright **nicht** selbst (zu langsam, braucht laufenden Server) — er zeigt nur den konkreten `check-slide-overflow.sh`-Aufruf pro betroffenem Talk an.

## iTerm Layout for Slide Work

`scripts/iterm-slides-layout.zsh <deck-directory> [--port N]` builds the
working layout for one deck inside the iTerm2 tab that runs it. Run it from
the repository root; `<deck-directory>` is the talk directory name, such as
`20260408-agents-details`, and `--port N` (default 3031) comes after it.

```text
+---------+---------+
| Agent   |         |   Agent:   the pane that started the script
+---------+ Browser |   Dev:     bun run dev -- --port N ./<deck>/slides.md
| Dev     |         |   Browser: iTerm2 browser pane on http://localhost:N/
+---------+---------+
```

When the agent runs in an iTerm2 pane (`$ITERM_SESSION_ID` is set), this
script replaces step 2 (tmux) of "Starting the Dev Server" above; in any other
terminal, headless or over SSH, that step still applies. The script drives
iTerm2 through `+iterm2` (skill `iterm2`). It needs macOS, iTerm2 with
Settings > General > Magic > Enable Python API switched on, and `+iterm2` on
the `PATH`. Exit codes:

- 0: done; one JSON line with the session ids `agent`, `dev`, `browser` and
  the `port`.
- 1: error; before any split if stderr says `ITERM_SESSION_ID is empty`.
- 2: wrong usage.
- 3: the dev server printed neither its URL nor an error within 120 s.
- 69: stderr `+iterm2 not found` means the command is not installed; tell the
  user. Otherwise `+iterm2` cannot reach the Python API; ask the user to
  switch it on.
- 75: the port is in use (below).

- **The deck is a parameter.** To build the layout when the user named no
  deck, ask which one.
- **Port in use (exit 75):** the script changes nothing and prints one line
  `port N in use: pid=… cwd=… cmd=…` for the listener. Stop that server only if
  the user agrees, or offer another `--port`. One exception: `cmd=` contains
  `slidev`, and `cwd=` names a path (not `?`) that no longer exists, because
  its worktree was deleted. Then `kill <pid>` without asking and run the
  script again. The script's own hint "stop it" does not check these two
  conditions; stop no server in any other case.
- **Never close or type into the agent's own pane** (`$ITERM_SESSION_ID`; the
  `agent` id is its part after the colon). The script only splits it.
- **Run it once per tab.** It is not idempotent: a second run splits again.
  Any failure other than the pre-split cases above can leave the new panes
  open and the dev server running; ask the user how to continue.
- **Page-load prompt:** iTerm2 asks "A script wants to load a URL in this
  browser session", and Cancel is the default button. Before you run the
  script, tell the user to answer OK and tick "Remember my choice".

How the script works (for changes to it): it splits the right column first,
so that the browser keeps the full height, then the dev pane. It opens the
browser only after the dev server answers. `+iterm2 browse --split` divides the
empty right pane instead of filling it, so the script closes that empty pane
afterwards. All splits are equal shares.

To save all iTerm2 windows for later on this machine, use
`+iterm2 snapshot save` and `+iterm2 snapshot restore`. Never commit a
snapshot: it holds absolute paths and command lines of this machine.

**Origin:** user request of 2026-12-05 (store the layout in the repo without
personal or machine-specific data, so that an agent can rebuild it). The
port-in-use rule, its exception and the reason for it are a user decision of
the same day. **Rationale:** a reproducible layout for slide work; a dev server
no longer works correctly once its worktree is gone (the user's statement). **Limits:** iTerm2 on macOS only;
no headless or SSH use.

## Commit Conventions

### What Runs on Every Commit

Four hooks, declared in `devenv.nix` under `git-hooks.hooks` and executed by
`prek`: `check-merge-conflicts`, then `eslint --fix` on `*.vue`, then
`prettier --write` on text files, then `bun run typecheck` when a `.vue`/`.ts`
file or `tsconfig.json` is staged. Two of them **rewrite** rather than complain,
so a failing commit usually arrives with the fix already applied in the working
tree — inspect it, stage it, commit again.

**They only ever see the files you staged** (`pass_filenames: true`,
`always_run: false`) — except `typecheck`, which needs the whole program and
checks all of it whenever it fires. A tracked file that nobody has staged since the hooks went
in is unchecked, however long it has been in the repo — that is what produced
the two catch-up commits `e02a545` and `3c584e9`. To judge the whole tree you
have to sweep it yourself; see Formatting.

**Never `git commit --no-verify`.** If a hook rewrote something, that rewrite
_is_ the finding.

`.pre-commit-config.yaml` is generated and git-ignored — a symlink into the Nix
store. **After changing `git-hooks.hooks` in `devenv.nix`, re-enter the shell**
(`devenv shell true`; a direnv setup does it on `direnv reload`) before you test
anything: the symlink is rewritten on shell entry, not on commit, so until then
you are still running the old hook.

### Message Format

Commits follow **Conventional Commits** (roughly): `type(scope): subject`.

- **Type**: one of `feat`, `fix`, `refactor`, `docs`, `style`, `ci`, `build`, `chore`.
- **Scope** (almost always present): the talk short-name from the table below,
  or a cross-cutting area — `shared`, `playwright`, `deploy`, `repo`, `claude`,
  `devenv`, `deps`. Combine multiple scopes comma-separated with no space
  (`shared,java-null`).
- **Subject**: English, imperative mood, lowercase first word (the verb). Proper nouns and product/tech names keep their case (Claude Code, OpenRewrite, JSpecify, MCP). No trailing period. Aim for ≤ 72 chars.
- **Body** (optional — add it for the what-and-why, omit it for trivial changes): one blank line after the subject, then **hard-wrap every line at ≤ 72 chars**. Body language may be English or German — match the talk's slide-content language (German talks such as `ai-agents` and `open-rewrite` routinely have German bodies). Use `-` bullets for multi-part changes and backtick inline identifiers.
- **Trailer** on Claude-assisted commits, after a blank line: `🤖 edited with the help of an LLM agent`

The talk short-names are not derivable from the dated directory names:

| scope            | directory                                                     |
| ---------------- | ------------------------------------------------------------- |
| `ai-agents`      | `20260327-ai-agents`                                          |
| `gradle`         | `20260327-gradle-dependency-resolution`                       |
| `monitoring`     | `20260329-grafana-lgtm-monitoring-in-k8s-distributed-system`  |
| `agents-details` | `20260408-agents-details`                                     |
| `java-null`      | `20260428-java-null-pointer`                                  |
| `open-rewrite`   | `20260522-open-rewrite`                                       |
| `design-pattern` | `20260606-design-pattern`                                     |
| `rnext`          | `20260703-rnext-proposal`                                     |
| `anatomy`        | `20260707-anatomy-of-autonomous-agents`                       |
| `sre-sim`        | `20260711-sre-simulations`                                    |
| `zstd-delta`     | `20260910-lightning-talk-zstd-patch-from` (⚡ Lightning Talk) |

A new deck picks its own short-name and gets a row here in the same commit.

Example:

```text
feat(open-rewrite): add OpenRewrite presentation with JSpecify walkthrough

34 Slides in sieben Sektionen, deutsch, mit Inhaltsverzeichnis, das nur
die Section-Divider listet. Praxis-Sektion nutzt `MonacoBlockAnnotated`
für die JSpecify-Migration.
```

## Researching Facts for Slides

Slide claims about the outside world — model catalogs, prices, benchmark
boards, tool features — go stale within weeks, so they are researched, not
recalled. Two habits, both learned the hard way on the model-routing slides:

- **Use the `/web-research` skill in addition to plain search and fetch.** Its
  Gemini and Perplexity scripts regularly surface results the built-in
  `WebSearch`/`WebFetch` route misses — a second, independent path is the point.
  Run both and compare; where they disagree, that is the finding.
- **Read the raw page, not a summary.** `WebFetch` runs the page through a small
  model, and on 29.09.2026 it silently dropped entries: Cursor's HTML page lists
  13 default models while the raw `models-and-pricing.md` lists 66 (the rest are
  "hidden by default"), and Windsurf's summary lost GLM 5.3 and Gemini 3.8 Flash.
  Prefer `curl -sL` with a browser user agent (or a `.md` / `llms.txt` variant),
  count the entries, and quote the evidence line in a comment next to the data.

Date every list you write down (`retrieved: "YYYY-MM-DD"`), and say what the
source does not tell you.

## Which Model Does What on Slides

This rule applies to every deck in this repo, existing and future, not only to
the monitoring deck.

| Work                                                                                                                                          | Model                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Slide text: headings, body copy, speaker notes, and every string inside a component (labels, tooltips, info popovers, matrix cells, captions) | Opus (`model: opus`), with the `technical-writing` skill |
| Slide design: layout, visual composition, the look of a slide                                                                                 | Fable (`model: fable`)                                   |
| Design of interactive parts, illustrations and complex animations: explorables, simulators, diagrams, SVG or canvas visuals, transitions      | Fable (`model: fable`)                                   |

The table holds for subagents too: set `model` explicitly on each one.

**Fable designs, Opus writes the strings in that design.** Fable builds the
component with placeholders or bare structure, and Opus writes or replaces the
strings. Alternatively, Opus writes the text first and the brief passes it to
Fable.

- **Origin:** user request of 22.11.2026: "folientext bitte mit opus, folien
  design mit fable. entwurf von interaktiven teilen, illustrationen oder
  komplexe animationen bitte auch mit fable." Earlier that day the user had
  asked for Fable on all slides and illustrations, then narrowed it to this
  split. The user stated that it applies to the whole project.
- **Rationale:** the `technical-writing` skill, section "Which Model Writes":
  Fable 5.1 and 5.2 do not write text that people read.
- **Limits:** code that implements a finished design (Vue, CSS, TypeScript
  logic, tests) is not covered; it follows the global fallback
  `model-selection.md`. Data and labels without prose (IDs, units) are not text
  that people read. The global fallback otherwise requires approval for Fable
  per workflow. The user set this rule as standing for all decks, so it is that
  approval for the design work named in the table, and in this repo it replaces
  the per-workflow approval for that work. It does not extend to other tasks.

## Tooling Preferences

Default to **Bun** over Node.js for all tasks (install, run, test, build).

**Where a tool exists on both sides — nixpkgs and `package.json` — the repo's
copy wins, and the Nix side is wired to it.** That is why both git hooks call
`bun run prettier` and `bun run eslint` instead of the nixpkgs binaries: one
version, pinned by `bun.lock`, for the hook and for you alike.

**Playwright is the deliberate exception, and it runs the other way.** There Nix
owns the browser binaries, so the npm `playwright` and `playwright-chromium`
versions are pinned to follow `pkgs.playwright-driver`. Do not "harmonise" the
three — flipping Playwright to a caret range breaks the PDF export (see below).

### Install Policy (`bunfig.toml`)

The repo ships a `bunfig.toml`: a 14-day release cooldown, an exemption for the
pinned Playwright trio, and no lifecycle scripts. Two consequences worth knowing
before touching dependencies:

**Do not enable lifecycle scripts here.** The slidev skill tells you to opt out
of a machine-wide `ignoreScripts` so `playwright-chromium` can download its
browser — that advice does not apply to this repo. Browsers come from Nix
(`PLAYWRIGHT_BROWSERS_PATH`, `devenv.nix`), and `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`
suppresses that download on purpose. The only other dependency with an install
script is `esbuild`, which resolves its native binary from `@esbuild/<platform>`
at runtime and does not need one. If a PDF export fails, the cause is the
Playwright/nixpkgs version pairing below, not a missing script.

**Bumping the Playwright pin.** `playwright` and `playwright-chromium` must match
`pkgs.playwright-driver` exactly — no caret (see the comment in `devenv.nix`):

1. update `devenv.lock`, then read the version Nix now ships:
   `nix eval --raw github:cachix/devenv-nixpkgs/rolling#playwright-driver.version`
   (that flake ref is the `nixpkgs` input from `devenv.yaml`)
2. `bun add -E playwright@X.Y.Z playwright-chromium@X.Y.Z`
3. confirm the pairing — the browser revisions on both sides must be identical:
   ```sh
   bun -e 'console.log(require("./node_modules/playwright-core/browsers.json").browsers.map(b=>b.name+"-"+b.revision).join("\n"))'
   ls "$PLAYWRIGHT_BROWSERS_PATH"
   ```
4. verify the export still works: `devenv tasks run slides:export`

The cooldown exemption in `bunfig.toml` covers step 2 even for a same-week
Playwright release. Should a bump still be refused with
`blocked by minimum-release-age`, re-run that one command with
`--minimum-release-age=0` rather than weakening the policy file.

### Formatting (`prettier`)

**Format only with `bun run prettier`.** Not `npx prettier`, not a bare
`prettier`, not whatever an editor bundles. A bare `prettier` is not
hypothetical here — enabling the hook still pulls `pkgs.prettier` into the
devenv shell, so inside it the two disagree (measured 04.09.2026):

```console
$ command -v prettier && prettier --version
/nix/store/…-prettier-3.6.2/bin/prettier
3.6.2
$ bun run prettier --version
3.8.1
```

`devenv.nix` points the hook at the second one with
`git-hooks.hooks.prettier.settings.binPath = "bun run prettier"`, so hook,
command line and `prettier-plugin-slidev` all come from `package.json` +
`bun.lock`.

That is a deliberate departure from the built-in hook, which formats with
`pkgs.prettier` from `devenv.lock`. Those two drift: measured on 03.09.2026 the
hook was 3.6.2 while `node_modules` held 3.8.1, and the two disagree on the
column width of characters such as `↔` (U+2194) and `▶` (U+25B6). A
`bunx prettier --write` therefore produced exactly the edits the hook reverted
on commit, and the commit failed with nothing on screen to explain it — both
sides considered the file correctly formatted.

**The hook needs `node_modules`.** On a fresh clone, every commit touching a
text file fails until `devenv tasks run slides:install` has run — not only
`.vue` commits as with the eslint hook, because prettier runs on
`types: ["text"]`. The symptom is
`[error] Cannot find package 'prettier-plugin-slidev'`, which `.prettierrc`
requires; it means "run `bun install`", not "the plugin is broken".

Since the hook only sees staged files, sweeping the whole tree is a separate
job. Do it before you commit:

```sh
git ls-files -s | perl -lane 'print $F[3] unless $F[0] eq "120000"' \
  | xargs bun run prettier --ignore-unknown --list-different
```

**The symlink filter is not decoration.** 15 of the tracked files are
symlinks (each deck's `layouts/end.vue` and `public/fonts/0xProto-Regular.woff2`).
Without the filter prettier prints `… is a symbolic link` fifteen times and the
pipeline exits **123 even on a clean tree** — the file names on stdout stay
correct, but the exit code stops meaning anything. With the filter a clean tree
is exit 0 and silence, and a dirty one names its files. The hook never trips
over this: a symlink is not `text`.

**Count what the sweep saw before believing "no hits"** — append `| wc -l` and
expect `git ls-files | wc -l` minus those 15, on the order of 430. A sweep that
structurally cannot find anything reports exactly what a clean tree does.

`prek run prettier --all-files` is **not** a preview: the generated entry ends
in `--write`, so it reformats the whole tree in place. Run it when you mean to
fix, then read `git status`.

**Never mix a reformat into a feature commit.** Bumping prettier is an ordinary
`bun add` and `bun.lock` is the pin; a minor bump reformatting files is normal,
and it goes in its own `style(...)` commit. If the reformat touches rendered
files, show that it is render-neutral rather than asserting it:

```sh
bun run playwright-tests/prettier-render-neutral.ts <file> [...]
```

It renders each file from `HEAD` and from the working tree through the same
stage — `@vue/compiler-sfc` for `.vue`, `markdown-it` for `.md` — and diffs the
result, after validating both comparisons against a real content change. That
control matters: Vue condenses whitespace, so a rewrapped template line is
invisible by design, and a comparison that cannot see anything reports the same
thing as a clean one.
