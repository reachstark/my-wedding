import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { db, auth } from "@/firebase";
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  cloneIncomeTiers,
  createDefaultTimeline,
} from "@/constants/weddingDefaults";
import { translate } from "@/composables/useI18n";

export const DISCLAIMER_DOC_ID = "__disclaimer_config__";
export const DISCLAIMER_STORAGE_KEY = "wedding-registration-disclaimer";

const loadCachedDisclaimer = () => {
  if (typeof window === "undefined") {
    return { text: "", updatedAt: null, updatedAtMs: null };
  }
  try {
    const raw = window.localStorage.getItem(DISCLAIMER_STORAGE_KEY);
    if (!raw) return { text: "", updatedAt: null, updatedAtMs: null };
    const parsed = JSON.parse(raw);
    return {
      text: typeof parsed?.text === "string" ? parsed.text : "",
      updatedAt: parsed?.updatedAtMs || null,
      updatedAtMs: parsed?.updatedAtMs || null,
    };
  } catch {
    return { text: "", updatedAt: null, updatedAtMs: null };
  }
};

export const useWeddingStore = defineStore("wedding", () => {
  const guests = ref([]);
  const expenses = ref([]);
  const venues = ref([]);
  const timelineEvents = ref(createDefaultTimeline());
  const incomeConfig = ref({
    basis: "pax", // 'pax' | 'party'
    tiers: cloneIncomeTiers(),
  });
  const isLoading = ref(true);
  const error = ref(null);
  const maxGuests = ref(150);
  const pendingRegistrations = ref([]);
  const pendingApprovalAlert = ref(null);
  const registrationDisclaimer = ref(loadCachedDisclaimer());
  const hasPendingGuestWrites = ref(false);
  const isOnline = ref(typeof navigator !== "undefined" ? navigator.onLine : true);
  const sessionId =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  if (typeof window !== "undefined") {
    window.addEventListener("online", () => {
      isOnline.value = true;
    });
    window.addEventListener("offline", () => {
      isOnline.value = false;
    });
  }

  // Store unsubscribe functions to clean up listeners on logout or re-init
  let unsubGuests = null;
  let unsubExpenses = null;
  let unsubVenues = null;
  let unsubSettings = null;
  let unsubRegistrations = null;

  const ADMIN_UIDS = [
    "yWjanBGlrVX7miIzBxPmKO40P2s2",
    "SfAShmwM54USthl1nXgkGXVWN4e2",
  ];
  const TARGET_UID = "SfAShmwM54USthl1nXgkGXVWN4e2";

  const getUid = () => {
    const user = auth.currentUser;
    if (!user) throw new Error("No authenticated user found.");

    if (ADMIN_UIDS.includes(user.uid)) {
      return TARGET_UID;
    }

    return user.uid;
  };

  const detachDataListeners = () => {
    if (unsubGuests) {
      unsubGuests();
      unsubGuests = null;
    }
    if (unsubExpenses) {
      unsubExpenses();
      unsubExpenses = null;
    }
    if (unsubVenues) {
      unsubVenues();
      unsubVenues = null;
    }
    if (unsubSettings) {
      unsubSettings();
      unsubSettings = null;
    }
  };

  // --- INITIALIZATION ---
  function initData() {
    let uid;
    try {
      uid = getUid();
    } catch {
      return;
    }

    detachDataListeners();
    isLoading.value = true;
    error.value = null;

    let collectionsLoaded = 0;
    let guestsLoaded = false;
    let expensesLoaded = false;
    let settingsLoaded = false;
    let venuesLoaded = false;
    const checkLoaded = () => {
      collectionsLoaded++;
      if (collectionsLoaded >= 4) isLoading.value = false;
    };

    const handleSnapshotError = (source, err) => {
      console.error(`Firestore listener error (${source}):`, err);
      error.value =
        "Could not load your wedding data. Please check your connection and try again.";
      isLoading.value = false;
    };

    // 1. Listen to this user's guests subcollection (with metadata for live multi-user sync status)
    unsubGuests = onSnapshot(
      collection(db, "users", uid, "guests"),
      { includeMetadataChanges: true },
      (snapshot) => {
        hasPendingGuestWrites.value = snapshot.metadata.hasPendingWrites;
        guests.value = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        if (!guestsLoaded) {
          guestsLoaded = true;
          checkLoaded();
        }
      },
      (err) => handleSnapshotError("guests", err),
    );

    // 2. Listen to this user's expenses subcollection
    unsubExpenses = onSnapshot(
      collection(db, "users", uid, "expenses"),
      (snapshot) => {
        expenses.value = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        if (!expensesLoaded) {
          expensesLoaded = true;
          checkLoaded();
        }
      },
      (err) => handleSnapshotError("expenses", err),
    );

    // 3. Listen to this user's settings document (maxGuests, timelineEvents, incomeConfig)
    unsubSettings = onSnapshot(
      doc(db, "users", uid, "settings", "general"),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.maxGuests) {
            maxGuests.value = data.maxGuests;
          }
          if (Array.isArray(data.timelineEvents)) {
            timelineEvents.value = data.timelineEvents;
          } else {
            timelineEvents.value = createDefaultTimeline();
          }
          if (data.incomeConfig) {
            incomeConfig.value = {
              basis: data.incomeConfig.basis === "party" ? "party" : "pax",
              tiers: cloneIncomeTiers(data.incomeConfig.tiers),
            };
          }
        } else {
          timelineEvents.value = createDefaultTimeline();
        }
        if (!settingsLoaded) {
          settingsLoaded = true;
          checkLoaded();
        }
      },
      (err) => handleSnapshotError("settings", err),
    );

    // 4. Listen to this user's venues subcollection
    unsubVenues = onSnapshot(
      collection(db, "users", uid, "venues"),
      (snapshot) => {
        venues.value = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        if (!venuesLoaded) {
          venuesLoaded = true;
          checkLoaded();
        }
      },
      (err) => handleSnapshotError("venues", err),
    );
  }

  // --- CLEANUP ---
  function clearData() {
    detachDataListeners();
    if (unsubRegistrations) {
      unsubRegistrations();
      unsubRegistrations = null;
    }

    guests.value = [];
    expenses.value = [];
    venues.value = [];
    timelineEvents.value = createDefaultTimeline();
    incomeConfig.value = {
      basis: "pax",
      tiers: cloneIncomeTiers(),
    };
    pendingRegistrations.value = [];
    pendingApprovalAlert.value = null;
    maxGuests.value = 150;
    hasPendingGuestWrites.value = false;
    error.value = null;
    isLoading.value = true;
  }

  // --- COMPUTED TOTALS ---
  const totalGuests = computed(() =>
    guests.value.reduce((sum, guest) => sum + (guest.pax || 1), 0),
  );

  const totalGiftsUSD = computed(() =>
    guests.value
      .filter((g) => g.currency === "USD")
      .reduce((sum, guest) => sum + (guest.giftAmount || 0), 0),
  );

  const totalGiftsKHR = computed(() =>
    guests.value
      .filter((g) => g.currency === "KHR")
      .reduce((sum, guest) => sum + (guest.giftAmount || 0), 0),
  );

  const totalExpenses = computed(() =>
    expenses.value.reduce((sum, exp) => sum + (exp.cost || 0), 0),
  );

  const pendingRegistrationsCount = computed(
    () =>
      pendingRegistrations.value.filter((r) => r.status === "pending").length,
  );

  // --- ACTIONS: VENUES ---
  const addVenue = async (venue) => {
    await addDoc(collection(db, "users", getUid(), "venues"), venue);
  };
  const updateVenue = async (id, data) => {
    await updateDoc(doc(db, "users", getUid(), "venues", id), data);
  };
  const removeVenue = async (id) => {
    await deleteDoc(doc(db, "users", getUid(), "venues", id));
  };

  const guestSyncState = computed(() => {
    if (error.value) return "error";
    if (!isOnline.value) return "offline";
    if (hasPendingGuestWrites.value) return "syncing";
    return "synced";
  });

  // --- ACTIONS: GUESTS ---
  async function addGuest(newGuest) {
    await addDoc(collection(db, "users", getUid(), "guests"), {
      ...newGuest,
      rev: 1,
      updatedAt: Date.now(),
      updatedBySession: sessionId,
    });
  }
  async function updateGuest(id, updatedData) {
    const current = guests.value.find((g) => g.id === id);
    const nextRev = ((current && Number(current.rev)) || 0) + 1;
    await updateDoc(doc(db, "users", getUid(), "guests", id), {
      ...updatedData,
      rev: nextRev,
      updatedAt: Date.now(),
      updatedBySession: sessionId,
    });
  }
  async function removeGuest(id) {
    await deleteDoc(doc(db, "users", getUid(), "guests", id));
  }

  // --- ACTIONS: EXPENSES ---
  async function addExpense(newExpense) {
    await addDoc(collection(db, "users", getUid(), "expenses"), newExpense);
  }
  async function updateExpense(id, updatedData) {
    await updateDoc(doc(db, "users", getUid(), "expenses", id), updatedData);
  }
  async function removeExpense(id) {
    await deleteDoc(doc(db, "users", getUid(), "expenses", id));
  }

  // --- ACTIONS: SETTINGS, TIMELINE & INCOME CONFIG ---
  async function saveMaxGuests(newMax) {
    await setDoc(
      doc(db, "users", getUid(), "settings", "general"),
      { maxGuests: newMax },
      { merge: true },
    );
  }

  async function saveTimelineEvents(newEvents) {
    const plainEvents = (newEvents || []).map((ev, idx) => ({
      id: String(ev.id || `ev-${Date.now()}-${idx}`),
      time: String(ev.time || "08:00"),
      period: String(ev.period || "Morning"),
      title: String(ev.title || ""),
      khmerTitle: String(ev.khmerTitle || ""),
      location: String(ev.location || ""),
      notes: String(ev.notes || ""),
      completed: Boolean(ev.completed),
    }));
    timelineEvents.value = plainEvents;
    await setDoc(
      doc(db, "users", getUid(), "settings", "general"),
      { timelineEvents: plainEvents },
      { merge: true },
    );
  }

  async function saveIncomeConfig(newConfig) {
    const plainConfig = {
      basis: newConfig?.basis === "party" ? "party" : "pax",
      tiers: cloneIncomeTiers(newConfig?.tiers),
    };
    incomeConfig.value = plainConfig;
    await setDoc(
      doc(db, "users", getUid(), "settings", "general"),
      { incomeConfig: plainConfig },
      { merge: true },
    );
  }

  function applyDisclaimerData(data) {
    if (!data) return;
    const text =
      typeof data.disclaimerText === "string" ? data.disclaimerText : "";
    const tsMs =
      typeof data.updatedAt?.toMillis === "function"
        ? data.updatedAt.toMillis()
        : typeof data.updatedAt?.seconds === "number"
          ? data.updatedAt.seconds * 1000
          : typeof data.updatedAtMs === "number"
            ? data.updatedAtMs
            : null;

    registrationDisclaimer.value = {
      text,
      updatedAt: data.updatedAt || tsMs,
      updatedAtMs: tsMs,
    };

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          DISCLAIMER_STORAGE_KEY,
          JSON.stringify({ text, updatedAtMs: tsMs }),
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  async function saveRegistrationDisclaimer(newText) {
    const cleanText = typeof newText === "string" ? newText.trim() : "";
    const nowMs = Date.now();
    const payload = {
      isSystemConfig: true,
      disclaimerText: cleanText,
      updatedAt: serverTimestamp(),
      updatedAtMs: nowMs,
      updatedBy: auth.currentUser?.email || "admin",
    };

    await setDoc(doc(db, "registrations", DISCLAIMER_DOC_ID), payload, {
      merge: true,
    });

    try {
      await setDoc(doc(db, "settings", "registration"), payload, {
        merge: true,
      });
    } catch {
      // Optional mirror collection if security rules restrict settings/registration
    }

    applyDisclaimerData({
      disclaimerText: cleanText,
      updatedAt: nowMs,
      updatedAtMs: nowMs,
    });
  }

  function dismissPendingApprovalAlert() {
    pendingApprovalAlert.value = null;
  }

  function initAdminFeatures() {
    const user = auth.currentUser;
    if (!user || !ADMIN_UIDS.includes(user.uid)) return;

    if (unsubRegistrations) {
      unsubRegistrations();
      unsubRegistrations = null;
    }

    let isInitialSnapshot = true;
    let knownPendingIds = new Set();

    unsubRegistrations = onSnapshot(
      collection(db, "registrations"),
      (snapshot) => {
        const rawDocs = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const disclaimerDoc = rawDocs.find(
          (d) => d.id === DISCLAIMER_DOC_ID || d.isSystemConfig === true,
        );
        if (disclaimerDoc) {
          applyDisclaimerData(disclaimerDoc);
        }

        const userRegistrations = rawDocs.filter(
          (d) => d.id !== DISCLAIMER_DOC_ID && d.isSystemConfig !== true,
        );
        const pendingOnly = userRegistrations.filter(
          (r) => r.status === "pending",
        );

        if (isInitialSnapshot) {
          isInitialSnapshot = false;
          knownPendingIds = new Set(pendingOnly.map((r) => r.id));

          if (pendingOnly.length > 0) {
            pendingApprovalAlert.value = {
              count: pendingOnly.length,
              isInitial: true,
            };
            const bodyText =
              pendingOnly.length === 1
                ? translate("nav.pendingApprovalsSingle")
                : translate("nav.pendingApprovalsPlural", {
                    count: pendingOnly.length,
                  });
            showBrowserNotification(
              translate("nav.pendingApprovalsTitle"),
              bodyText,
            );
          } else {
            pendingApprovalAlert.value = null;
          }
        } else {
          const newlyPending = pendingOnly.filter(
            (r) => !knownPendingIds.has(r.id),
          );
          knownPendingIds = new Set(pendingOnly.map((r) => r.id));

          if (pendingOnly.length === 0) {
            pendingApprovalAlert.value = null;
          } else if (newlyPending.length > 0) {
            const latestName = newlyPending[0]?.fullName || "User";
            pendingApprovalAlert.value = {
              count: pendingOnly.length,
              latestName,
              isInitial: false,
            };
            showBrowserNotification(
              translate("nav.newPendingTitle"),
              translate("nav.newPendingBody", { name: latestName }),
            );
          } else if (pendingApprovalAlert.value) {
            pendingApprovalAlert.value = {
              ...pendingApprovalAlert.value,
              count: pendingOnly.length,
            };
          }
        }

        pendingRegistrations.value = userRegistrations;
      },
      (err) => {
        console.error("Firestore listener error (registrations):", err);
      },
    );
  }

  function showBrowserNotification(title, body) {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "granted") {
      new Notification(title, { body });
    } else if (Notification.permission !== "denied") {
      Notification.requestPermission().then((p) => {
        if (p === "granted") new Notification(title, { body });
      });
    }
  }

  return {
    guests,
    expenses,
    venues,
    timelineEvents,
    incomeConfig,
    isLoading,
    error,
    guestSyncState,
    sessionId,
    maxGuests,
    totalGuests,
    totalGiftsUSD,
    totalGiftsKHR,
    totalExpenses,
    initData,
    clearData,
    addGuest,
    updateGuest,
    removeGuest,
    saveMaxGuests,
    saveTimelineEvents,
    saveIncomeConfig,
    addExpense,
    removeExpense,
    updateExpense,
    addVenue,
    updateVenue,
    removeVenue,
    pendingRegistrations,
    pendingRegistrationsCount,
    pendingApprovalAlert,
    dismissPendingApprovalAlert,
    registrationDisclaimer,
    applyDisclaimerData,
    saveRegistrationDisclaimer,
    initAdminFeatures,
    ADMIN_UIDS,
  };
});
