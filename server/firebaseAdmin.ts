import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../firebase-applet-config.json';

let adminInitialized = false;

function ensureAdminApp() {
  if (!firebaseConfig?.projectId || firebaseConfig.projectId === 'remixed-project-id') {
    return null;
  }
  if (!getApps().length && !adminInitialized) {
    initializeApp({
      projectId: firebaseConfig.projectId,
    });
    adminInitialized = true;
  }
  return getAuth();
}

export async function verifyFirebaseIdToken(token: string): Promise<DecodedIdToken | null> {
  const adminAuth = ensureAdminApp();
  if (!adminAuth) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

export function isFirebaseAuthConfigured(): boolean {
  return Boolean(
    firebaseConfig?.projectId && firebaseConfig.projectId !== 'remixed-project-id'
  );
}
