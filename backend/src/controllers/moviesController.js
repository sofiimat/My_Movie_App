// backend/src/controllers/moviesController.js
import { createTmdbClient } from "../tmdb.js";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Unified search by movie title OR actor name: returns MOVIES only (merged).
 * Used to render the grid results.
 * Accepts ?q= or ?title=
 */
export async function searchMovies(req, res) {
  try {
    const q = (req.query.q || req.query.title || "").trim();
    if (!q) return res.status(400).json({ error: "Missing query param: q or title" });

    const TMDB = createTmdbClient();

    // 1) movies by title
    const movieRes = await TMDB.get("/search/movie", { params: { query: q, page: 1 } });
    const byTitle = movieRes.data?.results || [];

    // 2) people -> their movie credits
    const peopleRes = await TMDB.get("/search/person", { params: { query: q, page: 1 } });
    const personIds = (peopleRes.data?.results || []).map(p => p.id).slice(0, 5);

    const byPeopleMovies = [];
    for (const pid of personIds) {
      const creditsRes = await TMDB.get(`/person/${pid}/movie_credits`);
      byPeopleMovies.push(...(creditsRes.data?.cast || []));
    }

    // merge + dedupe
    const map = new Map();
    for (const m of byTitle) map.set(m.id, { ...m, _source: "title" });
    for (const m of byPeopleMovies) if (!map.has(m.id)) map.set(m.id, { ...m, _source: "person" });

    const results = Array.from(map.values())
      .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
      .slice(0, 40);

    res.json({ query: q, count: results.length, results });
  } catch (err) {
    const status = err?.response?.status;
    const data = err?.response?.data;
    const message = err?.message;
    console.error("🔴 TMDB search error:", { status, data, message });
    res.status(500).json({ error: "Search failed", detail: isDev ? (data || message) : undefined });
  }
}

/**
 * Suggest endpoint for the dropdown: returns BOTH movies and people separately.
 * GET /api/movies/suggest?q=...
 */
export async function suggest(req, res) {
  try {
    const q = (req.query.q || "").trim();
    if (!q) return res.status(400).json({ error: "Missing query param: q" });

    const TMDB = createTmdbClient();

    const [moviesRes, peopleRes] = await Promise.all([
      TMDB.get("/search/movie", { params: { query: q, page: 1 } }),
      TMDB.get("/search/person", { params: { query: q, page: 1 } }),
    ]);

    const movies = (moviesRes.data?.results || []).slice(0, 10);
    const people = (peopleRes.data?.results || []).slice(0, 10);

    res.json({ query: q, movies, people });
  } catch (err) {
    const status = err?.response?.status;
    const data = err?.response?.data;
    const message = err?.message;
    console.error("🔴 TMDB suggest error:", { status, data, message });
    res.status(500).json({ error: "Suggest failed", detail: isDev ? (data || message) : undefined });
  }
}

/**
 * Movie details + credits (cast).
 * GET /api/movies/:id
 */
export async function getMovieDetails(req, res) {
  try {
    const id = req.params.id;
    const TMDB = createTmdbClient();
    const [movieRes, creditsRes] = await Promise.all([
      TMDB.get(`/movie/${id}`),
      TMDB.get(`/movie/${id}/credits`),
    ]);
    res.json({
      ...movieRes.data,
      credits: creditsRes.data,
    });
  } catch (err) {
    const status = err?.response?.status;
    const data = err?.response?.data;
    const message = err?.message;
    console.error("🔴 TMDB details error:", { status, data, message });
    res.status(500).json({ error: "Details failed", detail: isDev ? (data || message) : undefined });
  }
}
// + додай це поруч з іншими імпортами/функціями в controllers
export async function homeFeed(req, res) {
  try {
    const TMDB = createTmdbClient();

    // Взяти останні ~5 років, фільми з суттєвою кількістю голосів
    const today = new Date();
    const year = today.getFullYear();
    const from = `${year - 5}-01-01`;

    const r = await TMDB.get("/discover/movie", {
      params: {
        "primary_release_date.gte": from,
        sort_by: "vote_average.desc",
        "vote_count.gte": 500,
        page: 1,
      },
    });

    res.json({ results: r.data?.results || [] });
  } catch (err) {
    const status = err?.response?.status;
    const data = err?.response?.data;
    const message = err?.message;
    console.error("🔴 TMDB home feed error:", { status, data, message });
    res.status(500).json({ error: "Home feed failed" });
  }
}
