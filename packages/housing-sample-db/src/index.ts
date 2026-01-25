/**
 * SF Housing RAG Database
 *
 * A modular database component containing San Francisco housing data
 * for RAG (Retrieval-Augmented Generation) applications.
 *
 * @module @city-of-san-francisco/housing-sample-db
 *
 * @example
 * ```ts
 * // Import the loader for lazy loading
 * import { RAGLoader } from '@city-of-san-francisco/housing-sample-db';
 *
 * const loader = new RAGLoader({
 *   baseUrl: 'https://raw.githubusercontent.com/city-of-san-francisco/housing-hub/main/packages/housing-sample-db'
 * });
 *
 * // Search for eviction-related content
 * const results = await loader.query('What are my rights if I receive an eviction notice?');
 *
 * // Get full content for top results
 * const detailed = await loader.search(['eviction', 'rights'], { loadContent: true });
 * ```
 */

// Re-export from @sf-ai/rag-loader
import { RAGLoader as _RAGLoader } from '@sf-ai/rag-loader';
export const RAGLoader = _RAGLoader;
export {
  loadFromRemote,
  lazyLoadMissingShards,
  searchByKeywords,
  isChunkFileLoaded,
  getCachedKeywords,
  insertChunksToPostgres,
  hashContent,
} from '@sf-ai/rag-loader';

export type {
  LoaderOptions,
  ChunkResult,
  SearchOptions,
  ShardData,
  ChunkFileData,
  ManifestData,
  ShardIndexData,
  InsertResult,
  LazyLoadResult,
} from '@sf-ai/rag-loader';

// Database metadata
export const NAMESPACE = 'sf://housing';
export const SCHEMA_VERSION = '2.0.0';

/**
 * Get the raw GitHub URL for a file in this database
 */
export function getRawUrl(path: string): string {
  const baseUrl = 'https://raw.githubusercontent.com/city-of-san-francisco/housing-sample-db/main';
  return `${baseUrl}/${path}`;
}

/**
 * Get URLs for lazy loading specific components
 */
export const urls = {
  manifest: getRawUrl('manifest.json'),
  signature: getRawUrl('signature.json'),
  shardIndex: getRawUrl('shards/_index.json'),
  shard: (keyword: string): string => getRawUrl(`shards/${keyword.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`),
  chunk: (fileIndex: number): string => getRawUrl(`chunks/${String(fileIndex).padStart(4, '0')}.json`)
};

/**
 * Sample queries that work well with this database
 */
export const sampleQueries = [
  'What are my rights if I receive an eviction notice?',
  'Is my building rent controlled?',
  'How do I report a housing code violation?',
  'What permits do I need for a kitchen remodel?',
  'What is the complaint history at my address?',
  'Ellis Act evictions in the Mission',
  'Buildings with soft-story seismic risk'
];

/**
 * Primary routing keywords for this database
 */
export const routingKeywords: string[] = [];

/**
 * Check if a query should be routed to this database
 */
export function shouldRoute(query: string): boolean {
  const lowerQuery = query.toLowerCase();
  const housingKeywords = [
    'eviction', 'rent', 'tenant', 'landlord', 'housing', 'permit',
    'building', 'violation', 'complaint', 'property', 'apartment',
    'lease', 'rental', 'zoning', 'ellis', 'seismic'
  ];

  return housingKeywords.some(kw => lowerQuery.includes(kw));
}

export default {
  RAGLoader,
  urls,
  sampleQueries,
  routingKeywords,
  shouldRoute,
  NAMESPACE,
  SCHEMA_VERSION
};
