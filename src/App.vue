<script setup>
import { ref, watch, computed, onMounted, onUnmounted } from "vue";
import { RouterLink, RouterView, useRouter, useRoute } from "vue-router";
import { useWeddingStore } from "@/stores/weddingStore";
import { useAuthStore } from "@/stores/authStore";
import { useTheme } from "@/composables/useTheme";
import { useI18n } from "@/composables/useI18n";
import BrandMark from "@/components/BrandMark.vue";
import LanguageToggle from "@/components/LanguageToggle.vue";
import AnimatedProgressBar from "@/components/AnimatedProgressBar.vue";
import ChangePasswordModal from "@/components/ChangePasswordModal.vue";
import {
  LayoutDashboard,
  Users,
  Wallet,
  CalendarClock,
  Building2,
  ClipboardCheck,
  Bell,
  KeyRound,
  CircleUser,
  ChevronDown,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
} from "lucide-vue-next";

const weddingStore = useWeddingStore();
const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();
const { isDark, toggleTheme } = useTheme();
const { t } = useI18n();

const isMobileMenuOpen = ref(false);
const isAccountMenuOpen = ref(false);
const isChangePasswordOpen = ref(false);
const accountMenuRef = ref(null);

const isAdmin = computed(() => {
  return authStore.user && weddingStore.ADMIN_UIDS.includes(authStore.user.uid);
});

const navItems = computed(() => [
  { to: "/", label: t("nav.overview"), icon: LayoutDashboard },
  { to: "/guests", label: t("nav.guests"), icon: Users },
  { to: "/planner", label: t("nav.budget"), icon: Wallet },
  { to: "/timeline", label: t("nav.timeline"), icon: CalendarClock },
  { to: "/venues", label: t("nav.venues"), icon: Building2 },
]);

const pendingAlertBody = computed(() => {
  const alert = weddingStore.pendingApprovalAlert;
  const count = weddingStore.pendingRegistrationsCount;
  if (!alert || count <= 0) return "";
  if (!alert.isInitial && alert.latestName) {
    return t("nav.newPendingBody", { name: alert.latestName });
  }
  return count === 1
    ? t("nav.pendingApprovalsSingle")
    : t("nav.pendingApprovalsPlural", { count });
});

// Watch for authentication state changes
watch(
  () => authStore.user,
  (user) => {
    if (user) {
      weddingStore.initData();
      weddingStore.initAdminFeatures();
    }
  },
  { immediate: true },
);

watch(
  () => route.path,
  (nextPath) => {
    isMobileMenuOpen.value = false;
    isAccountMenuOpen.value = false;
    if (nextPath === "/admin/registrations") {
      weddingStore.dismissPendingApprovalAlert();
    }
  },
);

const handleKeydown = (e) => {
  if (e.key === "Escape") {
    if (isAccountMenuOpen.value) isAccountMenuOpen.value = false;
    if (isMobileMenuOpen.value) isMobileMenuOpen.value = false;
  }
};

const handlePointerDownOutside = (e) => {
  if (
    isAccountMenuOpen.value &&
    accountMenuRef.value &&
    !accountMenuRef.value.contains(e.target)
  ) {
    isAccountMenuOpen.value = false;
  }
};

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  window.addEventListener("pointerdown", handlePointerDownOutside);
});
onUnmounted(() => {
  window.removeEventListener("keydown", handleKeydown);
  window.removeEventListener("pointerdown", handlePointerDownOutside);
});

const handleLogout = async () => {
  await authStore.logout();
  isMobileMenuOpen.value = false;
  isAccountMenuOpen.value = false;
  isChangePasswordOpen.value = false;
  router.push("/login");
};

const openChangePassword = () => {
  isMobileMenuOpen.value = false;
  isAccountMenuOpen.value = false;
  isChangePasswordOpen.value = true;
};

const closeMobileMenu = () => {
  isMobileMenuOpen.value = false;
};
</script>

<template>
  <div
    v-if="authStore.isAuthReady"
    class="min-h-screen flex flex-col bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] transition-colors duration-200"
  >
    <nav
      v-if="authStore.user"
      aria-label="Primary navigation"
      class="h-16 bg-[#FAF7F2]/90 dark:bg-[#161213]/90 backdrop-blur-md border-b border-[#E5DDD1] dark:border-[#3B3034] sticky top-0 z-50 transition-colors duration-200"
    >
      <div class="h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex justify-between items-center h-full gap-3">
          <div class="flex items-center gap-3 xl:gap-5 min-w-0">
            <RouterLink
              to="/"
              class="shrink-0 flex items-center gap-2 text-[#7C2D3E] dark:text-[#E07A8E] rounded-lg py-1 min-w-0"
            >
              <BrandMark class="w-7 h-7 shrink-0" />
              <span
                class="font-serif text-base lg:text-[17px] xl:text-xl font-semibold tracking-tight text-[#261E1B] dark:text-[#F5EFE6] truncate"
              >
                {{ t("common.appName") }}
              </span>
            </RouterLink>

            <div class="hidden lg:flex lg:items-center lg:gap-0.5 xl:gap-1 min-w-0">
              <RouterLink
                v-for="item in navItems"
                :key="item.to"
                :to="item.to"
                class="inline-flex items-center gap-1.5 xl:gap-2 px-2.5 xl:px-3 py-2 rounded-lg text-sm font-medium text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors whitespace-nowrap"
                active-class="!bg-[#F7ECEF] dark:!bg-[#2B2326] !text-[#7C2D3E] dark:!text-[#E07A8E] !font-semibold"
              >
                <component
                  :is="item.icon"
                  class="w-4 h-4 shrink-0"
                  :stroke-width="1.75"
                />
                <span>{{ item.label }}</span>
              </RouterLink>

              <RouterLink
                v-if="isAdmin"
                to="/admin/registrations"
                class="inline-flex items-center gap-1.5 xl:gap-2 px-2.5 xl:px-3 py-2 rounded-lg text-sm font-medium text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors whitespace-nowrap"
                active-class="!bg-[#F7ECEF] dark:!bg-[#2B2326] !text-[#7C2D3E] dark:!text-[#E07A8E] !font-semibold"
              >
                <ClipboardCheck
                  class="w-4 h-4 shrink-0"
                  :stroke-width="1.75"
                />
                <span>{{ t("nav.registrations") }}</span>
                <span
                  v-if="weddingStore.pendingRegistrationsCount > 0"
                  class="px-1.5 py-0.5 text-[11px] font-semibold tabular-nums rounded-md bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white"
                >
                  {{ weddingStore.pendingRegistrationsCount }}
                </span>
              </RouterLink>
            </div>
          </div>

          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageToggle />

            <button
              type="button"
              @click="toggleTheme"
              :aria-label="
                isDark ? t('common.switchToLight') : t('common.switchToDark')
              "
              class="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <Sun v-if="isDark" class="w-5 h-5" :stroke-width="1.75" />
              <Moon v-else class="w-5 h-5" :stroke-width="1.75" />
            </button>

            <div ref="accountMenuRef" class="hidden lg:block relative">
              <button
                type="button"
                @click="isAccountMenuOpen = !isAccountMenuOpen"
                :aria-expanded="isAccountMenuOpen"
                aria-haspopup="menu"
                :aria-label="t('password.accountLabel')"
                class="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] bg-white/90 dark:bg-[#211B1D]/90 text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] hover:border-[#7C2D3E]/40 dark:hover:border-[#E07A8E]/40 transition-colors cursor-pointer"
              >
                <CircleUser
                  class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E] shrink-0"
                  :stroke-width="1.75"
                />
                <ChevronDown
                  class="w-3.5 h-3.5 text-[#5C504A] dark:text-[#B8ABA4] transition-transform duration-150"
                  :class="isAccountMenuOpen ? 'rotate-180' : ''"
                  :stroke-width="1.75"
                />
              </button>

              <Transition name="mobile-menu">
                <div
                  v-if="isAccountMenuOpen"
                  role="menu"
                  class="absolute right-0 mt-2 w-60 rounded-xl bg-white dark:bg-[#211B1D] border border-[#E5DDD1] dark:border-[#3B3034] shadow-xl py-1.5 z-50"
                >
                  <div
                    v-if="authStore.user?.email"
                    class="px-3.5 py-2 border-b border-[#E5DDD1] dark:border-[#3B3034]"
                  >
                    <p
                      class="text-[11px] font-medium text-[#5C504A] dark:text-[#B8ABA4]"
                    >
                      {{ t("password.accountLabel") }}
                    </p>
                    <p
                      class="text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] truncate mt-0.5"
                    >
                      {{ authStore.user.email }}
                    </p>
                  </div>

                  <div class="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      @click="openChangePassword"
                      class="flex items-center gap-2.5 w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer text-left"
                    >
                      <KeyRound
                        class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E] shrink-0"
                        :stroke-width="1.75"
                      />
                      <span>{{ t("nav.changePassword") }}</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      @click="handleLogout"
                      class="flex items-center gap-2.5 w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold text-[#9E2A3B] dark:text-[#F08A98] hover:bg-[#FBECEF] dark:hover:bg-[#3A1C22] transition-colors cursor-pointer text-left"
                    >
                      <LogOut class="w-4 h-4 shrink-0" :stroke-width="1.75" />
                      <span>{{ t("nav.signOut") }}</span>
                    </button>
                  </div>
                </div>
              </Transition>
            </div>

            <button
              type="button"
              @click="isMobileMenuOpen = !isMobileMenuOpen"
              :aria-expanded="isMobileMenuOpen"
              aria-label="Toggle account menu"
              class="lg:hidden inline-flex items-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-xs sm:text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <X
                v-if="isMobileMenuOpen"
                class="w-4 h-4 shrink-0"
                :stroke-width="1.75"
              />
              <Menu v-else class="w-4 h-4 shrink-0" :stroke-width="1.75" />
              <span class="hidden sm:inline">{{
                isMobileMenuOpen ? t("common.close") : t("nav.menu")
              }}</span>
            </button>
          </div>
        </div>
      </div>

      <Transition name="mobile-menu">
        <div
          v-if="isMobileMenuOpen"
          class="lg:hidden border-t border-[#E5DDD1] dark:border-[#3B3034] bg-[#FAF7F2] dark:bg-[#211B1D] absolute inset-x-0 z-50 shadow-lg"
        >
          <div class="px-4 py-3 space-y-1">
            <RouterLink
              v-for="item in navItems"
              :key="'drawer-' + item.to"
              @click="closeMobileMenu"
              :to="item.to"
              class="flex items-center gap-3 min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C504A] dark:text-[#B8ABA4] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors"
              active-class="!bg-[#F7ECEF] dark:!bg-[#2B2326] !text-[#7C2D3E] dark:!text-[#E07A8E] !font-semibold"
            >
              <component :is="item.icon" class="w-4 h-4" :stroke-width="1.75" />
              <span>{{ item.label }}</span>
            </RouterLink>

            <RouterLink
              v-if="isAdmin"
              @click="closeMobileMenu"
              to="/admin/registrations"
              class="flex items-center justify-between min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C504A] dark:text-[#B8ABA4] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors"
              active-class="!bg-[#F7ECEF] dark:!bg-[#2B2326] !text-[#7C2D3E] dark:!text-[#E07A8E] !font-semibold"
            >
              <span class="flex items-center gap-3">
                <ClipboardCheck class="w-4 h-4" :stroke-width="1.75" />
                <span>{{ t("nav.registrations") }}</span>
              </span>
              <span
                v-if="weddingStore.pendingRegistrationsCount > 0"
                class="px-2 py-0.5 text-xs font-semibold tabular-nums rounded-md bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white"
              >
                {{ weddingStore.pendingRegistrationsCount }}
              </span>
            </RouterLink>
          </div>

          <div
            class="px-4 py-3 border-t border-[#E5DDD1] dark:border-[#3B3034] space-y-1"
          >
            <p
              v-if="authStore.user?.email"
              class="px-3 pb-1 text-xs font-medium text-[#5C504A] dark:text-[#B8ABA4] truncate"
            >
              {{ authStore.user.email }}
            </p>
            <button
              type="button"
              @click="openChangePassword"
              class="flex items-center gap-3 w-full min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <KeyRound
                class="w-4 h-4 text-[#7C2D3E] dark:text-[#E07A8E]"
                :stroke-width="1.75"
              />
              <span>{{ t("nav.changePassword") }}</span>
            </button>
            <button
              type="button"
              @click="handleLogout"
              class="flex items-center gap-3 w-full min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:bg-[#F7ECEF] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <LogOut class="w-4 h-4" :stroke-width="1.75" />
              <span>{{ t("nav.signOut") }}</span>
            </button>
          </div>
        </div>
      </Transition>
    </nav>

    <Transition name="page-fade">
      <div
        v-if="
          authStore.user &&
          isAdmin &&
          weddingStore.pendingApprovalAlert &&
          weddingStore.pendingRegistrationsCount > 0 &&
          route.path !== '/admin/registrations'
        "
        role="status"
        aria-live="polite"
        class="fixed top-20 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-white dark:bg-[#211B1D] border border-[#EBD6B2] dark:border-[#523E21] rounded-2xl shadow-xl p-4 flex items-start gap-3"
      >
        <div
          class="w-9 h-9 rounded-xl bg-[#FBF3E4] dark:bg-[#332716] text-[#8F5B14] dark:text-[#E4B363] flex items-center justify-center shrink-0"
        >
          <Bell class="w-4 h-4" :stroke-width="1.75" />
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-xs font-bold text-[#261E1B] dark:text-[#F5EFE6]">
            {{
              weddingStore.pendingApprovalAlert.isInitial
                ? t("nav.pendingApprovalsTitle")
                : t("nav.newPendingTitle")
            }}
          </p>
          <p
            class="text-xs text-[#5C504A] dark:text-[#B8ABA4] mt-0.5 leading-relaxed"
          >
            {{ pendingAlertBody }}
          </p>
          <RouterLink
            to="/admin/registrations"
            @click="weddingStore.dismissPendingApprovalAlert()"
            class="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C2D3E] hover:bg-[#652231] dark:bg-[#9A3B4F] text-white text-xs font-semibold transition-colors"
          >
            <span>{{ t("nav.reviewPending") }}</span>
            <span
              class="px-1.5 py-0.2 rounded bg-white/20 tabular-nums text-[11px]"
            >
              {{ weddingStore.pendingRegistrationsCount }}
            </span>
          </RouterLink>
        </div>
        <button
          type="button"
          @click="weddingStore.dismissPendingApprovalAlert()"
          :aria-label="t('nav.dismissAlert')"
          class="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer shrink-0"
        >
          <X class="w-4 h-4" :stroke-width="1.75" />
        </button>
      </div>
    </Transition>

    <main :class="['flex-1 relative', authStore.user ? 'pb-20 lg:pb-0' : '']">
      <RouterView v-slot="{ Component }">
        <transition name="page-fade" mode="out-in">
          <component :is="Component" :key="route.path" />
        </transition>
      </RouterView>
    </main>

    <nav
      v-if="authStore.user"
      aria-label="Mobile quick navigation"
      class="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FAF7F2]/95 dark:bg-[#161213]/95 backdrop-blur-md border-t border-[#E5DDD1] dark:border-[#3B3034] pb-[env(safe-area-inset-bottom)]"
    >
      <div class="grid grid-cols-5 gap-1 px-1.5 py-1">
        <RouterLink
          v-for="item in navItems"
          :key="'bottom-' + item.to"
          :to="item.to"
          class="flex flex-col items-center justify-center gap-1 min-h-[56px] rounded-lg text-[10px] sm:text-[11px] font-medium text-[#5C504A] dark:text-[#B8ABA4] transition-colors px-0.5"
          active-class="!text-[#7C2D3E] dark:!text-[#E07A8E] !bg-[#F7ECEF]/70 dark:!bg-[#2B2326] !font-semibold"
        >
          <component :is="item.icon" class="w-5 h-5" :stroke-width="1.75" />
          <span class="truncate max-w-full">{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>

    <ChangePasswordModal
      v-if="authStore.user"
      :isOpen="isChangePasswordOpen"
      @close="isChangePasswordOpen = false"
    />
  </div>

  <div
    v-else
    class="min-h-screen flex flex-col items-center justify-center bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] px-4"
  >
    <BrandMark class="w-10 h-10 text-[#7C2D3E] dark:text-[#E07A8E] mb-4" />
    <p class="font-serif text-lg font-medium text-center">
      {{ t("common.loadingApp") }}
    </p>
    <div class="w-52 mt-4">
      <AnimatedProgressBar
        indeterminate
        tone="claret"
        size="xs"
        :ariaLabel="t('common.loadingApp')"
      />
    </div>
  </div>
</template>

<style>
.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 0.18s ease;
}
.page-fade-enter-from,
.page-fade-leave-to {
  opacity: 0;
}
.mobile-menu-enter-active,
.mobile-menu-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
  transform-origin: top;
}
.mobile-menu-enter-from,
.mobile-menu-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
