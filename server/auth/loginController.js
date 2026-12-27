import bcrypt from "bcrypt";
import { sql } from "../utils/connectDB.js";
import jwt from "jsonwebtoken";

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 2 * 24 * 60 * 60 * 1000,
};

export const login = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    if ((!email && !username) || !password) {
      return res.status(400).json({ message: "Email/username and password are required" });
    }
    let user;
    if (email) {
      const cleanEmail = email.trim().toLowerCase();
      user = await sql`
        SELECT id, name, username, email, password,
               bullet_rating, blitz_rating, rapid_rating, created_at
        FROM users
        WHERE LOWER(email) = ${cleanEmail}
      `;
    } else {
      const cleanUsername = username.trim().toLowerCase();
      user = await sql`
        SELECT id, name, username, email, password,
               bullet_rating, blitz_rating, rapid_rating, created_at
        FROM users
        WHERE LOWER(username) = ${cleanUsername}
      `;
    }
    if (user.length === 0) return res.status(401).json({ message: "Invalid email/username or password" });
    const existingUser = user[0];
    // Google-only accounts have no password, and bcrypt throws on null
    const isMatch = existingUser.password && (await bcrypt.compare(password, existingUser.password));
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
const token = jwt.sign(
  { 
    id:            existingUser.id,
    username:      existingUser.username,
    bullet_rating: existingUser.bullet_rating,
    blitz_rating:  existingUser.blitz_rating,
    rapid_rating:  existingUser.rapid_rating
  },
  process.env.JWT_SECRET,
  { expiresIn: "2d" }
);
    res.cookie("authToken", token, COOKIE_OPTIONS);
    delete existingUser.password;
    res.status(200).json({
      message: "Login successful",
      token,         
      user: existingUser,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};