<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useDarkMode } from "@slidev/client";
import EChartWrapper from "./EChartWrapper.vue";
import { getTooltip } from "./chartConfig";
import { TREEMAP_DATA } from "./chartData";

/**
 * Klick-Vertrag (`clicks: 1` im Frontmatter, `:clicks="$clicks"`):
 *   0  Treemap wie bisher
 *   1  Stempel schlägt auf die Gruppe „Cursor“
 * Ohne Prop (0) bleibt die Komponente die reine Treemap.
 */
const props = withDefaults(defineProps<{ clicks?: number }>(), { clicks: 0 });

const { isDark } = useDarkMode();

const option = computed(() => ({
  tooltip: {
    ...getTooltip(isDark),
    formatter: (info: any) => {
      const count = info.data.children ? info.data.children.length : 0;
      return `<strong>${info.name}</strong>${count ? "<br/>" + count + " Varianten" : ""}`;
    },
  },
  series: [
    {
      type: "treemap",
      data: TREEMAP_DATA,
      roam: false,
      nodeClick: false,
      breadcrumb: { show: false },
      label: {
        show: true,
        formatter: "{b}",
        color: "#fff",
        fontSize: 11,
        lineHeight: 14,
        // Dunkler Halo, damit weiße Labels auch auf helleren Zellen
        // (Gelb/Grün/Blau-400) lesbar bleiben — sonst nur ~2:1 Kontrast.
        textBorderColor: "rgba(0,0,0,0.55)",
        textBorderWidth: 2,
      },
      upperLabel: {
        show: true,
        height: 28,
        color: "#fff",
        fontSize: 14,
        fontWeight: 700,
        textBorderColor: "rgba(0,0,0,0.55)",
        textBorderWidth: 2,
      },
      itemStyle: {
        borderColor: isDark.value ? "#0a0a0f" : "#ffffff",
        borderWidth: 1,
        gapWidth: 2,
      },
      levels: [
        {
          itemStyle: {
            borderColor: isDark.value ? "#0a0a0f" : "#ffffff",
            borderWidth: 0,
            gapWidth: 4,
          },
          upperLabel: { show: false },
        },
        {
          itemStyle: {
            borderColor: isDark.value ? "#0a0a0f" : "#ffffff",
            borderWidth: 4,
            gapWidth: 2,
          },
          upperLabel: { show: true, height: 28 },
        },
      ],
    },
  ],
}));

// ── Stempel ────────────────────────────────────────────────────────────────

/** Name der Gruppe in TREEMAP_DATA, auf die der Stempel fällt. */
const STAMP_TARGET = "Cursor";
// Maße in logischen Canvas-Pixeln (wie das ECharts-Layout). Der Stempel darf
// die Gruppe überragen; `stampCenter` hält ihn samt Spritzern in der Folie.
const STAMP_W = 372;
const STAMP_H = 136;
const STAMP_ANGLE = -12;
/** Rand um den Stempel, in dem die Tintenspritzer landen. */
const SPLAT_PAD = 14;
/** Mindestabstand des Abdrucks zum Folienrand. */
const SLIDE_MARGIN = 10;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const host = ref<HTMLDivElement | null>(null);
const targetRect = ref<Rect | null>(null);
// Erlaubter Bereich für den Abdruck: die Folie, in Koordinaten des Wrappers.
const bounds = ref({ left: 0, top: 0, right: 0, bottom: 0 });

/**
 * Liest das Rechteck der Zielgruppe aus dem Treemap-Layout: Knoten der ersten
 * Ebene per Name, `getLayout()` liefert x/y/width/height relativ zur Serie,
 * `layoutInfo` den Versatz der Serie im Chart-Container.
 */
function readTargetRect(chart: any) {
  const series = chart?.getModel?.()?.getSeriesByIndex?.(0);
  const root = series?.getData?.()?.tree?.root;
  const node = root?.children?.find((n: any) => n.name === STAMP_TARGET);
  const layout = node?.getLayout?.();
  if (!layout) {
    targetRect.value = null;
    return;
  }
  const info = series.layoutInfo ?? { x: 0, y: 0 };
  targetRect.value = {
    x: info.x + layout.x,
    y: info.y + layout.y,
    width: layout.width,
    height: layout.height,
  };
  bounds.value = readBounds(chart.getWidth(), chart.getHeight());
}

/**
 * Folienränder relativ zum Wrapper, in logischen Pixeln. Die Folie ist per
 * CSS-Transform skaliert: getBoundingClientRect liefert reale Pixel, der
 * Faktor ergibt sich aus realer zu logischer Wrapper-Breite. Ohne Folie
 * (Komponente außerhalb von Slidev) gilt der Wrapper selbst.
 */
function readBounds(width: number, height: number) {
  const el = host.value;
  const slide = el?.closest(".slidev-page");
  if (!el || !slide || !el.offsetWidth)
    return { left: 0, top: 0, right: width, bottom: height };
  const h = el.getBoundingClientRect();
  const s = slide.getBoundingClientRect();
  const scale = h.width / el.offsetWidth;
  return {
    left: (s.left - h.left) / scale + SLIDE_MARGIN,
    top: (s.top - h.top) / scale + SLIDE_MARGIN,
    right: (s.right - h.left) / scale - SLIDE_MARGIN,
    bottom: (s.bottom - h.top) / scale - SLIDE_MARGIN,
  };
}

/** Mittelpunkt des Stempels: Mitte der Gruppe, in die Folie geklemmt. */
const stampCenter = computed(() => {
  const r = targetRect.value;
  if (!r) return null;
  const rad = (Math.abs(STAMP_ANGLE) * Math.PI) / 180;
  const w = STAMP_W + 2 * SPLAT_PAD;
  const h = STAMP_H + 2 * SPLAT_PAD;
  const halfW = (w * Math.cos(rad) + h * Math.sin(rad)) / 2;
  const halfH = (w * Math.sin(rad) + h * Math.cos(rad)) / 2;
  const clamp = (v: number, half: number, lo: number, hi: number) =>
    hi - lo < 2 * half
      ? (lo + hi) / 2
      : Math.min(Math.max(v, lo + half), hi - half);
  const b = bounds.value;
  return {
    x: clamp(r.x + r.width / 2, halfW, b.left, b.right),
    y: clamp(r.y + r.height / 2, halfH, b.top, b.bottom),
  };
});

const stamped = computed(() => props.clicks >= 1);
// Nur der Übergang 0 → 1 schlägt ein. Wer die Folie schon gestempelt betritt
// (Rückwärtsblättern, Export), sieht den fertigen Abdruck ohne Fall.
const slam = ref(false);
watch(stamped, (now, before) => {
  slam.value = now && !before;
});

// Tintenspritzer: Endlage relativ zur Stempelmitte (im gedrehten System des
// Stempels), Größe in px. Sie liegen knapp außerhalb des Rahmens.
const halfW = STAMP_W / 2;
const halfH = STAMP_H / 2;
const SPLATS = [
  { x: -halfW - 9, y: -22, s: 7 },
  { x: -halfW - 4, y: 31, s: 4 },
  { x: -96, y: -halfH - 9, s: 5 },
  { x: 58, y: -halfH - 7, s: 8 },
  { x: 121, y: -halfH - 10, s: 3.5 },
  { x: halfW + 8, y: -34, s: 5 },
  { x: halfW + 6, y: 18, s: 8.5 },
  { x: 88, y: halfH + 8, s: 4.5 },
  { x: -34, y: halfH + 9, s: 7 },
  { x: -131, y: halfH + 6, s: 3.5 },
];
</script>

<template>
  <div ref="host" class="tt-host">
    <div class="tt-chart" :class="{ 'tt-chart--hit': stamped && slam }">
      <EChartWrapper
        :option="option"
        :height="460"
        @ready="readTargetRect"
        @resized="readTargetRect"
      />
    </div>

    <!-- Filter für die abgenutzte Tinte; 0×0, aber nicht display:none,
         sonst greifen url()-Filter in WebKit nicht. -->
    <svg class="tt-defs" width="0" height="0" aria-hidden="true">
      <defs>
        <filter
          id="tt-stamp-ink"
          x="-6%"
          y="-12%"
          width="112%"
          height="124%"
          color-interpolation-filters="sRGB"
        >
          <!-- ausgefranste Kanten -->
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            seed="11"
            result="fine"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="fine"
            scale="2.2"
            xChannelSelector="R"
            yChannelSelector="G"
            result="rough"
          />
          <!-- große, weiche Fehlstellen: wo das Kissen nicht gegriffen hat -->
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.02 0.06"
            numOctaves="3"
            seed="31"
            result="blotch"
          />
          <feColorMatrix
            in="blotch"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -6 0 0 0 4.95"
            result="blotchMask"
          />
          <!-- feines Korn -->
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.55"
            numOctaves="2"
            seed="23"
            result="grain"
          />
          <feColorMatrix
            in="grain"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -5 0 0 4.2"
            result="grainMask"
          />
          <feComposite
            in="rough"
            in2="blotchMask"
            operator="in"
            result="worn"
          />
          <feComposite in="worn" in2="grainMask" operator="in" />
        </filter>
        <filter id="tt-stamp-edge" x="-4%" y="-8%" width="108%" height="116%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.07"
            numOctaves="2"
            seed="5"
            result="n"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="n"
            scale="5"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>

    <div class="tt-layer">
      <div
        v-if="stamped && stampCenter"
        class="tt-anchor"
        :class="{ 'tt-anchor--slam': slam }"
        :style="{
          left: stampCenter.x + 'px',
          top: stampCenter.y + 'px',
          '--tt-w': STAMP_W + 'px',
          '--tt-h': STAMP_H + 'px',
          '--tt-angle': STAMP_ANGLE + 'deg',
        }"
        data-testid="taxonomy-stamp"
      >
        <div class="tt-rot">
          <span class="tt-ring" />
          <span
            v-for="(p, i) in SPLATS"
            :key="i"
            class="tt-splat"
            :style="{
              '--sx': p.x + 'px',
              '--sy': p.y + 'px',
              '--ss': p.s + 'px',
            }"
          />
          <div class="tt-stamp">
            <div class="tt-plate" />
            <div class="tt-ink">
              <div class="tt-frame">
                <span class="tt-main">GROK BUILD</span>
                <span class="tt-sub">seit 30.11.2026</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tt-host {
  position: relative;
  /* Stempelfarbe (Tinte) und die Platte dahinter, hell */
  --tt-ink: #c20a1c;
  --tt-plate: rgba(255, 247, 240, 0.88);
  --tt-dust: rgba(120, 20, 28, 0.55);
}
:global(html.dark .tt-host) {
  --tt-ink: #ff5a63;
  --tt-plate: rgba(22, 8, 11, 0.88);
  --tt-dust: rgba(255, 170, 175, 0.6);
}

.tt-defs {
  position: absolute;
  pointer-events: none;
}

.tt-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
}

/* 0×0-Anker in der Mitte des Stempels */
.tt-anchor {
  position: absolute;
  width: 0;
  height: 0;
}
.tt-rot {
  position: absolute;
  left: 0;
  top: 0;
  transform: rotate(var(--tt-angle));
}

.tt-stamp {
  position: absolute;
  left: calc(var(--tt-w) / -2);
  top: calc(var(--tt-h) / -2);
  width: var(--tt-w);
  height: var(--tt-h);
  opacity: 0.94;
  transform-origin: 50% 50%;
}

.tt-plate {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  background: var(--tt-plate);
  filter: url(#tt-stamp-edge);
}

.tt-ink {
  position: absolute;
  inset: 0;
  color: var(--tt-ink);
  filter: url(#tt-stamp-ink);
}

/* Doppelter Rahmen: dicke Außenlinie, dünne Innenlinie */
.tt-frame {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  border: 7px solid currentColor;
  border-radius: 15px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
}
.tt-frame::before {
  content: "";
  position: absolute;
  inset: 4px;
  border: 2.5px solid currentColor;
  border-radius: 7px;
}

.tt-main {
  font-family: "0xProto", ui-monospace, monospace;
  font-size: 49px;
  line-height: 1;
  font-weight: 400;
  letter-spacing: 0.02em;
  /* Regular-Schnitt fett gestempelt: Kontur in Tintenfarbe */
  -webkit-text-stroke: 3px currentColor;
  paint-order: stroke fill;
  text-transform: uppercase;
  white-space: nowrap;
  margin-right: -0.02em;
}

.tt-sub {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: "0xProto", ui-monospace, monospace;
  font-size: 15px;
  line-height: 1;
  letter-spacing: 0.14em;
  -webkit-text-stroke: 0.9px currentColor;
  text-transform: uppercase;
  white-space: nowrap;
}
.tt-sub::before,
.tt-sub::after {
  content: "";
  width: 34px;
  height: 3px;
  background: currentColor;
}

/* Tintenspritzer und Staubring: nur als Abdruck sichtbar */
.tt-splat {
  position: absolute;
  left: calc(var(--ss) / -2);
  top: calc(var(--ss) / -2);
  width: var(--ss);
  height: var(--ss);
  border-radius: 58% 42% 55% 45% / 48% 60% 40% 52%;
  background: var(--tt-ink);
  opacity: 0.9;
  transform: translate(var(--sx), var(--sy));
}
.tt-ring {
  position: absolute;
  left: calc(var(--tt-w) / -2);
  top: calc(var(--tt-h) / -2);
  width: var(--tt-w);
  height: var(--tt-h);
  border-radius: 22px;
  border: 3px solid var(--tt-dust);
  box-sizing: border-box;
  opacity: 0;
}

/* ── Einschlag (nur Übergang 0 → 1), gesamt 0,64 s, Aufprall bei 0,29 s ── */
.tt-anchor--slam .tt-stamp {
  animation: tt-slam 0.64s both;
}
.tt-anchor--slam .tt-splat {
  animation: tt-splat 0.26s 0.29s cubic-bezier(0.1, 0.8, 0.2, 1) both;
}
.tt-anchor--slam .tt-ring {
  animation: tt-ring 0.42s 0.29s cubic-bezier(0.1, 0.7, 0.3, 1) both;
}
.tt-chart--hit {
  animation: tt-shake 0.34s 0.29s linear both;
}

@keyframes tt-slam {
  0% {
    opacity: 0;
    transform: translateY(-150px) scale(3.1) rotate(-9deg);
    filter: blur(9px);
    animation-timing-function: cubic-bezier(0.6, 0, 0.95, 0.5);
  }
  14% {
    opacity: 0.75;
  }
  45% {
    opacity: 0.94;
    transform: translateY(0) scale(0.9) rotate(0deg);
    filter: blur(0);
    animation-timing-function: cubic-bezier(0.2, 0.9, 0.4, 1);
  }
  62% {
    transform: translateY(0) scale(1.07) rotate(1.2deg);
  }
  80% {
    transform: translateY(0) scale(0.985) rotate(-0.4deg);
  }
  100% {
    opacity: 0.94;
    transform: none;
    filter: blur(0);
  }
}

@keyframes tt-splat {
  0% {
    opacity: 0;
    transform: translate(calc(var(--sx) * 0.55), calc(var(--sy) * 0.4))
      scale(0.3);
  }
  30% {
    opacity: 0.9;
  }
  100% {
    opacity: 0.9;
    transform: translate(var(--sx), var(--sy)) scale(1);
  }
}

@keyframes tt-ring {
  0% {
    opacity: 0.9;
    transform: scale(0.96);
    border-width: 5px;
  }
  100% {
    opacity: 0;
    transform: scale(1.22, 1.5);
    border-width: 1px;
  }
}

@keyframes tt-shake {
  0% {
    transform: translate(0, 0);
  }
  12% {
    transform: translate(-2px, 7px) rotate(-0.35deg);
  }
  28% {
    transform: translate(3px, -4px) rotate(0.3deg);
  }
  46% {
    transform: translate(-3px, 3px) rotate(-0.2deg);
  }
  64% {
    transform: translate(2px, -2px) rotate(0.1deg);
  }
  82% {
    transform: translate(-1px, 1px);
  }
  100% {
    transform: translate(0, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .tt-anchor--slam .tt-stamp,
  .tt-anchor--slam .tt-splat,
  .tt-anchor--slam .tt-ring,
  .tt-chart--hit {
    animation: none;
  }
}
</style>
