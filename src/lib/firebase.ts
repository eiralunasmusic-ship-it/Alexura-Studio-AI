import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { SubtitleCue } from '../types/studio';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

function isConfiguredFirebase(): boolean {
  return Boolean(
    firebaseConfig?.projectId &&
      firebaseConfig.projectId !== 'remixed-project-id' &&
      firebaseConfig.apiKey
  );
}

export function getFirebaseClient(): {
  app: FirebaseApp | null;
  auth: Auth | null;
  db: Firestore | null;
  googleProvider: GoogleAuthProvider | null;
  configured: boolean;
} {
  if (!isConfiguredFirebase()) {
    return {
      app: null,
      auth: null,
      db: null,
      googleProvider: null,
      configured: false,
    };
  }

  if (!appInstance) {
    appInstance = getApps().length ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance =
      firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
        ? getFirestore(appInstance, firebaseConfig.firestoreDatabaseId)
        : getFirestore(appInstance);
    googleProviderInstance = new GoogleAuthProvider();
    googleProviderInstance.setCustomParameters({ prompt: 'select_account' });
  }

  return {
    app: appInstance,
    auth: authInstance,
    db: dbInstance,
    googleProvider: googleProviderInstance,
    configured: true,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const { auth } = getFirebaseClient();
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  const { db, configured } = getFirebaseClient();
  if (!configured || !db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export async function signInWithGooglePopup(): Promise<{
  user: FirebaseUser;
  idToken: string;
}> {
  const { auth, googleProvider, configured } = getFirebaseClient();
  if (!configured || !auth || !googleProvider) {
    throw new Error('Firebase Authentication is not configured.');
  }
  const result = await signInWithPopup(auth, googleProvider);
  const idToken = await result.user.getIdToken();
  return { user: result.user, idToken };
}

export async function signOutFirebase(): Promise<void> {
  const { auth } = getFirebaseClient();
  if (auth) {
    await firebaseSignOut(auth);
  }
}

export async function syncFirestorePreference(
  userId: string,
  prefs: Record<string, unknown>
): Promise<void> {
  const { db, auth } = getFirebaseClient();
  if (!db || !auth?.currentUser || auth.currentUser.uid !== userId) return;
  const path = `users/${userId}/preferences/default`;
  try {
    await setDoc(doc(db, 'users', userId, 'preferences', 'default'), {
      ...prefs,
      userId,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncFirestoreProject(
  projectId: string,
  payload: Record<string, unknown>
): Promise<void> {
  const { db, auth } = getFirebaseClient();
  if (!db || !auth?.currentUser) return;
  const path = `projects/${projectId}`;
  try {
    await setDoc(doc(db, 'projects', projectId), payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFirestoreProject(projectId: string): Promise<void> {
  const { db, auth } = getFirebaseClient();
  if (!db || !auth?.currentUser) return;
  const path = `projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function sanitizeFirestoreId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

export async function loadFirestoreSubtitles(projectId: string): Promise<SubtitleCue[] | null> {
  const { db, auth } = getFirebaseClient();
  const uid = auth?.currentUser?.uid;
  if (!db || !uid) return null;

  const safeProjectId = sanitizeFirestoreId(projectId, 'proj');
  const path = `projects/${safeProjectId}/subtitles`;
  try {
    const q = query(
      collection(db, 'projects', safeProjectId, 'subtitles'),
      where('ownerId', '==', uid),
      where('projectId', '==', safeProjectId),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const cues: SubtitleCue[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      cues.push({
        id: typeof d.id === 'string' ? d.id : docSnap.id,
        startTimecode: String(d.startTimecode || '00:00:00:00'),
        endTimecode: String(d.endTimecode || '00:00:04:00'),
        sourceText: String(d.sourceText || ''),
        sourceLanguage: String(d.sourceLanguage || 'en'),
        translations:
          d.translations && typeof d.translations === 'object'
            ? (d.translations as Record<string, string>)
            : {},
        ...(Array.isArray(d.syllables) ? { syllables: d.syllables.map(String) } : {}),
        ...(d.status === 'PLAYED' || d.status === 'ACTIVE' || d.status === 'UPCOMING'
          ? { status: d.status }
          : {}),
      });
    });
    return cues.sort((a, b) => a.startTimecode.localeCompare(b.startTimecode));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncFirestoreSubtitles(
  projectId: string,
  cues: SubtitleCue[],
  projectMeta?: { title?: string; workspaceId?: string }
): Promise<void> {
  const { db, auth } = getFirebaseClient();
  const currentUser = auth?.currentUser;
  if (!db || !currentUser || !currentUser.emailVerified) return;

  const uid = currentUser.uid;
  const safeProjectId = sanitizeFirestoreId(projectId, 'proj');
  const safeWorkspaceId = sanitizeFirestoreId(
    projectMeta?.workspaceId || `ws-${uid.slice(0, 12)}`,
    'ws'
  );
  const nowIso = new Date().toISOString();

  // Ensure parent workspace and project documents exist so Master Gate rules succeed
  const wsRef = doc(db, 'workspaces', safeWorkspaceId);
  try {
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      await setDoc(wsRef, {
        id: safeWorkspaceId,
        name: 'Alexura Cloud Studio',
        ownerId: uid,
        nodeRegion: 'EU-WEST-3',
        createdAt: nowIso,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${safeWorkspaceId}`);
  }

  const projRef = doc(db, 'projects', safeProjectId);
  try {
    const projSnap = await getDoc(projRef);
    if (!projSnap.exists()) {
      await setDoc(projRef, {
        id: safeProjectId,
        ownerId: uid,
        workspaceId: safeWorkspaceId,
        title: (projectMeta?.title || 'Studio Production').slice(0, 120),
        status: 'ready',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${safeProjectId}`);
  }

  const subColPath = `projects/${safeProjectId}/subtitles`;
  try {
    const boundedCues = cues.slice(0, 100);
    const batch = writeBatch(db);
    const keepIds = new Set<string>();

    for (const cue of boundedCues) {
      const cueId = sanitizeFirestoreId(cue.id, 'sub');
      keepIds.add(cueId);
      const safeTranslations: Record<string, string> = {};
      for (const [lang, text] of Object.entries(cue.translations || {}).slice(0, 10)) {
        if (typeof text === 'string' && text.trim()) {
          safeTranslations[lang.slice(0, 32)] = text.trim().slice(0, 800);
        }
      }
      const docPayload: Record<string, unknown> = {
        id: cueId,
        projectId: safeProjectId,
        ownerId: uid,
        startTimecode: (cue.startTimecode || '00:00:00:00').slice(0, 32),
        endTimecode: (cue.endTimecode || '00:00:04:00').slice(0, 32),
        sourceText: (cue.sourceText || ' ').trim().slice(0, 600) || ' ',
        sourceLanguage: (cue.sourceLanguage || 'en').slice(0, 32),
        translations: safeTranslations,
        updatedAt: nowIso,
      };
      if (Array.isArray(cue.syllables) && cue.syllables.length > 0) {
        docPayload.syllables = cue.syllables.slice(0, 24).map((s) => String(s).slice(0, 64));
      }
      if (cue.status === 'PLAYED' || cue.status === 'ACTIVE' || cue.status === 'UPCOMING') {
        docPayload.status = cue.status;
      }
      batch.set(doc(db, 'projects', safeProjectId, 'subtitles', cueId), docPayload);
    }

    const existingSnap = await getDocs(
      query(
        collection(db, 'projects', safeProjectId, 'subtitles'),
        where('ownerId', '==', uid),
        where('projectId', '==', safeProjectId),
        limit(100)
      )
    );
    existingSnap.forEach((docSnap) => {
      if (!keepIds.has(docSnap.id)) {
        batch.delete(docSnap.ref);
      }
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, subColPath);
  }
}
