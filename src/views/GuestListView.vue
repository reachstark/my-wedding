<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useWeddingStore } from "@/stores/weddingStore";
import { useI18n } from "@/composables/useI18n";
import ConfirmModal from "@/components/ConfirmModal.vue";
import AnimatedProgressBar from "@/components/AnimatedProgressBar.vue";
import {
  GUEST_SIDES,
  GUEST_SIDE_ORDER,
  GUEST_TAGS,
  GUEST_TAG_ORDER,
} from "@/constants/weddingDefaults";
import ExcelJS from "exceljs";
import {
  Users,
  Banknote,
  Upload,
  Download,
  Search,
  X,
  Plus,
  Pencil,
  Trash2,
  HelpCircle,
  ChevronUp,
  ChevronDown,
  Check,
  AlertCircle,
  Loader2,
  FileSpreadsheet,
  Tag,
  Mars,
  Venus,
  WifiOff,
  RefreshCw,
} from "lucide-vue-next";

const store = useWeddingStore();
const { t } = useI18n();
const EXCHANGE_RATE_KHR_TO_USD = 4000;

// --- UI State ---
const searchQuery = ref("");
const giftFilter = ref("All");
const sideFilter = ref("All");
const tagFilter = ref("All");
const sortColumn = ref("name"); // 'name' | 'side' | 'tag' | 'pax' | 'gift'
const sortDirection = ref("asc");
const isMobileFormOpen = ref(false);
const showImportGuide = ref(false);
const importError = ref("");
const isImporting = ref(false);
const fileInput = ref(null);

// --- Form State ---
const isEditing = ref(false);
const editingId = ref(null);
const editingBaseFingerprint = ref("");
const remoteConflictGuest = ref(null);
const remoteInfoBanner = ref("");

const defaultGuestForm = {
  name: "",
  khmerName: "",
  side: "Groom",
  tag: "Friend",
  pax: 1,
  giftAmount: 0,
  currency: "USD",
  paymentMethod: "Cash",
};

const formData = ref({ ...defaultGuestForm });

// --- Modal States ---
const isDeleteModalOpen = ref(false);
const guestToDelete = ref(null);
const isImportPreviewOpen = ref(false);
const importPreviewData = ref([]);

const importPreviewTotalPax = computed(() => {
  return importPreviewData.value.reduce((sum, guest) => sum + guest.pax, 0);
});

const isOverCapacity = computed(() => store.totalGuests > store.maxGuests);

const capacityPercentage = computed(() => {
  if (!store.maxGuests || store.maxGuests <= 0) return 0;
  return Math.min((store.totalGuests / store.maxGuests) * 100, 100);
});

const sideDisplayLabel = (side, full = false) => {
  if (side === "Groom") {
    return full ? t("guests.groomSide") : t("guests.groomShort");
  }
  if (side === "Bride") {
    return full ? t("guests.brideSide") : t("guests.brideShort");
  }
  return t("guests.unassigned");
};

const tagDisplayLabel = (tag) => {
  if (tag === "Family") return t("guests.family");
  if (tag === "Friend") return t("guests.friend");
  if (tag === "Co-Worker") return t("guests.coWorker");
  if (tag === "Other") return t("guests.other");
  return t("guests.untagged");
};

const paymentMethodLabel = (method) => {
  if (method === "Cash") return t("guests.cash");
  if (method === "Bank Transfer") return t("guests.bankTransfer");
  return method || "";
};

const normalizeGuestSide = (rawSide) => {
  if (!rawSide) return "";
  const cleaned = String(rawSide).trim().toLowerCase();
  if (cleaned === "groom" || cleaned === "groom's side" || cleaned === "grooms")
    return "Groom";
  if (cleaned === "bride" || cleaned === "bride's side" || cleaned === "brides")
    return "Bride";
  return "";
};

const normalizeGuestTag = (rawTag) => {
  if (!rawTag) return "";
  const cleaned = String(rawTag).trim().toLowerCase();
  if (cleaned === "family") return "Family";
  if (cleaned === "friend" || cleaned === "friends") return "Friend";
  if (
    cleaned === "co-worker" ||
    cleaned === "coworker" ||
    cleaned === "colleague" ||
    cleaned === "work"
  ) {
    return "Co-Worker";
  }
  if (cleaned === "other") return "Other";
  return "";
};

const getSideBadgeClass = (side) => {
  const found = GUEST_SIDES.find((s) => s.value === side);
  if (found) return found.badgeClass;
  return "bg-transparent text-[#5C504A] dark:text-[#B8ABA4] border-dashed border-[#D5C9BA] dark:border-[#3B3034]";
};

const getTagBadgeClass = (tag) => {
  const found = GUEST_TAGS.find((t) => t.value === tag);
  if (found) return found.badgeClass;
  return "bg-transparent text-[#5C504A] dark:text-[#B8ABA4] border-dashed border-[#D5C9BA] dark:border-[#3B3034]";
};

const sideCounts = computed(() => {
  const counts = {
    All: store.guests.length,
    Groom: 0,
    Bride: 0,
    Unassigned: 0,
  };
  store.guests.forEach((g) => {
    if (g.side && counts[g.side] !== undefined) {
      counts[g.side]++;
    } else {
      counts.Unassigned++;
    }
  });
  return counts;
});

const filterSideOptions = computed(() => {
  const base = [
    { value: "All", label: t("guests.allSides"), count: sideCounts.value.All },
    ...GUEST_SIDES.map((s) => ({
      value: s.value,
      label: sideDisplayLabel(s.value, true),
      count: sideCounts.value[s.value] || 0,
    })),
  ];
  if (sideCounts.value.Unassigned > 0 || sideFilter.value === "Unassigned") {
    base.push({
      value: "Unassigned",
      label: t("guests.unassigned"),
      count: sideCounts.value.Unassigned,
    });
  }
  return base;
});

const tagCounts = computed(() => {
  const counts = {
    All: store.guests.length,
    Family: 0,
    Friend: 0,
    "Co-Worker": 0,
    Other: 0,
    Untagged: 0,
  };
  store.guests.forEach((g) => {
    if (g.tag && counts[g.tag] !== undefined) {
      counts[g.tag]++;
    } else {
      counts.Untagged++;
    }
  });
  return counts;
});

const filterTagOptions = computed(() => {
  const base = [
    { value: "All", label: t("guests.allTags"), count: tagCounts.value.All },
    ...GUEST_TAGS.map((tagOpt) => ({
      value: tagOpt.value,
      label: tagDisplayLabel(tagOpt.value),
      count: tagCounts.value[tagOpt.value] || 0,
    })),
  ];
  if (tagCounts.value.Untagged > 0 || tagFilter.value === "Untagged") {
    base.push({
      value: "Untagged",
      label: t("guests.untagged"),
      count: tagCounts.value.Untagged,
    });
  }
  return base;
});

// --- Keyboard Listener ---
const handleKeydown = (e) => {
  if (e.key === "Escape") {
    if (isImportPreviewOpen.value) cancelImport();
    else if (isDeleteModalOpen.value) cancelDelete();
    else if (showImportGuide.value) showImportGuide.value = false;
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

const giftInUSD = (guest) => {
  const amt = guest.giftAmount || 0;
  return guest.currency === "KHR" ? amt / EXCHANGE_RATE_KHR_TO_USD : amt;
};

// --- Computed Properties ---
const filteredGuests = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const filtered = store.guests.filter((guest) => {
    const guestSide = guest.side || "Unassigned";
    const guestTag = guest.tag || "Untagged";
    const matchesSearch =
      !q ||
      (guest.name || "").toLowerCase().includes(q) ||
      (guest.khmerName || "").toLowerCase().includes(q) ||
      guestSide.toLowerCase().includes(q) ||
      guestTag.toLowerCase().includes(q);

    let matchesGift = true;
    if (giftFilter.value === "Received") matchesGift = guest.giftAmount > 0;
    else if (giftFilter.value === "Pending")
      matchesGift = guest.giftAmount === 0 || !guest.giftAmount;

    let matchesSide = true;
    if (sideFilter.value !== "All") {
      matchesSide = guestSide === sideFilter.value;
    }

    let matchesTag = true;
    if (tagFilter.value !== "All") {
      matchesTag = guestTag === tagFilter.value;
    }

    return matchesSearch && matchesGift && matchesSide && matchesTag;
  });

  const modifier = sortDirection.value === "asc" ? 1 : -1;

  return filtered.sort((a, b) => {
    if (sortColumn.value === "side") {
      const orderA = GUEST_SIDE_ORDER[a.side || "Unassigned"] || 99;
      const orderB = GUEST_SIDE_ORDER[b.side || "Unassigned"] || 99;
      if (orderA !== orderB) return (orderA - orderB) * modifier;
      return (a.name || "").localeCompare(b.name || "");
    }
    if (sortColumn.value === "tag") {
      const orderA = GUEST_TAG_ORDER[a.tag || "Untagged"] || 99;
      const orderB = GUEST_TAG_ORDER[b.tag || "Untagged"] || 99;
      if (orderA !== orderB) return (orderA - orderB) * modifier;
      return (a.name || "").localeCompare(b.name || "");
    }
    if (sortColumn.value === "pax") {
      const diff = (a.pax || 1) - (b.pax || 1);
      if (diff !== 0) return diff * modifier;
      return (a.name || "").localeCompare(b.name || "");
    }
    if (sortColumn.value === "gift") {
      const diff = giftInUSD(a) - giftInUSD(b);
      if (diff !== 0) return diff * modifier;
      return (a.name || "").localeCompare(b.name || "");
    }
    return (a.name || "").localeCompare(b.name || "") * modifier;
  });
});

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim().length > 0 ||
    giftFilter.value !== "All" ||
    sideFilter.value !== "All" ||
    tagFilter.value !== "All",
);

const clearFilters = () => {
  searchQuery.value = "";
  giftFilter.value = "All";
  sideFilter.value = "All";
  tagFilter.value = "All";
};

const handleSort = (column) => {
  if (sortColumn.value === column) {
    sortDirection.value = sortDirection.value === "asc" ? "desc" : "asc";
  } else {
    sortColumn.value = column;
    sortDirection.value = column === "gift" || column === "pax" ? "desc" : "asc";
  }
};

const formatCurrency = (amount, currency) => {
  if (!amount) return "-";
  return currency === "KHR"
    ? `${amount.toLocaleString()} ៛`
    : `$${amount.toLocaleString()}`;
};

// --- Actions ---
const guestContentFingerprint = (g) => {
  if (!g) return "";
  return JSON.stringify({
    name: g.name || "",
    khmerName: g.khmerName || "",
    side: g.side || "",
    tag: g.tag || "",
    pax: Number(g.pax) || 1,
    giftAmount: Number(g.giftAmount) || 0,
    currency: g.currency || "USD",
    paymentMethod: g.paymentMethod || "Cash",
  });
};

const duplicateMatch = computed(() => {
  if (isEditing.value) return null;
  const qName = formData.value.name.trim().toLowerCase();
  const qKhmer = (formData.value.khmerName || "").trim().toLowerCase();
  if (qName.length < 2 && qKhmer.length < 2) return null;
  return (
    store.guests.find(
      (g) =>
        (qName.length >= 2 &&
          (g.name || "").trim().toLowerCase() === qName) ||
        (qKhmer.length >= 2 &&
          (g.khmerName || "").trim().toLowerCase() === qKhmer),
    ) ||
    store.guests.find(
      (g) =>
        (qName.length >= 2 &&
          (g.name || "").trim().toLowerCase().startsWith(qName)) ||
        (qKhmer.length >= 2 &&
          (g.khmerName || "").trim().toLowerCase().startsWith(qKhmer)),
    ) ||
    null
  );
});

watch(
  () => store.guests,
  (newList) => {
    if (!isEditing.value || !editingId.value) return;
    const latest = newList.find((g) => g.id === editingId.value);

    if (!latest) {
      const removedName = formData.value.name || "This guest";
      cancelEdit();
      remoteInfoBanner.value = `${removedName} was removed on another device. The edit form was closed.`;
      return;
    }

    const latestFp = guestContentFingerprint(latest);
    if (
      latestFp !== editingBaseFingerprint.value &&
      latest.updatedBySession &&
      latest.updatedBySession !== store.sessionId
    ) {
      remoteConflictGuest.value = { ...latest };
    }
  },
);

const applyRemoteLatest = () => {
  if (!remoteConflictGuest.value) return;
  const latest = remoteConflictGuest.value;
  formData.value = {
    ...defaultGuestForm,
    ...latest,
    khmerName: latest.khmerName || "",
    side: latest.side || "Groom",
    tag: latest.tag || "Friend",
    currency: latest.currency || "USD",
    paymentMethod: latest.paymentMethod || "Cash",
  };
  editingBaseFingerprint.value = guestContentFingerprint(latest);
  remoteConflictGuest.value = null;
};

const keepMyEditsOverConflict = () => {
  if (!remoteConflictGuest.value) return;
  editingBaseFingerprint.value = guestContentFingerprint(
    remoteConflictGuest.value,
  );
  remoteConflictGuest.value = null;
};

const handleEdit = (guest) => {
  isEditing.value = true;
  editingId.value = guest.id;
  editingBaseFingerprint.value = guestContentFingerprint(guest);
  remoteConflictGuest.value = null;
  remoteInfoBanner.value = "";
  formData.value = {
    ...defaultGuestForm,
    ...guest,
    khmerName: guest.khmerName || "",
    side: guest.side || "Groom",
    tag: guest.tag || "Friend",
    currency: guest.currency || "USD",
    paymentMethod: guest.paymentMethod || "Cash",
  };

  if (window.innerWidth < 1024) {
    openMobileForm();
  }
};

const cancelEdit = () => {
  isEditing.value = false;
  editingId.value = null;
  editingBaseFingerprint.value = "";
  remoteConflictGuest.value = null;
  formData.value = { ...defaultGuestForm };
  isMobileFormOpen.value = false;
  document.body.style.overflow = "";
};

const submitForm = async () => {
  if (!formData.value.name.trim() || remoteConflictGuest.value) return;

  const payload = {
    name: formData.value.name.trim(),
    khmerName: (formData.value.khmerName || "").trim(),
    side: formData.value.side || "Groom",
    tag: formData.value.tag || "Friend",
    pax: Math.max(1, Number(formData.value.pax) || 1),
    giftAmount: Math.max(0, Number(formData.value.giftAmount) || 0),
    currency: formData.value.currency || "USD",
    paymentMethod: formData.value.paymentMethod || "Cash",
  };

  if (isEditing.value) {
    await store.updateGuest(editingId.value, payload);
  } else {
    await store.addGuest(payload);
  }
  cancelEdit();
};

const updateMaxCapacity = (e) => {
  const newVal = parseInt(e.target.value, 10);
  if (newVal > 0) store.saveMaxGuests(newVal);
};

// --- Excel Import Handlers with Preview ---
const triggerImport = () => {
  importError.value = "";
  fileInput.value.click();
};

const handleImport = (event) => {
  const file = event.target.files[0];
  if (!file) return;

  importError.value = "";
  const reader = new FileReader();
  reader.onload = async (e) => {
    try {
      const buffer = e.target.result;
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(buffer);

      const worksheet = workbook.getWorksheet(1);
      if (!worksheet) {
        importError.value = "The uploaded workbook does not contain a sheet.";
        return;
      }

      const parsedData = [];
      worksheet.eachRow((row, rowNumber) => {
        const name = row.getCell(2).text.trim();

        if (name) {
          if (rowNumber === 1 && name.toLowerCase().includes("name")) return;

          const paxText = row.getCell(3).text.trim();
          let pax = parseInt(paxText, 10);
          if (isNaN(pax) || pax < 1) pax = 1;

          const rawTag = row.getCell(4).text.trim();
          const tag = normalizeGuestTag(rawTag) || "Friend";

          const rawSide = row.getCell(5).text.trim();
          const side = normalizeGuestSide(rawSide);

          const khmerName = row.getCell(6).text.trim();

          parsedData.push({
            name,
            khmerName,
            side,
            tag,
            pax,
            giftAmount: 0,
            currency: "USD",
            paymentMethod: "Cash",
          });
        }
      });

      if (parsedData.length > 0) {
        importPreviewData.value = parsedData;
        isImportPreviewOpen.value = true;
      } else {
        importError.value =
          "No guest names found in Column B of the first worksheet.";
      }
    } catch (error) {
      console.error("Import Error:", error);
      importError.value =
        "Failed to read the Excel file. Please ensure it is a valid .xlsx workbook.";
    } finally {
      event.target.value = null;
    }
  };
  reader.readAsArrayBuffer(file);
};

const executeImport = async () => {
  isImporting.value = true;
  try {
    for (const guest of importPreviewData.value) {
      const payload = { ...guest };
      if (!payload.side) delete payload.side;
      await store.addGuest(payload);
    }
    isImportPreviewOpen.value = false;
    importPreviewData.value = [];
  } finally {
    isImporting.value = false;
  }
};

const cancelImport = () => {
  isImportPreviewOpen.value = false;
  importPreviewData.value = [];
};

// --- CSV Export Handler ---
const exportCSV = () => {
  const headers = [
    "Guest Name",
    "Khmer Name",
    "Side",
    "Tag",
    "Party Size (Pax)",
    "Gift Amount",
    "Currency",
    "Payment Method",
  ];

  const rows = filteredGuests.value.map((guest) => {
    const escapedName = `"${(guest.name || "").replace(/"/g, '""')}"`;
    const escapedKhmer = `"${(guest.khmerName || "").replace(/"/g, '""')}"`;
    const method = guest.giftAmount > 0 ? guest.paymentMethod : "N/A";

    return [
      escapedName,
      escapedKhmer,
      guest.side || "Unassigned",
      guest.tag || "Untagged",
      guest.pax,
      guest.giftAmount || 0,
      guest.currency || "USD",
      method,
    ].join(",");
  });

  const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", "wedding_guest_list.csv");
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// --- Delete Handlers ---
const triggerDelete = (id) => {
  guestToDelete.value = id;
  isDeleteModalOpen.value = true;
};

const executeDelete = async () => {
  if (guestToDelete.value) {
    await store.removeGuest(guestToDelete.value);
    if (editingId.value === guestToDelete.value) {
      cancelEdit();
    }
  }
  isDeleteModalOpen.value = false;
  guestToDelete.value = null;
};

const cancelDelete = () => {
  isDeleteModalOpen.value = false;
  guestToDelete.value = null;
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
          {{ t("guests.title") }}
        </h1>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1">
          {{ t("guests.subtitle") }}
        </p>

        <div class="mt-4 flex flex-wrap gap-2.5">
          <div
            class="px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2.5 border tabular-nums"
            :class="
              isOverCapacity
                ? 'bg-[#FBECEF] dark:bg-[#3A1C22] text-[#9E2A3B] dark:text-[#F08A98] border-[#F2CFD6] dark:border-[#5C2932]'
                : 'bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] border-[#E5DDD1] dark:border-[#3B3034]'
            "
          >
            <Users class="w-4 h-4 shrink-0" :stroke-width="1.75" />
            <span
              >{{ store.totalGuests }} / {{ store.maxGuests }}
              {{ t("guests.paxUnit") }}</span
            >
            <div class="w-14">
              <AnimatedProgressBar
                :percentage="capacityPercentage"
                :tone="isOverCapacity ? 'danger' : 'gold'"
                size="xs"
                :ariaLabel="t('guests.maxCapacity')"
              />
            </div>
          </div>

          <div
            class="px-3 py-1.5 bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 border border-[#CFE3D7] dark:border-[#2C4E3E] tabular-nums"
          >
            <Banknote class="w-4 h-4 shrink-0" :stroke-width="1.75" />
            <span>${{ store.totalGiftsUSD.toLocaleString() }} USD</span>
          </div>

          <div
            class="px-3 py-1.5 bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] rounded-md text-xs sm:text-sm font-semibold flex items-center gap-1.5 border border-[#CFE3D7] dark:border-[#2C4E3E] tabular-nums"
          >
            <span class="font-bold">៛</span>
            <span>{{ store.totalGiftsKHR.toLocaleString() }} KHR</span>
          </div>

          <div
            class="px-2.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-2 border"
            :class="{
              'bg-white dark:bg-[#211B1D] text-[#2E6B4E] dark:text-[#78C7A0] border-[#E5DDD1] dark:border-[#3B3034]':
                store.guestSyncState === 'synced',
              'bg-[#FBF3E4] dark:bg-[#332716] text-[#8F5B14] dark:text-[#E4B363] border-[#EBD6B2] dark:border-[#523E21]':
                store.guestSyncState === 'syncing' ||
                store.guestSyncState === 'offline',
              'bg-[#FBECEF] dark:bg-[#3A1C22] text-[#9E2A3B] dark:text-[#F08A98] border-[#F2CFD6] dark:border-[#5C2932]':
                store.guestSyncState === 'error',
            }"
          >
            <span
              v-if="store.guestSyncState === 'synced'"
              class="w-2 h-2 rounded-full bg-[#2E6B4E] dark:bg-[#78C7A0] shrink-0"
            ></span>
            <Loader2
              v-else-if="store.guestSyncState === 'syncing'"
              class="w-3.5 h-3.5 animate-spin shrink-0"
              :stroke-width="2"
            />
            <WifiOff
              v-else-if="store.guestSyncState === 'offline'"
              class="w-3.5 h-3.5 shrink-0"
              :stroke-width="1.75"
            />
            <AlertCircle
              v-else
              class="w-3.5 h-3.5 shrink-0"
              :stroke-width="1.75"
            />
            <span>{{
              store.guestSyncState === "synced"
                ? t("guests.liveSync")
                : store.guestSyncState === "syncing"
                  ? t("guests.savingSync")
                  : store.guestSyncState === "offline"
                    ? t("guests.offlineSync")
                    : t("guests.errorSync")
            }}</span>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 relative">
        <input
          type="file"
          ref="fileInput"
          @change="handleImport"
          accept=".xlsx"
          class="hidden"
        />

        <div class="inline-flex items-center gap-1.5">
          <button
            type="button"
            @click="triggerImport"
            class="inline-flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-3.5 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
          >
            <Upload class="w-4 h-4" :stroke-width="1.75" />
            <span>{{ t("guests.importExcel") }}</span>
          </button>

          <button
            type="button"
            @click="showImportGuide = !showImportGuide"
            :aria-expanded="showImportGuide"
            aria-label="Toggle Excel import format guide"
            class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-white dark:bg-[#211B1D] rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
          >
            <HelpCircle class="w-4 h-4" :stroke-width="1.75" />
          </button>
        </div>

        <button
          type="button"
          @click="exportCSV"
          class="inline-flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-3.5 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
        >
          <Download class="w-4 h-4" :stroke-width="1.75" />
          <span>{{ t("common.exportCsv") }}</span>
        </button>

        <div
          class="flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-3.5 py-1.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] focus-within:border-[#7C2D3E] dark:focus-within:border-[#E07A8E]"
        >
          <label
            for="max-capacity-input"
            class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] whitespace-nowrap"
          >
            {{ t("guests.maxCapacity") }}
          </label>
          <input
            id="max-capacity-input"
            type="number"
            min="1"
            :value="store.maxGuests"
            @change="updateMaxCapacity"
            class="w-16 bg-transparent text-right outline-none font-bold text-[#261E1B] dark:text-[#F5EFE6] text-sm tabular-nums"
          />
        </div>

        <div
          v-if="showImportGuide"
          class="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-80 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] shadow-xl rounded-xl p-4 z-40"
        >
          <div class="flex items-center justify-between mb-2">
            <h2
              class="font-semibold text-sm text-[#261E1B] dark:text-[#F5EFE6] flex items-center gap-2"
            >
              <FileSpreadsheet
                class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                :stroke-width="1.75"
              />
              <span>{{ t("guests.importFormatTitle") }}</span>
            </h2>
            <button
              type="button"
              @click="showImportGuide = false"
              :aria-label="t('common.close')"
              class="p-1 text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] cursor-pointer"
            >
              <X class="w-4 h-4" :stroke-width="1.75" />
            </button>
          </div>
          <p
            class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mb-3 leading-relaxed"
          >
            {{ t("guests.importFormatDesc") }}
          </p>
          <div
            class="bg-[#FAF7F2] dark:bg-[#161213] rounded-lg p-3 text-xs space-y-1.5 border border-[#E5DDD1] dark:border-[#3B3034]"
          >
            <div class="flex justify-between gap-2">
              <span class="text-[#5C504A] dark:text-[#B8ABA4] shrink-0"
                >Column B</span
              >
              <span
                class="font-semibold text-[#261E1B] dark:text-[#F5EFE6] text-right"
                >{{ t("guests.colB") }}</span
              >
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-[#5C504A] dark:text-[#B8ABA4] shrink-0"
                >Column C</span
              >
              <span
                class="font-medium text-[#261E1B] dark:text-[#F5EFE6] text-right"
                >{{ t("guests.colC") }}</span
              >
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-[#5C504A] dark:text-[#B8ABA4] shrink-0"
                >Column D</span
              >
              <span
                class="font-medium text-[#261E1B] dark:text-[#F5EFE6] text-right"
                >{{ t("guests.colD") }}</span
              >
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-[#5C504A] dark:text-[#B8ABA4] shrink-0"
                >Column E</span
              >
              <span
                class="font-medium text-[#261E1B] dark:text-[#F5EFE6] text-right"
                >{{ t("guests.colE") }}</span
              >
            </div>
            <div class="flex justify-between gap-2">
              <span class="text-[#5C504A] dark:text-[#B8ABA4] shrink-0"
                >Column F</span
              >
              <span
                class="font-medium text-[#261E1B] dark:text-[#F5EFE6] text-right"
                >{{ t("guests.colF") }}</span
              >
            </div>
          </div>
          <p class="text-[11px] text-[#5C504A] dark:text-[#B8ABA4] mt-2.5">
            {{ t("guests.skipHeaderNote") }}
          </p>
        </div>
      </div>
    </header>

    <div
      v-if="remoteInfoBanner"
      role="status"
      class="mb-4 shrink-0 flex items-center justify-between gap-3 text-sm font-medium text-[#8F5B14] dark:text-[#E4B363] bg-[#FBF3E4] dark:bg-[#332716] px-4 py-3 rounded-xl border border-[#EBD6B2] dark:border-[#523E21]"
    >
      <div class="flex items-center gap-2.5">
        <AlertCircle class="w-4 h-4 shrink-0" :stroke-width="1.75" />
        <span>{{ remoteInfoBanner }}</span>
      </div>
      <button
        type="button"
        @click="remoteInfoBanner = ''"
        aria-label="Dismiss notice"
        class="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
      >
        <X class="w-4 h-4" :stroke-width="1.75" />
      </button>
    </div>

    <div
      v-if="importError"
      role="alert"
      class="mb-4 shrink-0 flex items-center justify-between gap-3 text-sm font-medium text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] px-4 py-3 rounded-xl border border-[#F2CFD6] dark:border-[#5C2932]"
    >
      <div class="flex items-center gap-2.5">
        <AlertCircle class="w-4 h-4 shrink-0" :stroke-width="1.75" />
        <span>{{ importError }}</span>
      </div>
      <button
        type="button"
        @click="importError = ''"
        aria-label="Dismiss error"
        class="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
      >
        <X class="w-4 h-4" :stroke-width="1.75" />
      </button>
    </div>

    <div class="flex-1 flex lg:grid lg:grid-cols-3 gap-6 min-h-0 relative">
      <div
        class="flex-1 lg:col-span-2 bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] flex flex-col min-h-0 overflow-hidden"
      >
        <div
          class="p-4 border-b border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213]/60 space-y-2.5 shrink-0"
        >
          <div class="flex flex-col sm:flex-row sm:items-center gap-3">
            <div class="relative flex-1">
              <Search
                class="w-4 h-4 text-[#5C504A] dark:text-[#B8ABA4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                :stroke-width="1.75"
              />
              <input
                v-model="searchQuery"
                type="text"
                :aria-label="t('guests.searchPlaceholder')"
                :placeholder="t('guests.searchPlaceholder')"
                class="w-full min-h-[44px] pl-10 pr-10 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#211B1D] text-[#261E1B] dark:text-[#F5EFE6] placeholder-[#5C504A]/70 dark:placeholder-[#B8ABA4]/70 rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none text-sm"
              />
              <button
                v-if="searchQuery"
                type="button"
                @click="searchQuery = ''"
                :aria-label="t('common.clearSearch')"
                class="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] cursor-pointer"
              >
                <X class="w-4 h-4" :stroke-width="1.75" />
              </button>
            </div>

            <div
              role="group"
              aria-label="Filter by gift status"
              class="flex items-center gap-1 bg-[#F3EDE4] dark:bg-[#2B2326] p-1 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <button
                v-for="opt in [
                  { value: 'All', label: t('common.all') },
                  { value: 'Received', label: t('guests.giftReceived') },
                  { value: 'Pending', label: t('guests.noGift') },
                ]"
                :key="opt.value"
                type="button"
                @click="giftFilter = opt.value"
                class="flex-1 sm:flex-none min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                :class="
                  giftFilter === opt.value
                    ? 'bg-white dark:bg-[#211B1D] text-[#7C2D3E] dark:text-[#E07A8E] shadow-xs'
                    : 'text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                "
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter by wedding side"
            class="flex flex-wrap items-center gap-1.5"
          >
            <span
              class="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mr-1"
            >
              <Users class="w-3.5 h-3.5" :stroke-width="1.75" />
              <span>{{ t("guests.sideLabel") }}</span>
            </span>
            <button
              v-for="opt in filterSideOptions"
              :key="opt.value"
              type="button"
              @click="sideFilter = opt.value"
              class="min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5"
              :class="
                sideFilter === opt.value
                  ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                  : 'bg-white dark:bg-[#211B1D] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
              "
            >
              <Mars
                v-if="opt.value === 'Groom'"
                class="w-3.5 h-3.5 shrink-0"
                :stroke-width="2"
              />
              <Venus
                v-else-if="opt.value === 'Bride'"
                class="w-3.5 h-3.5 shrink-0"
                :stroke-width="2"
              />
              <span>{{ opt.label }}</span>
              <span class="tabular-nums opacity-75">({{ opt.count }})</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Filter by relationship tag"
            class="flex flex-wrap items-center gap-1.5"
          >
            <span
              class="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mr-1"
            >
              <Tag class="w-3.5 h-3.5" :stroke-width="1.75" />
              <span>{{ t("guests.tagsLabel") }}</span>
            </span>
            <button
              v-for="opt in filterTagOptions"
              :key="opt.value"
              type="button"
              @click="tagFilter = opt.value"
              class="min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5"
              :class="
                tagFilter === opt.value
                  ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                  : 'bg-white dark:bg-[#211B1D] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
              "
            >
              <span>{{ opt.label }}</span>
              <span class="tabular-nums opacity-75">({{ opt.count }})</span>
            </button>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto pb-24 lg:pb-0">
          <div class="hidden md:block">
            <table
              class="w-full text-left text-sm text-[#5C504A] dark:text-[#B8ABA4] relative"
            >
              <thead
                class="bg-[#FAF7F2] dark:bg-[#211B1D] text-[#5C504A] dark:text-[#B8ABA4] uppercase text-xs font-semibold tracking-wider border-b border-[#E5DDD1] dark:border-[#3B3034] sticky top-0 z-10"
              >
                <tr>
                  <th
                    class="px-5 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors select-none"
                    @click="handleSort('name')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>{{ t("guests.colName") }}</span>
                      <ChevronUp
                        v-if="sortColumn === 'name' && sortDirection === 'asc'"
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                      <ChevronDown
                        v-else-if="
                          sortColumn === 'name' && sortDirection === 'desc'
                        "
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                    </button>
                  </th>
                  <th class="px-3.5 py-3.5 select-none">
                    <div class="inline-flex items-center gap-2">
                      <button
                        type="button"
                        @click="handleSort('side')"
                        class="inline-flex items-center gap-0.5 uppercase tracking-wider font-semibold hover:text-[#261E1B] dark:hover:text-[#F5EFE6] cursor-pointer"
                      >
                        <span>{{ t("guests.colSide") }}</span>
                        <ChevronUp
                          v-if="
                            sortColumn === 'side' && sortDirection === 'asc'
                          "
                          class="w-3.5 h-3.5 text-[#7C2D3E] dark:text-[#E07A8E]"
                          :stroke-width="2"
                        />
                        <ChevronDown
                          v-else-if="
                            sortColumn === 'side' && sortDirection === 'desc'
                          "
                          class="w-3.5 h-3.5 text-[#7C2D3E] dark:text-[#E07A8E]"
                          :stroke-width="2"
                        />
                      </button>
                      <span class="opacity-40">/</span>
                      <button
                        type="button"
                        @click="handleSort('tag')"
                        class="inline-flex items-center gap-0.5 uppercase tracking-wider font-semibold hover:text-[#261E1B] dark:hover:text-[#F5EFE6] cursor-pointer"
                      >
                        <span>{{ t("guests.colTag") }}</span>
                        <ChevronUp
                          v-if="sortColumn === 'tag' && sortDirection === 'asc'"
                          class="w-3.5 h-3.5 text-[#7C2D3E] dark:text-[#E07A8E]"
                          :stroke-width="2"
                        />
                        <ChevronDown
                          v-else-if="
                            sortColumn === 'tag' && sortDirection === 'desc'
                          "
                          class="w-3.5 h-3.5 text-[#7C2D3E] dark:text-[#E07A8E]"
                          :stroke-width="2"
                        />
                      </button>
                    </div>
                  </th>
                  <th
                    class="px-3.5 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors select-none"
                    @click="handleSort('pax')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>{{ t("guests.colPax") }}</span>
                      <ChevronUp
                        v-if="sortColumn === 'pax' && sortDirection === 'asc'"
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                      <ChevronDown
                        v-else-if="
                          sortColumn === 'pax' && sortDirection === 'desc'
                        "
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                    </button>
                  </th>
                  <th
                    class="px-3.5 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors select-none"
                    @click="handleSort('gift')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>{{ t("guests.colGift") }}</span>
                      <ChevronUp
                        v-if="sortColumn === 'gift' && sortDirection === 'asc'"
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                      <ChevronDown
                        v-else-if="
                          sortColumn === 'gift' && sortDirection === 'desc'
                        "
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                    </button>
                  </th>
                  <th class="px-3.5 py-3.5">{{ t("guests.colMethod") }}</th>
                  <th class="px-5 py-3.5 text-right">
                    {{ t("common.actions") }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E5DDD1] dark:divide-[#3B3034]">
                <tr
                  v-for="guest in filteredGuests"
                  :key="guest.id"
                  class="hover:bg-[#FAF7F2] dark:hover:bg-[#2B2326]/60 transition-colors"
                  :class="{
                    'bg-[#F7ECEF] dark:bg-[#2B2326]': editingId === guest.id,
                  }"
                >
                  <td
                    class="px-5 py-3.5 font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
                  >
                    <div>{{ guest.name }}</div>
                    <div
                      v-if="guest.khmerName"
                      class="text-xs font-medium text-[#9A7336] dark:text-[#D4AF6A] mt-0.5"
                    >
                      {{ guest.khmerName }}
                    </div>
                  </td>
                  <td class="px-3.5 py-3.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap"
                        :class="getSideBadgeClass(guest.side)"
                      >
                        <Mars
                          v-if="guest.side === 'Groom'"
                          class="w-3 h-3 shrink-0"
                          :stroke-width="2"
                        />
                        <Venus
                          v-else-if="guest.side === 'Bride'"
                          class="w-3 h-3 shrink-0"
                          :stroke-width="2"
                        />
                        <span>{{ sideDisplayLabel(guest.side) }}</span>
                      </span>
                      <span
                        class="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap"
                        :class="getTagBadgeClass(guest.tag)"
                      >
                        {{ tagDisplayLabel(guest.tag) }}
                      </span>
                    </div>
                  </td>
                  <td class="px-3.5 py-3.5 tabular-nums">{{ guest.pax }}</td>
                  <td
                    class="px-3.5 py-3.5 font-semibold tabular-nums"
                    :class="
                      guest.giftAmount > 0
                        ? 'text-[#2E6B4E] dark:text-[#78C7A0]'
                        : 'text-[#5C504A] dark:text-[#B8ABA4]'
                    "
                  >
                    {{ formatCurrency(guest.giftAmount, guest.currency) }}
                  </td>
                  <td class="px-3.5 py-3.5 text-xs">
                    <span
                      v-if="guest.giftAmount > 0"
                      class="px-2 py-1 bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] rounded-md font-medium"
                    >
                      {{ paymentMethodLabel(guest.paymentMethod) }}
                    </span>
                    <span v-else>-</span>
                  </td>
                  <td class="px-5 py-2 text-right">
                    <div class="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        @click="handleEdit(guest)"
                        :aria-label="`Edit ${guest.name}`"
                        class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
                      >
                        <Pencil class="w-4 h-4" :stroke-width="1.75" />
                      </button>
                      <button
                        type="button"
                        @click="triggerDelete(guest.id)"
                        :aria-label="`Delete ${guest.name}`"
                        class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] transition-colors cursor-pointer"
                      >
                        <Trash2 class="w-4 h-4" :stroke-width="1.75" />
                      </button>
                    </div>
                  </td>
                </tr>

                <tr v-if="filteredGuests.length === 0">
                  <td colspan="6" class="px-6 py-12 text-center">
                    <template v-if="hasActiveFilters">
                      <p
                        class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                      >
                        {{ t("guests.noMatchTitle") }}
                      </p>
                      <p
                        class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mb-4"
                      >
                        {{ t("guests.noMatchSub") }}
                      </p>
                      <button
                        type="button"
                        @click="clearFilters"
                        class="min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#EAE1D3] cursor-pointer"
                      >
                        {{ t("common.clearFilters") }}
                      </button>
                    </template>
                    <template v-else>
                      <p
                        class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                      >
                        {{ t("guests.emptyTitle") }}
                      </p>
                      <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
                        {{ t("guests.emptySubDesktop") }}
                      </p>
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="md:hidden p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2 pb-1">
              <span
                class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4]"
              >
                {{
                  filteredGuests.length === 1
                    ? t("guests.guestCountSingle")
                    : t("guests.guestCountPlural", {
                        count: filteredGuests.length,
                      })
                }}
              </span>
              <div class="flex items-center gap-1">
                <button
                  v-for="col in [
                    { key: 'name', label: t('guests.colName') },
                    { key: 'side', label: t('guests.colSide') },
                    { key: 'tag', label: t('guests.colTag') },
                    { key: 'gift', label: t('guests.colGift') },
                  ]"
                  :key="col.key"
                  type="button"
                  @click="handleSort(col.key)"
                  class="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer"
                  :class="
                    sortColumn === col.key
                      ? 'bg-[#F7ECEF] dark:bg-[#2B2326] text-[#7C2D3E] dark:text-[#E07A8E] border-[#E8CED5] dark:border-[#3B3034]'
                      : 'bg-transparent text-[#5C504A] dark:text-[#B8ABA4] border-transparent hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326]'
                  "
                >
                  <span>{{ col.label }}</span>
                  <ChevronUp
                    v-if="sortColumn === col.key && sortDirection === 'asc'"
                    class="w-3.5 h-3.5"
                    :stroke-width="2"
                  />
                  <ChevronDown
                    v-else-if="
                      sortColumn === col.key && sortDirection === 'desc'
                    "
                    class="w-3.5 h-3.5"
                    :stroke-width="2"
                  />
                </button>
              </div>
            </div>

            <div
              v-if="filteredGuests.length === 0"
              class="py-10 text-center px-4"
            >
              <template v-if="hasActiveFilters">
                <p
                  class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                >
                  {{ t("guests.noMatchTitle") }}
                </p>
                <button
                  type="button"
                  @click="clearFilters"
                  class="mt-3 min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] cursor-pointer"
                >
                  {{ t("common.clearFilters") }}
                </button>
              </template>
              <template v-else>
                <p
                  class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                >
                  {{ t("guests.emptyTitle") }}
                </p>
                <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
                  {{ t("guests.emptySubMobile") }}
                </p>
              </template>
            </div>

            <div
              v-else
              v-for="guest in filteredGuests"
              :key="'mobile-' + guest.id"
              class="bg-[#FAF7F2] dark:bg-[#161213] rounded-xl border border-[#E5DDD1] dark:border-[#3B3034] p-4 flex flex-col gap-3"
            >
              <div class="flex justify-between items-start gap-2">
                <div class="min-w-0">
                  <h3
                    class="font-semibold text-[#261E1B] dark:text-[#F5EFE6] truncate"
                  >
                    {{ guest.name }}
                  </h3>
                  <p
                    v-if="guest.khmerName"
                    class="text-xs font-medium text-[#9A7336] dark:text-[#D4AF6A] mt-0.5 truncate"
                  >
                    {{ guest.khmerName }}
                  </p>
                  <div class="flex items-center gap-1.5 flex-wrap mt-1.5">
                    <span
                      class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                      :class="getSideBadgeClass(guest.side)"
                    >
                      <Mars
                        v-if="guest.side === 'Groom'"
                        class="w-3 h-3 shrink-0"
                        :stroke-width="2"
                      />
                      <Venus
                        v-else-if="guest.side === 'Bride'"
                        class="w-3 h-3 shrink-0"
                        :stroke-width="2"
                      />
                      <span>{{ sideDisplayLabel(guest.side) }}</span>
                    </span>
                    <span
                      class="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                      :class="getTagBadgeClass(guest.tag)"
                    >
                      {{ tagDisplayLabel(guest.tag) }}
                    </span>
                    <span
                      class="text-xs text-[#5C504A] dark:text-[#B8ABA4] tabular-nums ml-1"
                    >
                      {{ t("guests.partyOf", { pax: guest.pax }) }}
                    </span>
                  </div>
                </div>

                <div class="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    @click="handleEdit(guest)"
                    :aria-label="`Edit ${guest.name}`"
                    class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-white dark:hover:bg-[#2B2326] cursor-pointer"
                  >
                    <Pencil class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                  <button
                    type="button"
                    @click="triggerDelete(guest.id)"
                    :aria-label="`Delete ${guest.name}`"
                    class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] cursor-pointer"
                  >
                    <Trash2 class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                </div>
              </div>

              <div
                class="flex items-center justify-between pt-2.5 border-t border-[#E5DDD1] dark:border-[#3B3034]"
              >
                <span
                  class="text-sm font-bold tabular-nums"
                  :class="
                    guest.giftAmount > 0
                      ? 'text-[#2E6B4E] dark:text-[#78C7A0]'
                      : 'text-[#5C504A] dark:text-[#B8ABA4]'
                  "
                >
                  {{ formatCurrency(guest.giftAmount, guest.currency) }}
                </span>
                <span
                  v-if="guest.giftAmount > 0"
                  class="text-[11px] font-semibold px-2 py-1 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] rounded-md text-[#5C504A] dark:text-[#B8ABA4]"
                >
                  {{ paymentMethodLabel(guest.paymentMethod) }}
                </span>
              </div>
            </div>
          </div>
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
              {{ isEditing ? t("guests.editTitle") : t("guests.addTitle") }}
            </h2>
            <button
              type="button"
              @click="closeMobileForm"
              :aria-label="t('common.close')"
              class="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] bg-[#F3EDE4] dark:bg-[#2B2326] rounded-full cursor-pointer"
            >
              <X class="w-5 h-5" :stroke-width="1.75" />
            </button>
          </div>

          <form
            @submit.prevent="submitForm"
            class="flex-1 min-h-0 flex flex-col"
          >
            <div class="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3.5">
              <div
                v-if="isEditing && remoteConflictGuest"
                role="alert"
                class="p-3 rounded-xl bg-[#FBF3E4] dark:bg-[#332716] border border-[#EBD6B2] dark:border-[#523E21] space-y-2"
              >
                <div class="flex items-start gap-2">
                  <RefreshCw
                    class="w-4 h-4 text-[#8F5B14] dark:text-[#E4B363] shrink-0 mt-0.5"
                    :stroke-width="1.75"
                  />
                  <div class="text-xs leading-relaxed">
                    <p class="font-bold text-[#8F5B14] dark:text-[#E4B363]">
                      {{ t("guests.updatedOtherDevice") }}
                    </p>
                    <p class="text-[#5C504A] dark:text-[#F5EFE6]/85 mt-0.5">
                      {{ t("guests.latestSaved") }}
                      <strong>{{ remoteConflictGuest.name }}</strong>
                      ({{ remoteConflictGuest.pax || 1 }}
                      {{ t("guests.paxUnit") }}, {{ t("guests.colGift") }}:
                      <strong>{{
                        formatCurrency(
                          remoteConflictGuest.giftAmount,
                          remoteConflictGuest.currency,
                        )
                      }}</strong
                      ><template v-if="remoteConflictGuest.giftAmount > 0"
                        >,
                        {{
                          paymentMethodLabel(remoteConflictGuest.paymentMethod)
                        }}</template
                      >)
                    </p>
                  </div>
                </div>
                <div class="flex gap-2">
                  <button
                    type="button"
                    @click="applyRemoteLatest"
                    class="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {{ t("guests.loadLatest") }}
                  </button>
                  <button
                    type="button"
                    @click="keepMyEditsOverConflict"
                    class="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] text-xs font-semibold hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
                  >
                    {{ t("guests.keepMine") }}
                  </button>
                </div>
              </div>

              <div>
                <label
                  for="guest-name"
                  class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                >
                  {{ t("guests.guestFamilyName") }}
                </label>
                <input
                  id="guest-name"
                  v-model="formData.name"
                  type="text"
                  required
                  :placeholder="t('guests.namePlaceholder')"
                  class="w-full min-h-[40px] px-3.5 py-2 text-sm border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none transition-colors"
                />
                <div
                  v-if="duplicateMatch"
                  class="mt-1.5 p-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] border border-[#E5DDD1] dark:border-[#3B3034] flex items-center justify-between gap-2 text-xs"
                >
                  <span class="text-[#5C504A] dark:text-[#B8ABA4] truncate">
                    {{ t("guests.alreadyListed") }}
                    <strong class="text-[#261E1B] dark:text-[#F5EFE6]">{{
                      duplicateMatch.name
                    }}</strong>
                    <template v-if="duplicateMatch.khmerName">
                      ({{ duplicateMatch.khmerName }})
                    </template>
                    ({{
                      duplicateMatch.giftAmount > 0
                        ? `${t("guests.colGift")}: ${formatCurrency(duplicateMatch.giftAmount, duplicateMatch.currency)}`
                        : t("guests.noGiftYet")
                    }})
                  </span>
                  <button
                    type="button"
                    @click="handleEdit(duplicateMatch)"
                    class="shrink-0 px-2.5 py-1 rounded-md bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:border-[#7C2D3E] cursor-pointer"
                  >
                    {{ t("guests.editExisting") }}
                  </button>
                </div>
              </div>

              <div>
                <label
                  for="guest-khmer-name"
                  class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                >
                  {{ t("guests.khmerNameLabel") }}
                  <span
                    class="font-normal text-[#5C504A] dark:text-[#B8ABA4]"
                    >{{ t("common.optional") }}</span
                  >
                </label>
                <input
                  id="guest-khmer-name"
                  v-model="formData.khmerName"
                  type="text"
                  :placeholder="t('guests.khmerNamePlaceholder')"
                  class="w-full min-h-[40px] px-3.5 py-2 text-sm border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none transition-colors"
                />
              </div>

              <div class="grid grid-cols-[1fr_5.5rem] gap-2.5 items-end">
                <div class="min-w-0">
                  <span
                    id="guest-side-label"
                    class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                  >
                    {{ t("guests.weddingSide") }}
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="guest-side-label"
                    class="grid grid-cols-2 gap-1.5"
                  >
                    <button
                      v-for="sideOpt in GUEST_SIDES"
                      :key="sideOpt.value"
                      type="button"
                      :title="sideDisplayLabel(sideOpt.value, true)"
                      :aria-pressed="formData.side === sideOpt.value"
                      @click="formData.side = sideOpt.value"
                      class="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                      :class="
                        formData.side === sideOpt.value
                          ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                          : 'bg-[#FAF7F2] dark:bg-[#161213] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                      "
                    >
                      <Mars
                        v-if="sideOpt.value === 'Groom'"
                        class="w-3.5 h-3.5 shrink-0"
                        :stroke-width="2"
                      />
                      <Venus
                        v-else-if="sideOpt.value === 'Bride'"
                        class="w-3.5 h-3.5 shrink-0"
                        :stroke-width="2"
                      />
                      <span class="truncate">{{
                        sideDisplayLabel(sideOpt.value)
                      }}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    for="guest-pax"
                    class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                  >
                    {{ t("guests.colPax") }}
                  </label>
                  <input
                    id="guest-pax"
                    v-model.number="formData.pax"
                    type="number"
                    min="1"
                    inputmode="numeric"
                    class="w-full min-h-[40px] px-3 py-2 text-sm border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none transition-colors tabular-nums text-center"
                  />
                </div>
              </div>

              <div>
                <span
                  id="guest-tag-label"
                  class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                >
                  {{ t("guests.relationshipTag") }}
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="guest-tag-label"
                  class="flex flex-wrap gap-1.5"
                >
                  <button
                    v-for="tagOpt in GUEST_TAGS"
                    :key="tagOpt.value"
                    type="button"
                    :aria-pressed="formData.tag === tagOpt.value"
                    @click="formData.tag = tagOpt.value"
                    class="px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                    :class="
                      formData.tag === tagOpt.value
                        ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                        : 'bg-[#FAF7F2] dark:bg-[#161213] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                    "
                  >
                    {{ tagDisplayLabel(tagOpt.value) }}
                  </button>
                </div>
              </div>

              <div
                class="pt-3 border-t border-[#E5DDD1] dark:border-[#3B3034] space-y-3"
              >
                <h3
                  class="text-[11px] font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase tracking-wider"
                >
                  {{ t("guests.giftDetails") }}
                </h3>

                <div class="grid grid-cols-[1fr_auto] gap-2.5 items-end">
                  <div class="min-w-0">
                    <label
                      for="guest-gift-amount"
                      class="block text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] mb-1"
                    >
                      {{ t("guests.amount") }}
                    </label>
                    <input
                      id="guest-gift-amount"
                      v-model.number="formData.giftAmount"
                      type="number"
                      min="0"
                      step="1"
                      inputmode="numeric"
                      class="w-full min-h-[40px] px-3.5 py-2 text-sm border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <span
                      id="guest-currency-label"
                      class="block text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] mb-1"
                    >
                      {{ t("guests.currency") }}
                    </span>
                    <div
                      role="radiogroup"
                      aria-labelledby="guest-currency-label"
                      class="flex gap-1.5"
                    >
                      <button
                        v-for="curr in [
                          { value: 'USD', label: 'USD ($)' },
                          { value: 'KHR', label: 'KHR (៛)' },
                        ]"
                        :key="curr.value"
                        type="button"
                        :aria-pressed="formData.currency === curr.value"
                        @click="formData.currency = curr.value"
                        class="px-2.5 py-1.5 min-h-[40px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                        :class="
                          formData.currency === curr.value
                            ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                            : 'bg-[#FAF7F2] dark:bg-[#161213] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                        "
                      >
                        {{ curr.label }}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <span
                    id="guest-payment-method-label"
                    class="block text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] mb-1"
                  >
                    {{ t("guests.paymentMethod") }}
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="guest-payment-method-label"
                    class="grid grid-cols-2 gap-1.5"
                  >
                    <button
                      v-for="method in ['Cash', 'Bank Transfer']"
                      :key="method"
                      type="button"
                      :disabled="formData.giftAmount <= 0"
                      :aria-pressed="formData.paymentMethod === method"
                      @click="formData.paymentMethod = method"
                      class="px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      :class="
                        formData.paymentMethod === method
                          ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                          : 'bg-[#FAF7F2] dark:bg-[#161213] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                      "
                    >
                      {{ paymentMethodLabel(method) }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div
              class="shrink-0 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#FAF7F2]/70 dark:bg-[#161213]/50 border-t border-[#E5DDD1] dark:border-[#3B3034] flex gap-2.5"
            >
              <button
                type="submit"
                :disabled="Boolean(isEditing && remoteConflictGuest)"
                class="flex-1 min-h-[44px] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors cursor-pointer bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {{
                  isEditing ? t("guests.updateGuest") : t("guests.saveGuest")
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

    <Transition name="fade">
      <div
        v-if="isImportPreviewOpen"
        role="dialog"
        aria-modal="true"
        :aria-label="t('guests.importPreviewTitle')"
        class="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6"
      >
        <div
          class="absolute inset-0 bg-[#261E1B]/50 dark:bg-black/75 backdrop-blur-sm"
          @click="cancelImport"
        ></div>

        <div
          class="relative bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div
            class="p-6 border-b border-[#E5DDD1] dark:border-[#3B3034] flex justify-between items-center shrink-0"
          >
            <div>
              <h2
                class="font-serif text-xl sm:text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
              >
                {{ t("guests.importPreviewTitle") }}
              </h2>
              <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1">
                {{ t("guests.importPreviewSub") }}
              </p>
            </div>
            <button
              type="button"
              @click="cancelImport"
              :aria-label="t('common.close')"
              class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] rounded-full transition-colors cursor-pointer"
            >
              <X class="w-5 h-5" :stroke-width="1.75" />
            </button>
          </div>

          <div
            class="px-6 py-4 bg-[#FAF7F2] dark:bg-[#161213] flex gap-4 border-b border-[#E5DDD1] dark:border-[#3B3034] shrink-0"
          >
            <div
              class="flex-1 bg-white dark:bg-[#211B1D] rounded-xl p-3 border border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <p
                class="text-[11px] uppercase font-semibold text-[#5C504A] dark:text-[#B8ABA4] tracking-wider"
              >
                {{ t("guests.newGuestsCount") }}
              </p>
              <p
                class="font-serif text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums mt-0.5"
              >
                {{ importPreviewData.length }}
              </p>
            </div>
            <div
              class="flex-1 bg-white dark:bg-[#211B1D] rounded-xl p-3 border border-[#E5DDD1] dark:border-[#3B3034]"
            >
              <p
                class="text-[11px] uppercase font-semibold text-[#5C504A] dark:text-[#B8ABA4] tracking-wider"
              >
                {{ t("guests.totalPaxCount") }}
              </p>
              <p
                class="font-serif text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums mt-0.5"
              >
                {{ importPreviewTotalPax }}
              </p>
            </div>
          </div>

          <div class="flex-1 overflow-y-auto">
            <table
              class="w-full text-left text-sm text-[#5C504A] dark:text-[#B8ABA4]"
            >
              <thead
                class="bg-[#FAF7F2] dark:bg-[#211B1D] text-[#5C504A] dark:text-[#B8ABA4] uppercase text-xs font-semibold sticky top-0 border-b border-[#E5DDD1] dark:border-[#3B3034]"
              >
                <tr>
                  <th class="px-6 py-3">{{ t("guests.colName") }}</th>
                  <th class="px-4 py-3">
                    {{ t("guests.colSide") }} / {{ t("guests.colTag") }}
                  </th>
                  <th class="px-6 py-3 text-right">
                    {{ t("guests.partySizeCol") }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E5DDD1] dark:divide-[#3B3034]">
                <tr v-for="(guest, index) in importPreviewData" :key="index">
                  <td
                    class="px-6 py-3 font-medium text-[#261E1B] dark:text-[#F5EFE6]"
                  >
                    <div>{{ guest.name }}</div>
                    <div
                      v-if="guest.khmerName"
                      class="text-xs font-medium text-[#9A7336] dark:text-[#D4AF6A] mt-0.5"
                    >
                      {{ guest.khmerName }}
                    </div>
                  </td>
                  <td class="px-4 py-3">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border"
                        :class="getSideBadgeClass(guest.side)"
                      >
                        <Mars
                          v-if="guest.side === 'Groom'"
                          class="w-3 h-3 shrink-0"
                          :stroke-width="2"
                        />
                        <Venus
                          v-else-if="guest.side === 'Bride'"
                          class="w-3 h-3 shrink-0"
                          :stroke-width="2"
                        />
                        <span>{{ sideDisplayLabel(guest.side) }}</span>
                      </span>
                      <span
                        class="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold border"
                        :class="getTagBadgeClass(guest.tag)"
                      >
                        {{ tagDisplayLabel(guest.tag) }}
                      </span>
                    </div>
                  </td>
                  <td class="px-6 py-3 text-right tabular-nums font-medium">
                    {{ guest.pax }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div
            class="p-4 sm:p-6 border-t border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#211B1D] flex justify-end gap-3 shrink-0"
          >
            <button
              type="button"
              @click="cancelImport"
              :disabled="isImporting"
              class="min-h-[44px] px-5 py-2 text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] border border-[#E5DDD1] dark:border-[#3B3034] rounded-lg hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              {{ t("common.cancel") }}
            </button>
            <button
              type="button"
              @click="executeImport"
              :disabled="isImporting"
              class="min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] rounded-lg transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Loader2
                v-if="isImporting"
                class="w-4 h-4 animate-spin"
                :stroke-width="2"
              />
              <Check v-else class="w-4 h-4" :stroke-width="2" />
              <span>{{
                isImporting
                  ? t("guests.importing")
                  : t("guests.confirmImport")
              }}</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <button
      v-if="!isMobileFormOpen"
      type="button"
      @click="openMobileForm"
      :aria-label="t('guests.addTitle')"
      class="lg:hidden fixed bottom-20 right-4 w-14 h-14 bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white rounded-full shadow-lg flex items-center justify-center hover:bg-[#652231] active:scale-95 transition-all z-40 cursor-pointer"
    >
      <Plus class="w-6 h-6" :stroke-width="2" />
    </button>

    <ConfirmModal
      :isOpen="isDeleteModalOpen"
      :title="t('guests.deleteTitle')"
      :message="t('guests.deleteMessage')"
      @confirm="executeDelete"
      @cancel="cancelDelete"
    />
  </div>
</template>
