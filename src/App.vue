<script setup>
import { ref, watch, computed, onMounted, onUnmounted } from "vue";
import { RouterLink, RouterView, useRouter, useRoute } from "vue-router";
import { useWeddingStore } from "@/stores/weddingStore";
import { useAuthStore } from "@/stores/authStore";
import { useTheme } from "@/composables/useTheme";
import BrandMark from "@/components/BrandMark.vue";
import {
  LayoutDashboard,
  Users,
  Wallet,
  CalendarClock,
  Building2,
  ClipboardCheck,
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

const isMobileMenuOpen = ref(false);

const isAdmin = computed(() => {
  return authStore.user && weddingStore.ADMIN_UIDS.includes(authStore.user.uid);
});

const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/guests", label: "Guests", icon: Users },
  { to: "/planner", label: "Budget", icon: Wallet },
  { to: "/timeline", label: "Timeline", icon: CalendarClock },
  { to: "/venues", label: "Venues", icon: Building2 },
];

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
  () => {
    isMobileMenuOpen.value = false;
  },
);

const handleKeydown = (e) => {
  if (e.key === "Escape" && isMobileMenuOpen.value) {
    isMobileMenuOpen.value = false;
  }
};

onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => window.removeEventListener("keydown", handleKeydown));

const handleLogout = async () => {
  await authStore.logout();
  isMobileMenuOpen.value = false;
  router.push("/login");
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
        <div class="flex justify-between items-center h-full">
          <div class="flex items-center gap-6">
            <RouterLink
              to="/"
              class="shrink-0 flex items-center gap-2.5 text-[#7C2D3E] dark:text-[#E07A8E] rounded-lg py-1"
            >
              <BrandMark class="w-7 h-7" />
              <span
                class="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#261E1B] dark:text-[#F5EFE6]"
              >
                My Wedding Planner
              </span>
            </RouterLink>

            <div class="hidden lg:flex lg:items-center lg:gap-1">
              <RouterLink
                v-for="item in navItems"
                :key="item.to"
                :to="item.to"
                class="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors"
                active-class="!bg-[#F7ECEF] dark:!bg-[#2B2326] !text-[#7C2D3E] dark:!text-[#E07A8E] !font-semibold"
              >
                <component :is="item.icon" class="w-4 h-4" :stroke-width="1.75" />
                <span>{{ item.label }}</span>
              </RouterLink>

              <RouterLink
                v-if="isAdmin"
                to="/admin/registrations"
                class="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors"
                active-class="!bg-[#F7ECEF] dark:!bg-[#2B2326] !text-[#7C2D3E] dark:!text-[#E07A8E] !font-semibold"
              >
                <ClipboardCheck class="w-4 h-4" :stroke-width="1.75" />
                <span>Registrations</span>
                <span
                  v-if="weddingStore.pendingRegistrationsCount > 0"
                  class="px-1.5 py-0.5 text-[11px] font-semibold tabular-nums rounded-md bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white"
                >
                  {{ weddingStore.pendingRegistrationsCount }}
                </span>
              </RouterLink>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="toggleTheme"
              :aria-label="
                isDark ? 'Switch to light theme' : 'Switch to dark theme'
              "
              class="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#261E1B] dark:hover:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <Sun v-if="isDark" class="w-5 h-5" :stroke-width="1.75" />
              <Moon v-else class="w-5 h-5" :stroke-width="1.75" />
            </button>

            <button
              type="button"
              @click="handleLogout"
              class="hidden lg:inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-semibold text-[#5C504A] dark:text-[#B8ABA4] hover:text-[#7C2D3E] dark:hover:text-[#E07A8E] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <LogOut class="w-4 h-4" :stroke-width="1.75" />
              <span>Sign Out</span>
            </button>

            <button
              type="button"
              @click="isMobileMenuOpen = !isMobileMenuOpen"
              :aria-expanded="isMobileMenuOpen"
              aria-label="Toggle account menu"
              class="lg:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-[#E5DDD1] dark:border-[#3B3034] text-sm font-medium text-[#261E1B] dark:text-[#F5EFE6] hover:bg-[#F3EDE4] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <X v-if="isMobileMenuOpen" class="w-4 h-4" :stroke-width="1.75" />
              <Menu v-else class="w-4 h-4" :stroke-width="1.75" />
              <span>{{ isMobileMenuOpen ? "Close" : "Menu" }}</span>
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
                <span>Registrations</span>
              </span>
              <span
                v-if="weddingStore.pendingRegistrationsCount > 0"
                class="px-2 py-0.5 text-xs font-semibold tabular-nums rounded-md bg-[#7C2D3E] dark:bg-[#9A3B4F] text-white"
              >
                {{ weddingStore.pendingRegistrationsCount }}
              </span>
            </RouterLink>
          </div>

          <div class="px-4 py-3 border-t border-[#E5DDD1] dark:border-[#3B3034]">
            <button
              type="button"
              @click="handleLogout"
              class="flex items-center gap-3 w-full min-h-[44px] px-3 py-2.5 rounded-lg text-sm font-semibold text-[#7C2D3E] dark:text-[#E07A8E] hover:bg-[#F7ECEF] dark:hover:bg-[#2B2326] transition-colors cursor-pointer"
            >
              <LogOut class="w-4 h-4" :stroke-width="1.75" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </Transition>
    </nav>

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
          class="flex flex-col items-center justify-center gap-1 min-h-[56px] rounded-lg text-[10px] sm:text-[11px] font-medium text-[#5C504A] dark:text-[#B8ABA4] transition-colors"
          active-class="!text-[#7C2D3E] dark:!text-[#E07A8E] !bg-[#F7ECEF]/70 dark:!bg-[#2B2326] !font-semibold"
        >
          <component :is="item.icon" class="w-5 h-5" :stroke-width="1.75" />
          <span class="truncate max-w-full">{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>
  </div>

  <div
    v-else
    class="min-h-screen flex flex-col items-center justify-center bg-[#FAF7F2] dark:bg-[#161213] text-[#261E1B] dark:text-[#F5EFE6] px-4"
  >
    <BrandMark class="w-10 h-10 text-[#7C2D3E] dark:text-[#E07A8E] mb-4" />
    <p class="font-serif text-lg font-medium">
      Preparing your wedding planner...
    </p>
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
