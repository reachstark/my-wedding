<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useWeddingStore } from "@/stores/weddingStore";
import ConfirmModal from "@/components/ConfirmModal.vue";
import { GUEST_TAGS, GUEST_TAG_ORDER } from "@/constants/weddingDefaults";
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
} from "lucide-vue-next";

const store = useWeddingStore();
const EXCHANGE_RATE_KHR_TO_USD = 4000;

// --- UI State ---
const searchQuery = ref("");
const giftFilter = ref("All");
const tagFilter = ref("All");
const sortColumn = ref("name"); // 'name' | 'tag' | 'pax' | 'gift'
const sortDirection = ref("asc");
const isMobileFormOpen = ref(false);
const showImportGuide = ref(false);
const importError = ref("");
const isImporting = ref(false);
const fileInput = ref(null);

// --- Form State ---
const isEditing = ref(false);
const editingId = ref(null);

const defaultGuestForm = {
  name: "",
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

const getTagBadgeClass = (tag) => {
  const found = GUEST_TAGS.find((t) => t.value === tag);
  if (found) return found.badgeClass;
  return "bg-transparent text-[#5C504A] dark:text-[#B8ABA4] border-dashed border-[#D5C9BA] dark:border-[#3B3034]";
};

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
    { value: "All", label: "All Tags", count: tagCounts.value.All },
    ...GUEST_TAGS.map((t) => ({
      value: t.value,
      label: t.label,
      count: tagCounts.value[t.value] || 0,
    })),
  ];
  if (tagCounts.value.Untagged > 0 || tagFilter.value === "Untagged") {
    base.push({
      value: "Untagged",
      label: "Untagged",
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
    const guestTag = guest.tag || "Untagged";
    const matchesSearch =
      !q ||
      (guest.name || "").toLowerCase().includes(q) ||
      guestTag.toLowerCase().includes(q);

    let matchesGift = true;
    if (giftFilter.value === "Received") matchesGift = guest.giftAmount > 0;
    else if (giftFilter.value === "Pending")
      matchesGift = guest.giftAmount === 0 || !guest.giftAmount;

    let matchesTag = true;
    if (tagFilter.value !== "All") {
      matchesTag = guestTag === tagFilter.value;
    }

    return matchesSearch && matchesGift && matchesTag;
  });

  const modifier = sortDirection.value === "asc" ? 1 : -1;

  return filtered.sort((a, b) => {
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
    tagFilter.value !== "All",
);

const clearFilters = () => {
  searchQuery.value = "";
  giftFilter.value = "All";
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
const handleEdit = (guest) => {
  isEditing.value = true;
  editingId.value = guest.id;
  formData.value = {
    ...defaultGuestForm,
    ...guest,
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
  formData.value = { ...defaultGuestForm };
  isMobileFormOpen.value = false;
  document.body.style.overflow = "";
};

const submitForm = async () => {
  if (!formData.value.name.trim()) return;

  const payload = {
    name: formData.value.name.trim(),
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

          parsedData.push({
            name,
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
      await store.addGuest(guest);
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
    "Tag",
    "Party Size (Pax)",
    "Gift Amount",
    "Currency",
    "Payment Method",
  ];

  const rows = filteredGuests.value.map((guest) => {
    const escapedName = `"${(guest.name || "").replace(/"/g, '""')}"`;
    const method = guest.giftAmount > 0 ? guest.paymentMethod : "N/A";

    return [
      escapedName,
      guest.tag || "Untagged",
      guest.pax,
      guest.giftAmount || 0,
      guest.currency || "USD",
      method,
    ].join(",");
  });

  const csvContent = [headers.join(","), ...rows].join("\n");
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
          Guest List
        </h1>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1">
          Organize guests by relationship tag, manage party sizes, and record
          gifts.
        </p>

        <div class="mt-4 flex flex-wrap gap-2.5">
          <div
            class="px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 border tabular-nums"
            :class="
              isOverCapacity
                ? 'bg-[#FBECEF] dark:bg-[#3A1C22] text-[#9E2A3B] dark:text-[#F08A98] border-[#F2CFD6] dark:border-[#5C2932]'
                : 'bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] border-[#E5DDD1] dark:border-[#3B3034]'
            "
          >
            <Users class="w-4 h-4 shrink-0" :stroke-width="1.75" />
            <span>{{ store.totalGuests }} / {{ store.maxGuests }} Pax</span>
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
            <span>Import Excel</span>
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
          <span>Export CSV</span>
        </button>

        <div
          class="flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-3.5 py-1.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] focus-within:border-[#7C2D3E] dark:focus-within:border-[#E07A8E]"
        >
          <label
            for="max-capacity-input"
            class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] whitespace-nowrap"
          >
            Max Capacity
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
          class="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-76 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] shadow-xl rounded-xl p-4 z-40"
        >
          <div class="flex items-center justify-between mb-2">
            <h2
              class="font-semibold text-sm text-[#261E1B] dark:text-[#F5EFE6] flex items-center gap-2"
            >
              <FileSpreadsheet
                class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                :stroke-width="1.75"
              />
              <span>Excel Import Format</span>
            </h2>
            <button
              type="button"
              @click="showImportGuide = false"
              aria-label="Close import guide"
              class="p-1 text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] cursor-pointer"
            >
              <X class="w-4 h-4" :stroke-width="1.75" />
            </button>
          </div>
          <p
            class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mb-3 leading-relaxed"
          >
            Upload an <strong>.xlsx</strong> workbook. The first worksheet is
            read using these columns:
          </p>
          <div
            class="bg-[#FAF7F2] dark:bg-[#161213] rounded-lg p-3 text-xs space-y-1.5 border border-[#E5DDD1] dark:border-[#3B3034]"
          >
            <div class="flex justify-between">
              <span class="text-[#5C504A] dark:text-[#B8ABA4]">Column B</span>
              <span class="font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
                >Guest Name</span
              >
            </div>
            <div class="flex justify-between">
              <span class="text-[#5C504A] dark:text-[#B8ABA4]">Column C</span>
              <span class="font-medium text-[#261E1B] dark:text-[#F5EFE6]"
                >Pax (optional, default 1)</span
              >
            </div>
            <div class="flex justify-between">
              <span class="text-[#5C504A] dark:text-[#B8ABA4]">Column D</span>
              <span class="font-medium text-[#261E1B] dark:text-[#F5EFE6]"
                >Tag (Family / Friend / Co-Worker)</span
              >
            </div>
          </div>
          <p class="text-[11px] text-[#5C504A] dark:text-[#B8ABA4] mt-2.5">
            Row 1 is skipped if Column B contains the word "name".
          </p>
        </div>
      </div>
    </header>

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
          class="p-4 border-b border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213]/60 space-y-3 shrink-0"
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
                aria-label="Search guests"
                placeholder="Search guests by name or tag..."
                class="w-full min-h-[44px] pl-10 pr-10 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#211B1D] text-[#261E1B] dark:text-[#F5EFE6] placeholder-[#5C504A]/70 dark:placeholder-[#B8ABA4]/70 rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none text-sm"
              />
              <button
                v-if="searchQuery"
                type="button"
                @click="searchQuery = ''"
                aria-label="Clear search"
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
                  { value: 'All', label: 'All' },
                  { value: 'Received', label: 'Gift Received' },
                  { value: 'Pending', label: 'No Gift' },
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
            aria-label="Filter by relationship tag"
            class="flex flex-wrap items-center gap-1.5"
          >
            <span
              class="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mr-1"
            >
              <Tag class="w-3.5 h-3.5" :stroke-width="1.75" />
              <span>Tags:</span>
            </span>
            <button
              v-for="opt in filterTagOptions"
              :key="opt.value"
              type="button"
              @click="tagFilter = opt.value"
              class="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1.5"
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
                      <span>Name</span>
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
                  <th
                    class="px-4 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors select-none"
                    @click="handleSort('tag')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>Tag</span>
                      <ChevronUp
                        v-if="sortColumn === 'tag' && sortDirection === 'asc'"
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                      <ChevronDown
                        v-else-if="
                          sortColumn === 'tag' && sortDirection === 'desc'
                        "
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                    </button>
                  </th>
                  <th
                    class="px-4 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors select-none"
                    @click="handleSort('pax')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>Pax</span>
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
                    class="px-4 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors select-none"
                    @click="handleSort('gift')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>Gift</span>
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
                  <th class="px-4 py-3.5">Method</th>
                  <th class="px-5 py-3.5 text-right">Actions</th>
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
                    {{ guest.name }}
                  </td>
                  <td class="px-4 py-3.5">
                    <span
                      class="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap"
                      :class="getTagBadgeClass(guest.tag)"
                    >
                      {{ guest.tag || "Untagged" }}
                    </span>
                  </td>
                  <td class="px-4 py-3.5 tabular-nums">{{ guest.pax }}</td>
                  <td
                    class="px-4 py-3.5 font-semibold tabular-nums"
                    :class="
                      guest.giftAmount > 0
                        ? 'text-[#2E6B4E] dark:text-[#78C7A0]'
                        : 'text-[#5C504A] dark:text-[#B8ABA4]'
                    "
                  >
                    {{ formatCurrency(guest.giftAmount, guest.currency) }}
                  </td>
                  <td class="px-4 py-3.5 text-xs">
                    <span
                      v-if="guest.giftAmount > 0"
                      class="px-2 py-1 bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] rounded-md font-medium"
                    >
                      {{ guest.paymentMethod }}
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
                        No guests match your search or filters.
                      </p>
                      <p
                        class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mb-4"
                      >
                        Try a different tag, gift filter, or search term.
                      </p>
                      <button
                        type="button"
                        @click="clearFilters"
                        class="min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#EAE1D3] cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    </template>
                    <template v-else>
                      <p
                        class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                      >
                        No guests added yet.
                      </p>
                      <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
                        Use the form on the right or import an Excel sheet to
                        start building your guest list.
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
                {{ filteredGuests.length }} guest{{
                  filteredGuests.length === 1 ? "" : "s"
                }}
              </span>
              <div class="flex items-center gap-1">
                <button
                  v-for="col in [
                    { key: 'name', label: 'Name' },
                    { key: 'tag', label: 'Tag' },
                    { key: 'gift', label: 'Gift' },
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
                  No matching guests.
                </p>
                <button
                  type="button"
                  @click="clearFilters"
                  class="mt-3 min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] cursor-pointer"
                >
                  Clear Filters
                </button>
              </template>
              <template v-else>
                <p
                  class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                >
                  No guests added yet.
                </p>
                <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
                  Tap the + button below to add your first guest.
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
                  <div class="flex items-center gap-2 flex-wrap">
                    <h3
                      class="font-semibold text-[#261E1B] dark:text-[#F5EFE6] truncate"
                    >
                      {{ guest.name }}
                    </h3>
                    <span
                      class="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                      :class="getTagBadgeClass(guest.tag)"
                    >
                      {{ guest.tag || "Untagged" }}
                    </span>
                  </div>
                  <p
                    class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-1 tabular-nums"
                  >
                    Party of {{ guest.pax }}
                  </p>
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
                  {{ guest.paymentMethod }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        :class="[
          'lg:col-span-1 lg:static lg:z-auto lg:flex lg:flex-col lg:bg-transparent lg:inset-auto',
          isMobileFormOpen
            ? 'fixed inset-0 z-60 bg-[#FAF7F2] dark:bg-[#161213] flex flex-col'
            : 'hidden',
        ]"
      >
        <div
          class="bg-white dark:bg-[#211B1D] lg:rounded-2xl lg:border p-5 sm:p-6 flex-1 lg:sticky lg:top-0 overflow-y-auto transition-colors"
          :class="
            isEditing
              ? 'lg:border-[#9A7336] dark:lg:border-[#D4AF6A] lg:ring-1 lg:ring-inset lg:ring-[#9A7336]/35 dark:lg:ring-[#D4AF6A]/35'
              : 'lg:border-[#E5DDD1] dark:lg:border-[#3B3034]'
          "
        >
          <div class="flex justify-between items-center mb-6">
            <h2
              class="font-serif text-xl sm:text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
            >
              {{ isEditing ? "Edit Guest" : "Add New Guest" }}
            </h2>
            <button
              type="button"
              @click="closeMobileForm"
              aria-label="Close guest form"
              class="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] bg-[#F3EDE4] dark:bg-[#2B2326] rounded-full cursor-pointer"
            >
              <X class="w-5 h-5" :stroke-width="1.75" />
            </button>
          </div>

          <form @submit.prevent="submitForm" class="space-y-4 pb-24 lg:pb-0">
            <div>
              <label
                for="guest-name"
                class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
              >
                Guest / Family Name
              </label>
              <input
                id="guest-name"
                v-model="formData.name"
                type="text"
                required
                placeholder="e.g., Sokha & Family"
                class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none transition-colors"
              />
            </div>

            <div>
              <span
                id="guest-tag-label"
                class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
              >
                Relationship Tag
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
                  class="px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                  :class="
                    formData.tag === tagOpt.value
                      ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                      : 'bg-[#FAF7F2] dark:bg-[#161213] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                  "
                >
                  {{ tagOpt.label }}
                </button>
              </div>
            </div>

            <div>
              <label
                for="guest-pax"
                class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
              >
                Party Size (Pax)
              </label>
              <input
                id="guest-pax"
                v-model.number="formData.pax"
                type="number"
                min="1"
                inputmode="numeric"
                class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none transition-colors tabular-nums"
              />
            </div>

            <hr class="border-[#E5DDD1] dark:border-[#3B3034] my-4" />

            <h3
              class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase tracking-wider"
            >
              Gift Details
            </h3>

            <div class="space-y-4">
              <div>
                <span
                  id="guest-currency-label"
                  class="block text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] mb-1.5"
                >
                  Currency
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="guest-currency-label"
                  class="flex flex-wrap gap-2"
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
                    class="px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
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

              <div>
                <label
                  for="guest-gift-amount"
                  class="block text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] mb-1.5"
                >
                  Amount
                </label>
                <input
                  id="guest-gift-amount"
                  v-model.number="formData.giftAmount"
                  type="number"
                  min="0"
                  step="1"
                  inputmode="numeric"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none tabular-nums"
                />
              </div>

              <div>
                <span
                  id="guest-payment-method-label"
                  class="block text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] mb-1.5"
                >
                  Payment Method
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="guest-payment-method-label"
                  class="flex flex-wrap gap-2"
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
                    {{ method }}
                  </button>
                </div>
              </div>
            </div>

            <div
              class="fixed bottom-0 left-0 right-0 p-4 bg-white dark:bg-[#211B1D] border-t border-[#E5DDD1] dark:border-[#3B3034] lg:relative lg:p-0 lg:border-0 lg:bg-transparent lg:pt-3 flex gap-3 z-10"
            >
              <button
                type="submit"
                class="flex-1 min-h-[44px] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors cursor-pointer bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40]"
              >
                {{ isEditing ? "Update Guest" : "Save Guest" }}
              </button>
              <button
                v-if="isEditing"
                @click="cancelEdit"
                type="button"
                class="min-h-[44px] px-5 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] text-sm font-semibold rounded-lg hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
              >
                Cancel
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
        aria-label="Import Preview"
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
                Import Preview
              </h2>
              <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1">
                Review the parsed rows before adding them to your guest list.
              </p>
            </div>
            <button
              type="button"
              @click="cancelImport"
              aria-label="Close import preview"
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
                New Guests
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
                Total Pax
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
                  <th class="px-6 py-3">Guest Name</th>
                  <th class="px-4 py-3">Tag</th>
                  <th class="px-6 py-3 text-right">Party Size (Pax)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E5DDD1] dark:divide-[#3B3034]">
                <tr v-for="(guest, index) in importPreviewData" :key="index">
                  <td
                    class="px-6 py-3 font-medium text-[#261E1B] dark:text-[#F5EFE6]"
                  >
                    {{ guest.name }}
                  </td>
                  <td class="px-4 py-3">
                    <span
                      class="inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold border"
                      :class="getTagBadgeClass(guest.tag)"
                    >
                      {{ guest.tag }}
                    </span>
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
              Cancel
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
                isImporting ? "Importing..." : "Confirm & Import"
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
      aria-label="Add new guest"
      class="lg:hidden fixed bottom-20 right-4 w-14 h-14 bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white rounded-full shadow-lg flex items-center justify-center hover:bg-[#652231] active:scale-95 transition-all z-40 cursor-pointer"
    >
      <Plus class="w-6 h-6" :stroke-width="2" />
    </button>

    <ConfirmModal
      :isOpen="isDeleteModalOpen"
      title="Delete Guest"
      message="Are you sure you want to remove this guest? Their gift amount will be deducted from your totals."
      @confirm="executeDelete"
      @cancel="cancelDelete"
    />
  </div>
</template>
