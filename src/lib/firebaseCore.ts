import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const LOCAL_UID_KEY = 'mishkah_local_uid_v1';

export function isFirebaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  );
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseClients(): { db: Firestore; auth: Auth } | null {
  if (typeof window === 'undefined' || !isFirebaseConfigured()) return null;
  if (!cachedApp) {
    cachedApp =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
            authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
            projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
            storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
            messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
            appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
          });
    cachedDb = getFirestore(cachedApp);
    cachedAuth = getAuth(cachedApp);
  }
  if (!cachedDb || !cachedAuth) return null;
  return { db: cachedDb, auth: cachedAuth };
}

let memoryFallbackUid: string | null = null;

export function getLocalUserId(): string {
  if (typeof window === 'undefined') return 'local-guest';
  try {
    const existing = localStorage.getItem(LOCAL_UID_KEY);
    if (existing) return existing;
  } catch {
    if (memoryFallbackUid) return memoryFallbackUid;
  }
  let id: string;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(10);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    id = `mishkah-${hex}`;
  } else {
    id = `mishkah-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  memoryFallbackUid = id;
  try {
    localStorage.setItem(LOCAL_UID_KEY, id);
  } catch {
    // Ignore strict private browsing storage restrictions
  }
  return id;
}

export async function getClientFirebaseIdToken(): Promise<string | null> {
  const clients = getFirebaseClients();
  if (!clients) return null;
  try {
    if (typeof clients.auth.authStateReady === 'function') {
      await clients.auth.authStateReady();
    }
    let user = clients.auth.currentUser;
    if (!user) {
      const cred = await signInAnonymously(clients.auth);
      user = cred.user;
    }
    return await user.getIdToken();
  } catch {
    return null;
  }
}
