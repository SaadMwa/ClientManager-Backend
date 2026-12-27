import express from "express";
import { protect } from "../middleware/authmiddleware.js";
import { getinsights } from "../controllers/insightController.js";

const router = express.Router();

// GET /api/insights?today=YYYY-MM-DD
router.get("/", protect, getinsights);

export default router;
