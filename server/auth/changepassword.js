import bcrypt from "bcrypt";
import { sql } from "../utils/connectDB.js";

export const changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ message: "Both current and new passwords are required" });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters" });
    }

    const user = await sql`
      SELECT password
      FROM users
      WHERE id = ${req.user.id}
    `;

    if (user.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    if (!user[0].password) {
      return res.status(400).json({ message: "This account uses Google sign-in. Use Forgot password to set a password." });
    }

    const valid = await bcrypt.compare(oldPassword, user[0].password);
    if (!valid) {
      return res.status(400).json({ message: "Old password is incorrect" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await sql`
      UPDATE users
      SET password = ${hashedPassword}
      WHERE id = ${req.user.id}
    `;

    res.status(200).json({ message: "Password changed successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};