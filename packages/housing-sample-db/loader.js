/**
 * SF Housing RAG Database - Lazy Loader
 *
 * Enables fractional loading of RAG database shards from GitHub raw URLs.
 * Designed for browser/mobile clients that need minimal bandwidth.
 *
 * @example
 * ```js
 * import { HousingRAGLoader } from '@city-of-san-francisco/housing-sample-db/loader';
 *
 * const loader = new HousingRAGLoader();
 * const results = await loader.search(['eviction', 'mission']);
 * ```
 */

const DEFAULT_BASE_URL = 'https://raw.githubusercontent.com/city-of-san-francisco/housing-sample-db/main';

/**
 * Lazy loader for SF Housing RAG database
 */
export class HousingRAGLoader {
  constructor(options = {}) {
    this.baseUrl = options.baseUrl || DEFAULT_BASE_URL;
    this.cache = new Map();
    this.cacheTimeout = options.cacheTimeout || 15 * 60 * 1000; // 15 minutes
    this.manifest = null;
    this.shardIndex = null;
  }

  /**
   * Get the base URL for raw GitHub content
   */
  getBaseUrl() {
    return this.baseUrl;
  }

  /**
   * Fetch with caching
   */
  async fetchWithCache(url) {
    const cached = this.cache.get(url);
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch ${url}: ${response.status}`);
    }

    const data = await response.json();
    this.cache.set(url, { data, timestamp: Date.now() });
    return data;
  }

  /**
   * Load the manifest
   */
  async loadManifest() {
    if (this.manifest) return this.manifest;
    this.manifest = await this.fetchWithCache(`${this.baseUrl}/manifest.json`);
    return this.manifest;
  }

  /**
   * Load the shard index
   */
  async loadShardIndex() {
    if (this.shardIndex) return this.shardIndex;
    this.shardIndex = await this.fetchWithCache(`${this.baseUrl}/shards/_index.json`);
    return this.shardIndex;
  }

  /**
   * Load a keyword shard
   * @param {string} keyword - The keyword to load
   * @returns {Promise<object|null>} The shard data or null if not found
   */
  async loadShard(keyword) {
    const safeKeyword = keyword.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (safeKeyword.length < 3) return null;

    try {
      return await this.fetchWithCache(`${this.baseUrl}/shards/${safeKeyword}.json`);
    } catch (e) {
      // Shard doesn't exist for this keyword
      return null;
    }
  }

  /**
   * Load multiple shards in parallel
   * @param {string[]} keywords - Keywords to load
   * @returns {Promise<object[]>} Array of shard data
   */
  async loadShards(keywords) {
    const promises = keywords.map(kw => this.loadShard(kw));
    const results = await Promise.all(promises);
    return results.filter(Boolean);
  }

  /**
   * Load a chunk file
   * @param {string} chunkFile - The chunk file name (e.g., "0042.json")
   * @returns {Promise<object>} The chunk data
   */
  async loadChunkFile(chunkFile) {
    return await this.fetchWithCache(`${this.baseUrl}/chunks/${chunkFile}`);
  }

  /**
   * Load a specific chunk by ID
   * @param {string} chunkId - The chunk ID
   * @param {string} contentUrl - The content URL from shard (e.g., "chunks/0042.json#chunk-id")
   * @returns {Promise<object|null>} The chunk content
   */
  async loadChunk(chunkId, contentUrl) {
    const [filePath] = contentUrl.split('#');
    const fileName = filePath.replace('chunks/', '');

    const chunkFile = await this.loadChunkFile(fileName);
    return chunkFile.chunks?.[chunkId] || null;
  }

  /**
   * Search for chunks matching keywords (Tier 1 - keyword search)
   * @param {string[]} keywords - Keywords to search for
   * @param {object} options - Search options
   * @returns {Promise<object[]>} Ranked search results
   */
  async search(keywords, options = {}) {
    const { limit = 10, loadContent = false } = options;

    // Load all relevant shards
    const shards = await this.loadShards(keywords);

    if (shards.length === 0) {
      return [];
    }

    // Merge results from all shards
    const chunkScores = new Map();
    const chunkData = new Map();

    for (const shard of shards) {
      for (const chunk of shard.chunks || []) {
        const existing = chunkScores.get(chunk.id) || 0;
        // Boost score for chunks appearing in multiple shards
        chunkScores.set(chunk.id, existing + chunk.score);

        // Keep the best metadata
        if (!chunkData.has(chunk.id) || chunk.score > (chunkData.get(chunk.id).score || 0)) {
          chunkData.set(chunk.id, chunk);
        }
      }
    }

    // Sort by combined score
    const ranked = Array.from(chunkScores.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id, score]) => ({
        id,
        score,
        ...chunkData.get(id)
      }));

    // Optionally load full content
    if (loadContent) {
      await Promise.all(ranked.map(async (result) => {
        if (result.content_url) {
          const fullChunk = await this.loadChunk(result.id, result.content_url);
          if (fullChunk) {
            result.content = fullChunk.content;
            result.metadata = fullChunk.metadata;
            result.keywords = fullChunk.keywords;
          }
        }
      }));
    }

    return ranked;
  }

  /**
   * Tokenize a query string into keywords
   * @param {string} query - The query string
   * @returns {string[]} Extracted keywords
   */
  tokenize(query) {
    const stopWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'as', 'is', 'was', 'are', 'were', 'be',
      'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
      'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these',
      'those', 'it', 'its', 'they', 'them', 'their', 'we', 'us', 'our',
      'you', 'your', 'my', 'what', 'how', 'when', 'where', 'why', 'who'
    ]);

    return query
      .toLowerCase()
      .split(/\W+/)
      .filter(word => word.length >= 3 && !stopWords.has(word));
  }

  /**
   * Search using a natural language query
   * @param {string} query - Natural language query
   * @param {object} options - Search options
   * @returns {Promise<object[]>} Search results
   */
  async query(query, options = {}) {
    const keywords = this.tokenize(query);
    return this.search(keywords, options);
  }

  /**
   * Get database statistics
   * @returns {Promise<object>} Database stats
   */
  async getStats() {
    const manifest = await this.loadManifest();
    const shardIndex = await this.loadShardIndex();

    return {
      totalChunks: manifest.stats?.total_chunks || 0,
      totalShards: shardIndex.total_shards || 0,
      lastSync: manifest.sync?.last_sync || null,
      topic: manifest.topic || {},
      embeddings: manifest.embeddings || {}
    };
  }

  /**
   * Clear the cache
   */
  clearCache() {
    this.cache.clear();
    this.manifest = null;
    this.shardIndex = null;
  }

  /**
   * Preload common shards for faster queries
   * @param {string[]} keywords - Keywords to preload
   */
  async preload(keywords = []) {
    await this.loadManifest();
    await this.loadShardIndex();

    if (keywords.length > 0) {
      await this.loadShards(keywords);
    }
  }
}

/**
 * Create a singleton loader instance
 */
let defaultLoader = null;

export function getLoader(options = {}) {
  if (!defaultLoader) {
    defaultLoader = new HousingRAGLoader(options);
  }
  return defaultLoader;
}

export default HousingRAGLoader;
