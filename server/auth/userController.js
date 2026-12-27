import { sql } from "../utils/connectDB.js";

export const getMe = async (req, res) => {
  try {
    const userId = req.user.id;
    const rows = await sql`
      SELECT id, name, username, email,
             bullet_rating, blitz_rating, rapid_rating, created_at,
             password IS NOT NULL AS has_password
      FROM users
      WHERE id = ${userId}
    `;

    if (rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    const user = rows[0];

    const [statsRows, formatRows, ratingHistoryRows] = await Promise.all([
      sql`
        SELECT
          COUNT(*)::int AS total_games,
          COUNT(*) FILTER (WHERE result = 'win')::int AS wins,
          COUNT(*) FILTER (WHERE result = 'loss')::int AS losses,
          COUNT(*) FILTER (WHERE result = 'draw')::int AS draws
        FROM game_history
        WHERE user_id = ${userId}
      `,
      sql`
        SELECT
          game_type,
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE result = 'win')::int AS wins,
          COUNT(*) FILTER (WHERE result = 'loss')::int AS losses,
          COUNT(*) FILTER (WHERE result = 'draw')::int AS draws
        FROM game_history
        WHERE user_id = ${userId}
        GROUP BY game_type
      `,
      sql`
        SELECT id, game_id, game_type, rating_before, rating_after, change, created_at
        FROM rating_history
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT 30
      `,
    ]);

    const stats = statsRows[0] || { total_games: 0, wins: 0, losses: 0, draws: 0 };

    res.json({
      ...user,
      stats: {
        ...stats,
        byFormat: formatRows,
      },
      ratingHistory: ratingHistoryRows.reverse(),
    });
  } catch (err) {
    console.error("[getMe]", err.message);
    res.status(500).json({ message: "Server error" });
  }
};