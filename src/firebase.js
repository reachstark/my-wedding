
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore"
import { getAuth } from "firebase/auth"

const firebaseConfig = {
  apiKey: "AIzaSyDpZ-03YGWz31WXh0s9ihucGmoDFsoWkC0",
  authDomain: "reach-wedding.firebaseapp.com",
  projectId: "reach-wedding",
  storageBucket: "reach-wedding.firebasestorage.app",
  messagingSenderId: "137217680382",
  appId: "1:137217680382:web:892e9d5b1065aded4c56af",
  measurementId: "G-PQKN53ZJED"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig)
export const db = getFirestore(app)
export const auth = getAuth(app)