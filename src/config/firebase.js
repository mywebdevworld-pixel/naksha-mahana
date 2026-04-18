import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

// 🔴 Replace these values with your Firebase project credentials
// Go to: Firebase Console → Project Settings → Your Apps → SDK setup
const firebaseConfig = {
  apiKey: "AIzaSyBMt3pIRB1qgc4uRfzbkSw1gwqpm3L7INY",
  authDomain: "naksha-mahana.firebaseapp.com",
  projectId: "naksha-mahana",
  storageBucket: "naksha-mahana.firebasestorage.app",
  messagingSenderId: "27454751444",
  appId: "1:27454751444:web:550e3d698de9d0be0cb141",
  measurementId: "G-0JQ5BWRGZ5"
};
const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);
