import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "TU_API_KEY_DE_FIREBASE",
  authDomain: "estacion-meteorologica-48ff7.firebaseapp.com",
  databaseURL: "https://estacion-meteorologica-48ff7-default-rtdb.firebaseio.com/",
  projectId: "estacion-meteorologica-48ff7",
  storageBucket: "estacion-meteorologica-48ff7.firebasestorage.app",
  messagingSenderId: "TU_SENDER_ID",
  appId: "TU_APP_ID",
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
