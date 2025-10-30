// backend/src/routes/movies.js
import { Router } from "express";
import { searchMovies, getMovieDetails, suggest, homeFeed } from "../controllers/moviesController.js";

const router = Router();

router.get("/home", homeFeed);        // ⬅️ новий
router.get("/suggest", suggest);
router.get("/search", searchMovies);
router.get("/:id", getMovieDetails);

export default router;
