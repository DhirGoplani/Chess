import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import dotenv from "dotenv";

dotenv.config();

neonConfig.webSocketConstructor = ws;

export const pool = new Pool({
  connectionString: process.env.NEON_URL,
  max: 20,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 5000,
});

// Create non-destructive performance indexes on startup
(async () => {
  try {
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_users_lower_email ON users (LOWER(email));
      CREATE INDEX IF NOT EXISTS idx_users_lower_username ON users (LOWER(username));
      CREATE INDEX IF NOT EXISTS idx_game_moves_game_id ON game_moves (game_id, id);
      CREATE INDEX IF NOT EXISTS idx_game_history_user_ended ON game_history (user_id, ended_at DESC);
      CREATE INDEX IF NOT EXISTS idx_rating_history_user_created ON rating_history (user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_games_white_player ON games (white_player_id);
      CREATE INDEX IF NOT EXISTS idx_games_black_player ON games (black_player_id);
    `);
  } catch (err) {
    console.warn("[DB] Index initialization note:", err.message);
  }
})();

export const sql = async (strings, ...values) => {
  if (typeof strings === "string") {
    const result = await pool.query(strings, values);
    return result.rows;
  }
  let text = strings[0];
  for (let i = 1; i < strings.length; i++) {
    text += `$${i}` + strings[i];
  }
  const result = await pool.query(text, values);
  return result.rows;
};
