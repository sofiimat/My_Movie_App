// backend/src/utils/firebaseAdmin.js
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";
import path from "path";

let app;
if (!getApps().length) {
  // Шлях до service account JSON (у тебе є backend/firebase-service-account.json)
  const serviceAccountPath =
    process.env.FIREBASE_CREDENTIALS ||
    path.join(process.cwd(), "firebase-service-account.json");

  if (!fs.existsSync(serviceAccountPath)) {
    console.error("❌ Service account file not found:", serviceAccountPath);
    throw new Error("Missing Firebase service account JSON");
  }

  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf-8"));
  app = initializeApp({ credential: cert(serviceAccount) });
}

export const adminAuth = getAuth();
export const adminDb = getFirestore();

export async function authMiddleware(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [, token] = header.split(" ");

    if (!token) {
      return res.status(401).json({ error: "Missing Authorization Bearer token" });
    }

    const decoded = await adminAuth.verifyIdToken(token);
    req.user = { uid: decoded.uid };
    return next();
  } catch (err) {
    console.error("Auth error:", err?.message || err);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}
