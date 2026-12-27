import jwt from "jsonwebtoken";

const isProd = process.env.NODE_ENV === "production";

// One place to create a login session, whichever way the user proved who they are.
export const issueSession = (res, user) => {
  const { id, username, bullet_rating, blitz_rating, rapid_rating } = user;
  const token = jwt.sign(
    { id, username, bullet_rating, blitz_rating, rapid_rating },
    process.env.JWT_SECRET,
    { expiresIn: "2d" }
  );
  res.cookie("authToken", token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 2 * 24 * 60 * 60 * 1000,
  });
  return token;
};