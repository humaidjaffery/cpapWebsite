import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { environment } from '../environments/environment';

let connected = false;
export function waitlistDatabase() {
  const db = getFirestore(getApps().length ? getApp() : initializeApp(environment.firebase));
  const config = environment as typeof environment & { firestoreEmulator?: { host: string; port: number } };
  if (config.firestoreEmulator && !connected) {
    if (!['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ||
        !environment.firebase.projectId.startsWith('demo-')) throw new Error('Emulator requires a local demo project.');
    connectFirestoreEmulator(db, config.firestoreEmulator.host, config.firestoreEmulator.port);
    connected = true;
  }
  return db;
}
