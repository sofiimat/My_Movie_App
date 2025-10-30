// backend/src/index.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import moviesRouter from "./routes/movies.js";
import favoritesRouter from "./routes/favorites.js";
import { getTmdbAuthInfo } from "./tmdb.js";

dotenv.config();

import cors from "cors";
const allowed = [
  "http://localhost:8888",           // локально netlify dev (опц.)
  "https://<your-site>.netlify.app"  // <-- заміни на свій домен Netlify
];
app.use(cors({ origin: allowed, credentials: false }));

const app = express();
app.use(cors());
app.use(express.json());

// Debug auth info (TMDB)
const authInfo = getTmdbAuthInfo();
console.log("🔐 TMDB auth mode:", authInfo.mode);

// API
app.use("/api/movies", moviesRouter);
app.use("/api/favorites", favoritesRouter); // ⬅️ новий розділ

// DEBUG endpoint (можна залишити у dev)
app.get("/api/_debug/tmdb-auth", (req, res) => {
  res.json({
    nodeEnv: process.env.NODE_ENV || "development",
    hasTMDB: !!(process.env.TMDB_API_KEY || process.env.TMDB_V4_TOKEN),
    auth: getTmdbAuthInfo(),
  });
});

// Serve static frontend (опційно)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicPath = path.join(__dirname, "../../frontend/public");
app.use(express.static(publicPath));

app.get("/health", (_, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
