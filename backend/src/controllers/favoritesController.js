// backend/src/controllers/favoritesController.js
import { adminDb } from "../utils/firebaseAdmin.js";

const coll = (uid) => adminDb.collection("users").doc(uid).collection("favorites");

// GET /api/favorites
export async function listFavorites(req, res) {
  const uid = req.user.uid;
  const snap = await coll(uid).get();
  const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  res.json({ count: items.length, items });
}

// POST /api/favorites
// body: { movieId, title, poster_path, release_date, vote_average }
export async function addFavorite(req, res) {
  const uid = req.user.uid;
  const { movieId, title, poster_path, release_date, vote_average } = req.body || {};
  if (!movieId || !title) {
    return res.status(400).json({ error: "movieId and title are required" });
  }
  await coll(uid).doc(String(movieId)).set({
    title,
    poster_path: poster_path || null,
    release_date: release_date || null,
    vote_average: vote_average ?? null,
    createdAt: new Date().toISOString(),
  });
  res.status(201).json({ ok: true });
}

// DELETE /api/favorites/:movieId
export async function removeFavorite(req, res) {
  const uid = req.user.uid;
  const { movieId } = req.params;
  if (!movieId) return res.status(400).json({ error: "movieId required" });
  await coll(uid).doc(String(movieId)).delete();
  res.json({ ok: true });
}
