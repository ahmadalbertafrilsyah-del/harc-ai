import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, browserLocalPersistence, setPersistence, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const CBT_APP_NAME = "cbt";

/**
 * Instance Firebase App kedua khusus modul CBT publik.
 * Memisahkan sesi peserta CBT dari sesi portal guru/admin di browser yang sama.
 */
function getOrInitCbtApp(): FirebaseApp {
  const existing = getApps().find((a) => a.name === CBT_APP_NAME);
  if (existing) return existing;
  try {
    return getApp(CBT_APP_NAME);
  } catch {
    return initializeApp(firebaseConfig, CBT_APP_NAME);
  }
}

export const cbtApp: FirebaseApp = getOrInitCbtApp();
export const authCbt: Auth = getAuth(cbtApp);
export const dbCbt: Firestore = getFirestore(cbtApp);

if (typeof window !== "undefined") {
  void setPersistence(authCbt, browserLocalPersistence).catch(() => {});
}
