import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-analytics.js";
import { getFirestore, collection, getDocs, onSnapshot, setDoc, doc, deleteDoc } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAFutjDOUmLYMSnX1S1N91tt-1rgRoZuV4",
  authDomain: "adds-8e932.firebaseapp.com",
  projectId: "adds-8e932",
  storageBucket: "adds-8e932.firebasestorage.app",
  messagingSenderId: "1094338811417",
  appId: "1:1094338811417:web:8c96f97f6a824a5fcafc88",
  measurementId: "G-PSW0LN9TR1"
};

let db = null;
try {
  const app = initializeApp(firebaseConfig);
  try { getAnalytics(app); } catch (e) {}
  db = getFirestore(app);
} catch (e) {}

function readLS(k, fb) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; } }
function getPayTs(p) { const m = String((p && p.id) || "").match(/(\d{10,})/); return m ? parseInt(m[1], 10) : 0; }
function sortPays(list) { return [...list].sort((a, b) => getPayTs(b) - getPayTs(a)); }
function reconcileApprovals(stus, pays) {
  const ordered = sortPays(pays);
  return stus.map(s => {
    const ref = String(s.refNo || "").trim();
    const latest = ordered.filter(p => String(p.studentRef || "").trim() === ref).find(p => p.status === "approved" || p.status === "rejected");
    if (latest && latest.status === "approved" && s.subscriptionStatus !== "approved") {
      return { ...s, subscriptionStatus: "approved" };
    }
    return s;
  });
}

window.fbSave = async (colName, docId, data) => {
  if (!db) return false;
  try {
    const clean = JSON.parse(JSON.stringify(data));
    await setDoc(doc(db, colName, String(docId)), clean);
    return true;
  } catch (e) { return false; }
};

window.fbDelete = async (colName, docId) => {
  if (!db) return;
  try { await deleteDoc(doc(db, colName, String(docId))); } catch (e) {}
};

window.fbSyncPull = async () => {
  if (!db) return;
  try {
    let stus = readLS("navithya_v4_students", []);
    let pays = readLS("navithya_v4_payments", []);
    const [stuSnap, paySnap] = await Promise.all([getDocs(collection(db, "students")), getDocs(collection(db, "payments"))]);
    if (!paySnap.empty) {
      const plist = [];
      paySnap.forEach(d => plist.push(d.data()));
      pays = sortPays(plist);
      localStorage.setItem("navithya_v4_payments", JSON.stringify(pays));
    }
    if (!stuSnap.empty) {
      const list = [];
      stuSnap.forEach(d => list.push(d.data()));
      stus = list;
    }
    if (stus.length > 0 && pays.length > 0) {
      stus = reconcileApprovals(stus, pays);
      localStorage.setItem("navithya_v4_students", JSON.stringify(stus));
    }
    const pill = document.getElementById("fb-status-pill");
    if (pill) pill.innerText = "Firebase Cloud Synced";
    if (typeof window.refreshActiveView === "function") window.refreshActiveView();
  } catch (e) {
    const pill = document.getElementById("fb-status-pill");
    if (pill) pill.innerText = "Local Mode (Check Firestore Rules)";
  }
};

if (db) {
  try {
    onSnapshot(collection(db, "students"), snap => {
      if (snap.empty) return;
      const list = [];
      snap.forEach(d => list.push(d.data()));
      const pays = sortPays(readLS("navithya_v4_payments", []));
      localStorage.setItem("navithya_v4_students", JSON.stringify(reconcileApprovals(list, pays)));
      if (typeof window.refreshActiveView === "function") window.refreshActiveView();
    });
    onSnapshot(collection(db, "payments"), snap => {
      if (snap.empty) return;
      const plist = [];
      snap.forEach(d => plist.push(d.data()));
      const pays = sortPays(plist);
      const stus = reconcileApprovals(readLS("navithya_v4_students", []), pays);
      localStorage.setItem("navithya_v4_payments", JSON.stringify(pays));
      localStorage.setItem("navithya_v4_students", JSON.stringify(stus));
      if (typeof window.refreshActiveView === "function") window.refreshActiveView();
    });
  } catch (e) {}
}

window.fbSyncPull();
