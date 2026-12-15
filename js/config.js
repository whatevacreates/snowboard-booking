/*
 * Site settings. Slots are NOT here any more: Wojtek adds them himself in the
 * admin app (/admin/), they live in Firestore and load live on this page.
 */

// Firebase web config (public by design; access is controlled by Firestore rules).
export const firebaseConfig = {
  apiKey: 'AIzaSyDxX_5qunuWNABkQSxxdk9p-Ebim9qRnN4',
  authDomain: 'wojtek-pawlusiak.firebaseapp.com',
  projectId: 'wojtek-pawlusiak',
  storageBucket: 'wojtek-pawlusiak.firebasestorage.app',
  messagingSenderId: '635636509005',
  appId: '1:635636509005:web:4d1a5e21a37e761d7caf04',
};

export const SITE_CONFIG = {
  // TODO: real contact details.
  contact: {
    email: '',            // Wojtek's email, e.g. 'kontakt@wojtekpawlusiak.com'
    phone: '',            // e.g. '+48 600 000 000'
    instagram: '',        // e.g. 'https://instagram.com/…'
  },

  // Web3Forms access key (free). Empty -> requests only go to the admin app.
  // Filled -> every request is also emailed to Wojtek.
  web3formsKey: '',

  // TODO: prices are placeholders, confirm them with Wojtek.
  lessons: [
    {
      id: 'start',
      name: 'Pierwsze kroki',
      description: 'Pierwszy raz na desce: postawa, hamowanie i pierwsze skręty.',
      pricePerHour: 250,
    },
    {
      id: 'technika',
      name: 'Technika i carving',
      description: 'Już jeździsz. Czysta krawędź, kontrola prędkości, każdy stok.',
      pricePerHour: 280,
    },
    {
      id: 'freestyle',
      name: 'Freestyle i park',
      description: 'Skoki, boxy, raile i pierwsze triki, krok po kroku i bezpiecznie.',
      pricePerHour: 320,
    },
    {
      id: 'grupa',
      name: 'Lekcja w grupie',
      description: 'Od 2 do 4 osób na podobnym poziomie. Cena za całą grupę.',
      pricePerHour: 450,
      group: { min: 2, max: 4 },
    },
  ],

};
