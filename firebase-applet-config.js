
// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCKTud-Oq-HUUHxXsBKHCy0aHM1HNj5dpM",
  authDomain: "livelinebd-77846.firebaseapp.com",
  projectId: "livelinebd-77846",
  storageBucket: "livelinebd-77846.firebasestorage.app",
  messagingSenderId: "1031193892001",
  appId: "1:1031193892001:web:7f2837058a03fcd4fc8ce0",
  measurementId: "G-QPHLW7MNHR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);