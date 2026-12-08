/**
 * Server configuration, read once from the environment.
 * Secrets live in .env (never in client code); see .env.example.
 */
import 'dotenv/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDir = path.dirname(fileURLToPath(import.meta.url))

export const config = {
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '127.0.0.1',
  /** Where SQLite keeps its file. Directories are created on boot. */
  dbPath: process.env.DB_PATH ?? path.join(serverDir, 'data', 'studyhub.db'),
  /** Sample content on first boot; set SEED=false for an empty database. */
  seed: process.env.SEED !== 'false',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  ai: {
    // Consumed only by server/ai/provider.js.
    apiKey: process.env.AI_API_KEY ?? '',
    baseUrl: process.env.AI_BASE_URL ?? 'https://api.openai.com/v1',
    model: process.env.AI_MODEL ?? 'gpt-4o-mini',
  },
}
