import bcrypt from "bcrypt";
import { sql } from "../utils/connectDB.js";
import jwt from "jsonwebtoken";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 2 * 24 * 60 * 60 * 1000,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const register = async (req, res) => {
  try {
    const { name, username, email, password } = req.body;
    if (!name || !username || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 80) {
      return res.status(400).json({ message: "Full name must be between 2 and 80 characters" });
    }
    if (cleanUsername.length < 3 || cleanUsername.length > 30) {
      return res.status(400).json({ message: "Username must be between 3 and 30 characters" });
    }
    if (!/^[a-z0-9_.]+$/.test(cleanUsername)) {
      return res.status(400).json({ message: "Username can only contain lowercase letters, numbers, underscores, and periods" });
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: "Please enter a valid email address" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existingUser = await sql`
      SELECT id FROM users
      WHERE LOWER(email) = ${cleanEmail} OR LOWER(username) = ${cleanUsername}
    `;
    if (existingUser.length > 0) {
      return res.status(409).json({ message: "Email or username already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await sql`
      INSERT INTO users (name, username, email, password)
      VALUES (${cleanName}, ${cleanUsername}, ${cleanEmail}, ${hashedPassword})
      RETURNING id, name, username, email, bullet_rating, blitz_rating, rapid_rating, created_at
    `;

    const token = jwt.sign(
      {
        id: newUser[0].id,
        username: newUser[0].username,
        bullet_rating: newUser[0].bullet_rating,
        blitz_rating: newUser[0].blitz_rating,
        rapid_rating: newUser[0].rapid_rating,
      },
      process.env.JWT_SECRET,
      { expiresIn: "2d" }
    );
    res.cookie("authToken", token, COOKIE_OPTIONS);

    res.status(201).json({
      message: "User registered successfully",
      token,
      user: newUser[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};
