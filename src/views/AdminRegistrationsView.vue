<script setup>
import { ref, computed } from "vue";
import { useWeddingStore } from "@/stores/weddingStore";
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
} from "lucide-vue-next";

const weddingStore = useWeddingStore();
const searchQuery = ref("");
const statusFilter = ref("all");
const actionError = ref("");
const copiedId = ref(null);
const updatingId = ref(null);

const statusCounts = computed(() => {
  const list = weddingStore.pendingRegistrations;
  return {
    all: list.length,
    pending: list.filter((r) => r.status === "pending").length,
    approved: list.filter((r) => r.status === "approved").length,
    rejected: list.filter((r) => r.status === "rejected").length,
  };
});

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
    actionError.value =
      "Could not update registration status. Please check your permissions and try again.";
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
    <header class="mb-8">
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
              Registrations
            </h1>
            <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-0.5">
              Review KHQR transaction IDs and approve couple accounts.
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
              aria-label="Search registrations"
              placeholder="Search name or email..."
              class="w-full min-h-[44px] pl-10 pr-10 py-2 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none text-sm text-[#261E1B] dark:text-[#F5EFE6]"
            />
            <button
              v-if="searchQuery"
              type="button"
              @click="searchQuery = ''"
              aria-label="Clear search"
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
                { value: 'all', label: 'All', count: statusCounts.all },
                { value: 'pending', label: 'Pending', count: statusCounts.pending },
                { value: 'approved', label: 'Approved', count: statusCounts.approved },
                { value: 'rejected', label: 'Rejected', count: statusCounts.rejected },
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
        <p class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1">
          No matching registrations
        </p>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mb-4">
          Try clearing your search or switching the status filter.
        </p>
        <button
          type="button"
          @click="clearFilters"
          class="min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] cursor-pointer"
        >
          Clear Filters
        </button>
      </template>
      <template v-else>
        <p class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1">
          No registrations yet
        </p>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4]">
          New signup requests will appear here for payment verification.
        </p>
      </template>
    </div>

    <div
      v-else
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
    >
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
              {{ reg.status }}
            </span>
          </div>

          <div class="space-y-2 mt-4 text-sm text-[#5C504A] dark:text-[#B8ABA4]">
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
          </div>

          <div
            class="mt-5 p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034] flex items-center justify-between gap-2"
          >
            <div class="min-w-0">
              <div
                class="text-[11px] font-semibold uppercase tracking-wider text-[#5C504A] dark:text-[#B8ABA4] mb-0.5"
              >
                Transaction ID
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
                copiedId === reg.id
                  ? 'Transaction ID copied'
                  : 'Copy transaction ID'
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
            Approve
          </button>
          <button
            type="button"
            @click="handleStatusUpdate(reg.id, 'rejected')"
            :disabled="reg.status !== 'pending' || updatingId === reg.id"
            class="flex-1 min-h-[44px] bg-[#F3EDE4] dark:bg-[#2B2326] text-[#261E1B] dark:text-[#F5EFE6] text-sm font-semibold rounded-lg hover:bg-[#EAE1D3] dark:hover:bg-[#3B3034] transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            Reject
          </button>
        </div>
      </article>
    </div>
  </div>
</template>
