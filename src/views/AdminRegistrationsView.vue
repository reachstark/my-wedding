<script setup>
import { ref, computed, watch } from "vue";
import { useWeddingStore } from "@/stores/weddingStore";
import { useI18n } from "@/composables/useI18n";
import { db } from "@/firebase";
import { doc, updateDoc } from "firebase/firestore";
import {
  Mail,
  Phone,
  Search,
  Users,
  X,
  Copy,
  Check,
  AlertCircle,
  FileText,
  Clock,
  Pencil,
  RotateCcw,
  Loader2,
  ShieldCheck,
} from "lucide-vue-next";

const weddingStore = useWeddingStore();
const { t, formatDate } = useI18n();

const searchQuery = ref("");
const statusFilter = ref("all");
const actionError = ref("");
const copiedId = ref(null);
const updatingId = ref(null);

// --- Disclaimer Editor State ---
const isEditingDisclaimer = ref(false);
const isSavingDisclaimer = ref(false);
const disclaimerSavedFeedback = ref(false);
const disclaimerDraft = ref("");

const currentActiveDisclaimer = computed(() => {
  const saved = weddingStore.registrationDisclaimer?.text || "";
  return saved.trim() ? saved : t("signup.defaultDisclaimer");
});

const formattedDisclaimerDate = computed(() =>
  formatDate(
    weddingStore.registrationDisclaimer?.updatedAt ||
      weddingStore.registrationDisclaimer?.updatedAtMs,
  ),
);

watch(
  () => weddingStore.registrationDisclaimer?.text,
  (val) => {
    if (!isEditingDisclaimer.value) {
      disclaimerDraft.value =
        val && val.trim() ? val : t("signup.defaultDisclaimer");
    }
  },
  { immediate: true },
);

const toggleDisclaimerEditor = () => {
  if (!isEditingDisclaimer.value) {
    disclaimerDraft.value = currentActiveDisclaimer.value;
    isEditingDisclaimer.value = true;
  } else {
    isEditingDisclaimer.value = false;
  }
};

const fillDefaultDisclaimer = () => {
  disclaimerDraft.value = t("signup.defaultDisclaimer");
};

const handleSaveDisclaimer = async () => {
  const trimmed = disclaimerDraft.value.trim();
  if (!trimmed || isSavingDisclaimer.value) return;

  isSavingDisclaimer.value = true;
  actionError.value = "";
  try {
    await weddingStore.saveRegistrationDisclaimer(trimmed);
    isEditingDisclaimer.value = false;
    disclaimerSavedFeedback.value = true;
    setTimeout(() => {
      disclaimerSavedFeedback.value = false;
    }, 3000);
  } catch (error) {
    console.error("Error saving disclaimer:", error);
    actionError.value = t("admin.disclaimerSaveError");
  } finally {
    isSavingDisclaimer.value = false;
  }
};

// --- Registrations Filtering ---
const statusCounts = computed(() => {
  const list = weddingStore.pendingRegistrations;
  return {
    all: list.length,
    pending: list.filter((r) => r.status === "pending").length,
    approved: list.filter((r) => r.status === "approved").length,
    rejected: list.filter((r) => r.status === "rejected").length,
  };
});

const statusLabel = (status) => {
  if (status === "pending") return t("admin.pending");
  if (status === "approved") return t("admin.approved");
  if (status === "rejected") return t("admin.rejected");
  return status;
};

const filteredRegistrations = computed(() => {
  let list = weddingStore.pendingRegistrations;

  if (statusFilter.value !== "all") {
    list = list.filter((reg) => reg.status === statusFilter.value);
  }

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase();
    list = list.filter(
      (reg) =>
        (reg.fullName || "").toLowerCase().includes(q) ||
        (reg.email || "").toLowerCase().includes(q),
    );
  }
  return list;
});

const hasActiveFilters = computed(
  () => searchQuery.value.trim().length > 0 || statusFilter.value !== "all",
);

const clearFilters = () => {
  searchQuery.value = "";
  statusFilter.value = "all";
};

const handleStatusUpdate = async (id, newStatus) => {
  actionError.value = "";
  updatingId.value = id;
  try {
    const registrationRef = doc(db, "registrations", id);
    await updateDoc(registrationRef, { status: newStatus });
  } catch (error) {
    console.error("Error updating status:", error);
    actionError.value = t("admin.statusUpdateError");
  } finally {
    updatingId.value = null;
  }
};

const copyTransactionId = async (reg) => {
  if (!reg.transactionId || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(reg.transactionId);
    copiedId.value = reg.id;
    setTimeout(() => {
      if (copiedId.value === reg.id) copiedId.value = null;
    }, 2000);
  } catch {
    // Clipboard unavailable
  }
};
</script>

<template>
  <div
    class="min-h-[calc(100dvh-64px)] max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10"
  >
    <header class="mb-6">
      <div
        class="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6"
      >
        <div class="flex items-center gap-3.5">
          <div
            class="w-12 h-12 rounded-xl bg-[#F7ECEF] dark:bg-[#2B2326] border border-[#E5DDD1] dark:border-[#3B3034] flex items-center justify-center shrink-0"
          >
            <Users
              class="w-6 h-6 text-[#7C2D3E] dark:text-[#E07A8E]"
              :stroke-width="1.75"
            />
          </div>
          <div>
            <h1
              class="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-[#261E1B] dark:text-[#F5EFE6]"
            >
              {{ t("admin.title") }}
            </h1>
            <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-0.5">
              {{ t("admin.subtitle") }}
            </p>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row gap-3">
          <div class="relative w-full sm:w-64">
            <Search
              class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5C504A] dark:text-[#B8ABA4] pointer-events-none"
              :stroke-width="1.75"
            />
            <input
              v-model="searchQuery"
              type="text"
              :aria-label="t('admin.searchPlaceholder')"
              :placeholder="t('admin.searchPlaceholder')"
              class="w-full min-h-[44px] pl-10 pr-10 py-2 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none text-sm text-[#261E1B] dark:text-[#F5EFE6]"
            />
            <button
              v-if="searchQuery"
              type="button"
              @click="searchQuery = ''"
              :aria-label="t('common.clearSearch')"
              class="absolute right-1 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] cursor-pointer"
            >
              <X class="w-4 h-4" :stroke-width="1.75" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Filter registrations by status"
            class="flex flex-wrap items-center gap-1 bg-[#F3EDE4] dark:bg-[#2B2326] p-1 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034]"
          >
            <button
              v-for="tab in [
                { value: 'all', label: t('common.all'), count: statusCounts.all },
                {
                  value: 'pending',
                  label: t('admin.pending'),
                  count: statusCounts.pending,
                },
                {
                  value: 'approved',
                  label: t('admin.approved'),
                  count: statusCounts.approved,
                },
                {
                  value: 'rejected',
                  label: t('admin.rejected'),
                  count: statusCounts.rejected,
                },
              ]"
              :key="tab.value"
              type="button"
              @click="statusFilter = tab.value"
              class="min-h-[36px] px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
              :class="
                statusFilter === tab.value
                  ? 'bg-white dark:bg-[#211B1D] text-[#7C2D3E] dark:text-[#E07A8E] shadow-xs'
                  : 'text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6]'
              "
            >
              <span>{{ tab.label }}</span>
              <span class="tabular-nums opacity-75">({{ tab.count }})</span>
            </button>
          </div>
        </div>
      </div>
    </header>

    <section
      aria-labelledby="admin-disclaimer-heading"
      class="mb-8 bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-5 sm:p-6"
    >
      <div
        class="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2.5">
            <FileText
              class="w-4 h-4 text-[#9A7336] dark:text-[#D4AF6A] shrink-0"
              :stroke-width="1.75"
            />
            <h2
              id="admin-disclaimer-heading"
              class="font-serif text-lg sm:text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
            >
              {{ t("admin.disclaimerCardTitle") }}
            </h2>

            <span
              v-if="disclaimerSavedFeedback"
              class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] border border-[#CFE3D7] dark:border-[#2C4E3E]"
            >
              <Check class="w-3.5 h-3.5" :stroke-width="2" />
              <span>{{ t("admin.savedDisclaimer") }}</span>
            </span>
          </div>

          <p class="text-xs sm:text-sm text-[#5C504A] dark:text-[#B8ABA4]">
            {{ t("admin.disclaimerCardSubtitle") }}
          </p>

          <div
            class="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A7336] dark:text-[#D4AF6A] pt-0.5"
          >
            <Clock class="w-3.5 h-3.5 shrink-0" :stroke-width="1.75" />
            <span>{{
              formattedDisclaimerDate
                ? t("admin.modifiedOn", { date: formattedDisclaimerDate })
                : t("admin.notModifiedYet")
            }}</span>
          </div>
        </div>

        <button
          type="button"
          @click="toggleDisclaimerEditor"
          :aria-expanded="isEditingDisclaimer"
          class="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] transition-colors cursor-pointer self-start sm:self-center shrink-0"
        >
          <Pencil
            v-if="!isEditingDisclaimer"
            class="w-3.5 h-3.5 text-[#7C2D3E] dark:text-[#E07A8E]"
            :stroke-width="1.75"
          />
          <X v-else class="w-3.5 h-3.5" :stroke-width="1.75" />
          <span>{{
            isEditingDisclaimer
              ? t("admin.hideEditor")
              : t("admin.editDisclaimer")
          }}</span>
        </button>
      </div>

      <div
        v-if="!isEditingDisclaimer"
        class="mt-4 p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034] text-xs sm:text-sm text-[#5C504A] dark:text-[#B8ABA4] whitespace-pre-line leading-relaxed"
      >
        {{ currentActiveDisclaimer }}
      </div>

      <form
        v-else
        @submit.prevent="handleSaveDisclaimer"
        class="mt-4 pt-4 border-t border-[#E5DDD1] dark:border-[#3B3034] space-y-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <label
            for="admin-disclaimer-textarea"
            class="text-xs font-semibold uppercase tracking-wider text-[#261E1B] dark:text-[#F5EFE6]"
          >
            {{ t("admin.disclaimerInputLabel") }}
          </label>
          <button
            type="button"
            @click="fillDefaultDisclaimer"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:underline cursor-pointer"
          >
            <RotateCcw class="w-3.5 h-3.5" :stroke-width="1.75" />
            <span>{{ t("admin.resetDefault") }}</span>
          </button>
        </div>

        <textarea
          id="admin-disclaimer-textarea"
          v-model="disclaimerDraft"
          rows="4"
          required
          :placeholder="t('admin.disclaimerPlaceholder')"
          class="w-full px-4 py-3 text-sm border border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-xl focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none leading-relaxed"
        ></textarea>

        <div class="flex justify-end gap-2.5">
          <button
            type="button"
            @click="isEditingDisclaimer = false"
            class="min-h-[40px] px-4 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
          >
            {{ t("common.cancel") }}
          </button>
          <button
            type="submit"
            :disabled="!disclaimerDraft.trim() || isSavingDisclaimer"
            class="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Loader2
              v-if="isSavingDisclaimer"
              class="w-3.5 h-3.5 animate-spin"
              :stroke-width="2"
            />
            <span>{{
              isSavingDisclaimer
                ? t("admin.savingDisclaimer")
                : t("admin.saveDisclaimer")
            }}</span>
          </button>
        </div>
      </form>
    </section>

    <div
      v-if="actionError"
      role="alert"
      class="mb-6 flex items-center justify-between gap-3 text-sm font-medium text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] px-4 py-3 rounded-xl border border-[#F2CFD6] dark:border-[#5C2932]"
    >
      <div class="flex items-center gap-2.5">
        <AlertCircle class="w-4 h-4 shrink-0" :stroke-width="1.75" />
        <span>{{ actionError }}</span>
      </div>
      <button
        type="button"
        @click="actionError = ''"
        aria-label="Dismiss error"
        class="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
      >
        <X class="w-4 h-4" :stroke-width="1.75" />
      </button>
    </div>

    <div
      v-if="filteredRegistrations.length === 0"
      class="bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-12 text-center"
    >
      <template v-if="hasActiveFilters">
        <p
          class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
        >
          {{ t("admin.noMatchTitle") }}
        </p>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mb-4">
          {{ t("admin.noMatchBody") }}
        </p>
        <button
          type="button"
          @click="clearFilters"
          class="min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] cursor-pointer"
        >
          {{ t("common.clearFilters") }}
        </button>
      </template>
      <template v-else>
        <p
          class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
        >
          {{ t("admin.emptyTitle") }}
        </p>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4]">
          {{ t("admin.emptyBody") }}
        </p>
      </template>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <article
        v-for="reg in filteredRegistrations"
        :key="reg.id"
        class="bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-6 flex flex-col justify-between gap-5"
      >
        <div>
          <div class="flex items-start justify-between gap-3">
            <h2
              class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] truncate"
            >
              {{ reg.fullName }}
            </h2>
            <span
              class="px-2.5 py-1 rounded-md text-xs font-semibold uppercase tracking-wider border shrink-0"
              :class="{
                'text-[#8F5B14] dark:text-[#E4B363] bg-[#FBF3E4] dark:bg-[#332716] border-[#EBD6B2] dark:border-[#523E21]':
                  reg.status === 'pending',
                'text-[#2E6B4E] dark:text-[#78C7A0] bg-[#EDF5F0] dark:bg-[#1E3329] border-[#CFE3D7] dark:border-[#2C4E3E]':
                  reg.status === 'approved',
                'text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] border-[#F2CFD6] dark:border-[#5C2932]':
                  reg.status === 'rejected',
              }"
            >
              {{ statusLabel(reg.status) }}
            </span>
          </div>

          <div
            class="space-y-2 mt-4 text-sm text-[#5C504A] dark:text-[#B8ABA4]"
          >
            <a
              :href="`mailto:${reg.email}`"
              class="flex items-center gap-2 hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] transition-colors truncate"
            >
              <Mail
                class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E] shrink-0"
                :stroke-width="1.75"
              />
              <span class="truncate">{{ reg.email }}</span>
            </a>
            <a
              :href="`tel:${reg.contact}`"
              class="flex items-center gap-2 hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] transition-colors"
            >
              <Phone
                class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E] shrink-0"
                :stroke-width="1.75"
              />
              <span>{{ reg.contact }}</span>
            </a>
            <div
              v-if="reg.disclaimerAccepted"
              class="inline-flex items-center gap-1.5 text-xs font-medium text-[#2E6B4E] dark:text-[#78C7A0] pt-0.5"
            >
              <ShieldCheck class="w-3.5 h-3.5 shrink-0" :stroke-width="1.75" />
              <span>{{ t("admin.disclaimerAcceptedBadge") }}</span>
            </div>
          </div>

          <div
            class="mt-5 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034] flex items-center justify-between gap-2"
          >
            <div class="min-w-0">
              <div
                class="text-[11px] font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mb-0.5"
              >
                {{ t("admin.transactionId") }}
              </div>
              <div
                class="text-sm font-mono text-[#261E1B] dark:text-[#F5EFE6] truncate tabular-nums"
              >
                {{ reg.transactionId }}
              </div>
            </div>
            <button
              type="button"
              @click="copyTransactionId(reg)"
              :aria-label="
                copiedId === reg.id ? t('admin.copiedTrax') : t('admin.copyTrax')
              "
              class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-white dark:hover:bg-[#211B1D] transition-colors cursor-pointer shrink-0"
            >
              <Check
                v-if="copiedId === reg.id"
                class="w-4 h-4 text-[#2E6B4E] dark:text-[#78C7A0]"
                :stroke-width="2"
              />
              <Copy v-else class="w-4 h-4" :stroke-width="1.75" />
            </button>
          </div>
        </div>

        <div class="flex gap-2.5">
          <button
            type="button"
            @click="handleStatusUpdate(reg.id, 'approved')"
            :disabled="reg.status !== 'pending' || updatingId === reg.id"
            class="flex-1 min-h-[44px] bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            {{ t("admin.approve") }}
          </button>
          <button
            type="button"
            @click="handleStatusUpdate(reg.id, 'rejected')"
            :disabled="reg.status !== 'pending' || updatingId === reg.id"
            class="flex-1 min-h-[44px] bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] text-sm font-semibold rounded-lg hover:bg-[#EAE1D3] dark:hover:bg-[#3B3034] transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            {{ t("admin.reject") }}
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
