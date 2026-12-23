/*
  Firebase (free Spark plan) holds Wojtek's slots and the requests people send.
  Wojtek manages both in the admin app at /admin/. This web config is public by
  design: what anyone may read or write is decided by firestore.rules.
*/
import { initializeApp } from 'firebase/app';
import { addDoc, collection, getFirestore, onSnapshot, orderBy, query, serverTimestamp, where } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDxX_5qunuWNABkQSxxdk9p-Ebim9qRnN4',
  authDomain: 'wojtek-pawlusiak.firebaseapp.com',
  projectId: 'wojtek-pawlusiak',
  storageBucket: 'wojtek-pawlusiak.firebasestorage.app',
  messagingSenderId: '635636509005',
  appId: '1:635636509005:web:4d1a5e21a37e761d7caf04',
};

const db = getFirestore(initializeApp(firebaseConfig));

// Booking.tsx loads this file on demand (import('./firebase')): the Firebase library is more than
// half of the site's code, and the first screen does not need it.

/** Wojtek's slots from a day on, live; returns the way to stop listening. */
export const watchSlots = (from: string, onList: (list: Slot[]) => void, onError: (err: Error) => void) =>
  onSnapshot(
    query(collection(db, 'slots'), where('date', '>=', from), orderBy('date')),
    (snap) => onList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Slot, 'id'>) }))),
    onError,
  );

/** Saves a message to Wojtek (he reads it in /admin/). */
export const sendRequest = (request: Record<string, unknown>) =>
  addDoc(collection(db, 'requests'), { ...request, createdAt: serverTimestamp() });

/** A training slot Wojtek added himself. */
export type Slot = {
  id: string;
  date: string;   // 'YYYY-MM-DD'
  place: string;
  hours: number;
  time: string;   // 'HH:MM', or '' = to be agreed
  note: string;
  taken: boolean;
};
