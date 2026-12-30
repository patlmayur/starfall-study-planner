import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDQWmDAy0OW0bTmq4pSdZMIDl-Q9cL1md0",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "studyplan-4198e.firebaseapp.com",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "studyplan-4198e",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "studyplan-4198e.firebasestorage.app",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "858543672976",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:858543672976:web:d18d468e315fc9be491215",
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-7BFDH43DTL"
};

// Initialize Firebase (Client & Server)
let app, db, auth;

const isServer = typeof window === "undefined";

if ((isServer || (typeof window !== "undefined")) && firebaseConfig.apiKey && firebaseConfig.apiKey !== "undefined") {
    try {
        app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
        db = getFirestore(app);
        auth = getAuth(app);
    } catch (error) {
        console.error("Firebase initialization failed:", error);
    }
}

export { db, auth };
