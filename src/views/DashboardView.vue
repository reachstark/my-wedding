<script setup>
import { ref, computed, watch } from "vue";
import { useWeddingStore } from "@/stores/weddingStore";
import { RouterLink } from "vue-router";
import { useI18n } from "@/composables/useI18n";
import AnimatedProgressBar from "@/components/AnimatedProgressBar.vue";
import {
  GUEST_TAGS,
  DEFAULT_INCOME_TIERS,
  cloneIncomeTiers,
} from "@/constants/weddingDefaults";
import ExcelJS from "exceljs";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from "chart.js";
import { Doughnut } from "vue-chartjs";
import {
  Users,
  Wallet,
  Building2,
  MapPin,
  Download,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Loader2,
  SlidersHorizontal,
  TrendingUp,
  RotateCcw,
  CalendarClock,
} from "lucide-vue-next";

ChartJS.register(ArcElement, Tooltip, Legend);

const store = useWeddingStore();
const { t } = useI18n();
const isExporting = ref(false);
const showTierEditor = ref(false);
const isSavingTiers = ref(false);

// --- Financial & Venue Logic ---
const EXCHANGE_RATE_KHR_TO_USD = 4000;

const totalGiftsCombinedUSD = computed(() => {
  return store.totalGiftsUSD + store.totalGiftsKHR / EXCHANGE_RATE_KHR_TO_USD;
});

const netBalance = computed(() => {
  return totalGiftsCombinedUSD.value - store.totalExpenses;
});

const isSurplus = computed(() => netBalance.value >= 0);

const totalPaid = computed(() =>
  store.expenses
    .filter((exp) => exp.paid)
    .reduce((sum, exp) => sum + (exp.cost || 0), 0),
);

const totalPending = computed(() =>
  store.expenses
    .filter((exp) => !exp.paid)
    .reduce((sum, exp) => sum + (exp.cost || 0), 0),
);

const settledPercentage = computed(() => {
  if (!store.totalExpenses) return 0;
  return Math.round((totalPaid.value / store.totalExpenses) * 100);
});

const selectedVenue = computed(() => {
  const venueExpense = store.expenses.find((exp) => exp.category === "Venue");
  if (!venueExpense) return null;
  return store.venues.find((venue) => venue.name === venueExpense.description);
});

const isFirstRunEmpty = computed(
  () =>
    !store.isLoading &&
    !store.error &&
    store.guests.length === 0 &&
    store.expenses.length === 0 &&
    store.venues.length === 0,
);

// --- Smart Gift Income Analysis ($25 to $300 by relationship tag) ---
const editableTiers = ref(cloneIncomeTiers());

watch(
  () => store.incomeConfig,
  (cfg) => {
    if (cfg?.tiers) {
      editableTiers.value = cloneIncomeTiers(cfg.tiers);
    }
  },
  { immediate: true, deep: true },
);

const clampGiftTier = (val, fallback) => {
  const num = Number(val);
  if (Number.isNaN(num)) return fallback;
  return Math.min(300, Math.max(25, Math.round(num)));
};

const setBasis = async (newBasis) => {
  if (store.incomeConfig.basis === newBasis) return;
  await store.saveIncomeConfig({
    basis: newBasis,
    tiers: cloneIncomeTiers(store.incomeConfig.tiers),
  });
};

const saveCustomTiers = async () => {
  isSavingTiers.value = true;
  try {
    const normalized = {};
    for (const key of ["Family", "Friend", "Co-Worker", "Other"]) {
      const src = editableTiers.value[key] || DEFAULT_INCOME_TIERS[key];
      const min = clampGiftTier(src.min, DEFAULT_INCOME_TIERS[key].min);
      const max = Math.max(
        min,
        clampGiftTier(src.max, DEFAULT_INCOME_TIERS[key].max),
      );
      const mid = Math.min(
        max,
        Math.max(min, clampGiftTier(src.mid, Math.round((min + max) / 2))),
      );
      normalized[key] = { min, mid, max };
    }
    editableTiers.value = cloneIncomeTiers(normalized);
    await store.saveIncomeConfig({
      basis: store.incomeConfig.basis,
      tiers: normalized,
    });
    showTierEditor.value = false;
  } finally {
    isSavingTiers.value = false;
  }
};

const resetDefaultTiers = async () => {
  editableTiers.value = cloneIncomeTiers();
  await store.saveIncomeConfig({
    basis: store.incomeConfig.basis,
    tiers: cloneIncomeTiers(),
  });
};

const guestActualUSD = (guest) => {
  const amt = guest.giftAmount || 0;
  if (amt <= 0) return 0;
  return guest.currency === "KHR" ? amt / EXCHANGE_RATE_KHR_TO_USD : amt;
};

const incomeAnalysis = computed(() => {
  const basis = store.incomeConfig.basis || "pax";
  const tiers = store.incomeConfig.tiers || DEFAULT_INCOME_TIERS;

  const groups = {
    Family: {
      key: "Family",
      label: t("guests.family"),
      parties: 0,
      pax: 0,
      pendingUnits: 0,
      actualUSD: 0,
      minTotal: 0,
      midTotal: 0,
      maxTotal: 0,
      tier: tiers.Family || DEFAULT_INCOME_TIERS.Family,
      badgeClass: GUEST_TAGS[0].badgeClass,
    },
    Friend: {
      key: "Friend",
      label: t("guests.friend"),
      parties: 0,
      pax: 0,
      pendingUnits: 0,
      actualUSD: 0,
      minTotal: 0,
      midTotal: 0,
      maxTotal: 0,
      tier: tiers.Friend || DEFAULT_INCOME_TIERS.Friend,
      badgeClass: GUEST_TAGS[1].badgeClass,
    },
    "Co-Worker": {
      key: "Co-Worker",
      label: t("guests.coWorker"),
      parties: 0,
      pax: 0,
      pendingUnits: 0,
      actualUSD: 0,
      minTotal: 0,
      midTotal: 0,
      maxTotal: 0,
      tier: tiers["Co-Worker"] || DEFAULT_INCOME_TIERS["Co-Worker"],
      badgeClass: GUEST_TAGS[2].badgeClass,
    },
    Other: {
      key: "Other",
      label: t("dashboard.otherUntagged"),
      parties: 0,
      pax: 0,
      pendingUnits: 0,
      actualUSD: 0,
      minTotal: 0,
      midTotal: 0,
      maxTotal: 0,
      tier: tiers.Other || DEFAULT_INCOME_TIERS.Other,
      badgeClass: GUEST_TAGS[3].badgeClass,
    },
  };

  store.guests.forEach((g) => {
    const groupKey =
      g.tag && groups[g.tag] !== undefined ? g.tag : "Other";
    const grp = groups[groupKey];
    const pax = g.pax || 1;
    const units = basis === "party" ? 1 : pax;
    const actual = guestActualUSD(g);

    grp.parties += 1;
    grp.pax += pax;

    if (actual > 0) {
      grp.actualUSD += actual;
      grp.minTotal += actual;
      grp.midTotal += actual;
      grp.maxTotal += actual;
    } else {
      grp.pendingUnits += units;
      grp.minTotal += units * grp.tier.min;
      grp.midTotal += units * grp.tier.mid;
      grp.maxTotal += units * grp.tier.max;
    }
  });

  const rows = Object.values(groups);
  const minSum = Math.round(rows.reduce((s, r) => s + r.minTotal, 0));
  const midSum = Math.round(rows.reduce((s, r) => s + r.midTotal, 0));
  const maxSum = Math.round(rows.reduce((s, r) => s + r.maxTotal, 0));
  const actualSum = Math.round(rows.reduce((s, r) => s + r.actualUSD, 0));
  const pendingUnitsSum = rows.reduce((s, r) => s + r.pendingUnits, 0);

  const budget = store.totalExpenses || 0;
  const coveragePct = budget > 0 ? Math.round((midSum / budget) * 100) : 0;
  const projectedNet = midSum - budget;

  return {
    basis,
    rows,
    minSum,
    midSum,
    maxSum,
    actualSum,
    pendingUnitsSum,
    coveragePct,
    projectedNet,
  };
});

// --- Chart Logic ---
const CATEGORY_META = [
  { key: "Venue", label: "Venue", color: "#7C2D3E" },
  { key: "Catering", label: "Catering", color: "#B58B4B" },
  { key: "Attire", label: "Attire", color: "#2E6B4E" },
  { key: "Drinks", label: "Drinks", color: "#4E5D6C" },
  { key: "Photography", label: "Photography", color: "#A65D47" },
  { key: "Decor", label: "Decor & Flowers", color: "#7A5C75" },
  { key: "Music", label: "Music", color: "#8E7F72" },
  { key: "Other", label: "Other", color: "#ACA39A" },
];

const expensesByCategory = computed(() => {
  const totals = {
    Venue: 0,
    Catering: 0,
    Attire: 0,
    Drinks: 0,
    Photography: 0,
    Decor: 0,
    Music: 0,
    Other: 0,
  };
  store.expenses.forEach((exp) => {
    if (totals[exp.category] !== undefined) {
      totals[exp.category] += exp.cost || 0;
    } else {
      totals.Other += exp.cost || 0;
    }
  });
  return totals;
});

const categoryBreakdown = computed(() => {
  const total = store.totalExpenses || 0;
  return CATEGORY_META.map((item) => {
    const amount = expensesByCategory.value[item.key] || 0;
    const share = total > 0 ? Math.round((amount / total) * 100) : 0;
    return {
      ...item,
      label: t(`budget.categories.${item.key}`),
      amount,
      share,
    };
  })
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);
});

const chartData = computed(() => ({
  labels: CATEGORY_META.map((c) => t(`budget.categories.${c.key}`)),
  datasets: [
    {
      backgroundColor: CATEGORY_META.map((c) => c.color),
      borderWidth: 0,
      data: CATEGORY_META.map((c) => expensesByCategory.value[c.key]),
    },
  ],
}));

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  cutout: "78%",
  plugins: {
    legend: { display: false },
    tooltip: {
      backgroundColor: "#261E1B",
      padding: 12,
      cornerRadius: 8,
      titleFont: { size: 12, weight: "bold" },
      callbacks: {
        label: (ctx) => ` $${ctx.raw.toLocaleString()}`,
      },
    },
  },
};

// --- Guest Math ---
const guestCapacityPercentage = computed(() => {
  if (!store.maxGuests || store.maxGuests === 0) return 0;
  return Math.min((store.totalGuests / store.maxGuests) * 100, 100);
});

const isOverCapacity = computed(() => store.totalGuests > store.maxGuests);

const estimatedTables = computed(() => Math.ceil(store.totalGuests / 10));

// --- Master Excel Export ---
const exportAllData = async () => {
  if (isExporting.value) return;
  isExporting.value = true;
  try {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "My Wedding Planner";

    const styleHeaderRow = (worksheet) => {
      const headerRow = worksheet.getRow(1);
      headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
      headerRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF7C2D3E" },
      };
      headerRow.alignment = { vertical: "middle", horizontal: "center" };
      headerRow.height = 25;
    };

    const wsSummary = workbook.addWorksheet("Summary");
    wsSummary.columns = [
      { header: "Wedding Overview", key: "metric", width: 38 },
      { header: "Value", key: "value", width: 25 },
    ];
    wsSummary.addRow({
      metric: "Total Guests",
      value: `${store.totalGuests} / ${store.maxGuests}`,
    });
    wsSummary.addRow({
      metric: "Total Budget Planned",
      value: store.totalExpenses,
    });
    wsSummary.addRow({
      metric: "Total Gifts Collected (USD eq.)",
      value: Math.round(totalGiftsCombinedUSD.value),
    });
    wsSummary.addRow({
      metric: "Current Net Balance",
      value: Math.round(netBalance.value),
    });
    wsSummary.addRow({
      metric: "Projected Gift Income (Conservative)",
      value: incomeAnalysis.value.minSum,
    });
    wsSummary.addRow({
      metric: "Projected Gift Income (Expected)",
      value: incomeAnalysis.value.midSum,
    });
    wsSummary.addRow({
      metric: "Projected Gift Income (Generous)",
      value: incomeAnalysis.value.maxSum,
    });
    ["B3", "B4", "B5", "B6", "B7", "B8"].forEach((cell) => {
      wsSummary.getCell(cell).numFmt = '"$"#,##0';
    });
    styleHeaderRow(wsSummary);

    const wsExpenses = workbook.addWorksheet("Expenses");
    wsExpenses.columns = [
      { header: "Category", key: "category", width: 20 },
      { header: "Description", key: "description", width: 40 },
      { header: "Cost ($)", key: "cost", width: 15 },
      { header: "Status", key: "status", width: 15 },
      { header: "Invoice", key: "invoice", width: 35 },
    ];
    (store.expenses || []).forEach((exp) => {
      wsExpenses.addRow({
        category: exp.category,
        description: exp.description,
        cost: exp.cost || 0,
        status: exp.paid ? "Paid" : "Pending",
        invoice: exp.invoiceUrl
          ? exp.invoiceType === "pdf"
            ? `Attached PDF (${exp.invoiceName || "invoice.pdf"})`
            : exp.invoiceUrl
          : "None",
      });
    });
    wsExpenses.getColumn("cost").numFmt = '"$"#,##0.00';
    styleHeaderRow(wsExpenses);

    const wsGuests = workbook.addWorksheet("Guest List");
    wsGuests.columns = [
      { header: "Guest Name", key: "name", width: 30 },
      { header: "Khmer Name", key: "khmerName", width: 28 },
      { header: "Wedding Side", key: "side", width: 16 },
      { header: "Relationship Tag", key: "tag", width: 18 },
      { header: "Party Size (Pax)", key: "pax", width: 18 },
      { header: "Gift Amount", key: "gift", width: 18 },
      { header: "Currency", key: "currency", width: 12 },
      { header: "Payment Method", key: "method", width: 20 },
    ];
    (store.guests || []).forEach((guest) => {
      wsGuests.addRow({
        name: guest.name,
        khmerName: guest.khmerName || "",
        side: guest.side || "Unassigned",
        tag: guest.tag || "Untagged",
        pax: guest.pax,
        gift: guest.giftAmount || 0,
        currency: guest.currency || "USD",
        method: guest.giftAmount > 0 ? guest.paymentMethod : "N/A",
      });
    });
    wsGuests.getColumn("gift").numFmt = "#,##0";
    styleHeaderRow(wsGuests);

    const wsTimeline = workbook.addWorksheet("Timeline");
    wsTimeline.columns = [
      { header: "Order", key: "order", width: 10 },
      { header: "Time", key: "time", width: 12 },
      { header: "Period", key: "period", width: 14 },
      { header: "Event", key: "title", width: 36 },
      { header: "Khmer Title", key: "khmerTitle", width: 30 },
      { header: "Location", key: "location", width: 26 },
      { header: "Status", key: "status", width: 14 },
    ];
    (store.timelineEvents || []).forEach((ev, idx) => {
      wsTimeline.addRow({
        order: idx + 1,
        time: ev.time || "",
        period: ev.period || "",
        title: ev.title || "",
        khmerTitle: ev.khmerTitle || "",
        location: ev.location || "",
        status: ev.completed ? "Completed" : "Upcoming",
      });
    });
    styleHeaderRow(wsTimeline);

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = window.URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "Wedding_Master_Overview.xlsx";
    link.click();
    window.URL.revokeObjectURL(url);
  } finally {
    isExporting.value = false;
  }
};
</script>

<template>
  <div
    class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 transition-colors duration-200"
  >
    <header
      class="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
    >
      <div>
        <h1
          class="font-serif text-3xl sm:text-4xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tracking-tight"
        >
          {{ t("dashboard.title") }}
        </h1>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1.5">
          {{ t("dashboard.subtitle") }}
        </p>
      </div>
      <div class="flex flex-wrap gap-3">
        <button
          type="button"
          @click="exportAllData"
          :disabled="isExporting || store.isLoading"
          class="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
        >
          <Loader2
            v-if="isExporting"
            class="w-4 h-4 animate-spin"
            :stroke-width="1.75"
          />
          <Download v-else class="w-4 h-4" :stroke-width="1.75" />
          <span>{{
            isExporting ? t("dashboard.exporting") : t("dashboard.exportExcel")
          }}</span>
        </button>
        <RouterLink
          to="/planner"
          class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white rounded-lg text-sm font-semibold transition-colors"
        >
          <span>{{ t("dashboard.manageBudget") }}</span>
          <ArrowRight class="w-4 h-4" :stroke-width="1.75" />
        </RouterLink>
      </div>
    </header>

    <div v-if="store.isLoading" class="space-y-5">
      <div class="max-w-xs space-y-2">
        <p class="text-sm font-medium text-[#5C504A] dark:text-[#B8ABA4]">
          {{ t("dashboard.loading") }}
        </p>
        <AnimatedProgressBar
          indeterminate
          tone="gold"
          size="xs"
          :ariaLabel="t('dashboard.loading')"
        />
      </div>
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          class="lg:col-span-7 h-56 bg-[#F3EDE4]/70 dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034]"
        ></div>
        <div
          class="lg:col-span-5 h-56 bg-[#F3EDE4]/70 dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034]"
        ></div>
        <div
          class="lg:col-span-12 h-64 bg-[#F3EDE4]/70 dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034]"
        ></div>
      </div>
    </div>

    <div
      v-else-if="store.error"
      role="alert"
      class="bg-white dark:bg-[#211B1D] rounded-2xl border border-[#F2CFD6] dark:border-[#5C2932] p-8 text-center max-w-lg mx-auto my-8"
    >
      <div
        class="w-12 h-12 rounded-xl bg-[#FBECEF] dark:bg-[#3A1C22] text-[#9E2A3B] dark:text-[#F08A98] flex items-center justify-center mx-auto mb-4"
      >
        <AlertCircle class="w-6 h-6" :stroke-width="1.75" />
      </div>
      <h2
        class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-2"
      >
        {{ t("dashboard.errorTitle") }}
      </h2>
      <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mb-6">
        {{ store.error }}
      </p>
      <button
        type="button"
        @click="store.initData()"
        class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
      >
        <RefreshCw class="w-4 h-4" :stroke-width="1.75" />
        <span>{{ t("common.tryAgain") }}</span>
      </button>
    </div>

    <div
      v-else-if="isFirstRunEmpty"
      class="bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-8 sm:p-12 text-center"
    >
      <p
        class="text-xs font-semibold uppercase tracking-[0.18em] text-[#9A7336] dark:text-[#D4AF6A] mb-3"
      >
        {{ t("dashboard.gettingStarted") }}
      </p>
      <h2
        class="font-serif text-2xl sm:text-3xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-3"
      >
        {{ t("dashboard.ledgerReadyTitle") }}
      </h2>
      <p
        class="text-sm text-[#5C504A] dark:text-[#B8ABA4] max-w-md mx-auto mb-8 leading-relaxed"
      >
        {{ t("dashboard.ledgerReadyBody") }}
      </p>
      <div class="flex flex-wrap justify-center gap-3">
        <RouterLink
          to="/venues"
          class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] text-white rounded-lg text-sm font-semibold transition-colors"
        >
          <Building2 class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("dashboard.addFirstVenue") }}</span>
        </RouterLink>
        <RouterLink
          to="/planner"
          class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#F3EDE4] dark:bg-[#2B2326] hover:bg-[#EAE1D3] dark:hover:bg-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg text-sm font-semibold transition-colors"
        >
          <Wallet class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("dashboard.startBudget") }}</span>
        </RouterLink>
        <RouterLink
          to="/guests"
          class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg text-sm font-semibold transition-colors"
        >
          <Users class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("dashboard.buildGuestList") }}</span>
        </RouterLink>
        <RouterLink
          to="/timeline"
          class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg text-sm font-semibold transition-colors"
        >
          <CalendarClock class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("dashboard.khmerTimeline") }}</span>
        </RouterLink>
      </div>
    </div>

    <div v-else class="space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          aria-label="Financial balance sheet"
          class="lg:col-span-7 bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-6 sm:p-8 flex flex-col justify-between"
        >
          <div
            class="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E5DDD1] dark:border-[#3B3034]"
          >
            <div>
              <p
                class="text-xs font-semibold uppercase tracking-[0.14em] text-[#5C504A] dark:text-[#B8ABA4] mb-2"
              >
                {{ t("dashboard.netBalance") }}
              </p>
              <p
                class="font-serif text-4xl sm:text-5xl font-semibold lining-nums tabular-nums leading-none tracking-tight"
                :class="
                  isSurplus
                    ? 'text-[#2E6B4E] dark:text-[#78C7A0]'
                    : 'text-[#9E2A3B] dark:text-[#F08A98]'
                "
              >
                {{ netBalance < 0 ? "-" : "" }}${{
                  Math.abs(Math.round(netBalance)).toLocaleString()
                }}
              </p>
            </div>
            <span
              class="px-3 py-1 rounded-md text-xs font-semibold border"
              :class="
                isSurplus
                  ? 'bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] border-[#CFE3D7] dark:border-[#2C4E3E]'
                  : 'bg-[#FBECEF] dark:bg-[#3A1C22] text-[#9E2A3B] dark:text-[#F08A98] border-[#F2CFD6] dark:border-[#5C2932]'
              "
            >
              {{
                isSurplus
                  ? t("dashboard.surplus")
                  : t("dashboard.remainingToCover")
              }}
            </span>
          </div>

          <div
            class="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 divide-y sm:divide-y-0 sm:divide-x divide-[#E5DDD1] dark:divide-[#3B3034]"
          >
            <div class="pt-1 sm:pt-0 sm:pr-4">
              <p
                class="text-xs font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mb-1.5"
              >
                {{ t("dashboard.totalBudget") }}
              </p>
              <p
                class="text-2xl font-bold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums"
              >
                ${{ store.totalExpenses.toLocaleString() }}
              </p>
              <p
                class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-1 tabular-nums"
              >
                {{
                  t("dashboard.paidPendingSummary", {
                    paid: totalPaid.toLocaleString(),
                    pending: totalPending.toLocaleString(),
                  })
                }}
              </p>
            </div>

            <div class="pt-4 sm:pt-0 sm:px-4">
              <p
                class="text-xs font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mb-1.5"
              >
                {{ t("dashboard.giftsCollected") }}
              </p>
              <p
                class="text-2xl font-bold text-[#2E6B4E] dark:text-[#78C7A0] tabular-nums"
              >
                ${{
                  totalGiftsCombinedUSD.toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })
                }}
              </p>
              <p
                class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-1 tabular-nums"
              >
                ${{ store.totalGiftsUSD.toLocaleString() }} USD,
                {{ store.totalGiftsKHR.toLocaleString() }} ៛
              </p>
              <p
                class="text-[11px] text-[#5C504A]/80 dark:text-[#B8ABA4]/80 mt-0.5"
              >
                {{ t("dashboard.exchangeRate") }}
              </p>
            </div>

            <div class="pt-4 sm:pt-0 sm:pl-4">
              <div class="flex items-center justify-between mb-1.5">
                <p
                  class="text-xs font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4]"
                >
                  {{ t("dashboard.budgetSettled") }}
                </p>
                <span
                  class="text-xs font-bold text-[#9A7336] dark:text-[#D4AF6A] tabular-nums"
                >
                  {{ settledPercentage }}%
                </span>
              </div>
              <p
                class="text-2xl font-bold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums"
              >
                ${{ totalPaid.toLocaleString() }}
              </p>
              <div class="mt-2.5">
                <AnimatedProgressBar
                  :percentage="settledPercentage"
                  tone="gold"
                  size="sm"
                  :ariaLabel="t('dashboard.budgetSettled')"
                />
              </div>
            </div>
          </div>
        </section>

        <section
          aria-label="Guest seating logistics"
          class="lg:col-span-5 bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-6 sm:p-8 flex flex-col justify-between"
        >
          <div>
            <div class="flex items-center justify-between mb-5">
              <h2
                class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
              >
                {{ t("dashboard.guestsSeating") }}
              </h2>
              <span
                class="text-xs font-semibold px-2.5 py-1 rounded-md tabular-nums"
                :class="
                  isOverCapacity
                    ? 'bg-[#FBECEF] dark:bg-[#3A1C22] text-[#9E2A3B] dark:text-[#F08A98]'
                    : 'bg-[#F3EDE4] dark:bg-[#2B2326] text-[#5C504A] dark:text-[#B8ABA4]'
                "
              >
                {{
                  t("dashboard.ofLimit", {
                    pct: Math.round(guestCapacityPercentage),
                  })
                }}
              </span>
            </div>

            <div class="flex items-baseline gap-2 mb-3">
              <span
                class="font-serif text-4xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums"
              >
                {{ store.totalGuests }}
              </span>
              <span
                class="text-base font-medium text-[#5C504A] dark:text-[#B8ABA4] tabular-nums"
              >
                {{ t("dashboard.paxConfirmed", { max: store.maxGuests }) }}
              </span>
            </div>

            <div class="mb-6">
              <AnimatedProgressBar
                :percentage="guestCapacityPercentage"
                :tone="isOverCapacity ? 'danger' : 'gold'"
                size="md"
                :ariaLabel="t('dashboard.guestsSeating')"
              />
            </div>

            <div
              class="flex items-center justify-between p-4 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <div class="flex items-center gap-3">
                <Users
                  class="w-5 h-5 text-[#7C2D3E] dark:text-[#E07A8E]"
                  :stroke-width="1.75"
                />
                <div>
                  <p
                    class="text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
                  >
                    {{ t("dashboard.estimatedTables") }}
                  </p>
                  <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
                    {{ t("dashboard.seatsPerTable") }}
                  </p>
                </div>
              </div>
              <span
                class="font-serif text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums"
              >
                {{ estimatedTables }}
              </span>
            </div>
          </div>

          <RouterLink
            to="/guests"
            class="mt-6 inline-flex items-center justify-center gap-2 w-full min-h-[44px] py-2.5 px-4 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#2B2326] hover:bg-[#F3EDE4] dark:hover:bg-[#3B3034] text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] transition-colors"
          >
            <span>{{ t("dashboard.manageGuestList") }}</span>
            <ArrowRight class="w-4 h-4" :stroke-width="1.75" />
          </RouterLink>
        </section>
      </div>

      <section
        aria-label="Smart gift income analysis"
        class="bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-6 sm:p-8"
      >
        <div
          class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E5DDD1] dark:border-[#3B3034]"
        >
          <div>
            <div class="flex items-center gap-2">
              <TrendingUp
                class="w-5 h-5 text-[#9A7336] dark:text-[#D4AF6A]"
                :stroke-width="1.75"
              />
              <h2
                class="font-serif text-xl sm:text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
              >
                {{ t("dashboard.smartIncomeTitle") }}
              </h2>
            </div>
            <p
              class="text-xs sm:text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1"
            >
              {{ t("dashboard.smartIncomeSubtitle") }}
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Projection basis"
              class="flex items-center gap-1 bg-[#F3EDE4] dark:bg-[#2B2326] p-1 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <button
                type="button"
                @click="setBasis('pax')"
                class="min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                :class="
                  incomeAnalysis.basis === 'pax'
                    ? 'bg-white dark:bg-[#211B1D] text-[#7C2D3E] dark:text-[#E07A8E] shadow-xs'
                    : 'text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                "
              >
                {{ t("dashboard.byPax") }}
              </button>
              <button
                type="button"
                @click="setBasis('party')"
                class="min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                :class="
                  incomeAnalysis.basis === 'party'
                    ? 'bg-white dark:bg-[#211B1D] text-[#7C2D3E] dark:text-[#E07A8E] shadow-xs'
                    : 'text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                "
              >
                {{ t("dashboard.byInvite") }}
              </button>
            </div>

            <button
              type="button"
              @click="showTierEditor = !showTierEditor"
              :aria-expanded="showTierEditor"
              class="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] transition-colors cursor-pointer"
            >
              <SlidersHorizontal class="w-3.5 h-3.5" :stroke-width="1.75" />
              <span>{{
                showTierEditor
                  ? t("dashboard.closeTierSettings")
                  : t("dashboard.adjustTiers")
              }}</span>
            </button>
          </div>
        </div>

        <div
          v-if="showTierEditor"
          class="mt-5 p-4 sm:p-5 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034]"
        >
          <div
            class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4"
          >
            <p class="text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6]">
              {{
                incomeAnalysis.basis === "party"
                  ? t("dashboard.customizeRangesParty")
                  : t("dashboard.customizeRangesPax")
              }}
            </p>
            <button
              type="button"
              @click="resetDefaultTiers"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:underline cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw class="w-3.5 h-3.5" :stroke-width="1.75" />
              <span>{{ t("dashboard.restoreDefaults") }}</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              v-for="tagItem in [
                { key: 'Family', label: t('guests.family') },
                { key: 'Friend', label: t('guests.friend') },
                { key: 'Co-Worker', label: t('guests.coWorker') },
                { key: 'Other', label: t('dashboard.otherUntagged') },
              ]"
              :key="'tier-' + tagItem.key"
              class="bg-white dark:bg-[#211B1D] p-3.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] space-y-2.5"
            >
              <p class="text-xs font-bold text-[#261E1B] dark:text-[#F5EFE6]">
                {{ tagItem.label }}
              </p>
              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label
                    :for="`tier-${tagItem.key}-min`"
                    class="block text-[10px] font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase mb-1"
                  >
                    {{ t("dashboard.minUsd") }}
                  </label>
                  <input
                    :id="`tier-${tagItem.key}-min`"
                    v-model.number="editableTiers[tagItem.key].min"
                    type="number"
                    min="25"
                    max="300"
                    class="w-full min-h-[36px] px-2 py-1 text-xs font-semibold tabular-nums border border-[#E5DDD1] dark:border-[#3B3034] rounded-md bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6]"
                  />
                </div>
                <div>
                  <label
                    :for="`tier-${tagItem.key}-mid`"
                    class="block text-[10px] font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase mb-1"
                  >
                    {{ t("dashboard.expected") }}
                  </label>
                  <input
                    :id="`tier-${tagItem.key}-mid`"
                    v-model.number="editableTiers[tagItem.key].mid"
                    type="number"
                    min="25"
                    max="300"
                    class="w-full min-h-[36px] px-2 py-1 text-xs font-semibold tabular-nums border border-[#E5DDD1] dark:border-[#3B3034] rounded-md bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6]"
                  />
                </div>
                <div>
                  <label
                    :for="`tier-${tagItem.key}-max`"
                    class="block text-[10px] font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase mb-1"
                  >
                    {{ t("dashboard.maxUsd") }}
                  </label>
                  <input
                    :id="`tier-${tagItem.key}-max`"
                    v-model.number="editableTiers[tagItem.key].max"
                    type="number"
                    min="25"
                    max="300"
                    class="w-full min-h-[36px] px-2 py-1 text-xs font-semibold tabular-nums border border-[#E5DDD1] dark:border-[#3B3034] rounded-md bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div class="flex justify-end mt-4">
            <button
              type="button"
              @click="saveCustomTiers"
              :disabled="isSavingTiers"
              class="min-h-[40px] px-4 py-2 rounded-lg bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {{
                isSavingTiers
                  ? t("dashboard.savingTiers")
                  : t("dashboard.applyTierRanges")
              }}
            </button>
          </div>
        </div>

        <div v-if="store.guests.length === 0" class="py-10 text-center">
          <p
            class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mb-4 max-w-md mx-auto"
          >
            {{ t("dashboard.noGuestsSmartBody") }}
          </p>
          <RouterLink
            to="/guests"
            class="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:bg-[#F7ECEF] dark:hover:bg-[#2B2326] transition-colors"
          >
            <span>{{ t("dashboard.addTagGuests") }}</span>
            <ArrowRight class="w-4 h-4" :stroke-width="1.75" />
          </RouterLink>
        </div>

        <div v-else class="mt-6 space-y-6">
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div
              class="p-5 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <p
                class="text-xs font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mb-1.5"
              >
                {{ t("dashboard.conservativeEstimate") }}
              </p>
              <p
                class="font-serif text-3xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] lining-nums tabular-nums"
              >
                ${{ incomeAnalysis.minSum.toLocaleString() }}
              </p>
              <p
                class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-1.5 tabular-nums"
              >
                <template v-if="store.totalExpenses > 0">
                  {{
                    t("dashboard.coversBudget", {
                      pct: Math.round(
                        (incomeAnalysis.minSum / store.totalExpenses) * 100,
                      ),
                    })
                  }}
                </template>
                <template v-else>{{
                  t("dashboard.minTierAcrossAll")
                }}</template>
              </p>
            </div>

            <div
              class="p-5 rounded-xl bg-[#F8F2E6]/70 dark:bg-[#2B2326] border border-[#9A7336]/40 dark:border-[#D4AF6A]/40 flex flex-col justify-between"
            >
              <div>
                <div class="flex items-center justify-between gap-2 mb-1.5">
                  <p
                    class="text-xs font-semibold uppercase tracking-wider text-[#9A7336] dark:text-[#D4AF6A]"
                  >
                    {{ t("dashboard.expectedForecast") }}
                  </p>
                  <span
                    v-if="store.totalExpenses > 0"
                    class="px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums"
                    :class="
                      incomeAnalysis.projectedNet >= 0
                        ? 'bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0]'
                        : 'bg-[#FBECEF] dark:bg-[#3A1C22] text-[#9E2A3B] dark:text-[#F08A98]'
                    "
                  >
                    {{
                      t("dashboard.ofBudget", {
                        pct: incomeAnalysis.coveragePct,
                      })
                    }}
                  </span>
                </div>
                <p
                  class="font-serif text-3xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] lining-nums tabular-nums"
                >
                  ${{ incomeAnalysis.midSum.toLocaleString() }}
                </p>
              </div>

              <div class="mt-2.5 space-y-2">
                <AnimatedProgressBar
                  :percentage="incomeAnalysis.coveragePct"
                  :tone="incomeAnalysis.projectedNet >= 0 ? 'sage' : 'gold'"
                  size="xs"
                  :ariaLabel="t('dashboard.expectedForecast')"
                />
                <p
                  class="text-xs text-[#5C504A] dark:text-[#B8ABA4] tabular-nums"
                >
                  <template v-if="store.totalExpenses > 0">
                    {{ t("dashboard.projectedNet") }}
                    <strong
                      :class="
                        incomeAnalysis.projectedNet >= 0
                          ? 'text-[#2E6B4E] dark:text-[#78C7A0]'
                          : 'text-[#9E2A3B] dark:text-[#F08A98]'
                      "
                    >
                      {{ incomeAnalysis.projectedNet >= 0 ? "+" : "-" }}${{
                        Math.abs(incomeAnalysis.projectedNet).toLocaleString()
                      }}
                    </strong>
                  </template>
                  <template v-else>
                    {{
                      t("dashboard.includesCollected", {
                        amount: incomeAnalysis.actualSum.toLocaleString(),
                      })
                    }}
                  </template>
                </p>
              </div>
            </div>

            <div
              class="p-5 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <p
                class="text-xs font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mb-1.5"
              >
                {{ t("dashboard.generousEstimate") }}
              </p>
              <p
                class="font-serif text-3xl font-semibold text-[#2E6B4E] dark:text-[#78C7A0] lining-nums tabular-nums"
              >
                ${{ incomeAnalysis.maxSum.toLocaleString() }}
              </p>
              <p
                class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-1.5 tabular-nums"
              >
                <template v-if="store.totalExpenses > 0">
                  {{
                    t("dashboard.coversBudget", {
                      pct: Math.round(
                        (incomeAnalysis.maxSum / store.totalExpenses) * 100,
                      ),
                    })
                  }}
                </template>
                <template v-else>{{
                  t("dashboard.upperTierAcrossAll")
                }}</template>
              </p>
            </div>
          </div>

          <div class="overflow-x-auto">
            <table
              class="w-full text-left text-sm border-t border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <thead
                class="text-xs uppercase tracking-wider font-semibold text-[#5C504A] dark:text-[#B8ABA4] border-b border-[#E5DDD1] dark:border-[#3B3034]"
              >
                <tr>
                  <th class="py-3 pr-4">
                    {{ t("dashboard.relationshipGroup") }}
                  </th>
                  <th class="py-3 px-4">{{ t("dashboard.guestsCol") }}</th>
                  <th class="py-3 px-4">
                    {{
                      incomeAnalysis.basis === "party"
                        ? t("dashboard.tierRangeInvite")
                        : t("dashboard.tierRangePax")
                    }}
                  </th>
                  <th class="py-3 px-4 text-right">
                    {{ t("dashboard.conservativeCol") }}
                  </th>
                  <th class="py-3 px-4 text-right">
                    {{ t("dashboard.expectedCol") }}
                  </th>
                  <th class="py-3 pl-4 text-right">
                    {{ t("dashboard.generousCol") }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E5DDD1] dark:divide-[#3B3034]">
                <tr
                  v-for="row in incomeAnalysis.rows"
                  :key="row.key"
                  class="text-[#261E1B] dark:text-[#F5EFE6]"
                >
                  <td class="py-3 pr-4">
                    <span
                      class="inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold border"
                      :class="row.badgeClass"
                    >
                      {{ row.label }}
                    </span>
                  </td>
                  <td
                    class="py-3 px-4 text-xs text-[#5C504A] dark:text-[#B8ABA4] tabular-nums"
                  >
                    <strong class="text-[#261E1B] dark:text-[#F5EFE6]"
                      >{{ row.pax }} {{ t("guests.paxUnit") }}</strong
                    >
                    ({{ row.parties }}
                    {{
                      row.parties === 1
                        ? t("dashboard.inviteSingle")
                        : t("dashboard.invitePlural")
                    }})
                  </td>
                  <td
                    class="py-3 px-4 text-xs text-[#5C504A] dark:text-[#B8ABA4] tabular-nums"
                  >
                    ${{ row.tier.min }} / ${{ row.tier.mid }} / ${{
                      row.tier.max
                    }}
                  </td>
                  <td
                    class="py-3 px-4 text-right tabular-nums text-[#5C504A] dark:text-[#B8ABA4]"
                  >
                    ${{ Math.round(row.minTotal).toLocaleString() }}
                  </td>
                  <td class="py-3 px-4 text-right font-bold tabular-nums">
                    ${{ Math.round(row.midTotal).toLocaleString() }}
                  </td>
                  <td
                    class="py-3 pl-4 text-right tabular-nums text-[#2E6B4E] dark:text-[#78C7A0] font-semibold"
                  >
                    ${{ Math.round(row.maxTotal).toLocaleString() }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section
          aria-label="Selected wedding venue"
          class="lg:col-span-7 relative overflow-hidden rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] min-h-[360px] flex flex-col justify-end"
          :class="
            selectedVenue
              ? 'bg-[#161213]'
              : 'bg-white dark:bg-[#211B1D] justify-center items-center p-8 text-center'
          "
        >
          <template v-if="selectedVenue">
            <img
              v-if="selectedVenue.imageUrl"
              :src="selectedVenue.imageUrl"
              :alt="selectedVenue.name"
              class="absolute inset-0 w-full h-full object-cover opacity-75"
            />
            <div
              class="absolute inset-0 bg-gradient-to-t from-[#161213] via-[#161213]/45 to-transparent"
            ></div>

            <div class="relative z-10 p-6 sm:p-8">
              <span
                class="inline-block px-2.5 py-1 bg-[#9A7336] text-white text-[11px] font-semibold uppercase tracking-wider rounded-md mb-3"
              >
                {{ t("dashboard.selectedVenueBadge") }}
              </span>
              <h2
                class="font-serif text-3xl sm:text-4xl font-semibold text-[#F5EFE6] mb-2"
              >
                {{ selectedVenue.name }}
              </h2>
              <p class="text-[#E5DDD1] text-sm mb-6 flex items-center gap-2">
                <MapPin class="w-4 h-4 shrink-0" :stroke-width="1.75" />
                <span>{{
                  selectedVenue.location || t("dashboard.locationNotSet")
                }}</span>
              </p>

              <div
                class="grid grid-cols-2 gap-4 bg-[#161213]/70 backdrop-blur-md rounded-xl p-4 border border-white/15"
              >
                <div>
                  <p
                    class="text-[11px] font-semibold uppercase tracking-wider text-[#B8ABA4]"
                  >
                    {{ t("dashboard.estimatedCost") }}
                  </p>
                  <p
                    class="text-lg font-bold text-[#F5EFE6] tabular-nums mt-0.5"
                  >
                    ${{ (selectedVenue.price || 0).toLocaleString() }}
                  </p>
                </div>
                <div class="text-right">
                  <p
                    class="text-[11px] font-semibold uppercase tracking-wider text-[#B8ABA4]"
                  >
                    {{ t("dashboard.guestLimit") }}
                  </p>
                  <p
                    class="text-lg font-bold text-[#F5EFE6] tabular-nums mt-0.5"
                  >
                    {{ store.maxGuests }} {{ t("guests.paxUnit") }}
                  </p>
                </div>
              </div>
            </div>
          </template>

          <template v-else>
            <div
              class="w-14 h-14 rounded-2xl bg-[#F3EDE4] dark:bg-[#2B2326] text-[#7C2D3E] dark:text-[#E07A8E] flex items-center justify-center mb-4"
            >
              <Building2 class="w-7 h-7" :stroke-width="1.75" />
            </div>
            <h2
              class="font-serif text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-2"
            >
              {{ t("dashboard.noVenueTitle") }}
            </h2>
            <p
              class="text-sm text-[#5C504A] dark:text-[#B8ABA4] max-w-sm mb-6"
            >
              {{ t("dashboard.noVenueBody") }}
            </p>
            <RouterLink
              to="/venues"
              class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] text-white rounded-lg text-sm font-semibold transition-colors"
            >
              <span>{{ t("dashboard.compareVenues") }}</span>
              <ArrowRight class="w-4 h-4" :stroke-width="1.75" />
            </RouterLink>
          </template>
        </section>

        <section
          aria-label="Budget breakdown by category"
          class="lg:col-span-5 bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-6 sm:p-8 flex flex-col justify-between"
        >
          <div>
            <h2
              class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
            >
              {{ t("dashboard.whereBudgetGoes") }}
            </h2>
            <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mb-6">
              {{ t("dashboard.budgetShareSubtitle") }}
            </p>
          </div>

          <template v-if="store.totalExpenses > 0">
            <div class="h-52 w-full relative mb-6">
              <Doughnut :data="chartData" :options="chartOptions" />
              <div
                class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
              >
                <span
                  class="text-[11px] font-semibold uppercase tracking-widest text-[#5C504A] dark:text-[#B8ABA4]"
                >
                  {{ t("dashboard.totalCenter") }}
                </span>
                <span
                  class="font-serif text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums"
                >
                  ${{ store.totalExpenses.toLocaleString() }}
                </span>
              </div>
            </div>

            <ul
              class="space-y-2.5 border-t border-[#E5DDD1] dark:border-[#3B3034] pt-4"
            >
              <li
                v-for="item in categoryBreakdown"
                :key="item.key"
                class="flex items-center justify-between text-sm"
              >
                <span
                  class="flex items-center gap-2.5 text-[#261E1B] dark:text-[#F5EFE6]"
                >
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ backgroundColor: item.color }"
                  ></span>
                  <span class="font-medium">{{ item.label }}</span>
                </span>
                <span class="tabular-nums text-[#5C504A] dark:text-[#B8ABA4]">
                  <strong
                    class="text-[#261E1B] dark:text-[#F5EFE6] font-semibold"
                  >
                    ${{ item.amount.toLocaleString() }}
                  </strong>
                  <span class="ml-1.5 text-xs">({{ item.share }}%)</span>
                </span>
              </li>
            </ul>
          </template>

          <div
            v-else
            class="flex-1 flex flex-col items-center justify-center text-center py-10"
          >
            <p
              class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mb-4 max-w-xs"
            >
              {{ t("dashboard.noExpensesChartBody") }}
            </p>
            <RouterLink
              to="/planner"
              class="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:bg-[#F7ECEF] dark:hover:bg-[#2B2326] transition-colors"
            >
              <span>{{ t("dashboard.addFirstExpense") }}</span>
              <ArrowRight class="w-4 h-4" :stroke-width="1.75" />
            </RouterLink>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
