/**
 * SF Housing RAG Database
 *
 * A modular database component containing San Francisco housing data
 * for RAG (Retrieval-Augmented Generation) applications.
 *
 * @module @city-of-san-francisco/housing-sample-db
 *
 * @example
 * ```js
 * // Import the loader for lazy loading
 * import { HousingRAGLoader } from '@city-of-san-francisco/housing-sample-db';
 *
 * const loader = new HousingRAGLoader();
 *
 * // Search for eviction-related content
 * const results = await loader.query('What are my rights if I receive an eviction notice?');
 *
 * // Get full content for top results
 * const detailed = await loader.search(['eviction', 'rights'], { loadContent: true });
 * ```
 */

import { HousingRAGLoader, getLoader } from './loader.js';
import manifest from './manifest.json' with { type: 'json' };
import signature from './signature.json' with { type: 'json' };

// Re-export loader
export { HousingRAGLoader, getLoader };

// Export static data
export { manifest, signature };

// Database metadata
export const NAMESPACE = 'sf://housing';
export const SCHEMA_VERSION = '2.0.0';

/**
 * Get the raw GitHub URL for a file in this database
 * @param {string} path - Path relative to repo root
 * @returns {string} Full raw GitHub URL
 */
export function getRawUrl(path) {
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
  shard: (keyword) => getRawUrl(`shards/${keyword.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`),
  chunk: (fileIndex) => getRawUrl(`chunks/${String(fileIndex).padStart(4, '0')}.json`)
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
export const routingKeywords = signature.routing?.primary_keywords || [];

/**
 * Check if a query should be routed to this database
 * @param {string} query - User query
 * @returns {boolean} True if this database is relevant
 */
export function shouldRoute(query) {
  const lowerQuery = query.toLowerCase();
  const allKeywords = [
    ...(signature.routing?.primary_keywords || []),
    ...(signature.routing?.secondary_keywords || [])
  ];

  return allKeywords.some(kw => lowerQuery.includes(kw));
}

export default {
  HousingRAGLoader,
  getLoader,
  manifest,
  signature,
  urls,
  sampleQueries,
  routingKeywords,
  shouldRoute,
  NAMESPACE,
  SCHEMA_VERSION
};
