import { sql } from "../utils/connectDB.js";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { format, result } = req.query;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

    const validFormat = ["bullet", "blitz", "rapid"].includes(format) ? format : null;
    const validResult = ["win", "loss", "draw"].includes(result) ? result : null;

    const games = await sql`
      SELECT
        gh.game_id,
        gh.user_colour,
        gh.result,
        gh.game_type,
        gh.rating_before,
        gh.rating_after,
        gh.rating_change,
        gh.ended_at,
        g.result AS termination_reason,
        u.username AS opponent_username,
        u.id AS opponent_id
      FROM game_history gh
      JOIN users u ON u.id = gh.opponent_id
      LEFT JOIN games g ON g.id = gh.game_id
      WHERE gh.user_id = ${userId}
        AND (${validFormat}::text IS NULL OR gh.game_type = ${validFormat})
        AND (${validResult}::text IS NULL OR gh.result = ${validResult})
      ORDER BY gh.ended_at DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    const summaryRows = await sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE result = 'win')::int AS wins,
        COUNT(*) FILTER (WHERE result = 'loss')::int AS losses,
        COUNT(*) FILTER (WHERE result = 'draw')::int AS draws
      FROM game_history
      WHERE user_id = ${userId}
    `;

    res.json({
      games,
      summary: summaryRows[0] || { total: 0, wins: 0, losses: 0, draws: 0 },
    });
  } catch (err) {
    console.error("[getHistory]", err.message);
    res.status(500).json({ message: "Server error" });
  }
};

export const getMoves = async (req, res) => {
  try {
    const { gameId } = req.params;
    const userId = req.user.id;

    if (!UUID_REGEX.test(gameId)) {
      return res.status(400).json({ message: "Invalid game ID" });
    }

    const gameRows = await sql`
      SELECT
        g.id,
        g.white_player_id,
        g.black_player_id,
        g.winner_id,
        g.status,
        g.result,
        g.game_type,
        g.pgn,
        g.started_at,
        g.ended_at,
        w.username AS white_username,
        b.username AS black_username
      FROM games g
      JOIN users w ON w.id = g.white_player_id
      JOIN users b ON b.id = g.black_player_id
      WHERE g.id = ${gameId}
    `;

    if (gameRows.length === 0) {
      return res.status(404).json({ message: "Game not found" });
    }

    const game = gameRows[0];
    if (game.white_player_id !== userId && game.black_player_id !== userId) {
      return res.status(403).json({ message: "Not authorized to view this game" });
    }

    const moves = await sql`
      SELECT
        move_number,
        colour,
        from_square,
        to_square,
        san,
        fen,
        time_left
      FROM game_moves
      WHERE game_id = ${gameId}
      ORDER BY id ASC
    `;

    res.json({
      game: {
        ...game,
        user_colour: game.white_player_id === userId ? "white" : "black",
      },
      moves,
    });
  } catch (err) {
    console.error("[getMoves]", err.message);
    res.status(500).json({ message: "Server error" });
  }
};
