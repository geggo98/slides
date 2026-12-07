// Die Modellkataloge der Produkte, die der Filter der Folie „Welches Modell
// wofür?“ als Presets anbietet — als Rohnamen, so wie das Produkt sie führt.
// Welcher Katalogname zu welchem Messwert gehört, entscheidet `catalogMatch.ts`.
//
// Herkunft und Abrufdatum stehen je Katalog hier; die Rohdaten unter
// `data/toolcatalogs/` (`fetch.ts` erklärt, warum aus den Rohseiten und nicht aus
// der gerenderten HTML-Ansicht). Ein neuer Abruf heißt: `fetch.ts` laufen lassen,
// die Dateinamen unten nachziehen, `retrieved` setzen — `toolCatalogs.test.ts`
// hält beides gegen den Index.

import cursor from "../data/toolcatalogs/cursor-20261207-ad2c8fe3.json";
import jetbrains from "../data/toolcatalogs/jetbrains-ai-20261028-7c050e8d.json";
import junie from "../data/toolcatalogs/junie.json";
import windsurf from "../data/toolcatalogs/windsurf-20261130-7bd6daa5.json";

export type CatalogId = "cursor" | "windsurf" | "jetbrains-ai" | "junie";

export interface CatalogEntry {
  name: string;
  /** Cursor: „Hidden by default“ — wählbar nach dem Einschalten. */
  hidden?: boolean;
  /** Junie: woran die Aufnahme belegt ist. */
  evidence?: string[];
}

export interface ToolCatalog {
  id: CatalogId;
  source: string;
  /** Abrufdatum der Rohseite (Junie: Datum der Belege). */
  retrieved: string;
  models: readonly CatalogEntry[];
}

export const CATALOGS: Readonly<Record<CatalogId, ToolCatalog>> = {
  cursor: {
    id: "cursor",
    // `fetch.ts --manual` stellt „manuell: “ vor die URL; angezeigt wird die URL.
    source: cursor.source.replace(/^manuell: /, ""),
    retrieved: "2026-12-07",
    models: cursor.models,
  },
  windsurf: {
    id: "windsurf",
    source: windsurf.source,
    retrieved: "2026-11-30",
    models: windsurf.models,
  },
  "jetbrains-ai": {
    id: "jetbrains-ai",
    source: jetbrains.source,
    retrieved: "2026-10-28",
    models: jetbrains.models,
  },
  junie: {
    id: "junie",
    source: junie.source,
    retrieved: junie.retrieved,
    models: junie.models,
  },
};
