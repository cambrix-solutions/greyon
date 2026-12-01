<template>
  <div class="report-chart" :style="{ height: `${height}px` }">
    <canvas ref="canvas" role="img" :aria-label="label"></canvas>
  </div>
</template>

<script setup lang="ts">
import { formatMoney } from "@/utils/adminFormat";
import type { ReportChartSpec } from "@/utils/reportAnalytics";
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
  type TooltipItem
} from "chart.js";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip
);

Chart.defaults.font.family = "Montserrat, sans-serif";
Chart.defaults.color = "#7a736a";

const props = withDefaults(
  defineProps<{
    spec: ReportChartSpec;
    label: string;
    height?: number;
  }>(),
  { height: 240 }
);

const canvas = ref<HTMLCanvasElement | null>(null);
let chart: Chart | null = null;

const tick = { color: "#7a736a", font: { size: 11 } };
const grid = { color: "rgba(18, 17, 16, 0.06)" };

function moneyTick(value: string | number) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  if (Math.abs(n) >= 1000) {
    const compact = n / 1000;
    const digits = Math.abs(compact) >= 10 ? 0 : 1;
    return `$${compact.toFixed(digits)}k`;
  }
  return formatMoney(n);
}

function tooltipValue(item: TooltipItem<"line" | "bar" | "doughnut">) {
  const raw = Number(item.raw ?? 0);
  if (
    item.dataset.label === "Value" ||
    item.dataset.label === "Reservation value"
  ) {
    return ` ${formatMoney(raw)}`;
  }
  return ` ${raw.toLocaleString("en-US")}`;
}

function build(spec: ReportChartSpec): ChartConfiguration {
  const legend = {
    position: "bottom" as const,
    labels: {
      boxWidth: 10,
      boxHeight: 10,
      padding: 14,
      color: "#454c4b",
      font: { size: 11 }
    }
  };

  if (spec.kind === "trend") {
    const points = spec.labels.length > 24 ? 0 : 3;
    return {
      type: "line",
      data: {
        labels: spec.labels,
        datasets: [
          {
            label: "Value",
            data: spec.value,
            yAxisID: "y",
            borderColor: "#627063",
            backgroundColor: "rgba(98, 112, 99, 0.16)",
            fill: true,
            tension: 0,
            borderWidth: 2,
            pointRadius: points,
            pointHoverRadius: 4,
            pointBackgroundColor: "#627063"
          },
          {
            label: "Reservations",
            data: spec.reservations,
            yAxisID: "y1",
            borderColor: "#c4a35a",
            backgroundColor: "#c4a35a",
            tension: 0,
            borderWidth: 2,
            pointRadius: points,
            pointHoverRadius: 4,
            pointBackgroundColor: "#c4a35a"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend,
          tooltip: {
            backgroundColor: "#454c4b",
            callbacks: { label: tooltipValue }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { ...tick, maxRotation: 0, autoSkip: true, maxTicksLimit: 8 }
          },
          y: {
            position: "left",
            beginAtZero: true,
            border: { display: false },
            grid,
            ticks: { ...tick, callback: moneyTick }
          },
          y1: {
            position: "right",
            beginAtZero: true,
            border: { display: false },
            grid: { display: false },
            ticks: { ...tick, precision: 0 }
          }
        }
      }
    };
  }

  if (spec.kind === "bar") {
    const money = spec.metric === "money";
    return {
      type: "bar",
      data: {
        labels: spec.labels,
        datasets: [
          {
            label: money ? "Reservation value" : "Reservations",
            data: spec.values,
            backgroundColor: "#627063",
            hoverBackgroundColor: "#8f7340",
            maxBarThickness: 18
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#454c4b",
            callbacks: { label: tooltipValue }
          }
        },
        scales: {
          x: {
            beginAtZero: true,
            border: { display: false },
            grid,
            ticks: {
              ...tick,
              callback: value => (money ? moneyTick(value) : String(value))
            }
          },
          y: {
            border: { display: false },
            grid: { display: false },
            ticks: {
              ...tick,
              callback(value) {
                const label = spec.labels[Number(value)] ?? "";
                return label.length > 28 ? `${label.slice(0, 26)}…` : label;
              }
            }
          }
        }
      }
    };
  }

  return {
    type: "doughnut",
    data: {
      labels: spec.labels,
      datasets: [
        {
          data: spec.values,
          backgroundColor: spec.colors,
          borderColor: "#fff",
          borderWidth: 2,
          hoverOffset: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      // Chart.js doughnut option; the wide ChartConfiguration union hides it.
      cutout: "68%",
      plugins: {
        legend,
        tooltip: {
          backgroundColor: "#454c4b",
          callbacks: {
            label(item) {
              const value = Number(item.raw ?? 0);
              const data = item.dataset.data as number[];
              const total = data.reduce((sum, n) => sum + Number(n || 0), 0);
              const share = total > 0 ? Math.round((value / total) * 100) : 0;
              return ` ${value.toLocaleString("en-US")} (${share}%)`;
            }
          }
        }
      }
    }
  } as ChartConfiguration;
}

function render() {
  if (!canvas.value) return;
  chart?.destroy();
  chart = new Chart(canvas.value, build(props.spec));
}

onMounted(render);
watch(() => props.spec, render, { deep: true });
onBeforeUnmount(() => {
  chart?.destroy();
  chart = null;
});
</script>

<style scoped>
.report-chart {
  position: relative;
  width: 100%;
}

.report-chart canvas {
  display: block;
}
</style>
