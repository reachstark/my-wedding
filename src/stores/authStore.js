import { defineStore } from "pinia";
import { ref } from "vue";
import { auth } from "@/firebase";
import { useWeddingStore } from "@/stores/weddingStore";
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";

export const useAuthStore = defineStore("auth", () => {
  const user = ref(null);

  const isAuthReady = ref(false);

  // Listen for login/logout events in real-time
  onAuthStateChanged(auth, (currentUser) => {
    user.value = currentUser;
    isAuthReady.value = true;
  });

  async function login(email, password) {
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function changePassword(currentPassword, newPassword) {
    const currentUser = auth.currentUser;
    if (!currentUser || !currentUser.email) {
      const err = new Error("No authenticated user found.");
      err.code = "auth/no-current-user";
      throw err;
    }

    const credential = EmailAuthProvider.credential(
      currentUser.email,
      currentPassword,
    );
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPassword);
  }

  async function logout() {
    const weddingStore = useWeddingStore();
    weddingStore.clearData();
    await signOut(auth);
  }

  return { user, isAuthReady, login, changePassword, logout };
});
