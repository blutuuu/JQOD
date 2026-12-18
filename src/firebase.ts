import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { BandContent } from './types';

export const firebaseApp = initializeApp(firebaseConfig);

// Configure Firestore with long-polling to ensure stable connectivity in iframes and preview environments
try {
  initializeFirestore(
    firebaseApp,
    {
      experimentalForceLongPolling: true,
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  // Firestore instance already initialized
}

export const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId); /* CRITICAL: The app will break without this line */
export const auth = getAuth(firebaseApp);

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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function fetchPublicSiteContent(): Promise<BandContent | null> {
  const path = 'site/public';
  try {
    const snap = await getDoc(doc(db, 'site', 'public'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<BandContent>;
    if (!Array.isArray(data.events) || !Array.isArray(data.merch)) return null;
    return {
      events: data.events,
      merch: data.merch,
      videos: Array.isArray(data.videos) ? data.videos : [],
      email: typeof data.email === 'string' ? data.email : '',
      contact: typeof data.contact === 'string' ? data.contact : '',
    };
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (
      code === 'unavailable' ||
      (error instanceof Error &&
        (error.message.includes('offline') || error.message.includes('unavailable')))
    ) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

