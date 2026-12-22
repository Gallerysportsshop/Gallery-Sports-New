import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

export const FIREBASE_PROJECT_ID = 'gallery-sports';

const firebaseConfig = {
  apiKey: 'AIzaSyBgNHcQ0bOxEAvVvOtdS-zRxJd00lsFiBg',
  authDomain: 'gallery-sports.firebaseapp.com',
  projectId: FIREBASE_PROJECT_ID,
  storageBucket: 'gallery-sports.firebasestorage.app',
  messagingSenderId: '552133198977',
  appId: '1:552133198977:web:5306b0645203845f6bf980',
  measurementId: 'G-4MWBZJX8ZE',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
