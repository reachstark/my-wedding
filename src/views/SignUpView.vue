<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { RouterLink } from "vue-router";
import { db } from "@/firebase";
import {
  collection,
  addDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import {
  DISCLAIMER_DOC_ID,
  DISCLAIMER_STORAGE_KEY,
} from "@/stores/weddingStore";
import { useTheme } from "@/composables/useTheme";
import { useI18n } from "@/composables/useI18n";
import LanguageToggle from "@/components/LanguageToggle.vue";
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  Clock,
  Receipt,
  HelpCircle,
  AlertCircle,
  Check,
  X,
  Maximize2,
  Sun,
  Moon,
  Loader2,
} from "lucide-vue-next";

const { isDark, toggleTheme } = useTheme();
const { t, formatDate } = useI18n();

const currentStep = ref(1);
const isSubmitting = ref(false);
const submitError = ref("");
const isImageEnlarged = ref(false);
const showIdHelp = ref(false);
const disclaimerAccepted = ref(false);

// --- Live Disclaimer State (Firestore + LocalStorage fallback) ---
const customDisclaimerText = ref("");
const disclaimerUpdatedAt = ref(null);
let unsubDisclaimer = null;

const loadLocalDisclaimerFallback = () => {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(DISCLAIMER_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.text === "string" && parsed.text.trim()) {
      customDisclaimerText.value = parsed.text.trim();
    }
    if (parsed?.updatedAtMs) {
      disclaimerUpdatedAt.value = parsed.updatedAtMs;
    }
  } catch {
    // Ignore invalid cache
  }
};

const applyRemoteDisclaimer = (data) => {
  if (!data) return;
  const txt =
    typeof data.disclaimerText === "string" ? data.disclaimerText.trim() : "";
  const ts =
    typeof data.updatedAt?.toMillis === "function"
      ? data.updatedAt.toMillis()
      : typeof data.updatedAt?.seconds === "number"
        ? data.updatedAt.seconds * 1000
        : typeof data.updatedAtMs === "number"
          ? data.updatedAtMs
          : null;

  customDisclaimerText.value = txt;
  disclaimerUpdatedAt.value = data.updatedAt || ts;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        DISCLAIMER_STORAGE_KEY,
        JSON.stringify({ text: txt, updatedAtMs: ts }),
      );
    } catch {
      // Ignore storage quota
    }
  }
};

const activeDisclaimerText = computed(() => {
  if (customDisclaimerText.value) return customDisclaimerText.value;
  return t("signup.defaultDisclaimer");
});

const formattedModifiedDate = computed(() =>
  formatDate(disclaimerUpdatedAt.value),
);

const handleKeydown = (e) => {
  if (e.key === "Escape") {
    if (isImageEnlarged.value) {
      isImageEnlarged.value = false;
    } else if (showIdHelp.value) {
      showIdHelp.value = false;
    }
  }
};

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  loadLocalDisclaimerFallback();

  unsubDisclaimer = onSnapshot(
    doc(db, "registrations", DISCLAIMER_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        applyRemoteDisclaimer(snap.data());
      }
    },
    async () => {
      try {
        const altSnap = await getDoc(doc(db, "settings", "registration"));
        if (altSnap.exists()) {
          applyRemoteDisclaimer(altSnap.data());
        }
      } catch {
        // Fallback to cached or default localized disclaimer
      }
    },
  );
});

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  if (unsubDisclaimer) {
    unsubDisclaimer();
    unsubDisclaimer = null;
  }
});

// --- Step 1 State & Validation ---
const formUser = ref({
  fullName: "",
  email: "",
  contact: "",
});

const isValidName = computed(() => {
  return formUser.value.fullName.trim().length >= 2;
});

const isValidEmail = computed(() => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(formUser.value.email.trim());
});

const isValidContact = computed(() => {
  const phoneRegex = /^\+?[0-9\s\-]{8,20}$/;
  return phoneRegex.test(formUser.value.contact.trim());
});

const isStep1Valid = computed(() => {
  return (
    isValidName.value &&
    isValidEmail.value &&
    isValidContact.value &&
    disclaimerAccepted.value
  );
});

// --- Step 2 State & Validation ---
const transactionId = ref("");

const isStep2Valid = computed(() => {
  const numericRegex = /^\d{16,26}$/;
  return numericRegex.test(transactionId.value);
});

const goNext = () => {
  if (currentStep.value === 1 && isStep1Valid.value) {
    submitError.value = "";
    currentStep.value = 2;
  }
};

const goBack = () => {
  if (currentStep.value > 1) {
    submitError.value = "";
    showIdHelp.value = false;
    currentStep.value--;
  }
};

const submitRegistration = async () => {
  if (!isStep2Valid.value || !disclaimerAccepted.value) return;

  isSubmitting.value = true;
  submitError.value = "";
  try {
    await addDoc(collection(db, "registrations"), {
      fullName: formUser.value.fullName.trim(),
      email: formUser.value.email.trim().toLowerCase(),
      contact: formUser.value.contact.trim(),
      transactionId: transactionId.value.trim(),
      disclaimerAccepted: true,
      status: "pending",
      createdAt: serverTimestamp(),
    });

    currentStep.value = 3;
  } catch (error) {
    console.error("Error submitting registration:", error);
    submitError.value = t("signup.submitError");
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <div
    class="min-h-screen flex flex-col bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] transition-colors duration-200 px-4 py-6 sm:p-8"
  >
    <div
      class="w-full max-w-lg mx-auto flex items-center justify-between mb-6 gap-3"
    >
      <RouterLink
        to="/login"
        class="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-3 rounded-lg text-sm font-semibold text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] transition-colors"
      >
        <ArrowLeft class="w-4 h-4 shrink-0" :stroke-width="1.75" />
        <span>{{ t("signup.backToSignIn") }}</span>
      </RouterLink>

      <div class="flex items-center gap-2">
        <LanguageToggle />
        <button
          type="button"
          @click="toggleTheme"
          :aria-label="
            isDark ? t('common.switchToLight') : t('common.switchToDark')
          "
          class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors cursor-pointer"
        >
          <Sun v-if="isDark" class="w-5 h-5" :stroke-width="1.75" />
          <Moon v-else class="w-5 h-5" :stroke-width="1.75" />
        </button>
      </div>
    </div>

    <div
      class="w-full max-w-lg mx-auto my-auto bg-white dark:bg-[#211B1D] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] overflow-hidden flex flex-col"
    >
      <div
        v-if="currentStep < 3"
        class="px-6 sm:px-8 pt-7 pb-5 border-b border-[#E5DDD1] dark:border-[#3B3034]"
      >
        <h1
          class="font-serif text-2xl sm:text-3xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-6"
        >
          {{ t("signup.title") }}
        </h1>

        <div class="relative flex items-center justify-between px-4">
          <div
            role="progressbar"
            :aria-label="t('signup.title')"
            :aria-valuemin="1"
            :aria-valuemax="2"
            :aria-valuenow="currentStep"
            class="absolute left-9 right-9 top-[14px] h-1 rounded-full overflow-hidden bg-[#F3EDE4] dark:bg-[#2B2326] z-0"
          >
            <div
              class="progress-idle-wave pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#7C2D3E]/30 dark:via-[#E07A8E]/30 to-transparent"
            ></div>
            <div
              v-if="currentStep === 1"
              class="progress-idle-beacon pointer-events-none absolute inset-y-0 left-0 w-5 rounded-full bg-[#7C2D3E] dark:bg-[#9A3B4F]"
            ></div>
            <div
              v-else
              class="relative h-full w-full rounded-full overflow-hidden bg-[#7C2D3E] dark:bg-[#9A3B4F] transition-all duration-500"
            >
              <div
                class="progress-complete-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              ></div>
            </div>
          </div>

          <div
            class="relative z-10 flex flex-col items-center bg-white dark:bg-[#211B1D] px-2"
          >
            <div
              class="w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm transition-colors"
              :class="[
                currentStep >= 1
                  ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white'
                  : 'bg-[#F3EDE4] dark:bg-[#2B2326] text-[#5C504A] dark:text-[#B8ABA4]',
                currentStep === 1 ? 'progress-step-active' : '',
              ]"
            >
              1
            </div>
            <span
              class="text-xs font-semibold mt-2 text-[#261E1B] dark:text-[#F5EFE6]"
            >
              {{ t("signup.stepDetails") }}
            </span>
          </div>

          <div
            class="relative z-10 flex flex-col items-center bg-white dark:bg-[#211B1D] px-2"
          >
            <div
              class="w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm transition-colors"
              :class="[
                currentStep >= 2
                  ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white'
                  : 'bg-[#F3EDE4] dark:bg-[#2B2326] text-[#5C504A] dark:text-[#B8ABA4]',
                currentStep === 2 ? 'progress-step-active' : '',
              ]"
            >
              2
            </div>
            <span
              class="text-xs font-semibold mt-2"
              :class="
                currentStep >= 2
                  ? 'text-[#261E1B] dark:text-[#F5EFE6]'
                  : 'text-[#5C504A] dark:text-[#B8ABA4]'
              "
            >
              {{ t("signup.stepPayment") }}
            </span>
          </div>
        </div>
      </div>

      <transition name="step-fade" mode="out-in">
        <div v-if="currentStep === 1" class="p-6 sm:p-8 space-y-5">
          <div
            class="bg-[#F3EDE4] dark:bg-[#2B2326] p-4 rounded-xl border border-[#E5DDD1] dark:border-[#3B3034] flex gap-3 items-start"
          >
            <ShieldCheck
              class="w-5 h-5 text-[#7C2D3E] dark:text-[#E07A8E] shrink-0 mt-0.5"
              :stroke-width="1.75"
            />
            <p
              class="text-xs text-[#5C504A] dark:text-[#B8ABA4] leading-relaxed"
            >
              <strong class="text-[#261E1B] dark:text-[#F5EFE6]">{{
                t("signup.whyDetailsTitle")
              }}</strong>
              {{ " " + t("signup.whyDetailsBody") }}
            </p>
          </div>

          <div>
            <label
              for="signup-name"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              {{ t("signup.fullName") }}
            </label>
            <input
              id="signup-name"
              v-model="formUser.fullName"
              type="text"
              required
              class="w-full min-h-[44px] px-4 py-2.5 border bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:outline-none transition-colors"
              :class="
                formUser.fullName && !isValidName
                  ? 'border-[#9E2A3B] dark:border-[#F08A98]'
                  : 'border-[#E5DDD1] dark:border-[#3B3034] focus:border-[#7C2D3E] dark:focus:border-[#E07A8E]'
              "
              :placeholder="t('signup.fullNamePlaceholder')"
            />
            <p
              v-if="formUser.fullName && !isValidName"
              class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
            >
              {{ t("signup.nameError") }}
            </p>
          </div>

          <div>
            <label
              for="signup-email"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              {{ t("signup.email") }}
            </label>
            <input
              id="signup-email"
              v-model="formUser.email"
              type="email"
              required
              class="w-full min-h-[44px] px-4 py-2.5 border bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:outline-none transition-colors"
              :class="
                formUser.email && !isValidEmail
                  ? 'border-[#9E2A3B] dark:border-[#F08A98]'
                  : 'border-[#E5DDD1] dark:border-[#3B3034] focus:border-[#7C2D3E] dark:focus:border-[#E07A8E]'
              "
              :placeholder="t('signup.emailPlaceholder')"
            />
            <p
              v-if="formUser.email && !isValidEmail"
              class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
            >
              {{ t("signup.emailError") }}
            </p>
          </div>

          <div>
            <label
              for="signup-contact"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              {{ t("signup.contact") }}
            </label>
            <input
              id="signup-contact"
              v-model="formUser.contact"
              type="tel"
              required
              class="w-full min-h-[44px] px-4 py-2.5 border bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:outline-none transition-colors"
              :class="
                formUser.contact && !isValidContact
                  ? 'border-[#9E2A3B] dark:border-[#F08A98]'
                  : 'border-[#E5DDD1] dark:border-[#3B3034] focus:border-[#7C2D3E] dark:focus:border-[#E07A8E]'
              "
              :placeholder="t('signup.contactPlaceholder')"
            />
            <p
              v-if="formUser.contact && !isValidContact"
              class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
            >
              {{ t("signup.contactError") }}
            </p>
          </div>

          <section
            aria-labelledby="signup-disclaimer-heading"
            class="rounded-xl border border-[#EBD6B2] dark:border-[#523E21] bg-[#FAF7F2] dark:bg-[#161213] p-4 space-y-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <FileText
                  class="w-4 h-4 text-[#9A7336] dark:text-[#D4AF6A] shrink-0"
                  :stroke-width="1.75"
                />
                <h2
                  id="signup-disclaimer-heading"
                  class="text-xs font-bold uppercase tracking-wider text-[#261E1B] dark:text-[#F5EFE6]"
                >
                  {{ t("signup.disclaimerTitle") }}
                </h2>
              </div>

              <span
                v-if="formattedModifiedDate"
                class="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C504A] dark:text-[#B8ABA4]"
              >
                <Clock class="w-3 h-3 shrink-0" :stroke-width="1.75" />
                <span>{{
                  t("signup.lastModified", { date: formattedModifiedDate })
                }}</span>
              </span>
            </div>

            <div
              class="max-h-36 overflow-y-auto rounded-lg bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] p-3 text-xs text-[#5C504A] dark:text-[#B8ABA4] whitespace-pre-line leading-relaxed"
            >
              {{ activeDisclaimerText }}
            </div>

            <label
              for="signup-disclaimer-agree"
              class="flex items-start gap-2.5 pt-0.5 cursor-pointer select-none"
            >
              <input
                id="signup-disclaimer-agree"
                v-model="disclaimerAccepted"
                type="checkbox"
                class="mt-0.5 w-4 h-4 accent-[#7C2D3E] rounded cursor-pointer shrink-0"
              />
              <span
                class="text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] leading-snug"
              >
                {{ t("signup.disclaimerAgree") }}
              </span>
            </label>
          </section>
        </div>

        <div
          v-else-if="currentStep === 2"
          class="p-6 sm:p-8 flex flex-col items-center"
        >
          <p
            class="text-[#5C504A] dark:text-[#B8ABA4] text-sm text-center mb-5"
          >
            {{ t("signup.scanKhqr") }}
          </p>

          <button
            type="button"
            @click="isImageEnlarged = true"
            @contextmenu.prevent
            aria-label="Enlarge KHQR payment code"
            class="group relative w-60 h-60 sm:w-72 sm:h-72 bg-[#FAF7F2] dark:bg-[#161213] rounded-2xl border border-[#E5DDD1] dark:border-[#3B3034] p-3 mb-6 flex items-center justify-center select-none cursor-zoom-in hover:border-[#7C2D3E] dark:hover:border-[#E07A8E] transition-colors"
          >
            <img
              src="/khqr.png"
              alt="KHQR Payment Code"
              draggable="false"
              class="w-full h-full object-contain rounded-xl pointer-events-none select-none"
            />
            <span
              class="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/95 dark:bg-[#211B1D]/95 border border-[#E5DDD1] dark:border-[#3B3034] text-[11px] font-medium text-[#261E1B] dark:text-[#F5EFE6]"
            >
              <Maximize2 class="w-3 h-3" :stroke-width="1.75" />
              <span>{{ t("signup.enlarge") }}</span>
            </span>
          </button>

          <div class="w-full space-y-3">
            <div class="flex items-center justify-between gap-2">
              <label
                for="signup-trax-id"
                class="text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
              >
                {{ t("signup.transactionId") }}
              </label>
              <button
                type="button"
                @click="showIdHelp = !showIdHelp"
                :aria-expanded="showIdHelp"
                class="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#7C2D3E] dark:text-[#E07A8E] hover:bg-[#F7ECEF] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
              >
                <HelpCircle class="w-3.5 h-3.5" :stroke-width="1.75" />
                <span>{{
                  showIdHelp ? t("signup.hideGuide") : t("signup.whereToFind")
                }}</span>
              </button>
            </div>

            <div
              v-if="showIdHelp"
              class="bg-[#F3EDE4] dark:bg-[#2B2326] border border-[#E5DDD1] dark:border-[#3B3034] rounded-xl p-4 text-xs"
            >
              <div
                class="font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5 flex items-center gap-2"
              >
                <Receipt
                  class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                  :stroke-width="1.75"
                />
                <span>{{ t("signup.findingTitle") }}</span>
              </div>
              <p class="text-[#5C504A] dark:text-[#B8ABA4] leading-relaxed">
                {{ t("signup.findingBody") }}
              </p>
              <ul
                class="mt-2 space-y-1 font-semibold text-[#261E1B] dark:text-[#F5EFE6] bg-white dark:bg-[#211B1D] p-2.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034]"
              >
                <li>Transaction ID</li>
                <li>Reference No.</li>
                <li>Trax ID</li>
              </ul>
            </div>

            <input
              id="signup-trax-id"
              v-model="transactionId"
              type="text"
              inputmode="numeric"
              required
              maxlength="26"
              @input="transactionId = transactionId.replace(/\D/g, '')"
              class="w-full min-h-[44px] px-4 py-2.5 border bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:outline-none transition-colors text-center font-mono tracking-wider tabular-nums"
              :class="
                transactionId && !isStep2Valid
                  ? 'border-[#9E2A3B] dark:border-[#F08A98]'
                  : 'border-[#E5DDD1] dark:border-[#3B3034] focus:border-[#7C2D3E] dark:focus:border-[#E07A8E]'
              "
              :placeholder="t('signup.traxPlaceholder')"
            />
            <p
              class="text-xs text-center font-medium"
              :class="
                transactionId && !isStep2Valid
                  ? 'text-[#9E2A3B] dark:text-[#F08A98]'
                  : 'text-[#5C504A] dark:text-[#B8ABA4]'
              "
            >
              {{ t("signup.traxCounter", { count: transactionId.length }) }}
            </p>

            <div
              v-if="submitError"
              role="alert"
              class="flex items-start gap-2.5 text-sm font-medium text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] p-3.5 rounded-lg border border-[#F2CFD6] dark:border-[#5C2932]"
            >
              <AlertCircle
                class="w-4 h-4 shrink-0 mt-0.5"
                :stroke-width="1.75"
              />
              <span>{{ submitError }}</span>
            </div>
          </div>
        </div>

        <div
          v-else
          class="p-8 sm:p-12 flex flex-col items-center justify-center text-center"
        >
          <div
            class="w-16 h-16 bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] border border-[#CFE3D7] dark:border-[#2C4E3E] rounded-full flex items-center justify-center mb-6"
          >
            <Check class="w-8 h-8" :stroke-width="2" />
          </div>
          <h2
            class="font-serif text-2xl sm:text-3xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-3"
          >
            {{ t("signup.receivedTitle") }}
          </h2>
          <p
            class="text-sm text-[#5C504A] dark:text-[#B8ABA4] leading-relaxed max-w-sm"
          >
            {{ t("signup.receivedBody") }}
          </p>
          <RouterLink
            to="/login"
            class="mt-8 inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white font-semibold rounded-lg transition-colors text-sm"
          >
            {{ t("signup.returnSignIn") }}
          </RouterLink>
        </div>
      </transition>

      <div v-if="currentStep < 3" class="px-6 sm:px-8 pb-7 pt-2 flex gap-3">
        <button
          v-if="currentStep === 2"
          type="button"
          @click="goBack"
          :disabled="isSubmitting"
          class="min-h-[44px] px-5 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] font-semibold text-sm rounded-lg hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors disabled:opacity-50 cursor-pointer"
        >
          {{ t("common.back") }}
        </button>

        <button
          v-if="currentStep === 1"
          type="button"
          @click="goNext"
          :disabled="!isStep1Valid"
          class="flex-1 min-h-[44px] bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {{ t("signup.continueToPayment") }}
        </button>

        <button
          v-if="currentStep === 2"
          type="button"
          @click="submitRegistration"
          :disabled="!isStep2Valid || isSubmitting"
          class="flex-1 min-h-[44px] flex items-center justify-center gap-2 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          <Loader2
            v-if="isSubmitting"
            class="w-4 h-4 animate-spin"
            :stroke-width="2"
          />
          <span>{{
            isSubmitting
              ? t("signup.submitting")
              : t("signup.submitRegistration")
          }}</span>
        </button>
      </div>
    </div>

    <Transition name="step-fade">
      <div
        v-if="isImageEnlarged"
        role="dialog"
        aria-modal="true"
        aria-label="Enlarged KHQR payment code"
        class="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6 cursor-zoom-out"
        @click="isImageEnlarged = false"
        @contextmenu.prevent
      >
        <div class="absolute inset-0 bg-[#161213]/90 backdrop-blur-sm"></div>

        <div
          class="relative w-full max-w-xl max-h-[90vh] flex flex-col items-center"
          @click.stop
        >
          <button
            type="button"
            @click="isImageEnlarged = false"
            aria-label="Close enlarged QR code"
            class="self-end mb-3 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-white bg-white/15 hover:bg-white/25 rounded-full transition-colors cursor-pointer"
          >
            <X class="w-5 h-5" :stroke-width="1.75" />
          </button>

          <img
            src="/khqr.png"
            alt="Enlarged KHQR Payment Code"
            class="w-auto h-auto max-w-full max-h-[80vh] object-contain rounded-2xl pointer-events-none select-none shadow-2xl border border-white/15"
            draggable="false"
          />
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.step-fade-enter-active,
.step-fade-leave-active {
  transition: opacity 0.18s ease;
}
.step-fade-enter-from,
.step-fade-leave-to {
  opacity: 0;
}
</style>
