<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { useWeddingStore } from "@/stores/weddingStore";
import { useI18n } from "@/composables/useI18n";
import { uploadImageToImgBB } from "@/utils/invoiceUpload";
import {
  Building2,
  MapPin,
  Check,
  Plus,
  Upload,
  Pencil,
  Trash2,
  X,
  ExternalLink,
  Search,
  CalendarPlus,
  AlertCircle,
  Loader2,
} from "lucide-vue-next";

const store = useWeddingStore();
const router = useRouter();
const { t } = useI18n();

// --- UI & Filter State ---
const searchQuery = ref("");
const sortBy = ref("default");
const uploadError = ref("");

// --- Form & Mobile State ---
const isEditing = ref(false);
const editingId = ref(null);
const isUploading = ref(false);
const isMobileFormOpen = ref(false);

const defaultVenueForm = {
  name: "",
  location: "",
  price: 0,
  notes: "",
  imageUrl: "",
};

const formData = ref({ ...defaultVenueForm });

// --- View Modal State ---
const isViewModalOpen = ref(false);
const selectedVenue = ref(null);
const isConfirmingDelete = ref(false);

const filteredVenues = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  let list = store.venues.filter((v) => {
    if (!q) return true;
    return (
      (v.name || "").toLowerCase().includes(q) ||
      (v.location || "").toLowerCase().includes(q)
    );
  });

  if (sortBy.value === "price-asc") {
    list = [...list].sort((a, b) => (a.price || 0) - (b.price || 0));
  } else if (sortBy.value === "price-desc") {
    list = [...list].sort((a, b) => (b.price || 0) - (a.price || 0));
  }

  return list;
});

// --- ImgBB Upload Handler ---
const handleFileUpload = async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  isUploading.value = true;
  uploadError.value = "";

  try {
    const result = await uploadImageToImgBB(file);
    formData.value.imageUrl = result.url;
  } catch (error) {
    console.error("Upload failed:", error);
    uploadError.value =
      error?.message ||
      "Image upload failed. Please check your connection and try again.";
  } finally {
    isUploading.value = false;
    event.target.value = "";
  }
};

// --- Keyboard Listener ---
const handleKeydown = (e) => {
  if (e.key === "Escape") {
    if (isConfirmingDelete.value) cancelDelete();
    else if (isViewModalOpen.value) closeViewModal();
    else if (isMobileFormOpen.value) closeMobileForm();
    else if (isEditing.value) cancelEdit();
  }
};

onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  document.body.style.overflow = "";
});

// --- Modal Handlers ---
const openViewModal = (venue) => {
  selectedVenue.value = venue;
  isConfirmingDelete.value = false;
  isViewModalOpen.value = true;
};

const closeViewModal = () => {
  isViewModalOpen.value = false;
  isConfirmingDelete.value = false;
  setTimeout(() => {
    selectedVenue.value = null;
  }, 180);
};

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

// --- Planner Check ---
const isVenueInPlanner = computed(
  () => (name) =>
    store.expenses.some(
      (exp) => exp.category === "Venue" && exp.description === name,
    ),
);

const addToPlanner = async (venue) => {
  if (isVenueInPlanner.value(venue.name)) return;
  await store.addExpense({
    category: "Venue",
    description: venue.name,
    cost: venue.price || 0,
    paid: false,
  });
  closeViewModal();
  router.push("/planner");
};

// --- Form Actions ---
const handleEdit = (venue) => {
  isEditing.value = true;
  editingId.value = venue.id;
  formData.value = { ...defaultVenueForm, ...venue };
  uploadError.value = "";
  closeViewModal();
  if (window.innerWidth < 1024) {
    openMobileForm();
  }
};

const cancelEdit = () => {
  isEditing.value = false;
  editingId.value = null;
  formData.value = { ...defaultVenueForm };
  uploadError.value = "";
  isMobileFormOpen.value = false;
  document.body.style.overflow = "";
};

const submitForm = async () => {
  if (!formData.value.name.trim() || isUploading.value) return;
  const payload = {
    name: formData.value.name.trim(),
    location: (formData.value.location || "").trim(),
    price: Math.max(0, Number(formData.value.price) || 0),
    notes: (formData.value.notes || "").trim(),
    imageUrl: formData.value.imageUrl || "",
  };
  if (isEditing.value) {
    await store.updateVenue(editingId.value, payload);
  } else {
    await store.addVenue(payload);
  }
  cancelEdit();
};

// --- Inline Delete Handlers ---
const triggerDelete = (venue) => {
  if (!isViewModalOpen.value) {
    openViewModal(venue);
  }
  isConfirmingDelete.value = true;
};

const executeDelete = async () => {
  if (selectedVenue.value) {
    await store.removeVenue(selectedVenue.value.id);
    if (editingId.value === selectedVenue.value.id) cancelEdit();
    closeViewModal();
  }
};

const cancelDelete = () => {
  isConfirmingDelete.value = false;
};
</script>

<template>
  <div
    class="min-h-[calc(100dvh-64px)] lg:h-[calc(100dvh-64px)] flex flex-col max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:overflow-hidden relative"
  >
    <header
      class="mb-5 shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
    >
      <div>
        <h1
          class="font-serif text-3xl sm:text-4xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tracking-tight"
        >
          {{ t("venues.title") }}
        </h1>
        <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4] mt-1">
          {{ t("venues.subtitle") }}
        </p>
      </div>

      <div
        v-if="store.venues.length > 0"
        class="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto"
      >
        <div class="relative sm:w-56">
          <Search
            class="w-4 h-4 text-[#5C504A] dark:text-[#B8ABA4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            :stroke-width="1.75"
          />
          <input
            v-model="searchQuery"
            type="text"
            :aria-label="t('venues.searchPlaceholder')"
            :placeholder="t('venues.searchPlaceholder')"
            class="w-full min-h-[44px] pl-9 pr-9 py-2 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] rounded-lg text-sm text-[#261E1B] dark:text-[#F5EFE6] placeholder-[#5C504A]/70 focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none"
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

        <select
          v-model="sortBy"
          aria-label="Sort venues"
          class="min-h-[44px] px-3.5 py-2 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] rounded-lg text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none cursor-pointer"
        >
          <option value="default">{{ t("venues.sortDefault") }}</option>
          <option value="price-asc">{{ t("venues.sortPriceAsc") }}</option>
          <option value="price-desc">{{ t("venues.sortPriceDesc") }}</option>
        </select>
      </div>
    </header>

    <div class="flex-1 flex lg:grid lg:grid-cols-3 gap-6 min-h-0 relative">
      <div class="flex-1 lg:col-span-2 overflow-y-auto pb-24 lg:pb-0 pr-0.5">
        <div
          v-if="store.venues.length === 0"
          class="bg-white dark:bg-[#211B1D] rounded-2xl p-10 text-center border border-[#E5DDD1] dark:border-[#3B3034]"
        >
          <div
            class="w-12 h-12 rounded-xl bg-[#F3EDE4] dark:bg-[#2B2326] text-[#7C2D3E] dark:text-[#E07A8E] flex items-center justify-center mx-auto mb-3"
          >
            <Building2 class="w-6 h-6" :stroke-width="1.75" />
          </div>
          <p
            class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1"
          >
            {{ t("venues.emptyTitle") }}
          </p>
          <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4]">
            {{ t("venues.emptyBody") }}
          </p>
        </div>

        <div
          v-else-if="filteredVenues.length === 0"
          class="bg-white dark:bg-[#211B1D] rounded-2xl p-10 text-center border border-[#E5DDD1] dark:border-[#3B3034]"
        >
          <p
            class="text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] mb-3"
          >
            {{ t("venues.noMatch", { query: searchQuery }) }}
          </p>
          <button
            type="button"
            @click="searchQuery = ''"
            class="min-h-[44px] px-4 py-2 rounded-lg bg-[#F3EDE4] dark:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] cursor-pointer"
          >
            {{ t("common.clearSearch") }}
          </button>
        </div>

        <div
          v-else
          class="grid grid-cols-1 sm:grid-cols-2 gap-5 pb-6"
        >
          <article
            v-for="venue in filteredVenues"
            :key="venue.id"
            tabindex="0"
            role="button"
            @click="openViewModal(venue)"
            @keydown.enter="openViewModal(venue)"
            @keydown.space.prevent="openViewModal(venue)"
            class="group bg-white dark:bg-[#211B1D] rounded-2xl border overflow-hidden hover:border-[#7C2D3E] dark:hover:border-[#E07A8E] transition-colors flex flex-col cursor-pointer text-left"
            :class="
              editingId === venue.id
                ? 'border-[#9A7336] dark:border-[#D4AF6A] ring-1 ring-inset ring-[#9A7336] dark:ring-[#D4AF6A]'
                : 'border-[#E5DDD1] dark:border-[#3B3034]'
            "
          >
            <div
              class="aspect-[16/10] w-full overflow-hidden bg-[#F3EDE4] dark:bg-[#2B2326] relative shrink-0"
            >
              <img
                v-if="venue.imageUrl"
                :src="venue.imageUrl"
                :alt="venue.name"
                class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div
                v-else
                class="w-full h-full flex items-center justify-center text-[#5C504A]/40 dark:text-[#B8ABA4]/40"
              >
                <Building2 class="w-10 h-10" :stroke-width="1.5" />
              </div>

              <span
                v-if="isVenueInPlanner(venue.name)"
                class="absolute top-3 left-3 inline-flex items-center gap-1 bg-[#2E6B4E] text-white text-[11px] font-semibold px-2.5 py-1 rounded-md shadow-sm"
              >
                <Check class="w-3 h-3" :stroke-width="2.5" />
                <span>{{ t("venues.inBudget") }}</span>
              </span>
            </div>

            <div class="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
              <div class="flex justify-between items-start gap-2">
                <h3
                  class="font-serif text-lg font-semibold text-[#261E1B] dark:text-[#F5EFE6] line-clamp-1"
                >
                  {{ venue.name }}
                </h3>
                <span
                  class="bg-[#F7ECEF] dark:bg-[#2B2326] text-[#7C2D3E] dark:text-[#E07A8E] text-xs font-bold px-2.5 py-1 rounded-md border border-[#E5DDD1] dark:border-[#3B3034] tabular-nums shrink-0"
                >
                  ${{ (venue.price || 0).toLocaleString() }}
                </span>
              </div>

              <div class="flex items-center justify-between gap-2">
                <p
                  class="text-xs text-[#5C504A] dark:text-[#B8ABA4] flex items-center gap-1.5 min-w-0"
                >
                  <MapPin class="w-3.5 h-3.5 shrink-0" :stroke-width="1.75" />
                  <span class="truncate">{{
                    venue.location || t("venues.noLocation")
                  }}</span>
                </p>

                <button
                  type="button"
                  @click.stop="triggerDelete(venue)"
                  :aria-label="`Delete ${venue.name}`"
                  class="min-w-[44px] min-h-[44px] -mr-2 -mb-2 inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 class="w-4 h-4" :stroke-width="1.75" />
                </button>
              </div>
            </div>
          </article>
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
              {{ isEditing ? t("venues.editTitle") : t("venues.addTitle") }}
            </h2>
            <button
              type="button"
              @click="closeMobileForm"
              aria-label="Close venue form"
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
                  for="venue-photo-input"
                  class="block text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase tracking-wider mb-2"
                >
                  {{ t("venues.venuePhoto") }}
                </label>
                <div class="flex items-center gap-4">
                  <div
                    class="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-dashed border-[#D5C9BA] dark:border-[#3B3034] flex items-center justify-center overflow-hidden shrink-0 text-[#5C504A] dark:text-[#B8ABA4]"
                  >
                    <img
                      v-if="formData.imageUrl"
                      :src="formData.imageUrl"
                      alt="Venue preview"
                      class="w-full h-full object-cover"
                    />
                    <Building2 v-else class="w-6 h-6" :stroke-width="1.5" />
                  </div>
                  <div class="flex-1 min-w-0">
                    <label
                      for="venue-photo-input"
                      class="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#161213] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] transition-colors cursor-pointer"
                    >
                      <Loader2
                        v-if="isUploading"
                        class="w-4 h-4 animate-spin"
                        :stroke-width="1.75"
                      />
                      <Upload v-else class="w-4 h-4" :stroke-width="1.75" />
                      <span>{{
                        isUploading
                          ? t("venues.uploadingPhoto")
                          : t("venues.uploadPhoto")
                      }}</span>
                    </label>
                    <input
                      id="venue-photo-input"
                      type="file"
                      @change="handleFileUpload"
                      accept="image/*"
                      class="sr-only"
                    />
                  </div>
                </div>

                <div
                  v-if="uploadError"
                  role="alert"
                  class="mt-2.5 flex items-start gap-2 text-xs font-medium text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] p-2.5 rounded-lg border border-[#F2CFD6] dark:border-[#5C2932]"
                >
                  <AlertCircle class="w-4 h-4 shrink-0" :stroke-width="1.75" />
                  <span>{{ uploadError }}</span>
                </div>
              </div>

              <div>
                <label
                  for="venue-name"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("venues.venueName") }}
                </label>
                <input
                  id="venue-name"
                  v-model="formData.name"
                  type="text"
                  required
                  :placeholder="t('venues.venueNamePlaceholder')"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none"
                />
              </div>

              <div>
                <label
                  for="venue-location"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("venues.locationAddress") }}
                </label>
                <input
                  id="venue-location"
                  v-model="formData.location"
                  type="text"
                  :placeholder="t('venues.locationPlaceholder')"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none"
                />
              </div>

              <div>
                <label
                  for="venue-price"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("venues.estimatedCostLabel") }}
                </label>
                <input
                  id="venue-price"
                  v-model.number="formData.price"
                  type="number"
                  min="0"
                  step="1"
                  inputmode="numeric"
                  class="w-full min-h-[44px] px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none tabular-nums"
                />
              </div>

              <div>
                <label
                  for="venue-notes"
                  class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("venues.notesDetails") }}
                </label>
                <textarea
                  id="venue-notes"
                  v-model="formData.notes"
                  rows="4"
                  :placeholder="t('venues.notesPlaceholder')"
                  class="w-full px-4 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none resize-none"
                ></textarea>
              </div>
            </div>

            <div
              class="shrink-0 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-[#FAF7F2]/70 dark:bg-[#161213]/50 border-t border-[#E5DDD1] dark:border-[#3B3034] flex gap-2.5"
            >
              <button
                type="submit"
                :disabled="isUploading"
                class="flex-1 min-h-[44px] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40]"
              >
                {{
                  isEditing ? t("venues.updateVenue") : t("venues.saveVenue")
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
      :aria-label="t('venues.addTitle')"
      class="lg:hidden fixed bottom-20 right-4 w-14 h-14 bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white rounded-full shadow-lg flex items-center justify-center hover:bg-[#652231] active:scale-95 transition-all z-40 cursor-pointer"
    >
      <Plus class="w-6 h-6" :stroke-width="2" />
    </button>

    <div
      v-if="isViewModalOpen && selectedVenue"
      role="dialog"
      aria-modal="true"
      :aria-label="selectedVenue.name"
      @click.self="closeViewModal"
      class="fixed inset-0 z-70 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#261E1B]/50 dark:bg-black/75 backdrop-blur-sm"
    >
      <div
        class="bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] w-full sm:max-w-lg overflow-hidden rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[90vh] sm:max-h-[85vh] animate-slide-up sm:animate-none"
      >
        <div
          class="h-48 sm:h-60 bg-[#F3EDE4] dark:bg-[#2B2326] relative shrink-0"
        >
          <img
            v-if="selectedVenue.imageUrl"
            :src="selectedVenue.imageUrl"
            :alt="selectedVenue.name"
            class="w-full h-full object-cover"
          />
          <div
            v-else
            class="w-full h-full flex items-center justify-center text-[#5C504A]/40 dark:text-[#B8ABA4]/40"
          >
            <Building2 class="w-14 h-14" :stroke-width="1.5" />
          </div>

          <button
            type="button"
            @click="closeViewModal"
            :aria-label="t('common.close')"
            class="absolute top-3 right-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-[#161213]/60 hover:bg-[#161213]/80 text-white rounded-full transition-colors cursor-pointer"
          >
            <X class="w-5 h-5" :stroke-width="1.75" />
          </button>
        </div>

        <div class="p-6 overflow-y-auto flex-1">
          <div class="flex justify-between items-start gap-4 mb-5">
            <div class="min-w-0">
              <h2
                class="font-serif text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] leading-tight"
              >
                {{ selectedVenue.name }}
              </h2>
              <p
                class="mt-1.5 text-[#7C2D3E] dark:text-[#E07A8E] font-bold text-lg tabular-nums"
              >
                {{
                  t("venues.estimatedPrefix", {
                    price: (selectedVenue.price || 0).toLocaleString(),
                  })
                }}
              </p>
            </div>

            <div class="flex items-center shrink-0">
              <button
                v-if="!isConfirmingDelete"
                type="button"
                @click.stop="triggerDelete(selectedVenue)"
                :aria-label="t('common.delete')"
                class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#9E2A3B] dark:hover:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 class="w-5 h-5" :stroke-width="1.75" />
              </button>

              <div
                v-else
                class="flex items-center gap-1 bg-[#FBECEF] dark:bg-[#3A1C22] rounded-lg p-1 border border-[#F2CFD6] dark:border-[#5C2932]"
              >
                <button
                  type="button"
                  @click.stop="executeDelete"
                  :aria-label="t('common.confirm')"
                  class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#9E2A3B] dark:text-[#F08A98] hover:bg-black/5 dark:hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                >
                  <Check class="w-5 h-5" :stroke-width="2" />
                </button>
                <button
                  type="button"
                  @click.stop="cancelDelete"
                  :aria-label="t('common.cancel')"
                  class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:bg-black/5 dark:hover:bg-white/10 rounded-md transition-colors cursor-pointer"
                >
                  <X class="w-5 h-5" :stroke-width="2" />
                </button>
              </div>
            </div>
          </div>

          <div class="mb-5">
            <h3
              class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase tracking-wider mb-1.5"
            >
              {{ t("common.location") }}
            </h3>
            <a
              v-if="selectedVenue.location"
              :href="
                selectedVenue.location.startsWith('http')
                  ? selectedVenue.location
                  : 'https://www.google.com/maps/search/' +
                    encodeURIComponent(selectedVenue.location)
              "
              target="_blank"
              rel="noopener noreferrer"
              class="text-sm text-[#7C2D3E] dark:text-[#E07A8E] font-medium hover:underline inline-flex items-center gap-2 break-all"
            >
              <MapPin class="w-4 h-4 shrink-0" :stroke-width="1.75" />
              <span>{{ selectedVenue.location }}</span>
              <ExternalLink class="w-3.5 h-3.5 shrink-0" :stroke-width="1.75" />
            </a>
            <p
              v-else
              class="text-sm text-[#5C504A] dark:text-[#B8ABA4] italic"
            >
              {{ t("venues.noLocation") }}
            </p>
          </div>

          <div>
            <h3
              class="text-xs font-semibold text-[#5C504A] dark:text-[#B8ABA4] uppercase tracking-wider mb-1.5"
            >
              {{ t("common.notes") }}
            </h3>
            <div
              class="bg-[#FAF7F2] dark:bg-[#161213] p-4 rounded-xl border border-[#E5DDD1] dark:border-[#3B3034] text-sm text-[#261E1B] dark:text-[#F5EFE6] whitespace-pre-wrap leading-relaxed"
            >
              {{ selectedVenue.notes || t("venues.noNotes") }}
            </div>
          </div>
        </div>

        <div
          class="p-4 sm:p-5 bg-white dark:bg-[#211B1D] border-t border-[#E5DDD1] dark:border-[#3B3034] flex gap-3 shrink-0"
        >
          <button
            type="button"
            @click.stop="addToPlanner(selectedVenue)"
            :disabled="isVenueInPlanner(selectedVenue.name)"
            class="flex-1 min-h-[44px] justify-center px-4 py-2 border border-[#E5DDD1] dark:border-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] bg-[#FAF7F2] dark:bg-[#2B2326] hover:bg-[#F3EDE4] rounded-lg text-sm font-semibold transition-colors flex items-center gap-2 disabled:opacity-60 cursor-pointer disabled:cursor-default"
          >
            <Check
              v-if="isVenueInPlanner(selectedVenue.name)"
              class="w-4 h-4 text-[#2E6B4E] dark:text-[#78C7A0]"
              :stroke-width="2"
            />
            <CalendarPlus v-else class="w-4 h-4" :stroke-width="1.75" />
            <span>{{
              isVenueInPlanner(selectedVenue.name)
                ? t("venues.inBudget")
                : t("venues.addToBudget")
            }}</span>
          </button>

          <button
            type="button"
            @click.stop="handleEdit(selectedVenue)"
            class="min-h-[44px] px-6 py-2 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white rounded-lg text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <Pencil class="w-4 h-4" :stroke-width="1.75" />
            <span>{{ t("common.edit") }}</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@keyframes slideUp {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}
.animate-slide-up {
  animation: slideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
</style>
