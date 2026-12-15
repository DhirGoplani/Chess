import express from "express";
import { verifyToken } from "../auth/authMiddleware.js";
import { getMe } from "../auth/userController.js";

const router = express.Router();
router.use(verifyToken);

router.get("/me", getMe);

export default router;
