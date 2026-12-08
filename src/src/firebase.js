import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
const firebaseConfig = {
apiKey: "AIzaSyDmrANpao85a5Phcp86ZuYaq1cutQl8faM",
authDomain: "estacion-meteorologica-48ff7.firebaseapp.com",
databaseURL: "https://estacion-meteorologica-48ff7-default-rtdb.firebaseio.com",
projectId: "estacion-meteorologica-48ff7",
storageBucket: "estacion-meteorologica-48ff7.firebasestorage.app",
messagingSenderId: "585008538248",
appId: "1:585008538248:web:5c061f9b5c5097e264f53d",
};
const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);