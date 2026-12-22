<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { RouterLink } from "vue-router";
import { db } from "@/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { useTheme } from "@/composables/useTheme";
import {
  ArrowLeft,
  ShieldCheck,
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

const currentStep = ref(1);
const isSubmitting = ref(false);
const submitError = ref("");
const isImageEnlarged = ref(false);
const showIdHelp = ref(false);

const handleKeydown = (e) => {
  if (e.key === "Escape") {
    if (isImageEnlarged.value) {
      isImageEnlarged.value = false;
    } else if (showIdHelp.value) {
      showIdHelp.value = false;
    }
  }
};

onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => window.removeEventListener("keydown", handleKeydown));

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
  return isValidName.value && isValidEmail.value && isValidContact.value;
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
  if (!isStep2Valid.value) return;

  isSubmitting.value = true;
  submitError.value = "";
  try {
    await addDoc(collection(db, "registrations"), {
      fullName: formUser.value.fullName.trim(),
      email: formUser.value.email.trim().toLowerCase(),
      contact: formUser.value.contact.trim(),
      transactionId: transactionId.value.trim(),
      status: "pending",
      createdAt: serverTimestamp(),
    });

    currentStep.value = 3;
  } catch (error) {
    console.error("Error submitting registration:", error);
    submitError.value =
      "We could not submit your registration right now. Please check your connection and try again.";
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
      class="w-full max-w-lg mx-auto flex items-center justify-between mb-6"
    >
      <RouterLink
        to="/login"
        class="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-3 rounded-lg text-sm font-semibold text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] transition-colors"
      >
        <ArrowLeft class="w-4 h-4" :stroke-width="1.75" />
        <span>Back to Sign In</span>
      </RouterLink>

      <button
        type="button"
        @click="toggleTheme"
        :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
        class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors cursor-pointer"
      >
        <Sun v-if="isDark" class="w-5 h-5" :stroke-width="1.75" />
        <Moon v-else class="w-5 h-5" :stroke-width="1.75" />
      </button>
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
          Request Account
        </h1>

        <div class="relative flex items-center justify-between px-4">
          <div
            class="absolute left-8 right-8 top-4 h-0.5 bg-[#E5DDD1] dark:bg-[#3B3034] z-0"
          ></div>
          <div
            class="absolute left-8 top-4 h-0.5 bg-[#7C2D3E] dark:bg-[#9A3B4F] z-0 transition-all duration-300"
            :style="{ width: currentStep === 1 ? '0%' : 'calc(100% - 4rem)' }"
          ></div>

          <div
            class="relative z-10 flex flex-col items-center bg-white dark:bg-[#211B1D] px-2"
          >
            <div
              class="w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm transition-colors"
              :class="
                currentStep >= 1
                  ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white'
                  : 'bg-[#F3EDE4] dark:bg-[#2B2326] text-[#5C504A] dark:text-[#B8ABA4]'
              "
            >
              1
            </div>
            <span
              class="text-xs font-semibold mt-2 text-[#261E1B] dark:text-[#F5EFE6]"
            >
              Details
            </span>
          </div>

          <div
            class="relative z-10 flex flex-col items-center bg-white dark:bg-[#211B1D] px-2"
          >
            <div
              class="w-8 h-8 rounded-full flex items-center justify-center font-semibold text-sm transition-colors"
              :class="
                currentStep >= 2
                  ? 'bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white'
                  : 'bg-[#F3EDE4] dark:bg-[#2B2326] text-[#5C504A] dark:text-[#B8ABA4]'
              "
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
              Payment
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
            <p class="text-xs text-[#5C504A] dark:text-[#B8ABA4] leading-relaxed">
              <strong class="text-[#261E1B] dark:text-[#F5EFE6]"
                >Why we need your details:</strong
              >
              We use your name, email, and contact number to set up your wedding
              planner account and deliver your private login credentials once
              payment is verified.
            </p>
          </div>

          <div>
            <label
              for="signup-name"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              Full Name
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
              placeholder="Your Name"
            />
            <p
              v-if="formUser.fullName && !isValidName"
              class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
            >
              Name must be at least 2 characters.
            </p>
          </div>

          <div>
            <label
              for="signup-email"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              Email Address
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
              placeholder="email@example.com"
            />
            <p
              v-if="formUser.email && !isValidEmail"
              class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
            >
              Please enter a valid email address.
            </p>
          </div>

          <div>
            <label
              for="signup-contact"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              Contact Number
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
              placeholder="+855 12 345 678"
            />
            <p
              v-if="formUser.contact && !isValidContact"
              class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
            >
              Please enter a valid phone number (8 to 20 digits).
            </p>
          </div>
        </div>

        <div
          v-else-if="currentStep === 2"
          class="p-6 sm:p-8 flex flex-col items-center"
        >
          <p
            class="text-[#5C504A] dark:text-[#B8ABA4] text-sm text-center mb-5"
          >
            Scan the KHQR below with your banking app to complete registration
            payment.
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
              <span>Enlarge</span>
            </span>
          </button>

          <div class="w-full space-y-3">
            <div class="flex items-center justify-between">
              <label
                for="signup-trax-id"
                class="text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
              >
                Transaction ID
              </label>
              <button
                type="button"
                @click="showIdHelp = !showIdHelp"
                :aria-expanded="showIdHelp"
                class="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#7C2D3E] dark:text-[#E07A8E] hover:bg-[#F7ECEF] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
              >
                <HelpCircle class="w-3.5 h-3.5" :stroke-width="1.75" />
                <span>{{ showIdHelp ? "Hide guide" : "Where to find it" }}</span>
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
                <span>Finding your Transaction ID</span>
              </div>
              <p class="text-[#5C504A] dark:text-[#B8ABA4] leading-relaxed">
                Open your banking receipt after scanning the KHQR and look for a
                16 to 26-digit number labeled:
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
              placeholder="16 to 26-digit reference number"
            />
            <p
              class="text-xs text-center font-medium"
              :class="
                transactionId && !isStep2Valid
                  ? 'text-[#9E2A3B] dark:text-[#F08A98]'
                  : 'text-[#5C504A] dark:text-[#B8ABA4]'
              "
            >
              Must be 16 to 26 digits ({{ transactionId.length }} entered).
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
            Registration Received
          </h2>
          <p
            class="text-sm text-[#5C504A] dark:text-[#B8ABA4] leading-relaxed max-w-sm"
          >
            We are verifying your payment transaction now. Once confirmed, we
            will reach out with your private login credentials.
          </p>
          <RouterLink
            to="/login"
            class="mt-8 inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white font-semibold rounded-lg transition-colors text-sm"
          >
            Return to Sign In
          </RouterLink>
        </div>
      </transition>

      <div
        v-if="currentStep < 3"
        class="px-6 sm:px-8 pb-7 pt-2 flex gap-3"
      >
        <button
          v-if="currentStep === 2"
          type="button"
          @click="goBack"
          :disabled="isSubmitting"
          class="min-h-[44px] px-5 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] font-semibold text-sm rounded-lg hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors disabled:opacity-50 cursor-pointer"
        >
          Back
        </button>

        <button
          v-if="currentStep === 1"
          type="button"
          @click="goNext"
          :disabled="!isStep1Valid"
          class="flex-1 min-h-[44px] bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          Continue to Payment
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
            isSubmitting ? "Submitting..." : "Submit Registration"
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
