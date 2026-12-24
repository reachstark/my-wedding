<script setup>
import { ref, computed, watch, onUnmounted } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useI18n } from "@/composables/useI18n";
import AnimatedProgressBar from "@/components/AnimatedProgressBar.vue";
import {
  KeyRound,
  Eye,
  EyeOff,
  AlertCircle,
  Check,
  X,
  Loader2,
  Mail,
} from "lucide-vue-next";

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["close"]);

const authStore = useAuthStore();
const { t } = useI18n();

const currentPassword = ref("");
const newPassword = ref("");
const confirmPassword = ref("");

const showCurrent = ref(false);
const showNew = ref(false);
const showConfirm = ref(false);

const isSubmitting = ref(false);
const errorMsg = ref("");
const isSuccess = ref(false);

const resetForm = () => {
  currentPassword.value = "";
  newPassword.value = "";
  confirmPassword.value = "";
  showCurrent.value = false;
  showNew.value = false;
  showConfirm.value = false;
  isSubmitting.value = false;
  errorMsg.value = "";
  isSuccess.value = false;
};

const handleClose = () => {
  if (isSubmitting.value) return;
  emit("close");
};

const handleKeydown = (e) => {
  if (e.key === "Escape" && props.isOpen && !isSubmitting.value) {
    emit("close");
  }
};

watch(
  () => props.isOpen,
  (open) => {
    if (open) {
      resetForm();
      window.addEventListener("keydown", handleKeydown);
      document.body.style.overflow = "hidden";
    } else {
      window.removeEventListener("keydown", handleKeydown);
      document.body.style.overflow = "";
    }
  },
  { immediate: true },
);

onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  document.body.style.overflow = "";
});

// --- Password Strength & Validation ---
const passwordStrength = computed(() => {
  const pwd = newPassword.value;
  if (!pwd) {
    return {
      pct: 0,
      tone: "gold",
      label: t("password.strengthIdle"),
    };
  }
  if (pwd.length < 6) {
    return {
      pct: 28,
      tone: "danger",
      label: t("password.strengthWeak"),
    };
  }

  let score = 1;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/\d/.test(pwd) || /[^A-Za-z0-9]/.test(pwd)) score++;

  if (score >= 3) {
    return {
      pct: 100,
      tone: "sage",
      label: t("password.strengthStrong"),
    };
  }
  return {
    pct: 66,
    tone: "gold",
    label: t("password.strengthGood"),
  };
});

const isTooShort = computed(
  () => newPassword.value.length > 0 && newPassword.value.length < 6,
);

const isSameAsCurrent = computed(
  () =>
    currentPassword.value.length > 0 &&
    newPassword.value.length >= 6 &&
    currentPassword.value === newPassword.value,
);

const isMismatch = computed(
  () =>
    confirmPassword.value.length > 0 &&
    newPassword.value !== confirmPassword.value,
);

const isFormValid = computed(
  () =>
    currentPassword.value.length > 0 &&
    newPassword.value.length >= 6 &&
    !isSameAsCurrent.value &&
    confirmPassword.value === newPassword.value,
);

const mapFirebaseAuthError = (err) => {
  const code = err?.code || "";
  if (
    code === "auth/wrong-password" ||
    code === "auth/invalid-credential" ||
    code === "auth/invalid-login-credentials"
  ) {
    return t("password.wrongCurrentError");
  }
  if (code === "auth/weak-password") {
    return t("password.weakPasswordError");
  }
  if (code === "auth/too-many-requests") {
    return t("password.tooManyAttemptsError");
  }
  if (code === "auth/network-request-failed") {
    return t("password.networkError");
  }
  return t("password.genericError");
};

const handleSubmit = async () => {
  if (!isFormValid.value || isSubmitting.value) return;

  errorMsg.value = "";
  isSubmitting.value = true;
  try {
    await authStore.changePassword(currentPassword.value, newPassword.value);
    isSuccess.value = true;
    currentPassword.value = "";
    newPassword.value = "";
    confirmPassword.value = "";
  } catch (err) {
    console.error("Error changing password:", err);
    errorMsg.value = mapFirebaseAuthError(err);
  } finally {
    isSubmitting.value = false;
  }
};
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="isOpen"
        role="dialog"
        aria-modal="true"
        :aria-label="t('password.title')"
        class="fixed inset-0 z-80 flex items-center justify-center bg-[#261E1B]/50 dark:bg-black/75 backdrop-blur-sm p-4"
        @click.self="handleClose"
      >
        <div
          class="bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[92dvh]"
          @click.stop
        >
          <div
            class="shrink-0 px-6 pt-5 pb-4 border-b border-[#E5DDD1] dark:border-[#3B3034] flex items-start justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
              <div
                class="w-10 h-10 rounded-xl bg-[#F7ECEF] dark:bg-[#2B2326] border border-[#E5DDD1] dark:border-[#3B3034] text-[#7C2D3E] dark:text-[#E07A8E] flex items-center justify-center shrink-0"
              >
                <KeyRound class="w-5 h-5" :stroke-width="1.75" />
              </div>
              <div class="min-w-0">
                <h2
                  class="font-serif text-xl font-semibold text-[#261E1B] dark:text-[#F5EFE6]"
                >
                  {{ t("password.title") }}
                </h2>
                <p
                  class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-0.5 leading-snug"
                >
                  {{ t("password.subtitle") }}
                </p>
              </div>
            </div>

            <button
              type="button"
              @click="handleClose"
              :disabled="isSubmitting"
              :aria-label="t('common.close')"
              class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-full text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              <X class="w-5 h-5" :stroke-width="1.75" />
            </button>
          </div>

          <div
            v-if="isSuccess"
            class="p-6 sm:p-8 flex flex-col items-center text-center"
          >
            <div
              class="w-14 h-14 rounded-full bg-[#EDF5F0] dark:bg-[#1E3329] text-[#2E6B4E] dark:text-[#78C7A0] border border-[#CFE3D7] dark:border-[#2C4E3E] flex items-center justify-center mb-4"
            >
              <Check class="w-7 h-7" :stroke-width="2" />
            </div>
            <h3
              class="font-serif text-2xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-2"
            >
              {{ t("password.successTitle") }}
            </h3>
            <p
              class="text-sm text-[#5C504A] dark:text-[#B8ABA4] leading-relaxed max-w-xs mb-6"
            >
              {{ t("password.successBody") }}
            </p>
            <button
              type="button"
              @click="handleClose"
              class="w-full min-h-[44px] bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white font-semibold text-sm py-2.5 px-4 rounded-lg transition-colors cursor-pointer"
            >
              {{ t("password.doneButton") }}
            </button>
          </div>

          <form
            v-else
            @submit.prevent="handleSubmit"
            class="flex-1 min-h-0 flex flex-col"
          >
            <div class="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
              <div
                v-if="authStore.user?.email"
                class="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] dark:bg-[#161213] border border-[#E5DDD1] dark:border-[#3B3034] flex items-center gap-2.5 text-xs"
              >
                <Mail
                  class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E] shrink-0"
                  :stroke-width="1.75"
                />
                <div class="min-w-0">
                  <span class="text-[#5C504A] dark:text-[#B8ABA4]"
                    >{{ t("password.accountLabel") }}:</span
                  >
                  <strong
                    class="ml-1.5 text-[#261E1B] dark:text-[#F5EFE6] break-all"
                    >{{ authStore.user.email }}</strong
                  >
                </div>
              </div>

              <div>
                <label
                  for="change-current-password"
                  class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("password.currentLabel") }}
                </label>
                <div class="relative">
                  <input
                    id="change-current-password"
                    v-model="currentPassword"
                    :type="showCurrent ? 'text' : 'password'"
                    autocomplete="current-password"
                    required
                    :placeholder="t('password.currentPlaceholder')"
                    class="w-full min-h-[44px] pl-4 pr-12 py-2 text-sm border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] outline-none transition-colors"
                  />
                  <button
                    type="button"
                    @click="showCurrent = !showCurrent"
                    :aria-label="
                      showCurrent
                        ? t('login.hidePassword')
                        : t('login.showPassword')
                    "
                    class="absolute right-0 top-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] rounded-r-lg cursor-pointer"
                  >
                    <EyeOff
                      v-if="showCurrent"
                      class="w-4 h-4"
                      :stroke-width="1.75"
                    />
                    <Eye v-else class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                </div>
              </div>

              <div>
                <label
                  for="change-new-password"
                  class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("password.newLabel") }}
                </label>
                <div class="relative">
                  <input
                    id="change-new-password"
                    v-model="newPassword"
                    :type="showNew ? 'text' : 'password'"
                    autocomplete="new-password"
                    required
                    minlength="6"
                    :placeholder="t('password.newPlaceholder')"
                    class="w-full min-h-[44px] pl-4 pr-12 py-2 text-sm border bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg outline-none transition-colors"
                    :class="
                      isTooShort || isSameAsCurrent
                        ? 'border-[#9E2A3B] dark:border-[#F08A98]'
                        : 'border-[#E5DDD1] dark:border-[#3B3034] focus:border-[#7C2D3E] dark:focus:border-[#E07A8E]'
                    "
                  />
                  <button
                    type="button"
                    @click="showNew = !showNew"
                    :aria-label="
                      showNew
                        ? t('login.hidePassword')
                        : t('login.showPassword')
                    "
                    class="absolute right-0 top-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] rounded-r-lg cursor-pointer"
                  >
                    <EyeOff
                      v-if="showNew"
                      class="w-4 h-4"
                      :stroke-width="1.75"
                    />
                    <Eye v-else class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                </div>

                <div class="mt-2.5 space-y-1.5">
                  <div class="flex items-center justify-between text-[11px]">
                    <span
                      class="font-semibold text-[#5C504A] dark:text-[#B8ABA4]"
                    >
                      {{ t("password.strengthLabel") }}
                    </span>
                    <span
                      class="font-semibold"
                      :class="{
                        'text-[#5C504A] dark:text-[#B8ABA4]':
                          passwordStrength.pct === 0,
                        'text-[#9E2A3B] dark:text-[#F08A98]':
                          passwordStrength.tone === 'danger' &&
                          passwordStrength.pct > 0,
                        'text-[#9A7336] dark:text-[#D4AF6A]':
                          passwordStrength.tone === 'gold' &&
                          passwordStrength.pct > 0,
                        'text-[#2E6B4E] dark:text-[#78C7A0]':
                          passwordStrength.tone === 'sage',
                      }"
                    >
                      {{ passwordStrength.label }}
                    </span>
                  </div>
                  <AnimatedProgressBar
                    :percentage="passwordStrength.pct"
                    :tone="passwordStrength.tone"
                    size="xs"
                    :ariaLabel="t('password.strengthLabel')"
                  />
                </div>

                <p
                  v-if="isTooShort"
                  class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
                >
                  {{ t("password.minCharsError") }}
                </p>
                <p
                  v-else-if="isSameAsCurrent"
                  class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
                >
                  {{ t("password.sameAsCurrentError") }}
                </p>
              </div>

              <div>
                <label
                  for="change-confirm-password"
                  class="block text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
                >
                  {{ t("password.confirmLabel") }}
                </label>
                <div class="relative">
                  <input
                    id="change-confirm-password"
                    v-model="confirmPassword"
                    :type="showConfirm ? 'text' : 'password'"
                    autocomplete="new-password"
                    required
                    :placeholder="t('password.confirmPlaceholder')"
                    class="w-full min-h-[44px] pl-4 pr-12 py-2 text-sm border bg-white dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] rounded-lg outline-none transition-colors"
                    :class="
                      isMismatch
                        ? 'border-[#9E2A3B] dark:border-[#F08A98]'
                        : 'border-[#E5DDD1] dark:border-[#3B3034] focus:border-[#7C2D3E] dark:focus:border-[#E07A8E]'
                    "
                  />
                  <button
                    type="button"
                    @click="showConfirm = !showConfirm"
                    :aria-label="
                      showConfirm
                        ? t('login.hidePassword')
                        : t('login.showPassword')
                    "
                    class="absolute right-0 top-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] rounded-r-lg cursor-pointer"
                  >
                    <EyeOff
                      v-if="showConfirm"
                      class="w-4 h-4"
                      :stroke-width="1.75"
                    />
                    <Eye v-else class="w-4 h-4" :stroke-width="1.75" />
                  </button>
                </div>
                <p
                  v-if="isMismatch"
                  class="text-xs text-[#9E2A3B] dark:text-[#F08A98] mt-1.5 font-medium"
                >
                  {{ t("password.mismatchError") }}
                </p>
              </div>

              <div
                v-if="errorMsg"
                role="alert"
                class="flex items-start gap-2.5 text-xs font-medium text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] p-3 rounded-lg border border-[#F2CFD6] dark:border-[#5C2932]"
              >
                <AlertCircle
                  class="w-4 h-4 shrink-0 mt-0.5"
                  :stroke-width="1.75"
                />
                <span>{{ errorMsg }}</span>
              </div>
            </div>

            <div
              class="shrink-0 px-6 py-4 bg-[#FAF7F2]/70 dark:bg-[#161213]/50 border-t border-[#E5DDD1] dark:border-[#3B3034] flex justify-end gap-2.5"
            >
              <button
                type="button"
                @click="handleClose"
                :disabled="isSubmitting"
                class="min-h-[44px] px-4 py-2 bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] text-[#261E1B] dark:text-[#F5EFE6] text-sm font-semibold rounded-lg hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer disabled:opacity-50"
              >
                {{ t("common.cancel") }}
              </button>
              <button
                type="submit"
                :disabled="!isFormValid || isSubmitting"
                class="min-h-[44px] px-5 py-2 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white text-sm font-semibold rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Loader2
                  v-if="isSubmitting"
                  class="w-4 h-4 animate-spin"
                  :stroke-width="2"
                />
                <span>{{
                  isSubmitting
                    ? t("password.updating")
                    : t("password.updateButton")
                }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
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
