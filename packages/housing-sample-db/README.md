# SF Housing RAG Database

A modular RAG (Retrieval-Augmented Generation) database component containing San Francisco housing data. Supports both browser-first lazy loading and server-side PostgreSQL deployment.

## Overview

This database contains **816,570 records** from 20 SF Open Data datasets related to housing:

- Eviction Notices (47,896 records since 1997)
- Rent Board Housing Inventory (100,000 units)
- Building Permits (100,000 records)
- DBI Complaints (100,000 records)
- Notices of Violation (100,000 records)
- Property Tax Rolls (100,000 records)
- 311 Housing Cases (100,000 records)
- And 13 more datasets...

## Architecture

This database supports **two deployment modes**:

### Mode 1: Browser/Mobile (Lazy Loading)

| Tier | Method | Status | Use Case |
|------|--------|--------|----------|
| **Tier 1** | Keyword shards (TF-IDF) | Ready | Browser/Mobile - no ML required |
| **Tier 2** | Vector embeddings | Pending | Server-side semantic search |

### Mode 2: PostgreSQL (pgpm)

Compatible with [@sf-bot/rag-core](https://github.com/city-of-san-francisco/sf-rag-utils) for server-side RAG:

```bash
# Install rag-core first
pgpm deploy @sf-bot/rag-core

# Then install housing data
pgpm deploy @city-of-san-francisco/housing-sample-db
```

## Installation

### npm (for JavaScript/TypeScript)

```bash
npm install @city-of-san-francisco/housing-sample-db
```

### pgpm (for PostgreSQL)

```bash
pgpm install @city-of-san-francisco/housing-sample-db
pgpm deploy @city-of-san-francisco/housing-sample-db
```

## Usage

### Browser/Mobile: Lazy Loading

```javascript
import { HousingRAGLoader } from '@city-of-san-francisco/housing-sample-db';

const loader = new HousingRAGLoader();

// Natural language query
const results = await loader.query('What are my rights if I receive an eviction notice?');

// Keyword search with full content
const detailed = await loader.search(['eviction', 'mission'], {
  loadContent: true,
  limit: 5
});

// Get database stats
const stats = await loader.getStats();
console.log(`Total chunks: ${stats.totalChunks}`);
```

### Server: PostgreSQL with rag-core

```sql
-- Query the housing collection
SELECT * FROM rag.search_collection(
  'sf-housing',
  'eviction rights mission',
  10
);

-- Load additional chunks from JSON files
SELECT rag.load_housing_chunks_from_json(
  pg_read_file('/path/to/chunks/0000.json')::jsonb
);
```

### Direct Import (for bundlers)

```javascript
import { manifest, signature, urls } from '@city-of-san-francisco/housing-sample-db';
import { shouldRoute } from '@city-of-san-francisco/housing-sample-db';

if (shouldRoute('How do I report a building code violation?')) {
  // Use this database
}
```

### Raw GitHub URLs (for fetch-based apps)

```javascript
// Fetch shards directly from GitHub
const response = await fetch(
  'https://raw.githubusercontent.com/city-of-san-francisco/housing-sample-db/main/shards/eviction.json'
);
const shard = await response.json();
```

## File Structure

```
housing-sample-db/
├── package.json              # Module configuration
├── manifest.json             # Database metadata
├── signature.json            # Routing keywords
├── index.js                  # Main exports
├── loader.js                 # Lazy loading utilities
├── pgpm.plan                 # PostgreSQL migration plan
├── housing-sample-db.control # pgpm control file
│
├── deploy/                   # pgpm deploy scripts
│   └── data/
│       ├── create_collection.sql
│       └── seed_chunks.sql
│
├── verify/                   # pgpm verify scripts
├── revert/                   # pgpm revert scripts
│
├── chunks/                   # Full text content (960 MB)
│   ├── 0000.json            # Chunks grouped by hash
│   └── ...                  # 100 chunk files
│
└── shards/                   # Keyword indexes (188 MB sample)
    ├── _index.json          # Shard index
    ├── eviction.json        # Chunks containing "eviction"
    └── ...                  # 5,000 keyword shards (sample)
```

## Query Examples

| Query | Keywords | Results |
|-------|----------|---------|
| "What are my rights if I receive an eviction notice?" | eviction, rights, notice | Eviction procedures, tenant rights |
| "Is my building rent controlled?" | building, rent, controlled | Rent control inventory, exemptions |
| "How do I report a housing code violation?" | report, housing, code, violation | DBI complaints, 311 cases |
| "What permits do I need for a kitchen remodel?" | permits, kitchen, remodel | Building permits, permit types |
| "Ellis Act evictions in the Mission" | ellis, act, evictions, mission | Ellis Act cases by neighborhood |

## Integration

### With sf-boilerplates

```bash
pgpm init workspace --repo city-of-san-francisco/sf-boilerplates
pnpm add @city-of-san-francisco/housing-sample-db
```

### With sf-docs-embeddings

This package is compatible with the same schema as [@san-francisco/sf-docs-embeddings](https://github.com/city-of-san-francisco/sf-rag-utils/tree/main/packages/sf-docs-embeddings). Both use:

- `@sf-bot/rag-core` for the base schema
- Same collection/document/chunk structure
- Same embedding model registration

## Data Sources

All data sourced from [SF Open Data](https://data.sfgov.org/):

| Dataset | API ID | Records |
|---------|--------|---------|
| Eviction Notices | 5cei-gny5 | 47,896 |
| Rent Board Housing Inventory | gdc7-dmcn | 100,000 |
| Building Permits | i98e-djp9 | 100,000 |
| DBI Complaints | gm2e-bten | 100,000 |
| Notices of Violation | nbtm-fbw5 | 100,000 |
| Property Tax Rolls | wv5m-vpq2 | 100,000 |
| 311 Cases | vw6y-z8j6 | 100,000 |

## Bandwidth Estimates

| Operation | Size | Notes |
|-----------|------|-------|
| Single shard fetch | 5-30 KB | Per keyword |
| Typical query (3 keywords) | 50-100 KB | Parallel fetches |
| Full chunk load | 10-50 KB | Per result |
| Complete database cache | ~1.2 GB | For offline use |

## Embedding Model

When Tier 2 embeddings are generated, they use:

- **Model**: `nvidia/llama-embed-nemotron-8b`
- **Dimensions**: 4096
- **Provider**: NVIDIA NIM

## License

SF License - See [LICENSE](LICENSE)

## Contributing

See [sf-boilerplates](https://github.com/city-of-san-francisco/sf-boilerplates) for contribution guidelines.
