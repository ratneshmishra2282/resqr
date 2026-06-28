import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
// Safely load static configuration if available, otherwise fallback to empty object
let staticConfig: any = {};
try {
  staticConfig = require('../firebase-applet-config.json');
} catch (e) {
  // Static config file not present (e.g. on external client deployment)
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || staticConfig.apiKey,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || staticConfig.authDomain,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || staticConfig.projectId,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || staticConfig.storageBucket,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || staticConfig.messagingSenderId,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || staticConfig.appId,
  firestoreDatabaseId: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID || staticConfig.firestoreDatabaseId || '(default)'
};

// Prevent circular reference crash in console methods (due to iframe logger interceptor wrapping)
if (typeof window !== 'undefined') {
  const getCircularReplacer = () => {
    const seen = new WeakSet();
    return (key: string, value: any) => {
      if (typeof value === 'object' && value !== null) {
        if (seen.has(value)) {
          return '[Circular]';
        }
        seen.add(value);
      }
      return value;
    };
  };

  const sanitizeArg = (arg: any): any => {
    if (typeof arg === 'object' && arg !== null) {
      try {
        // Safe deep stringify & parse to strip circular refs
        return JSON.parse(JSON.stringify(arg, getCircularReplacer()));
      } catch (e) {
        return '[Unserializable Object]';
      }
    }
    return arg;
  };

  const wrapConsole = (methodName: 'log' | 'warn' | 'error' | 'info' | 'debug') => {
    const original = (console as any)[methodName];
    if (original && !(original as any).__isSanitized__) {
      const wrapped = function (this: any, ...args: any[]) {
        // Filter out Firebase's internal offline connection warnings
        const hasOfflineError = args.some(arg => {
          if (typeof arg === 'string') {
            return arg.includes('Could not reach Cloud Firestore backend') || arg.includes('[code=unavailable]') || arg.includes('the client is offline');
          }
          if (arg && typeof arg === 'object') {
            const msg = arg.message || '';
            const code = arg.code || '';
            return (typeof msg === 'string' && (msg.includes('Could not reach Cloud Firestore backend') || msg.includes('[code=unavailable]') || msg.includes('the client is offline'))) ||
                   (typeof code === 'string' && code.includes('unavailable'));
          }
          return false;
        });
        if (hasOfflineError) {
          return;
        }
        
        const sanitizedArgs = args.map(arg => {
          if (arg instanceof Error) {
            return {
              name: arg.name,
              message: arg.message,
              stack: arg.stack,
            };
          }
          return sanitizeArg(arg);
        });
        return original.apply(this, sanitizedArgs);
      };
      (wrapped as any).__isSanitized__ = true;
      (console as any)[methodName] = wrapped;
    }
  };

  wrapConsole('log');
  wrapConsole('warn');
  wrapConsole('error');
  wrapConsole('info');
  wrapConsole('debug');
}

// Reuse existing app or initialize new one
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firestore with Database ID from configuration
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Initialize Auth
export const auth = getAuth(app);

import { doc, getDocFromServer } from 'firebase/firestore';

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if(error instanceof Error && error.message.includes('the client is offline')) {
      console.warn("Please check your Firebase configuration (offline).", error);
    } else {
      console.warn("Firestore connection check failed:", error);
    }
  }
}
if (typeof window !== 'undefined') {
  testConnection();
}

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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  if (errMsg.includes('unavailable') || errMsg.includes('offline')) {
     console.warn('Firestore offline or unavailable:', errMsg);
     return;
  }
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth?.currentUser?.uid || null,
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
      providerInfo: auth?.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

