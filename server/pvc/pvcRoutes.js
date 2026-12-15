import express from "express";
import { createGame, getGame, makeMove, resignGame } from "./pvcController.js";
import { verifyToken } from "../auth/authMiddleware.js";

const router = express.Router();
router.use(verifyToken);

router.post("/create", createGame);
router.get("/:gameId", getGame);
router.post("/move", makeMove);
router.post("/resign", resignGame);

export default router;
