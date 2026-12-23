<script setup>
import { ref } from "vue";
import { useAuthStore } from "@/stores/authStore";
import { useRouter, RouterLink } from "vue-router";
import { useTheme } from "@/composables/useTheme";
import { useI18n } from "@/composables/useI18n";
import BrandMark from "@/components/BrandMark.vue";
import LanguageToggle from "@/components/LanguageToggle.vue";
import { Eye, EyeOff, AlertCircle, Sun, Moon, Loader2 } from "lucide-vue-next";

const authStore = useAuthStore();
const router = useRouter();
const { isDark, toggleTheme } = useTheme();
const { t } = useI18n();

const email = ref("");
const password = ref("");
const showPassword = ref(false);
const errorMsg = ref("");
const isLoading = ref(false);

const handleSubmit = async () => {
  errorMsg.value = "";
  isLoading.value = true;

  try {
    await authStore.login(email.value, password.value);
    router.push("/");
  } catch (err) {
    errorMsg.value = err.message.replace("Firebase: ", "");
    isLoading.value = false;
  }
};
</script>

<template>
  <div
    class="min-h-screen flex bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] transition-colors duration-200 relative"
  >
    <div class="absolute top-4 right-4 z-20 flex items-center gap-2">
      <LanguageToggle />
      <button
        type="button"
        @click="toggleTheme"
        :aria-label="
          isDark ? t('common.switchToLight') : t('common.switchToDark')
        "
        class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg bg-white/90 dark:bg-[#211B1D]/90 border border-[#E5DDD1] dark:border-[#3B3034] text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] transition-colors cursor-pointer"
      >
        <Sun v-if="isDark" class="w-5 h-5" :stroke-width="1.75" />
        <Moon v-else class="w-5 h-5" :stroke-width="1.75" />
      </button>
    </div>

    <div class="hidden lg:flex lg:w-1/2 relative overflow-hidden">
      <img
        class="absolute inset-0 h-full w-full object-cover"
        src="/Wedding_Hall_Gemini.png"
        alt="Wedding reception hall setting"
      />
      <div
        class="absolute inset-0 bg-gradient-to-t from-[#161213]/85 via-[#261E1B]/30 to-[#261E1B]/10"
      ></div>
      <div class="relative z-10 mt-auto p-12 max-w-xl">
        <p
          class="text-xs font-semibold uppercase tracking-[0.2em] text-[#D4AF6A] mb-3"
        >
          {{ t("login.stationeryBadge") }}
        </p>
        <p class="font-serif text-3xl font-medium text-[#F5EFE6] leading-snug">
          {{ t("login.heroQuote") }}
        </p>
      </div>
    </div>

    <div
      class="w-full lg:w-1/2 flex items-center justify-center px-4 py-12 sm:px-10 lg:px-16"
    >
      <div class="w-full max-w-md">
        <div
          class="lg:hidden relative h-36 rounded-2xl overflow-hidden border border-[#E5DDD1] dark:border-[#3B3034] mb-8"
        >
          <img
            src="/Wedding_Hall_Gemini.png"
            alt="Wedding reception hall setting"
            class="w-full h-full object-cover"
          />
          <div
            class="absolute inset-0 bg-gradient-to-t from-[#161213]/75 via-[#161213]/20 to-transparent"
          ></div>
          <span
            class="absolute bottom-3 left-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F5EFE6]"
          >
            {{ t("login.stationeryBadge") }}
          </span>
        </div>

        <div class="text-center lg:text-left">
          <div
            class="inline-flex h-12 w-12 rounded-xl bg-[#F7ECEF] dark:bg-[#2B2326] border border-[#E5DDD1] dark:border-[#3B3034] items-center justify-center text-[#7C2D3E] dark:text-[#E07A8E] mb-5"
          >
            <BrandMark class="w-7 h-7" />
          </div>
          <h1
            class="font-serif text-3xl sm:text-4xl font-semibold text-[#261E1B] dark:text-[#F5EFE6] tracking-tight"
          >
            {{ t("common.appName") }}
          </h1>
          <p class="mt-2.5 text-sm text-[#5C504A] dark:text-[#B8ABA4]">
            {{ t("login.subtitle") }}
          </p>
        </div>

        <form class="mt-8 space-y-5" @submit.prevent="handleSubmit">
          <div>
            <label
              for="login-email"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              {{ t("login.emailLabel") }}
            </label>
            <input
              id="login-email"
              v-model="email"
              name="email"
              type="email"
              autocomplete="email"
              required
              class="w-full min-h-[44px] px-4 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#211B1D] text-[#261E1B] dark:text-[#F5EFE6] placeholder-[#5C504A]/60 dark:placeholder-[#B8ABA4]/60 rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] focus:outline-none transition-colors"
              :placeholder="t('login.emailPlaceholder')"
            />
          </div>

          <div>
            <label
              for="login-password"
              class="block text-sm font-semibold text-[#261E1B] dark:text-[#F5EFE6] mb-1.5"
            >
              {{ t("login.passwordLabel") }}
            </label>
            <div class="relative">
              <input
                id="login-password"
                v-model="password"
                name="password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
                class="w-full min-h-[44px] pl-4 pr-12 py-2.5 border border-[#E5DDD1] dark:border-[#3B3034] bg-white dark:bg-[#211B1D] text-[#261E1B] dark:text-[#F5EFE6] placeholder-[#5C504A]/60 dark:placeholder-[#B8ABA4]/60 rounded-lg focus:border-[#7C2D3E] dark:focus:border-[#E07A8E] focus:outline-none transition-colors"
                :placeholder="t('login.passwordPlaceholder')"
              />
              <button
                type="button"
                @click="showPassword = !showPassword"
                :aria-label="
                  showPassword
                    ? t('login.hidePassword')
                    : t('login.showPassword')
                "
                class="absolute right-0 top-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] rounded-r-lg cursor-pointer"
              >
                <EyeOff
                  v-if="showPassword"
                  class="w-4 h-4"
                  :stroke-width="1.75"
                />
                <Eye v-else class="w-4 h-4" :stroke-width="1.75" />
              </button>
            </div>
          </div>

          <div
            v-if="errorMsg"
            role="alert"
            class="flex items-start gap-2.5 text-sm font-medium text-[#9E2A3B] dark:text-[#F08A98] bg-[#FBECEF] dark:bg-[#3A1C22] p-3.5 rounded-lg border border-[#F2CFD6] dark:border-[#5C2932]"
          >
            <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" :stroke-width="1.75" />
            <span>{{ errorMsg }}</span>
          </div>

          <button
            type="submit"
            :disabled="isLoading"
            class="w-full min-h-[44px] flex items-center justify-center gap-2 bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] dark:hover:bg-[#822E40] text-white font-semibold py-2.5 px-4 rounded-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Loader2
              v-if="isLoading"
              class="w-4 h-4 animate-spin"
              :stroke-width="2"
            />
            <span>{{
              isLoading ? t("login.signingIn") : t("login.signIn")
            }}</span>
          </button>
        </form>

        <div
          class="mt-8 pt-6 border-t border-[#E5DDD1] dark:border-[#3B3034] text-center lg:text-left"
        >
          <p class="text-sm text-[#5C504A] dark:text-[#B8ABA4]">
            {{ t("login.newHere") }}
            <RouterLink
              to="/signup"
              class="text-[#7C2D3E] dark:text-[#E07A8E] font-semibold hover:underline ml-1"
            >
              {{ t("login.requestAccount") }}
            </RouterLink>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
