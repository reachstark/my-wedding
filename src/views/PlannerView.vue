<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useWeddingStore } from "@/stores/weddingStore";
import { useI18n } from "@/composables/useI18n";
import ConfirmModal from "@/components/ConfirmModal.vue";
import AnimatedProgressBar from "@/components/AnimatedProgressBar.vue";
import { uploadInvoiceAttachment } from "@/utils/invoiceUpload";
import {
  Wallet,
  CheckCircle2,
  Clock,
  Download,
  Search,
  X,
  Plus,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  Upload,
  FileText,
  Paperclip,
  ExternalLink,
  AlertCircle,
  Loader2,
} from "lucide-vue-next";

const store = useWeddingStore();
const { t } = useI18n();

// --- UI State ---
const searchQuery = ref("");
const statusFilter = ref("All");
const sortColumn = ref("category");
const sortDirection = ref("asc");
const isMobileFormOpen = ref(false);

// --- Form & Upload State ---
const isEditing = ref(false);
const editingId = ref(null);
const isUploadingInvoice = ref(false);
const uploadError = ref("");

const defaultExpenseForm = {
  category: "Venue",
  description: "",
  cost: 0,
  paid: false,
  invoiceUrl: "",
  invoiceName: "",
  invoiceType: "",
};

const categoryKeys = [
  "Venue",
  "Catering",
  "Attire",
  "Drinks",
  "Photography",
  "Decor",
  "Music",
  "Other",
];

const categories = computed(() =>
  categoryKeys.map((key) => ({
    value: key,
    label: t(`budget.categories.${key}`),
  })),
);

const categoryLabel = (val) => {
  if (!val) return "";
  return categoryKeys.includes(val) ? t(`budget.categories.${val}`) : val;
};

const formData = ref({ ...defaultExpenseForm });

// --- Modal State ---
const isDeleteModalOpen = ref(false);
const expenseToDelete = ref(null);
const previewInvoiceExpense = ref(null);

// --- Keyboard Listener ---
const handleKeydown = (e) => {
  if (e.key === "Escape") {
    if (previewInvoiceExpense.value) previewInvoiceExpense.value = null;
    else if (isDeleteModalOpen.value) cancelDelete();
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

// --- Invoice Upload Handlers ---
const handleInvoiceSelect = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  isUploadingInvoice.value = true;
  uploadError.value = "";
  try {
    const result = await uploadInvoiceAttachment(file);
    formData.value.invoiceUrl = result.url;
    formData.value.invoiceName = result.name;
    formData.value.invoiceType = result.type;
  } catch (err) {
    uploadError.value =
      err?.message || "Could not attach invoice. Please try again.";
  } finally {
    isUploadingInvoice.value = false;
    event.target.value = "";
  }
};

const clearAttachedInvoice = () => {
  formData.value.invoiceUrl = "";
  formData.value.invoiceName = "";
  formData.value.invoiceType = "";
  uploadError.value = "";
};

const openInvoicePreview = (expense) => {
  if (!expense?.invoiceUrl) return;
  previewInvoiceExpense.value = expense;
};

// --- Computed Summaries ---
const totalPaid = computed(() => {
  return store.expenses
    .filter((expense) => expense.paid)
    .reduce((sum, expense) => sum + (expense.cost || 0), 0);
});

const totalPending = computed(() => {
  return store.expenses
    .filter((expense) => !expense.paid)
    .reduce((sum, expense) => sum + (expense.cost || 0), 0);
});

const settledPercentage = computed(() => {
  if (!store.totalExpenses) return 0;
  return Math.round((totalPaid.value / store.totalExpenses) * 100);
});

// --- Computed Table Data ---
const filteredExpenses = computed(() => {
  const filtered = store.expenses.filter((expense) => {
    const q = searchQuery.value.toLowerCase();
    const matchesSearch =
      (expense.description || "").toLowerCase().includes(q) ||
      (expense.category || "").toLowerCase().includes(q) ||
      (expense.invoiceName || "").toLowerCase().includes(q);

    let matchesStatus = true;
    if (statusFilter.value === "Paid") matchesStatus = expense.paid === true;
    else if (statusFilter.value === "Pending")
      matchesStatus = expense.paid === false;

    return matchesSearch && matchesStatus;
  });

  return filtered.sort((a, b) => {
    const modifier = sortDirection.value === "asc" ? 1 : -1;
    if (sortColumn.value === "category") {
      return (a.category || "").localeCompare(b.category || "") * modifier;
    }
    if (sortColumn.value === "cost") {
      return ((a.cost || 0) - (b.cost || 0)) * modifier;
    }
    return 0;
  });
});

const hasActiveFilters = computed(
  () => searchQuery.value.trim().length > 0 || statusFilter.value !== "All",
);

const clearFilters = () => {
  searchQuery.value = "";
  statusFilter.value = "All";
};

const handleSort = (column) => {
  if (sortColumn.value === column) {
    sortDirection.value = sortDirection.value === "asc" ? "desc" : "asc";
  } else {
    sortColumn.value = column;
    sortDirection.value = "asc";
  }
};

// --- Actions ---
const togglePaid = async (expense) => {
  await store.updateExpense(expense.id, { paid: !expense.paid });
};

const handleEdit = (expense) => {
  isEditing.value = true;
  editingId.value = expense.id;
  uploadError.value = "";
  formData.value = {
    ...defaultExpenseForm,
    ...expense,
  };
  if (window.innerWidth < 1024) {
    openMobileForm();
  }
};

const cancelEdit = () => {
  isEditing.value = false;
  editingId.value = null;
  uploadError.value = "";
  formData.value = { ...defaultExpenseForm };
  isMobileFormOpen.value = false;
  document.body.style.overflow = "";
};

const submitForm = async () => {
  if (!formData.value.description.trim() || isUploadingInvoice.value) return;

  const payload = {
    category: formData.value.category || "Venue",
    description: formData.value.description.trim(),
    cost: Math.max(0, Number(formData.value.cost) || 0),
    paid: Boolean(formData.value.paid),
    invoiceUrl: formData.value.invoiceUrl || "",
    invoiceName: formData.value.invoiceName || "",
    invoiceType: formData.value.invoiceType || "",
  };

  if (isEditing.value) {
    await store.updateExpense(editingId.value, payload);
  } else {
    await store.addExpense(payload);
  }
  cancelEdit();
};

// --- CSV Export Handler ---
const exportCSV = () => {
  const headers = ["Category", "Description", "Cost ($)", "Status", "Invoice"];

  const rows = filteredExpenses.value.map((expense) => {
    const escapedDesc = `"${(expense.description || "").replace(/"/g, '""')}"`;
    const status = expense.paid ? "Paid" : "Pending";
    const invoiceInfo = expense.invoiceUrl
      ? expense.invoiceType === "pdf"
        ? `"PDF: ${(expense.invoiceName || "invoice.pdf").replace(/"/g, '""')}"`
        : `"${expense.invoiceUrl}"`
      : "None";

    return [
      expense.category,
      escapedDesc,
      expense.cost || 0,
      status,
      invoiceInfo,
    ].join(",");
  });

  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", "wedding_budget.csv");
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// --- Delete Handlers ---
const triggerDelete = (id) => {
  expenseToDelete.value = id;
  isDeleteModalOpen.value = true;
};

const executeDelete = async () => {
  if (expenseToDelete.value) {
    await store.removeExpense(expenseToDelete.value);
    if (editingId.value === expenseToDelete.value) {
      cancelEdit();
    }
  }
  isDeleteModalOpen.value = false;
  expenseToDelete.value = null;
};

const cancelDelete = () => {
  isDeleteModalOpen.value = false;
  expenseToDelete.value = null;
};
</script>

<template>
  <div
    class="min-h-[calc(100dvh-64px)] lg:h-[calc(100dvh-64px)] flex flex-col max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:overflow-hidden relative"
  >
    <header
      class="mb-5 shrink-0 flex flex-col lg:flex-row lg:items-end justify-between gap-4"
    >
      <div class="flex-1">
        <h1
          class="font-serif text-3xl sm:text-4xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tracking-tight"
        >
          {{ t("budget.title") }}
        </h1>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1">
          {{ t("budget.subtitle") }}
        </p>

        <div class="mt-4 flex flex-wrap items-center gap-2.5">
          <div
            class="px-3 py-1.5 bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 border border-[#E5DDD1] dark:border-[#3B3034] tabular-nums"
          >
            <Wallet
              class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
              :stroke-width="1.75"
            />
            <span>{{
              t("budget.totalBadge", {
                amount: store.totalExpenses.toLocaleString(),
              })
            }}</span>
          </div>

          <div
            class="px-3 py-1.5 bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 border border-[#CFE3D7] dark:border-[#2C4E3E] tabular-nums"
          >
            <CheckCircle2 class="w-4 h-4" :stroke-width="1.75" />
            <span>{{
              t("budget.paidBadge", { amount: totalPaid.toLocaleString() })
            }}</span>
          </div>

          <div
            class="px-3 py-1.5 bg-[#FBF3E4] dark:bg-[#332716] text-[#8F5B14] dark:text-[#E4B363] rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 border border-[#EBD6B2] dark:border-[#523E21] tabular-nums"
          >
            <Clock class="w-4 h-4" :stroke-width="1.75" />
            <span>{{
              t("budget.pendingBadge", {
                amount: totalPending.toLocaleString(),
              })
            }}</span>
          </div>

          <div
            class="flex items-center gap-2.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034]"
          >
            <span
              class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4]"
            >
              {{ t("budget.settled") }}
            </span>
            <div class="w-20">
              <AnimatedProgressBar
                :percentage="settledPercentage"
                tone="gold"
                size="xs"
                :ariaLabel="t('budget.settled')"
              />
            </div>
            <span
              class="text-xs font-bold text-[#9A7336] dark:text-[#D4AF6A] tabular-nums"
            >
              {{ settledPercentage }}%
            </span>
          </div>
        </div>
      </div>

      <div class="flex items-center shrink-0">
        <button
          type="button"
          @click="exportCSV"
          class="inline-flex items-center gap-2 min-h-[44px] bg-white dark:bg-[#211B1D] px-4 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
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
          class="p-4 border-b border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213]/60 flex flex-col sm:flex-row sm:items-center gap-3 shrink-0"
        >
          <div class="relative flex-1">
            <Search
              class="w-4 h-4 text-[#5C504A] dark:text-[#B8ABA4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              :stroke-width="1.75"
            />
            <input
              v-model="searchQuery"
              type="text"
              :aria-label="t('budget.searchPlaceholder')"
              :placeholder="t('budget.searchPlaceholder')"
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
            aria-label="Filter expenses by payment status"
            class="flex items-center gap-1 bg-[#F3EDE4] dark:bg-[#2B2326] p-1 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034]"
          >
            <button
              v-for="opt in [
                { value: 'All', label: t('common.all') },
                { value: 'Paid', label: t('budget.paid') },
                { value: 'Pending', label: t('budget.pending') },
              ]"
              :key="opt.value"
              type="button"
              @click="statusFilter = opt.value"
              class="flex-1 sm:flex-none min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              :class="
                statusFilter === opt.value
                  ? 'bg-white dark:bg-[#211B1D] text-[#7C2D3E] dark:text-[#E07A8E] shadow-xs'
                  : 'text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
              "
            >
              {{ opt.label }}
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
                    class="px-5 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] select-none"
                    @click="handleSort('category')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>{{ t("budget.colCategory") }}</span>
                      <ChevronUp
                        v-if="
                          sortColumn === 'category' && sortDirection === 'asc'
                        "
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                      <ChevronDown
                        v-else-if="
                          sortColumn === 'category' && sortDirection === 'desc'
                        "
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                    </button>
                  </th>
                  <th class="px-4 py-3.5">{{ t("budget.colDescription") }}</th>
                  <th
                    class="px-4 py-3.5 cursor-pointer hover:text-[#261E1B] dark:hover:text-[#F5EFE6] select-none"
                    @click="handleSort('cost')"
                  >
                    <button
                      type="button"
                      class="inline-flex items-center gap-1.5 uppercase tracking-wider font-semibold cursor-pointer"
                    >
                      <span>{{ t("budget.colCost") }}</span>
                      <ChevronUp
                        v-if="sortColumn === 'cost' && sortDirection === 'asc'"
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                      <ChevronDown
                        v-else-if="
                          sortColumn === 'cost' && sortDirection === 'desc'
                        "
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="2"
                      />
                    </button>
                  </th>
                  <th class="px-4 py-3.5">{{ t("budget.colInvoice") }}</th>
                  <th class="px-4 py-3.5">{{ t("common.status") }}</th>
                  <th class="px-5 py-3.5 text-right">
                    {{ t("common.actions") }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#E5DDD1] dark:divide-[#3B3034]">
                <tr
                  v-for="expense in filteredExpenses"
                  :key="expense.id"
                  class="hover:bg-[#FAF7F2] dark:hover:bg-[#2B2326]/60 transition-colors"
                  :class="{
                    'bg-[#F7ECEF] dark:bg-[#2B2326]': editingId === expense.id,
                  }"
                >
                  <td
                    class="px-5 py-3.5 font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
                  >
                    {{ categoryLabel(expense.category) }}
                  </td>
                  <td class="px-4 py-3.5 text-[#261E1B] dark:text-[#F5EFE6]">
                    {{ expense.description }}
                  </td>
                  <td
                    class="px-4 py-3.5 font-bold text-[#261E1B] dark:text-[#F5EFE6] tabular-nums"
                  >
                    ${{ (expense.cost || 0).toLocaleString() }}
                  </td>
                  <td class="px-4 py-2.5">
                    <button
                      v-if="expense.invoiceUrl"
                      type="button"
                      @click.stop="openInvoicePreview(expense)"
                      :aria-label="`View invoice for ${expense.description}`"
                      class="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold bg-[#F3EDE4] dark:bg-[#2B2326] text-[#7C2D3E] dark:text-[#E07A8E] border border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E] transition-colors cursor-pointer"
                    >
                      <FileText
                        v-if="expense.invoiceType === 'pdf'"
                        class="w-3.5 h-3.5"
                        :stroke-width="1.75"
                      />
                      <Paperclip
                        v-else
                        class="w-3.5 h-3.5"
                        :stroke-width="1.75"
                      />
                      <span>{{ t("budget.view") }}</span>
                    </button>
                    <span
                      v-else
                      class="text-xs text-[#5C504A]/60 dark:text-[#B8ABA4]/60"
                    >
                      -
                    </span>
                  </td>
                  <td class="px-4 py-2.5">
                    <button
                      type="button"
                      @click.stop="togglePaid(expense)"
                      :aria-label="
                        expense.paid
                          ? `Mark ${expense.description} as pending`
                          : `Mark ${expense.description} as paid`
                      "
                      class="min-h-[36px] px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors cursor-pointer"
                      :class="
                        expense.paid
                          ? 'text-[#2E6B4E] dark:text-[#78C7A0] bg-[#EDF5F0] dark:bg-[#1E3329] border-[#CFE3D7] dark:border-[#2C4E3E] hover:opacity-85'
                          : 'text-[#8F5B14] dark:text-[#E4B363] bg-[#FBF3E4] dark:bg-[#332716] border-[#EBD6B2] dark:border-[#523E21] hover:opacity-85'
                      "
                    >
                      {{ expense.paid ? t("budget.paid") : t("budget.pending") }}
                    </button>
                  </td>
                  <td class="px-5 py-2 text-right">
                    <div class="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        @click="handleEdit(expense)"
                        :aria-label="`Edit ${expense.description}`"
                        class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
                      >
                        <Pencil class="w-4 h-4" :stroke-width="1.75" />
                      </button>
                      <button
                        type="button"
                        @click="triggerDelete(expense.id)"
                        :aria-label="`Delete ${expense.description}`"
                        class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] transition-colors cursor-pointer"
                      >
                        <Trash2 class="w-4 h-4" :stroke-width="1.75" />
                      </button>
                    </div>
                  </td>
                </tr>

                <tr v-if="filteredExpenses.length === 0">
                  <td colspan="6" class="px-6 py-12 text-center">
                    <template v-if="hasActiveFilters">
                      <p
                        class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                      >
                        {{ t("budget.noMatchDesktop") }}
                      </p>
                      <button
                        type="button"
                        @click="clearFilters"
                        class="mt-3 min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#EAE1D3] cursor-pointer"
                      >
                        {{ t("common.clearFilters") }}
                      </button>
                    </template>
                    <template v-else>
                      <p
                        class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                      >
                        {{ t("budget.emptyDesktopTitle") }}
                      </p>
                      <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
                        {{ t("budget.emptyDesktopSub") }}
                      </p>
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="md:hidden p-4 space-y-3">
            <div class="flex items-center justify-between pb-1">
              <span
                class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4]"
              >
                {{
                  filteredExpenses.length === 1
                    ? t("budget.itemSingle")
                    : t("budget.itemPlural", { count: filteredExpenses.length })
                }}
              </span>
              <button
                type="button"
                @click="handleSort('cost')"
                class="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] cursor-pointer"
              >
                <span>{{ t("budget.sortByCost") }}</span>
                <ChevronUp
                  v-if="sortColumn === 'cost' && sortDirection === 'asc'"
                  class="w-3.5 h-3.5 text-[#7C2D3E] dark:text-[#E07A8E]"
                  :stroke-width="2"
                />
                <ChevronDown
                  v-else-if="sortColumn === 'cost' && sortDirection === 'desc'"
                  class="w-3.5 h-3.5 text-[#7C2D3E] dark:text-[#E07A8E]"
                  :stroke-width="2"
                />
              </button>
            </div>

            <div
              v-if="filteredExpenses.length === 0"
              class="py-10 text-center px-4"
            >
              <template v-if="hasActiveFilters">
                <p
                  class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-1"
                >
                  {{ t("budget.noMatchMobile") }}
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
                  {{ t("budget.emptyMobileTitle") }}
                </p>
                <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4]">
                  {{ t("budget.emptyMobileSub") }}
                </p>
              </template>
            </div>

            <div
              v-else
              v-for="expense in filteredExpenses"
              :key="'mobile-' + expense.id"
              class="bg-[#FAF7F2] dark:bg-[#161213] rounded-xl border border-[#E5DDD1] dark:border-[#3B3034] p-4 flex flex-col gap-3"
            >
              <div class="flex justify-between items-start gap-3">
                <div class="min-w-0">
                  <span
                    class="text-[11px] font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mb-1 block"
                  >
                    {{ categoryLabel(expense.category) }}
                  </span>
                  <h3
                    class="font-semibold text-[#261E1B] dark:text-[#F5EFE6] leading-snug"
                  >
                    {{ expense.description }}
                  </h3>
                  <button
                    v-if="expense.invoiceUrl"
                    type="button"
                    @click.stop="openInvoicePreview(expense)"
                    class="mt-2 inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold bg-white dark:bg-[#211B1D] text-[#7C2D3E] dark:text-[#E07A8E] border border-[#E5DDD1] dark:border-[#3B3034] cursor-pointer"
                  >
                    <Paperclip class="w-3.5 h-3.5" :stroke-width="1.75" />
                    <span>{{ t("budget.viewInvoice") }}</span>
                  </button>
                </div>
                <p
                  class="font-serif text-xl font-semibold text-[#7C2D3E] dark:text-[#E07A8E] tabular-nums shrink-0"
                >
                  ${{ (expense.cost || 0).toLocaleString() }}
                </p>
              </div>

              <div
                class="flex items-center justify-between pt-2.5 border-t border-[#E5DDD1] dark:border-[#3B3034]"
              >
                <button
                  type="button"
                  @click.stop="togglePaid(expense)"
                  :aria-label="
                    expense.paid
                      ? `Mark ${expense.description} as pending`
                      : `Mark ${expense.description} as paid`
                  "
                  class="min-h-[44px] px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors cursor-pointer"
                  :class="
                    expense.paid
                      ? 'text-[#2E6B4E] dark:text-[#78C7A0] bg-[#EDF5F0] dark:bg-[#1E3329] border-[#CFE3D7] dark:border-[#2C4E3E]'
                      : 'text-[#8F5B14] dark:text-[#E4B363] bg-[#FBF3E4] dark:bg-[#332716] border-[#EBD6B2] dark:border-[#523E21]'
                  "
                >
                  {{
                    expense.paid
                      ? t("budget.paidTapToChange")
                      : t("budget.pendingTapToPay")
                  }}
                </button>

                <div class="flex items-center gap-1">
                  <button
                    type="button"
                    @click="handleEdit(expense)"
                    :aria-label="`Edit ${expense.description}`"
                    class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-white dark:hover:bg-[#2B2326] cursor-pointer"
                  >
                    <Pencil class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                  <button
                    type="button"
                    @click="triggerDelete(expense.id)"
                    :aria-label="`Delete ${expense.description}`"
                    class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] cursor-pointer"
                  >
                    <Trash2 class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                </div>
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
              {{ isEditing ? t("budget.editTitle") : t("budget.addTitle") }}
            </h2>
            <button
              type="button"
              @click="closeMobileForm"
              aria-label="Close expense form"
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
                <span
                  id="expense-category-label"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-2"
                >
                  {{ t("budget.colCategory") }}
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="expense-category-label"
                  class="flex flex-wrap gap-1.5"
                >
                  <button
                    v-for="cat in categories"
                    :key="cat.value"
                    type="button"
                    :aria-pressed="formData.category === cat.value"
                    @click="formData.category = cat.value"
                    class="px-3 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg border transition-colors cursor-pointer"
                    :class="
                      formData.category === cat.value
                        ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white border-[#7C2D3E] dark:border-[#9A3B4F]'
                        : 'bg-[#FAF7F2] dark:bg-[#161213] text-[#5C504A] dark:text-[#B8ABA4] border-[#E5DDD1] dark:border-[#3B3034] hover:border-[#7C2D3E]/50 hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
                    "
                  >
                    {{ cat.label }}
                  </button>
                </div>
              </div>

              <div>
                <label
                  for="expense-description"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("budget.descriptionLabel") }}
                </label>
                <input
                  id="expense-description"
                  v-model="formData.description"
                  type="text"
                  required
                  :placeholder="t('budget.descriptionPlaceholder')"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none"
                />
              </div>

              <div>
                <label
                  for="expense-cost"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("budget.estimatedCostLabel") }}
                </label>
                <input
                  id="expense-cost"
                  v-model.number="formData.cost"
                  type="number"
                  min="0"
                  step="1"
                  inputmode="numeric"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none tabular-nums"
                />
              </div>

              <div>
                <span
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("budget.invoiceLabel") }}
                </span>

                <div
                  v-if="formData.invoiceUrl"
                  class="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034] flex items-center justify-between gap-3 mb-2"
                >
                  <div class="flex items-center gap-3 min-w-0">
                    <div
                      class="w-11 h-11 rounded-lg bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] flex items-center justify-center overflow-hidden shrink-0"
                    >
                      <FileText
                        v-if="formData.invoiceType === 'pdf'"
                        class="w-5 h-5 text-[#7C2D3E] dark:text-[#E07A8E]"
                        :stroke-width="1.75"
                      />
                      <img
                        v-else
                        :src="formData.invoiceUrl"
                        alt="Invoice preview"
                        class="w-full h-full object-cover"
                      />
                    </div>
                    <div class="min-w-0">
                      <p
                        class="text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] truncate"
                      >
                        {{
                          formData.invoiceName ||
                          (formData.invoiceType === "pdf"
                            ? t("budget.attachedPdf")
                            : t("budget.attachedPhoto"))
                        }}
                      </p>
                      <button
                        type="button"
                        @click="
                          openInvoicePreview({
                            description:
                              formData.description || t('budget.colInvoice'),
                            category: formData.category,
                            cost: formData.cost,
                            invoiceUrl: formData.invoiceUrl,
                            invoiceName: formData.invoiceName,
                            invoiceType: formData.invoiceType,
                          })
                        "
                        class="text-[11px] font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:underline cursor-pointer"
                      >
                        {{ t("budget.previewAttachment") }}
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    @click="clearAttachedInvoice"
                    aria-label="Remove attached invoice"
                    class="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] cursor-pointer shrink-0"
                  >
                    <Trash2 class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                </div>

                <div class="flex flex-wrap items-center gap-3">
                  <label
                    for="expense-invoice-input"
                    class="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] transition-colors cursor-pointer"
                  >
                    <Loader2
                      v-if="isUploadingInvoice"
                      class="w-4 h-4 animate-spin"
                      :stroke-width="1.75"
                    />
                    <Upload v-else class="w-4 h-4" :stroke-width="1.75" />
                    <span>{{
                      isUploadingInvoice
                        ? t("budget.uploadingInvoice")
                        : formData.invoiceUrl
                          ? t("budget.replaceInvoice")
                          : t("budget.uploadInvoice")
                    }}</span>
                  </label>
                  <input
                    id="expense-invoice-input"
                    type="file"
                    accept="image/*,application/pdf"
                    @change="handleInvoiceSelect"
                    class="sr-only"
                  />
                  <span class="text-[11px] text-[#5C504A] dark:text-[#B8ABA4]">
                    {{ t("budget.fileLimitHint") }}
                  </span>
                </div>

                <div
                  v-if="uploadError"
                  role="alert"
                  class="mt-2.5 flex items-start gap-2 text-xs font-medium text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] p-2.5 rounded-lg border border-[#F2CFD6] dark:border-[#5C2932]"
                >
                  <AlertCircle
                    class="w-4 h-4 shrink-0 mt-0.5"
                    :stroke-width="1.75"
                  />
                  <span>{{ uploadError }}</span>
                </div>
              </div>

              <label
                for="expense-paid"
                class="flex items-center gap-3 min-h-[46px] bg-[#FAF7F2] dark:bg-[#161213] p-3 rounded-xl border border-[#E5DDD1] dark:border-[#3B3034] cursor-pointer"
              >
                <input
                  id="expense-paid"
                  v-model="formData.paid"
                  type="checkbox"
                  class="w-5 h-5 accent-[#7C2D3E] rounded cursor-pointer"
                />
                <span
                  class="text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] select-none"
                >
                  {{ t("budget.markAsPaid") }}
                </span>
              </label>
            </div>

            <div
              class="shrink-0 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#FAF7F2]/70 dark:bg-[#161213]/50 border-t border-[#E5DDD1] dark:border-[#3B3034] flex gap-2.5"
            >
              <button
                type="submit"
                :disabled="isUploadingInvoice"
                class="flex-1 min-h-[44px] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors cursor-pointer bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {{
                  isEditing
                    ? t("budget.updateExpense")
                    : t("budget.saveExpense")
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
      :aria-label="t('budget.addTitle')"
      class="lg:hidden fixed bottom-20 right-4 w-14 h-14 bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white rounded-full shadow-lg flex items-center justify-center hover:bg-[#652231] active:scale-95 transition-all z-40 cursor-pointer"
    >
      <Plus class="w-6 h-6" :stroke-width="2" />
    </button>

    <Transition name="fade">
      <div
        v-if="previewInvoiceExpense"
        role="dialog"
        aria-modal="true"
        :aria-label="`Invoice for ${previewInvoiceExpense.description}`"
        @click.self="previewInvoiceExpense = null"
        class="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6 bg-[#261E1B]/60 dark:bg-black/80 backdrop-blur-sm"
      >
        <div
          class="bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          <div
            class="px-5 sm:px-6 py-4 border-b border-[#E5DDD1] dark:border-[#3B3034] flex items-center justify-between gap-4 shrink-0"
          >
            <div class="min-w-0">
              <p
                class="text-xs font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4]"
              >
                {{ categoryLabel(previewInvoiceExpense.category) }}
                {{ t("budget.invoiceModalSuffix") }}
              </p>
              <h2
                class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] truncate"
              >
                {{ previewInvoiceExpense.description }}
              </h2>
            </div>

            <div class="flex items-center gap-2 shrink-0">
              <a
                :href="previewInvoiceExpense.invoiceUrl"
                :download="previewInvoiceExpense.invoiceName || 'invoice'"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] transition-colors"
              >
                <ExternalLink class="w-3.5 h-3.5" :stroke-width="1.75" />
                <span>{{
                  previewInvoiceExpense.invoiceType === "pdf"
                    ? t("budget.downloadPdf")
                    : t("budget.openFullSize")
                }}</span>
              </a>

              <button
                type="button"
                @click="previewInvoiceExpense = null"
                :aria-label="t('common.close')"
                class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full text-[#5C504A] dark:text-[#B8ABA4] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
              >
                <X class="w-5 h-5" :stroke-width="1.75" />
              </button>
            </div>
          </div>

          <div
            class="flex-1 overflow-auto p-4 sm:p-6 bg-[#FAF7F2] dark:bg-[#161213] flex items-center justify-center"
          >
            <iframe
              v-if="previewInvoiceExpense.invoiceType === 'pdf'"
              :src="previewInvoiceExpense.invoiceUrl"
              title="PDF Invoice Preview"
              class="w-full h-[65vh] rounded-xl border border-[#E5DDD1] dark:border-[#3B3034] bg-white"
            ></iframe>
            <img
              v-else
              :src="previewInvoiceExpense.invoiceUrl"
              :alt="`Invoice for ${previewInvoiceExpense.description}`"
              class="max-w-full max-h-[68vh] object-contain rounded-xl border border-[#E5DDD1] dark:border-[#3B3034] bg-white"
            />
          </div>
        </div>
      </div>
    </Transition>

    <ConfirmModal
      :isOpen="isDeleteModalOpen"
      :title="t('budget.deleteTitle')"
      :message="t('budget.deleteMessage')"
      @confirm="executeDelete"
      @cancel="cancelDelete"
    />
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
