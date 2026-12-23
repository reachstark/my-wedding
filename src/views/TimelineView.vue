<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useWeddingStore } from "@/stores/weddingStore";
import { useI18n } from "@/composables/useI18n";
import ConfirmModal from "@/components/ConfirmModal.vue";
import AnimatedProgressBar from "@/components/AnimatedProgressBar.vue";
import { createDefaultTimeline } from "@/constants/weddingDefaults";
import {
  GripVertical,
  Clock,
  MapPin,
  Check,
  Plus,
  Pencil,
  Trash2,
  X,
  RotateCcw,
  Download,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
} from "lucide-vue-next";

const store = useWeddingStore();
const { t } = useI18n();

// --- UI State ---
const periodFilter = ref("All");
const isMobileFormOpen = ref(false);
const timeInputRef = ref(null);

const openTimePicker = () => {
  if (!timeInputRef.value) return;
  timeInputRef.value.focus();
  if (typeof timeInputRef.value.showPicker === "function") {
    try {
      timeInputRef.value.showPicker();
    } catch {
      // Input remains focused if showPicker is unavailable
    }
  }
};

// --- Drag & Reorder State ---
const draggingId = ref(null);
const dragOverId = ref(null);

// --- Form State ---
const isEditing = ref(false);
const editingId = ref(null);

const periods = ["Morning", "Afternoon", "Evening"];

const defaultEventForm = {
  time: "08:00",
  period: "Morning",
  title: "",
  khmerTitle: "",
  location: "",
  notes: "",
  completed: false,
};

const formData = ref({ ...defaultEventForm });

// --- Modal States ---
const isDeleteModalOpen = ref(false);
const eventToDelete = ref(null);
const isResetModalOpen = ref(false);

// --- Keyboard Listener ---
const handleKeydown = (e) => {
  if (e.key === "Escape") {
    if (isDeleteModalOpen.value) cancelDelete();
    else if (isResetModalOpen.value) isResetModalOpen.value = false;
    else if (isMobileFormOpen.value) closeMobileForm();
    else if (isEditing.value) cancelEdit();
  }
};

onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  document.body.style.overflow = "";
});

// --- Mobile Form Handlers ---
const openMobileForm = () => {
  if (window.innerWidth < 1024) {
    isMobileFormOpen.value = true;
    document.body.style.overflow = "hidden";
  }
};

const closeMobileForm = () => {
  isMobileFormOpen.value = false;
  document.body.style.overflow = "";
  if (isEditing.value) cancelEdit();
};

// --- Computed ---
const filteredEvents = computed(() => {
  if (periodFilter.value === "All") return store.timelineEvents;
  return store.timelineEvents.filter((ev) => ev.period === periodFilter.value);
});

const completedCount = computed(
  () => store.timelineEvents.filter((ev) => ev.completed).length,
);

const completionPercentage = computed(() => {
  const total = store.timelineEvents.length;
  if (!total) return 0;
  return Math.round((completedCount.value / total) * 100);
});

const periodLabel = (p) => {
  if (p === "All") return t("common.all");
  if (p === "Morning" || p === "Afternoon" || p === "Evening") {
    return t(`timeline.${p}`);
  }
  return p || "";
};

const periodCounts = computed(() => {
  const counts = {
    All: store.timelineEvents.length,
    Morning: 0,
    Afternoon: 0,
    Evening: 0,
  };
  store.timelineEvents.forEach((ev) => {
    if (ev.period && counts[ev.period] !== undefined) {
      counts[ev.period]++;
    }
  });
  return counts;
});

const formatDisplayTime = (time24) => {
  if (!time24 || !time24.includes(":")) return time24 || "TBD";
  const [hStr, mStr] = time24.split(":");
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
};

const inferPeriodFromTime = (time24) => {
  if (!time24 || !time24.includes(":")) return formData.value.period;
  const h = parseInt(time24.split(":")[0], 10);
  if (Number.isNaN(h)) return formData.value.period;
  if (h < 12) return "Morning";
  if (h < 17) return "Afternoon";
  return "Evening";
};

const onTimeChange = () => {
  formData.value.period = inferPeriodFromTime(formData.value.time);
};

const getPeriodBadgeClass = (period) => {
  if (period === "Morning") {
    return "bg-[#F8F2E6] dark:bg-[#332716] text-[#8F5B14] dark:text-[#E4B363] border-[#EBD6B2] dark:border-[#523E21]";
  }
  if (period === "Afternoon") {
    return "bg-[#EDF2F5] dark:bg-[#1E2A33] text-[#3B556B] dark:text-[#8FB4D1] border-[#CFDCE4] dark:border-[#2E4252]";
  }
  return "bg-[#F7ECEF] dark:bg-[#3A1C22] text-[#7C2D3E] dark:text-[#F08A98] border-[#E8CED5] dark:border-[#5C2932]";
};

// --- Reorder Logic (ID-based so it works across All or filtered views) ---
const reorderById = async (sourceId, targetId) => {
  if (!sourceId || !targetId || sourceId === targetId) return;
  const list = [...store.timelineEvents];
  const fromIdx = list.findIndex((ev) => ev.id === sourceId);
  const toIdx = list.findIndex((ev) => ev.id === targetId);
  if (fromIdx === -1 || toIdx === -1) return;

  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);
  await store.saveTimelineEvents(list);
};

const moveStep = async (eventId, delta) => {
  const list = [...store.timelineEvents];
  const idx = list.findIndex((ev) => ev.id === eventId);
  const targetIdx = idx + delta;
  if (idx === -1 || targetIdx < 0 || targetIdx >= list.length) return;

  const [moved] = list.splice(idx, 1);
  list.splice(targetIdx, 0, moved);
  await store.saveTimelineEvents(list);
};

const sortByTime = async () => {
  const sorted = [...store.timelineEvents].sort((a, b) =>
    (a.time || "99:99").localeCompare(b.time || "99:99"),
  );
  await store.saveTimelineEvents(sorted);
};

// Desktop HTML5 Drag & Drop
const onDragStart = (e, eventId) => {
  draggingId.value = eventId;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", eventId);
  }
};

const onDragOver = (e, eventId) => {
  e.preventDefault();
  if (draggingId.value && draggingId.value !== eventId) {
    dragOverId.value = eventId;
  }
};

const onDrop = async (e, targetId) => {
  e.preventDefault();
  const sourceId =
    draggingId.value || e.dataTransfer?.getData("text/plain") || null;
  draggingId.value = null;
  dragOverId.value = null;
  await reorderById(sourceId, targetId);
};

const onDragEnd = () => {
  draggingId.value = null;
  dragOverId.value = null;
};

// Mobile Touch Drag on Grip Handle
const onTouchStart = (eventId) => {
  draggingId.value = eventId;
  dragOverId.value = null;
};

const onTouchMove = (e) => {
  if (!draggingId.value) return;
  const touch = e.touches?.[0];
  if (!touch) return;
  const el = document
    .elementFromPoint(touch.clientX, touch.clientY)
    ?.closest("[data-timeline-id]");
  const overId = el?.getAttribute("data-timeline-id") || null;
  if (overId && overId !== draggingId.value) {
    dragOverId.value = overId;
  }
};

const onTouchEnd = async () => {
  const sourceId = draggingId.value;
  const targetId = dragOverId.value;
  draggingId.value = null;
  dragOverId.value = null;
  if (sourceId && targetId && sourceId !== targetId) {
    await reorderById(sourceId, targetId);
  }
};

// --- CRUD Actions ---
const toggleCompleted = async (ev) => {
  const updated = store.timelineEvents.map((item) =>
    item.id === ev.id ? { ...item, completed: !item.completed } : item,
  );
  await store.saveTimelineEvents(updated);
};

const handleEdit = (ev) => {
  isEditing.value = true;
  editingId.value = ev.id;
  formData.value = {
    ...defaultEventForm,
    ...ev,
  };
  if (window.innerWidth < 1024) {
    openMobileForm();
  }
};

const cancelEdit = () => {
  isEditing.value = false;
  editingId.value = null;
  formData.value = { ...defaultEventForm };
  isMobileFormOpen.value = false;
  document.body.style.overflow = "";
};

const submitForm = async () => {
  if (!formData.value.title.trim()) return;

  const cleanEvent = {
    id: isEditing.value ? editingId.value : `ev-${Date.now()}`,
    time: formData.value.time || "08:00",
    period: formData.value.period || "Morning",
    title: formData.value.title.trim(),
    khmerTitle: (formData.value.khmerTitle || "").trim(),
    location: (formData.value.location || "").trim(),
    notes: (formData.value.notes || "").trim(),
    completed: Boolean(formData.value.completed),
  };

  if (isEditing.value) {
    const updated = store.timelineEvents.map((item) =>
      item.id === editingId.value ? cleanEvent : item,
    );
    await store.saveTimelineEvents(updated);
  } else {
    await store.saveTimelineEvents([...store.timelineEvents, cleanEvent]);
  }
  cancelEdit();
};

const triggerDelete = (id) => {
  eventToDelete.value = id;
  isDeleteModalOpen.value = true;
};

const executeDelete = async () => {
  if (eventToDelete.value) {
    const remaining = store.timelineEvents.filter(
      (item) => item.id !== eventToDelete.value,
    );
    await store.saveTimelineEvents(remaining);
    if (editingId.value === eventToDelete.value) {
      cancelEdit();
    }
  }
  isDeleteModalOpen.value = false;
  eventToDelete.value = null;
};

const cancelDelete = () => {
  isDeleteModalOpen.value = false;
  eventToDelete.value = null;
};

const executeResetDefaults = async () => {
  await store.saveTimelineEvents(createDefaultTimeline());
  isResetModalOpen.value = false;
  cancelEdit();
};

const exportTimelineCSV = () => {
  const headers = [
    "Order",
    "Time",
    "Period",
    "Ceremony Title",
    "Khmer Title",
    "Location",
    "Status",
    "Notes",
  ];
  const rows = store.timelineEvents.map((ev, idx) => {
    const esc = (s) => `"${String(s || "").replace(/"/g, '""')}"`;
    return [
      idx + 1,
      esc(formatDisplayTime(ev.time)),
      esc(ev.period),
      esc(ev.title),
      esc(ev.khmerTitle),
      esc(ev.location),
      ev.completed ? "Completed" : "Upcoming",
      esc(ev.notes),
    ].join(",");
  });

  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", "khmer_wedding_timeline.csv");
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
</script>

<template>
  <div
    class="min-h-[calc(100dvh-64px)] lg:h-[calc(100dvh-64px)] flex flex-col max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:overflow-hidden relative"
  >
    <header
      class="mb-5 shrink-0 flex flex-col lg:flex-row lg:items-end justify-between gap-4"
    >
      <div>
        <h1
          class="font-serif text-3xl sm:text-4xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tracking-tight"
        >
          {{ t("timeline.title") }}
        </h1>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1">
          {{ t("timeline.subtitle") }}
        </p>

        <div class="mt-4 flex flex-wrap items-center gap-2.5">
          <div
            class="px-3 py-1.5 bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 border border-[#E5DDD1] dark:border-[#3B3034] tabular-nums"
          >
            <Clock
              class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
              :stroke-width="1.75"
            />
            <span>{{
              t("timeline.ceremoniesCount", {
                count: store.timelineEvents.length,
              })
            }}</span>
          </div>

          <div
            class="px-3 py-1.5 bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2.5 border border-[#CFE3D7] dark:border-[#2C4E3E] tabular-nums"
          >
            <Check class="w-4 h-4 shrink-0" :stroke-width="2" />
            <span>{{
              t("timeline.completedCount", {
                done: completedCount,
                total: store.timelineEvents.length,
              })
            }}</span>
            <div class="w-16">
              <AnimatedProgressBar
                :percentage="completionPercentage"
                tone="sage"
                size="xs"
                :ariaLabel="t('timeline.title')"
              />
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          v-if="store.timelineEvents.length > 1"
          type="button"
          @click="sortByTime"
          class="inline-flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-3.5 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
        >
          <ArrowUpDown class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("timeline.sortByTime") }}</span>
        </button>

        <button
          type="button"
          @click="isResetModalOpen = true"
          class="inline-flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-3.5 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
        >
          <RotateCcw class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("timeline.khmerDefaults") }}</span>
        </button>

        <button
          type="button"
          @click="exportTimelineCSV"
          class="inline-flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-3.5 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
        >
          <Download class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("common.exportCsv") }}</span>
        </button>
      </div>
    </header>

    <div class="flex-1 flex lg:grid lg:grid-cols-3 gap-6 min-h-0 relative">
      <div
        class="flex-1 lg:col-span-2 bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] flex flex-col min-h-0 overflow-hidden"
      >
        <div
          class="p-4 border-b border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213]/60 flex flex-wrap items-center justify-between gap-3 shrink-0"
        >
          <div
            role="group"
            aria-label="Filter ceremonies by time of day"
            class="flex flex-wrap items-center gap-1.5"
          >
            <button
              v-for="tab in ['All', 'Morning', 'Afternoon', 'Evening']"
              :key="tab"
              type="button"
              @click="periodFilter = tab"
              class="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5"
              :class="
                periodFilter === tab
                  ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                  : 'bg-white dark:bg-[#211B1D] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
              "
            >
              <span>{{ periodLabel(tab) }}</span>
              <span class="tabular-nums opacity-75"
                >({{ periodCounts[tab] }})</span
              >
            </button>
          </div>

          <span class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
            {{ t("timeline.reorderHint") }}
          </span>
        </div>

        <div class="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 lg:pb-6">
          <div
            v-if="filteredEvents.length === 0"
            class="py-12 text-center px-4"
          >
            <template v-if="store.timelineEvents.length === 0">
              <p
                class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
              >
                {{ t("timeline.emptyTitle") }}
              </p>
              <p
                class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mb-5 max-w-sm mx-auto"
              >
                {{ t("timeline.emptyBody") }}
              </p>
              <button
                type="button"
                @click="executeResetDefaults"
                class="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] text-white text-sm font-semibold cursor-pointer"
              >
                <RotateCcw class="w-4 h-4" :stroke-width="1.75" />
                <span>{{ t("timeline.loadDefaults") }}</span>
              </button>
            </template>
            <template v-else>
              <p
                class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-3"
              >
                {{
                  t("timeline.noPeriodEvents", {
                    period: periodLabel(periodFilter),
                  })
                }}
              </p>
              <button
                type="button"
                @click="periodFilter = 'All'"
                class="min-h-[40px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] cursor-pointer"
              >
                {{ t("timeline.showAll") }}
              </button>
            </template>
          </div>

          <ol v-else class="relative space-y-3.5">
            <li
              v-for="(ev, index) in filteredEvents"
              :key="ev.id"
              :data-timeline-id="ev.id"
              draggable="true"
              @dragstart="onDragStart($event, ev.id)"
              @dragover="onDragOver($event, ev.id)"
              @drop="onDrop($event, ev.id)"
              @dragend="onDragEnd"
              class="rounded-xl border p-4 transition-all bg-[#FAF7F2] dark:bg-[#161213]"
              :class="[
                draggingId === ev.id ? 'opacity-45' : 'opacity-100',
                dragOverId === ev.id
                  ? 'border-[#7C2D3E] dark:border-[#E07A8E] ring-2 ring-inset ring-[#7C2D3E]/30 dark:ring-[#E07A8E]/30'
                  : editingId === ev.id
                    ? 'border-[#9A7336] dark:border-[#D4AF6A] ring-1 ring-inset ring-[#9A7336]/35 dark:ring-[#D4AF6A]/35'
                    : 'border-[#E5DDD1] dark:border-[#3B3034]',
              ]"
            >
              <div class="flex items-start gap-3">
                <div
                  class="flex flex-col items-center gap-1 pt-0.5 shrink-0 select-none"
                >
                  <div
                    @touchstart="onTouchStart(ev.id)"
                    @touchmove.prevent="onTouchMove"
                    @touchend="onTouchEnd"
                    title="Drag to reorder"
                    class="w-8 h-8 rounded-lg flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] cursor-grab active:cursor-grabbing touch-none"
                  >
                    <GripVertical class="w-4 h-4" :stroke-width="1.75" />
                  </div>

                  <div
                    v-if="periodFilter === 'All'"
                    class="flex flex-col gap-0.5"
                  >
                    <button
                      type="button"
                      :disabled="index === 0"
                      @click="moveStep(ev.id, -1)"
                      :aria-label="`Move ${ev.title} earlier`"
                      class="w-7 h-7 inline-flex items-center justify-center rounded text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] disabled:opacity-25 cursor-pointer disabled:cursor-default"
                    >
                      <ArrowUp class="w-3.5 h-3.5" :stroke-width="2" />
                    </button>
                    <button
                      type="button"
                      :disabled="index === filteredEvents.length - 1"
                      @click="moveStep(ev.id, 1)"
                      :aria-label="`Move ${ev.title} later`"
                      class="w-7 h-7 inline-flex items-center justify-center rounded text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] disabled:opacity-25 cursor-pointer disabled:cursor-default"
                    >
                      <ArrowDown class="w-3.5 h-3.5" :stroke-width="2" />
                    </button>
                  </div>
                </div>

                <div class="flex-1 min-w-0">
                  <div
                    class="flex flex-wrap items-center justify-between gap-2 mb-1.5"
                  >
                    <div class="flex flex-wrap items-center gap-2">
                      <span
                        class="text-xs font-bold tabular-nums px-2.5 py-0.5 rounded-md bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] text-[#7C2D3E] dark:text-[#E07A8E]"
                      >
                        {{ formatDisplayTime(ev.time) }}
                      </span>
                      <span
                        class="text-[11px] font-semibold px-2 py-0.5 rounded-md border"
                        :class="getPeriodBadgeClass(ev.period)"
                      >
                        {{ periodLabel(ev.period) }}
                      </span>
                    </div>

                    <button
                      type="button"
                      @click="toggleCompleted(ev)"
                      :aria-pressed="ev.completed"
                      :aria-label="
                        ev.completed
                          ? `Mark ${ev.title} as upcoming`
                          : `Mark ${ev.title} as completed`
                      "
                      :title="
                        ev.completed
                          ? t('timeline.completedUndo')
                          : t('timeline.markDone')
                      "
                      class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer"
                      :class="
                        ev.completed
                          ? 'bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] border-[#CFE3D7] dark:border-[#2C4E3E]'
                          : 'bg-white dark:bg-[#211B1D] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:text-[#2E6B4E] dark:hover:text-[#78C7A0] hover:border-[#2E6B4E]/50 dark:hover:border-[#78C7A0]/50'
                      "
                    >
                      <Check
                        class="w-4 h-4"
                        :stroke-width="ev.completed ? 2.5 : 1.75"
                      />
                    </button>
                  </div>

                  <h3
                    class="font-serif text-lg font-semibold leading-snug"
                    :class="
                      ev.completed
                        ? 'line-through text-[#5C504A] dark:text-[#B8ABA4]'
                        : 'text-[#261E1B] dark:text-[#F5EFE6]'
                    "
                  >
                    {{ ev.title }}
                  </h3>

                  <p
                    v-if="ev.khmerTitle"
                    class="text-sm font-medium text-[#9A7336] dark:text-[#D4AF6A] mt-0.5"
                  >
                    {{ ev.khmerTitle }}
                  </p>

                  <p
                    v-if="ev.location"
                    class="text-xs text-[#5C504A] dark:text-[#B8ABA4] flex items-center gap-1.5 mt-2"
                  >
                    <MapPin class="w-3.5 h-3.5 shrink-0" :stroke-width="1.75" />
                    <span>{{ ev.location }}</span>
                  </p>

                  <p
                    v-if="ev.notes"
                    class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-2 leading-relaxed"
                  >
                    {{ ev.notes }}
                  </p>

                  <div class="flex items-center justify-end gap-1 mt-2">
                    <button
                      type="button"
                      @click="handleEdit(ev)"
                      :aria-label="`Edit ${ev.title}`"
                      class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-white dark:hover:bg-[#211B1D] transition-colors cursor-pointer"
                    >
                      <Pencil class="w-4 h-4" :stroke-width="1.75" />
                    </button>
                    <button
                      type="button"
                      @click="triggerDelete(ev.id)"
                      :aria-label="`Delete ${ev.title}`"
                      class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] transition-colors cursor-pointer"
                    >
                      <Trash2 class="w-4 h-4" :stroke-width="1.75" />
                    </button>
                  </div>
                </div>
              </div>
            </li>
          </ol>
        </div>
      </div>

      <div
        :class="[
          'lg:col-span-1 min-h-0 lg:h-full lg:static lg:z-auto lg:flex lg:flex-col lg:bg-transparent lg:inset-auto',
          isMobileFormOpen
            ? 'fixed inset-0 z-60 bg-[#FAF7F2] dark:bg-[#161213] flex flex-col'
            : 'hidden',
        ]"
      >
        <div
          class="bg-white dark:bg-[#211B1D] lg:rounded-2xl lg:border flex-1 min-h-0 flex flex-col overflow-hidden transition-colors"
          :class="
            isEditing
              ? 'lg:border-[#9A7336] dark:lg:border-[#D4AF6A] lg:ring-1 lg:ring-inset lg:ring-[#9A7336]/35 dark:lg:ring-[#D4AF6A]/35'
              : 'lg:border-[#E5DDD1] dark:lg:border-[#3B3034]'
          "
        >
          <div
            class="shrink-0 px-5 pt-4 pb-3.5 border-b border-[#E5DDD1] dark:border-[#3B3034] flex justify-between items-center"
          >
            <h2
              class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
            >
              {{
                isEditing ? t("timeline.editTitle") : t("timeline.addTitle")
              }}
            </h2>
            <button
              type="button"
              @click="closeMobileForm"
              aria-label="Close timeline form"
              class="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] bg-[#F3EDE4] dark:bg-[#2B2326] rounded-full cursor-pointer"
            >
              <X class="w-5 h-5" :stroke-width="1.75" />
            </button>
          </div>

          <form
            @submit.prevent="submitForm"
            class="flex-1 min-h-0 flex flex-col"
          >
            <div class="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
              <div>
                <label
                  for="timeline-time"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("timeline.startTime") }}
                </label>
                <div class="relative">
                  <input
                    id="timeline-time"
                    ref="timeInputRef"
                    v-model="formData.time"
                    type="time"
                    required
                    @change="onTimeChange"
                    class="timeline-time-input w-full min-h-[44px] pl-4 pr-11 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none tabular-nums [color-scheme:light] dark:[color-scheme:dark]"
                  />
                  <button
                    type="button"
                    @click="openTimePicker"
                    aria-label="Choose ceremony start time"
                    class="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-md text-[#5C504A] dark:text-[#F5EFE6] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] transition-colors cursor-pointer"
                  >
                    <Clock class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                </div>
              </div>

              <div>
                <span
                  id="timeline-period-label"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("timeline.timeOfDay") }}
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="timeline-period-label"
                  class="flex flex-wrap gap-1.5"
                >
                  <button
                    v-for="p in periods"
                    :key="p"
                    type="button"
                    :aria-pressed="formData.period === p"
                    @click="formData.period = p"
                    class="px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                    :class="
                      formData.period === p
                        ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                        : 'bg-[#FAF7F2] dark:bg-[#161213] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                    "
                  >
                    {{ periodLabel(p) }}
                  </button>
                </div>
              </div>

              <div>
                <label
                  for="timeline-title"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("timeline.ceremonyTitle") }}
                </label>
                <input
                  id="timeline-title"
                  v-model="formData.title"
                  type="text"
                  required
                  :placeholder="t('timeline.ceremonyPlaceholder')"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none"
                />
              </div>

              <div>
                <label
                  for="timeline-khmer-title"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("timeline.khmerTitleLabel") }}
                </label>
                <input
                  id="timeline-khmer-title"
                  v-model="formData.khmerTitle"
                  type="text"
                  :placeholder="t('timeline.khmerTitlePlaceholder')"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none"
                />
              </div>

              <div>
                <label
                  for="timeline-location"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("timeline.locationStage") }}
                </label>
                <input
                  id="timeline-location"
                  v-model="formData.location"
                  type="text"
                  :placeholder="t('timeline.locationPlaceholder')"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none"
                />
              </div>

              <div>
                <label
                  for="timeline-notes"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("timeline.notesLabel") }}
                </label>
                <textarea
                  id="timeline-notes"
                  v-model="formData.notes"
                  rows="3"
                  :placeholder="t('timeline.notesPlaceholder')"
                  class="w-full px-4 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none resize-none"
                ></textarea>
              </div>
            </div>

            <div
              class="shrink-0 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#FAF7F2]/70 dark:bg-[#161213]/50 border-t border-[#E5DDD1] dark:border-[#3B3034] flex gap-2.5"
            >
              <button
                type="submit"
                class="flex-1 min-h-[44px] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors cursor-pointer bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40]"
              >
                {{
                  isEditing
                    ? t("timeline.updateCeremony")
                    : t("timeline.saveCeremony")
                }}
              </button>
              <button
                v-if="isEditing"
                @click="cancelEdit"
                type="button"
                class="min-h-[44px] px-4 py-2.5 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] text-sm font-semibold rounded-lg hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
              >
                {{ t("common.cancel") }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>

    <button
      v-if="!isMobileFormOpen"
      type="button"
      @click="openMobileForm"
      :aria-label="t('timeline.addTitle')"
      class="lg:hidden fixed bottom-20 right-4 w-14 h-14 bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white rounded-full shadow-lg flex items-center justify-center hover:bg-[#652231] active:scale-95 transition-all z-40 cursor-pointer"
    >
      <Plus class="w-6 h-6" :stroke-width="2" />
    </button>

    <ConfirmModal
      :isOpen="isDeleteModalOpen"
      :title="t('timeline.deleteTitle')"
      :message="t('timeline.deleteMessage')"
      :confirmText="t('common.delete')"
      @confirm="executeDelete"
      @cancel="cancelDelete"
    />

    <ConfirmModal
      :isOpen="isResetModalOpen"
      :title="t('timeline.resetTitle')"
      :message="t('timeline.resetMessage')"
      :confirmText="t('timeline.restoreConfirm')"
      @confirm="executeResetDefaults"
      @cancel="isResetModalOpen = false"
    />
  </div>
</template>

<style scoped>
.timeline-time-input::-webkit-calendar-picker-indicator {
  opacity: 0;
  pointer-events: none;
  position: absolute;
  right: 0;
  width: 0;
}
</style>
