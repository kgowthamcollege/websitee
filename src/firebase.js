// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging, isSupported } from "firebase/messaging";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyChWIr9RhO6-FiUbeyVOFewYrgJIqtSv8Y",
  authDomain: "commerce-c02d2.firebaseapp.com",
  projectId: "commerce-c02d2",
  storageBucket: "commerce-c02d2.firebasestorage.app",
  messagingSenderId: "321976624558",
  appId: "1:321976624558:web:54ee96099584e7cda9943f",
  measurementId: "G-MK2E4L6HK1"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const messagingSupported = isSupported();
export async function getWebMessaging() {
  return (await messagingSupported) ? getMessaging(app) : null;
}