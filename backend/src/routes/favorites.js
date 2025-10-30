// backend/src/routes/favorites.js
import { Router } from "express";
import { authMiddleware } from "../utils/firebaseAdmin.js";
import { listFavorites, addFavorite, removeFavorite } from "../controllers/favoritesController.js";

const router = Router();

router.use(authMiddleware); // усі маршрути нижче — лише для залогінених
router.get("/", listFavorites);
router.post("/", addFavorite);
router.delete("/:movieId", removeFavorite);

export default router;
