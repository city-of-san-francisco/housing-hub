/**
 * Database connection for GB10 PostgreSQL backend
 *
 * When your GB10 is set up, configure these environment variables:
 * - DATABASE_URL: Full connection string
 *   OR individual settings:
 * - DB_HOST: GB10 IP address on your network (e.g., 192.168.1.100)
 * - DB_PORT: PostgreSQL port (default: 5432)
 * - DB_NAME: Database name
 * - DB_USER: Username
 * - DB_PASSWORD: Password
 *
 * To enable database support, install: pnpm add pg
 */

import type { Category } from './types';

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl?: boolean;
}

export function getDatabaseConfig(): DatabaseConfig | null {
  if (process.env.DATABASE_URL) {
    try {
      const url = new URL(process.env.DATABASE_URL);
      return {
        host: url.hostname,
        port: parseInt(url.port) || 5432,
        database: url.pathname.slice(1),
        user: url.username,
        password: url.password,
        ssl: url.searchParams.get('ssl') === 'true',
      };
    } catch {
      console.error('Invalid DATABASE_URL format');
      return null;
    }
  }

  const host = process.env.DB_HOST;
  const database = process.env.DB_NAME;
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD;

  if (!host || !database || !user) {
    return null;
  }

  return {
    host,
    port: parseInt(process.env.DB_PORT || '5432'),
    database,
    user,
    password: password || '',
    ssl: process.env.DB_SSL === 'true',
  };
}

export function isDatabaseConfigured(): boolean {
  return getDatabaseConfig() !== null;
}

/**
 * Execute a query against the GB10 database
 * Requires pg package to be installed
 */
export async function queryDatabase<T = unknown>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const config = getDatabaseConfig();
  if (!config) {
    throw new Error(
      'Database not configured. Set DATABASE_URL or DB_HOST, DB_NAME, DB_USER environment variables.'
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let pg: any;
  try {
    // @ts-expect-error - pg is optional, installed when needed
    pg = await import('pg');
  } catch {
    throw new Error('pg package not installed. Run: pnpm add pg @types/pg');
  }

  const pool = new pg.Pool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: config.ssl ? { rejectUnauthorized: false } : undefined,
    max: 10,
    idleTimeoutMillis: 30000,
  });

  try {
    const result = await pool.query(sql, params);
    return result.rows as T[];
  } finally {
    await pool.end();
  }
}

/**
 * Search the RAG database on GB10
 * Supports optional category filtering via collection name or document metadata
 */
export async function searchDatabase(
  query: string,
  options: { limit?: number; collection?: string; category?: Category } = {}
): Promise<unknown[]> {
  const { limit = 10, collection, category } = options;

  // If category is provided, use it as the collection name
  // Otherwise fall back to explicit collection or 'housing'
  const collectionName = category || collection || 'housing';

  const sql = `
    SELECT
      c.id,
      c.content,
      d.title,
      d.source_url,
      c.metadata,
      col.name as category
    FROM rag.chunk c
    JOIN rag.document d ON d.id = c.document_id
    JOIN rag.collection col ON col.id = d.collection_id
    WHERE col.name = $1
    AND c.content ILIKE '%' || $2 || '%'
    ORDER BY c.id
    LIMIT $3
  `;

  return queryDatabase(sql, [collectionName, query, limit]);
}

/**
 * Search across all categories (collections) in the database
 */
export async function searchAllCategories(
  query: string,
  options: { limit?: number } = {}
): Promise<unknown[]> {
  const { limit = 10 } = options;

  const sql = `
    SELECT
      c.id,
      c.content,
      d.title,
      d.source_url,
      c.metadata,
      col.name as category
    FROM rag.chunk c
    JOIN rag.document d ON d.id = c.document_id
    JOIN rag.collection col ON col.id = d.collection_id
    WHERE c.content ILIKE '%' || $1 || '%'
    ORDER BY c.id
    LIMIT $2
  `;

  return queryDatabase(sql, [query, limit]);
}
