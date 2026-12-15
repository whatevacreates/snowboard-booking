/*
  Firebase (free Spark plan) holds Wojtek's slots and the requests people send.
  Wojtek manages both in the admin app at /admin/. This web config is public by
  design: what anyone may read or write is decided by firestore.rules.
*/
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyDxX_5qunuWNABkQSxxdk9p-Ebim9qRnN4',
  authDomain: 'wojtek-pawlusiak.firebaseapp.com',
  projectId: 'wojtek-pawlusiak',
  storageBucket: 'wojtek-pawlusiak.firebasestorage.app',
  messagingSenderId: '635636509005',
  appId: '1:635636509005:web:4d1a5e21a37e761d7caf04',
};

export const db = getFirestore(initializeApp(firebaseConfig));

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
