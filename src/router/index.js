import { createRouter, createWebHistory } from "vue-router";
import { watch } from "vue";
import { useAuthStore } from "@/stores/authStore";

import DashboardView from "../views/DashboardView.vue";
import GuestListView from "../views/GuestListView.vue";
import PlannerView from "../views/PlannerView.vue";
import LoginView from "../views/LoginView.vue";
import SignUpView from "../views/SignUpView.vue";
import AdminRegistrationsView from "../views/AdminRegistrationsView.vue";
import VenuesView from "../views/VenuesView.vue";
import TimelineView from "../views/TimelineView.vue";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: "/",
      name: "dashboard",
      component: DashboardView,
      meta: { requiresAuth: true },
    },
    {
      path: "/guests",
      name: "guests",
      component: GuestListView,
      meta: { requiresAuth: true },
    },
    {
      path: "/planner",
      name: "planner",
      component: PlannerView,
      meta: { requiresAuth: true },
    },
    {
      path: "/timeline",
      name: "timeline",
      component: TimelineView,
      meta: { requiresAuth: true },
    },
    {
      path: "/venues",
      name: "venues",
      component: VenuesView,
      meta: { requiresAuth: true },
    },
    {
      path: "/login",
      name: "login",
      component: LoginView,
    },
    {
      path: "/signup",
      name: "signup",
      component: SignUpView,
    },
    {
      path: "/admin/registrations",
      name: "admin-registrations",
      component: AdminRegistrationsView,
      meta: { requiresAuth: true },
    },
  ],
});

// --- THE MODERN PATIENT BOUNCER ---
router.beforeEach(async (to) => {
  const authStore = useAuthStore();

  // 1. Wait for Firebase to initialize if it hasn't already
  if (!authStore.isAuthReady) {
    await new Promise((resolve) => {
      const unwatch = watch(
        () => authStore.isAuthReady,
        (isReady) => {
          if (isReady) {
            unwatch();
            resolve();
          }
        },
        { immediate: true },
      );
    });
  }

  // 2. Check auth requirements
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth);

  if (requiresAuth && !authStore.user) {
    return "/login";
  }

  // 👈 UPDATED: Prevent authenticated users from seeing Login OR Sign Up pages
  if ((to.path === "/login" || to.path === "/signup") && authStore.user) {
    return "/";
  }

  return true;
});

export default router;
