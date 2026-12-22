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
} from "firebase/firestore";
import {
  cloneIncomeTiers,
  createDefaultTimeline,
} from "@/constants/weddingDefaults";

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

  function initAdminFeatures() {
    const user = auth.currentUser;
    if (!user || !ADMIN_UIDS.includes(user.uid)) return;

    if (unsubRegistrations) {
      unsubRegistrations();
      unsubRegistrations = null;
    }

    unsubRegistrations = onSnapshot(
      collection(db, "registrations"),
      (snapshot) => {
        const newData = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        if (newData.length > pendingRegistrations.value.length) {
          showBrowserNotification(
            "New Registration",
            "A user is waiting for approval.",
          );
        }

        pendingRegistrations.value = newData;
      },
      (err) => {
        console.error("Firestore listener error (registrations):", err);
      },
    );
  }

  function showBrowserNotification(title, body) {
    if (!("Notification" in window)) return;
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
    initAdminFeatures,
    ADMIN_UIDS,
  };
});
