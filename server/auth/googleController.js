import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";
import { sql } from "../utils/connectDB.js";
import { issueSession } from "../utils/session.js";

const client = new OAuth2Client();

// Builds a free username from the email, e.g. "Jane.Doe@x.com" -> "jane.doe"
const makeUsername = async (email) => {
  let base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 20);
  if (base.length < 3) base = "player";
  let candidate = base;
  while (true) {
    const taken = await sql`SELECT 1 FROM users WHERE LOWER(username) = ${candidate}`;
    if (taken.length === 0) return candidate;
    candidate = `${base}_${crypto.randomBytes(3).toString("hex")}`;
  }
};

export const googleLogin = async (req, res) => {
  let payload;
  try {
    if (!process.env.GOOGLE_CLIENT_ID) throw new Error("GOOGLE_CLIENT_ID is not set");
    // Checks Google's signature, expiry, and that the token was made for OUR app
    const ticket = await client.verifyIdToken({
      idToken: req.body.credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (error) {
    console.error("[googleLogin verify]", error.message);
    return res.status(401).json({ message: "Google sign-in failed" });
  }

  const { sub, email, email_verified, name } = payload;
  if (!email || !email_verified) {
    return res.status(401).json({ message: "Your Google email is not verified" });
  }
  const cleanEmail = email.toLowerCase();

  try {
    // 1. Returning Google user ("sub" is Google's permanent ID for them)
    let [user] = await sql`SELECT * FROM users WHERE google_id = ${sub}`;

    if (!user) {
      const [byEmail] = await sql`SELECT * FROM users WHERE LOWER(email) = ${cleanEmail}`;
      if (byEmail) {
        if (byEmail.google_id) {
          return res.status(409).json({ message: "This email is linked to another Google account" });
        }
        // 2. Link. Registration never verified this email, so the old password is removed.
        [user] = await sql`
          UPDATE users
          SET google_id = ${sub}, password = NULL, reset_token = NULL, reset_token_expiry = NULL
          WHERE id = ${byEmail.id}
          RETURNING *`;
      } else {
        // 3. Brand new user
        const username = await makeUsername(cleanEmail);
        const fullName = (name || username).slice(0, 80);
        [user] = await sql`
          INSERT INTO users (name, username, email, google_id)
          VALUES (${fullName}, ${username}, ${cleanEmail}, ${sub})
          RETURNING *`;
      }
    }

    const token = issueSession(res, user);
    // Never send secrets back to the browser
    const { password, reset_token, reset_token_expiry, google_id, ...safeUser } = user;
    res.status(200).json({ token, user: safeUser });
  } catch (error) {
    console.error("[googleLogin]", error);
    res.status(500).json({ message: "Server error" });
  }
};