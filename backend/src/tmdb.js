// backend/src/tmdb.js
import axios from "axios";
import dotenv from "dotenv";

// ensure .env is loaded even if entrypoint hasn't run dotenv yet
dotenv.config();

const baseURL = "https://api.themoviedb.org/3";

/**
 * Create a fresh TMDB axios instance using the CURRENT env.
 * Supports either v3 (api_key) or v4 (Bearer token).
 */
export function createTmdbClient() {
  const v3 = (process.env.TMDB_API_KEY || "").trim();
  const v4 = (process.env.TMDB_V4_TOKEN || "").trim();

  const headers = {};
  const params = { language: "en-US", include_adult: false };

  if (v4) {
    headers.Authorization = `Bearer ${v4}`;
  } else if (v3) {
    params.api_key = v3;
  }

  return axios.create({
    baseURL,
    headers,
    params,
    timeout: 10000,
  });
}

/** Read auth state LIVE (no caching), masked for safety. */
export function getTmdbAuthInfo() {
  const v3 = (process.env.TMDB_API_KEY || "").trim();
  const v4 = (process.env.TMDB_V4_TOKEN || "").trim();

  const mask = (s) => (s ? `${s.slice(0, 4)}…${s.slice(-4)} (len=${s.length})` : null);

  let mode = "none";
  if (v4) mode = "v4";
  else if (v3) mode = "v3";

  return {
    mode,
    v3_present: !!v3,
    v3_sample: v3 ? mask(v3) : null,
    v4_present: !!v4,
    v4_sample: v4 ? mask(v4) : null,
  };
}
