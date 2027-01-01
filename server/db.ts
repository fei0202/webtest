import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

export class DatabaseUnavailableError extends Error {
  constructor() {
    super("Database is not configured");
  }
}

function connect(connectionString: string) {
  const pool = new Pool({ connectionString });
  // An idle connection dropping must not crash the process
  pool.on("error", (error: Error) => console.error("Database pool error:", error.message));
  return drizzle({ client: pool, schema });
}

let db: ReturnType<typeof connect> | undefined;

export function getDatabase() {
  if (!db) {
    if (!process.env.DATABASE_URL) throw new DatabaseUnavailableError();
    db = connect(process.env.DATABASE_URL);
  }
  return db;
}
