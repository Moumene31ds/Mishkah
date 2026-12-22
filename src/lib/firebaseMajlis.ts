import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';

export type JuzState = 'available' | 'reading' | 'completed';

export interface JuzEntry {
  status: JuzState;
  ownerId?: string;
  ownerName?: string;
  orbColor?: string;
  updatedAt: number;
}

export interface MajlisRoom {
  id: string;
  title: string;
  hostId: string;
  hostName: string;
  khatmahCycle: number;
  createdAt: number;
  updatedAt: number;
  juzStatus: Record<string, JuzEntry>;
}

export interface MajlisParticipant {
  uid: string;
  name: string;
  orbColor: string;
  currentJuz: number;
  completedJuzCount: number;
  isOnline: boolean;
  lastSeen: number;
  lastCompletedAt?: number;
}

const ORB_PALETTE = [
  '#fbbf24',
  '#34d399',
  '#60a5fa',
  '#f472b6',
  '#a78bfa',
  '#2dd4bf',
  '#fb923c',
  '#e879f9',
];

const LOCAL_STORAGE_KEY = 'mishkah_local_majlis_rooms_v1';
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

export function pickOrbColor(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return ORB_PALETTE[sum % ORB_PALETTE.length];
}

export function sanitizeRoomCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
  // Guarantee >= 3 chars to strictly satisfy Firestore isValidRoomId(roomId)
  return cleaned.length >= 3 ? cleaned : 'RAMADAN-1448';
}

export function generateMajlisRoomCode(prefix = 'MAJLIS'): string {
  const safePrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 10) || 'MAJLIS';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  // 9 chars from 32-char alphabet => 45 bits of entropy (prevents room code guessing/enumeration)
  const suffixLen = 9;
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint8Array(suffixLen);
    crypto.getRandomValues(arr);
    for (let i = 0; i < suffixLen; i++) {
      suffix += chars[arr[i] % chars.length];
    }
  } else {
    for (let i = 0; i < suffixLen; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `${safePrefix}-${suffix}`;
}

function createInitialJuzMap(): Record<string, JuzEntry> {
  const now = Date.now();
  const map: Record<string, JuzEntry> = {};
  for (let i = 1; i <= 30; i++) {
    map[String(i)] = { status: 'available', updatedAt: now };
  }
  return map;
}

function createCleanLocalRoom(
  roomId: string,
  hostUid: string,
  hostName: string,
  customTitle?: string
): {
  room: MajlisRoom;
  participants: Record<string, MajlisParticipant>;
} {
  const now = Date.now();
  const room: MajlisRoom = {
    id: roomId,
    title: customTitle?.trim().slice(0, 80) || `مجلس ${roomId}`,
    hostId: hostUid,
    hostName: hostName.trim().slice(0, 40) || 'مضيف المجلس',
    khatmahCycle: 1,
    createdAt: now,
    updatedAt: now,
    juzStatus: createInitialJuzMap(),
  };
  const creator: MajlisParticipant = {
    uid: hostUid,
    name: room.hostName,
    orbColor: pickOrbColor(hostUid),
    currentJuz: 1,
    completedJuzCount: 0,
    isOnline: true,
    lastSeen: now,
  };
  return { room, participants: { [hostUid]: creator } };
}

function createDefaultDemoRoom(
  roomId: string,
  hostName = 'أبو عبدالله'
): {
  room: MajlisRoom;
  participants: MajlisParticipant[];
} {
  const now = Date.now();
  const juzStatus = createInitialJuzMap();
  juzStatus['1'] = { status: 'completed', ownerId: 'demo-1', ownerName: 'فاطمة', orbColor: '#34d399', updatedAt: now - 320000 };
  juzStatus['2'] = { status: 'completed', ownerId: 'demo-2', ownerName: 'يوسف', orbColor: '#fbbf24', updatedAt: now - 210000 };
  juzStatus['3'] = { status: 'reading', ownerId: 'demo-1', ownerName: 'فاطمة', orbColor: '#34d399', updatedAt: now - 90000 };
  juzStatus['18'] = { status: 'reading', ownerId: 'demo-3', ownerName: 'مريم', orbColor: '#a78bfa', updatedAt: now - 60000 };
  juzStatus['30'] = { status: 'completed', ownerId: 'demo-4', ownerName: 'عمر', orbColor: '#60a5fa', updatedAt: now - 150000 };

  const room: MajlisRoom = {
    id: roomId,
    title: 'مجلس العائلة والصحبة المبارك',
    hostId: 'demo-host',
    hostName,
    khatmahCycle: 1,
    createdAt: now - 86400000,
    updatedAt: now,
    juzStatus,
  };

  const participants: MajlisParticipant[] = [
    { uid: 'demo-1', name: 'فاطمة', orbColor: '#34d399', currentJuz: 3, completedJuzCount: 1, isOnline: true, lastSeen: now },
    { uid: 'demo-2', name: 'يوسف', orbColor: '#fbbf24', currentJuz: 4, completedJuzCount: 1, isOnline: true, lastSeen: now },
    { uid: 'demo-3', name: 'مريم', orbColor: '#a78bfa', currentJuz: 18, completedJuzCount: 0, isOnline: true, lastSeen: now },
    { uid: 'demo-4', name: 'عمر', orbColor: '#60a5fa', currentJuz: 30, completedJuzCount: 1, isOnline: true, lastSeen: now },
  ];

  return { room, participants };
}

interface LocalStorePayload {
  rooms: Record<string, { room: MajlisRoom; participants: Record<string, MajlisParticipant> }>;
}

function readLocalStore(): LocalStorePayload {
  if (typeof window === 'undefined') return { rooms: {} };
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LocalStorePayload;
  } catch {
    // Ignore corrupt local state
  }
  const seeded = createDefaultDemoRoom('RAMADAN-1448');
  const payload: LocalStorePayload = {
    rooms: {
      'RAMADAN-1448': {
        room: seeded.room,
        participants: Object.fromEntries(seeded.participants.map((p) => [p.uid, p])),
      },
    },
  };
  writeLocalStore(payload);
  return payload;
}

function writeLocalStore(payload: LocalStorePayload) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota
  }
}

function broadcastLocalChange(roomId: string) {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
  try {
    const ch = new BroadcastChannel('mishkah_majlis_sync');
    ch.postMessage({ roomId, ts: Date.now() });
    ch.close();
  } catch {
    // Ignore
  }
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

export class MajlisService {
  private roomId = 'RAMADAN-1448';
  private userName = 'أنت';
  private currentUid = getLocalUserId();
  private currentMode: 'firebase' | 'local-sync' = 'local-sync';
  private unsubs: Array<() => void> = [];
  private bc: BroadcastChannel | null = null;

  getCurrentUid(): string {
    if (this.currentMode === 'firebase') {
      const liveUid = getFirebaseClients()?.auth.currentUser?.uid;
      if (liveUid) {
        this.currentUid = liveUid;
        return liveUid;
      }
    }
    return this.currentUid;
  }

  async joinRoom(
    roomIdInput: string,
    userNameInput: string,
    roomTitleIfNew?: string
  ): Promise<{ mode: 'firebase' | 'local-sync'; uid: string; roomId: string }> {
    const cleanRoomId = sanitizeRoomCode(roomIdInput);
    const cleanName = userNameInput.trim().slice(0, 40) || 'ضيف كريم';
    this.roomId = cleanRoomId;
    this.userName = cleanName;

    const clients = getFirebaseClients();
    if (clients) {
      try {
        if (typeof clients.auth.authStateReady === 'function') {
          await clients.auth.authStateReady();
        }
        const cred = clients.auth.currentUser
          ? { user: clients.auth.currentUser }
          : await signInAnonymously(clients.auth);
        const uid = cred.user.uid;
        this.currentUid = uid;
        this.currentMode = 'firebase';
        const roomRef = doc(clients.db, 'majlis_rooms', cleanRoomId);
        const snap = await getDoc(roomRef);
        const now = Date.now();
        const participantRef = doc(clients.db, 'majlis_rooms', cleanRoomId, 'participants', uid);

        if (!snap.exists()) {
          const batch = writeBatch(clients.db);
          const newRoom: MajlisRoom = {
            id: cleanRoomId,
            title: roomTitleIfNew?.trim().slice(0, 80) || `مجلس ${cleanRoomId}`,
            hostId: uid,
            hostName: cleanName,
            khatmahCycle: 1,
            createdAt: now,
            updatedAt: now,
            juzStatus: {},
          };
          batch.set(roomRef, newRoom);
          batch.set(participantRef, {
            uid,
            name: cleanName,
            orbColor: pickOrbColor(uid),
            currentJuz: 1,
            completedJuzCount: 0,
            isOnline: true,
            lastSeen: now,
          });
          await batch.commit();
        } else {
          const existingPart = await getDoc(participantRef);
          const prevData = existingPart.exists()
            ? (existingPart.data() as Partial<MajlisParticipant>)
            : null;
          await setDoc(
            participantRef,
            {
              uid,
              name: cleanName,
              orbColor: prevData?.orbColor || pickOrbColor(uid),
              currentJuz: prevData?.currentJuz || 1,
              completedJuzCount: prevData?.completedJuzCount || 0,
              isOnline: true,
              lastSeen: now,
              ...(prevData?.lastCompletedAt ? { lastCompletedAt: prevData.lastCompletedAt } : {}),
            },
            { merge: true }
          );
        }

        this.currentMode = 'firebase';
        return { mode: 'firebase', uid, roomId: cleanRoomId };
      } catch {
        // Fall through cleanly to local-sync room if Firebase auth/network fails
      }
    }

    const uid = getLocalUserId();
    this.currentUid = uid;
    this.currentMode = 'local-sync';
    const store = readLocalStore();
    const now = Date.now();

    if (!store.rooms[cleanRoomId]) {
      if (cleanRoomId === 'RAMADAN-1448') {
        const seeded = createDefaultDemoRoom(cleanRoomId, cleanName);
        if (roomTitleIfNew?.trim()) {
          seeded.room.title = roomTitleIfNew.trim().slice(0, 80);
        }
        store.rooms[cleanRoomId] = {
          room: seeded.room,
          participants: Object.fromEntries(seeded.participants.map((p) => [p.uid, p])),
        };
      } else {
        store.rooms[cleanRoomId] = createCleanLocalRoom(
          cleanRoomId,
          uid,
          cleanName,
          roomTitleIfNew
        );
      }
    }

    const existing = store.rooms[cleanRoomId].participants[uid];
    store.rooms[cleanRoomId].participants[uid] = {
      uid,
      name: cleanName,
      orbColor: existing?.orbColor || pickOrbColor(uid),
      currentJuz: existing?.currentJuz || 1,
      completedJuzCount: existing?.completedJuzCount || 0,
      isOnline: true,
      lastSeen: now,
      ...(existing?.lastCompletedAt ? { lastCompletedAt: existing.lastCompletedAt } : {}),
    };
    writeLocalStore(store);
    broadcastLocalChange(cleanRoomId);

    return { mode: 'local-sync', uid, roomId: cleanRoomId };
  }

  async leaveCurrentRoom(): Promise<void> {
    const now = Date.now();
    if (this.currentMode === 'firebase') {
      const clients = getFirebaseClients();
      if (clients && this.currentUid && this.roomId) {
        try {
          const partRef = doc(clients.db, 'majlis_rooms', this.roomId, 'participants', this.currentUid);
          await updateDoc(partRef, { isOnline: false, lastSeen: now });
        } catch {
          // Ignore offline leave
        }
      }
    } else {
      const store = readLocalStore();
      const entry = store.rooms[this.roomId];
      if (entry?.participants[this.currentUid]) {
        entry.participants[this.currentUid].isOnline = false;
        entry.participants[this.currentUid].lastSeen = now;
        writeLocalStore(store);
        broadcastLocalChange(this.roomId);
      }
    }
  }

  subscribeRoom(
    roomId: string,
    mode: 'firebase' | 'local-sync',
    onUpdate: (room: MajlisRoom, participants: MajlisParticipant[]) => void
  ): () => void {
    this.disposeListeners();
    this.roomId = roomId;
    this.currentMode = mode;

    if (mode === 'firebase') {
      const clients = getFirebaseClients();
      if (clients) {
        let latestRoom: MajlisRoom | null = null;
        let latestParticipants: MajlisParticipant[] = [];
        let fellBackLocal = false;

        const emitIfReady = () => {
          if (latestRoom) onUpdate(latestRoom, latestParticipants);
        };

        const fallbackToLocalSync = () => {
          if (fellBackLocal) return;
          fellBackLocal = true;
          this.disposeListeners();
          this.currentMode = 'local-sync';
          const store = readLocalStore();
          if (!store.rooms[roomId]) {
            store.rooms[roomId] =
              roomId === 'RAMADAN-1448'
                ? (() => {
                    const s = createDefaultDemoRoom(roomId, this.userName);
                    return {
                      room: s.room,
                      participants: Object.fromEntries(s.participants.map((p) => [p.uid, p])),
                    };
                  })()
                : createCleanLocalRoom(roomId, this.currentUid, this.userName);
            writeLocalStore(store);
          }
          const pushFallbackLocal = () => {
            const latestStore = readLocalStore();
            const entry = latestStore.rooms[roomId];
            if (entry) onUpdate(entry.room, Object.values(entry.participants));
          };
          pushFallbackLocal();
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            this.bc = new BroadcastChannel('mishkah_majlis_sync');
            this.bc.onmessage = (ev) => {
              if (ev.data?.roomId === roomId) pushFallbackLocal();
            };
          }
          const onLocalStorage = (ev: StorageEvent) => {
            if (ev.key === LOCAL_STORAGE_KEY) pushFallbackLocal();
          };
          window.addEventListener('storage', onLocalStorage);
          this.unsubs.push(() => {
            window.removeEventListener('storage', onLocalStorage);
            this.bc?.close();
            this.bc = null;
          });
        };

        const unsubRoom = onSnapshot(
          doc(clients.db, 'majlis_rooms', roomId),
          (snap) => {
            if (snap.exists()) {
              latestRoom = snap.data() as MajlisRoom;
              emitIfReady();
            }
          },
          () => {
            fallbackToLocalSync();
          }
        );

        const partsQ = query(
          collection(clients.db, 'majlis_rooms', roomId, 'participants'),
          orderBy('lastSeen', 'desc'),
          limit(50)
        );
        const unsubParts = onSnapshot(
          partsQ,
          (snap) => {
            latestParticipants = snap.docs.map((d) => d.data() as MajlisParticipant);
            emitIfReady();
          },
          () => {
            fallbackToLocalSync();
          }
        );

        // Throttled presence heartbeat (180s, skipped while tab is hidden) to prevent O(N^2) Firestore read storms!
        const heartbeatId = window.setInterval(() => {
          if (fellBackLocal || (typeof document !== 'undefined' && document.hidden)) return;
          const activeUid = clients.auth.currentUser?.uid || this.currentUid;
          if (!activeUid) return;
          this.currentUid = activeUid;
          const partRef = doc(clients.db, 'majlis_rooms', roomId, 'participants', activeUid);
          void updateDoc(partRef, { isOnline: true, lastSeen: Date.now() }).catch(() => {});
        }, 180_000);

        this.unsubs.push(unsubRoom, unsubParts, () => clearInterval(heartbeatId));
        return () => this.disposeListeners();
      }
    }

    let lastLocalDigest = '';
    const pushLocal = () => {
      const store = readLocalStore();
      const entry = store.rooms[roomId];
      if (entry) {
        const digest = JSON.stringify(entry);
        if (digest === lastLocalDigest) return;
        lastLocalDigest = digest;
        onUpdate(entry.room, Object.values(entry.participants));
      }
    };

    pushLocal();

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.bc = new BroadcastChannel('mishkah_majlis_sync');
      this.bc.onmessage = (ev) => {
        if (ev.data?.roomId === roomId) pushLocal();
      };
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === LOCAL_STORAGE_KEY) pushLocal();
    };
    window.addEventListener('storage', onStorage);

    const interval = window.setInterval(pushLocal, 4000);
    this.unsubs.push(() => {
      window.removeEventListener('storage', onStorage);
      clearInterval(interval);
      this.bc?.close();
      this.bc = null;
    });

    return () => this.disposeListeners();
  }

  /**
   * Atomically transitions a Juz status using Firestore runTransaction to prevent race conditions
   * and respect strict ownership rules (only owner or host can modify an occupied Juz).
   */
  async updateJuzStatus(
    roomId: string,
    juzNumber: number,
    nextStatus: JuzState,
    mode: 'firebase' | 'local-sync'
  ): Promise<{
    completedKhatmah: boolean;
    rejectedByOwnership?: boolean;
    rejectedByReadingLimit?: boolean;
    syncFailed?: boolean;
  }> {
    if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30) {
      return { completedKhatmah: false };
    }
    const key = String(juzNumber);
    const now = Date.now();
    const effectiveMode = this.currentMode === 'local-sync' ? 'local-sync' : mode;
    const STALE_READING_MS = 12 * 60 * 60 * 1000;

    if (effectiveMode === 'firebase') {
      const clients = getFirebaseClients();
      if (clients) {
        try {
          const activeUid = clients.auth.currentUser?.uid || this.currentUid;
          if (!activeUid) return { completedKhatmah: false, syncFailed: true };
          this.currentUid = activeUid;
          const orbColor = pickOrbColor(activeUid);
          const roomRef = doc(clients.db, 'majlis_rooms', roomId);
          const partRef = doc(clients.db, 'majlis_rooms', roomId, 'participants', activeUid);

          const txResult = await runTransaction(clients.db, async (tx) => {
            const roomSnap = await tx.get(roomRef);
            const partSnap = await tx.get(partRef);
            if (!roomSnap.exists()) return { completedKhatmah: false };

            const room = roomSnap.data() as MajlisRoom;
            const currentEntry = room.juzStatus?.[key];
            const isHost = room.hostId === activeUid;
            const isStaleReading =
              currentEntry?.status === 'reading' &&
              typeof currentEntry.updatedAt === 'number' &&
              now - currentEntry.updatedAt > STALE_READING_MS;

            // Respect ownership: non-host cannot hijack someone else's active reading/completed Juz
            if (
              !isHost &&
              currentEntry &&
              currentEntry.status !== 'available' &&
              currentEntry.ownerId &&
              currentEntry.ownerId !== activeUid &&
              !isStaleReading
            ) {
              return { completedKhatmah: false, rejectedByOwnership: true };
            }

            // Anti-hoarding cap: non-host participant can hold at most 3 simultaneous 'reading' Juz
            if (!isHost && nextStatus === 'reading') {
              const myActiveReadingCount = Object.entries(room.juzStatus || {}).filter(
                ([k, entry]) =>
                  k !== key && entry?.status === 'reading' && entry?.ownerId === activeUid
              ).length;
              if (myActiveReadingCount >= 3) {
                return { completedKhatmah: false, rejectedByReadingLimit: true };
              }
            }

            const wasAlreadyCompleted = currentEntry?.status === 'completed';

            const nextJuzMap = { ...(room.juzStatus || {}) };
            nextJuzMap[key] =
              nextStatus === 'available'
                ? { status: 'available', updatedAt: now }
                : {
                    status: nextStatus,
                    ownerId: activeUid,
                    ownerName: this.userName,
                    orbColor,
                    updatedAt: now,
                  };

            const allDone = Array.from({ length: 30 }, (_, idx) => String(idx + 1)).every(
              (k) => nextJuzMap[k]?.status === 'completed'
            );

            if (allDone) {
              tx.update(roomRef, {
                juzStatus: {},
                khatmahCycle: room.khatmahCycle + 1,
                updatedAt: now,
              });
            } else {
              tx.update(roomRef, {
                [`juzStatus.${key}`]: nextJuzMap[key],
                khatmahCycle: room.khatmahCycle,
                updatedAt: now,
              });
            }

            if (partSnap.exists()) {
              const prevCompleted = (partSnap.data()?.completedJuzCount as number) || 0;
              tx.update(partRef, {
                currentJuz: juzNumber,
                isOnline: true,
                lastSeen: now,
                ...(nextStatus === 'completed' && !wasAlreadyCompleted
                  ? {
                      completedJuzCount: Math.min(3000, prevCompleted + 1),
                      lastCompletedAt: now,
                    }
                  : {}),
              });
            }

            return { completedKhatmah: allDone };
          });

          return txResult;
        } catch {
          return { completedKhatmah: false, syncFailed: true };
        }
      }
    }

    const store = readLocalStore();
    const entry = store.rooms[roomId];
    if (!entry) return { completedKhatmah: false };

    const currentEntry = entry.room.juzStatus[key];
    const isHost = entry.room.hostId === this.currentUid;
    if (
      !isHost &&
      currentEntry &&
      currentEntry.status !== 'available' &&
      currentEntry.ownerId &&
      currentEntry.ownerId !== this.currentUid &&
      !currentEntry.ownerId.startsWith('demo-')
    ) {
      return { completedKhatmah: false, rejectedByOwnership: true };
    }

    if (!isHost && nextStatus === 'reading') {
      const myActiveReadingCount = Object.entries(entry.room.juzStatus || {}).filter(
        ([k, j]) => k !== key && j?.status === 'reading' && j?.ownerId === this.currentUid
      ).length;
      if (myActiveReadingCount >= 3) {
        return { completedKhatmah: false, rejectedByReadingLimit: true };
      }
    }

    const wasAlreadyCompletedLocal = currentEntry?.status === 'completed';
    const localOrbColor = pickOrbColor(this.currentUid);

    entry.room.juzStatus[key] =
      nextStatus === 'available'
        ? { status: 'available', updatedAt: now }
        : {
            status: nextStatus,
            ownerId: this.currentUid,
            ownerName: this.userName,
            orbColor: localOrbColor,
            updatedAt: now,
          };

    const allDone = Array.from({ length: 30 }, (_, idx) => String(idx + 1)).every(
      (k) => entry.room.juzStatus[k]?.status === 'completed'
    );

    if (allDone) {
      entry.room.khatmahCycle += 1;
      entry.room.juzStatus = createInitialJuzMap();
    }
    entry.room.updatedAt = now;

    const p = entry.participants[this.currentUid];
    if (p) {
      p.currentJuz = juzNumber;
      p.isOnline = true;
      p.lastSeen = now;
      if (nextStatus === 'completed' && !wasAlreadyCompletedLocal) {
        p.completedJuzCount += 1;
        p.lastCompletedAt = now;
      }
    }

    writeLocalStore(store);
    broadcastLocalChange(roomId);
    return { completedKhatmah: allDone };
  }

  async updateRoomTitle(
    roomId: string,
    newTitle: string,
    mode: 'firebase' | 'local-sync'
  ): Promise<boolean> {
    const cleanTitle = newTitle.trim().slice(0, 80);
    if (!cleanTitle) return false;
    const now = Date.now();

    if (mode === 'firebase') {
      const clients = getFirebaseClients();
      if (clients) {
        try {
          const roomRef = doc(clients.db, 'majlis_rooms', roomId);
          await updateDoc(roomRef, { title: cleanTitle, updatedAt: now });
          return true;
        } catch {
          return false;
        }
      }
    }

    const store = readLocalStore();
    const entry = store.rooms[roomId];
    if (!entry) return false;
    entry.room.title = cleanTitle;
    entry.room.updatedAt = now;
    writeLocalStore(store);
    broadcastLocalChange(roomId);
    return true;
  }

  disposeListeners() {
    this.unsubs.forEach((fn) => fn());
    this.unsubs = [];
  }
}

export const majlisService = new MajlisService();
