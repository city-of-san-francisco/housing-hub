import { search } from '@/lib/housing';
import { isDatabaseConfigured, searchDatabase } from '@/lib/db';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  CATEGORY_DESCRIPTIONS,
  type Category,
  type ClassificationResult,
  type TranscriptResult,
  type SearchResult,
  type IssueStatus,
  type ContributionType,
  type LocationScope,
} from '@/lib/types';
import * as store from './collectiveStore';

// Map GraphQL enum to TypeScript type
function gqlCategoryToTs(gqlCategory: string | null | undefined): Category | undefined {
  if (!gqlCategory) return undefined;
  return gqlCategory.toLowerCase() as Category;
}

function tsCategoryToGql(tsCategory: Category | undefined): string | null {
  if (!tsCategory) return null;
  return tsCategory.toUpperCase();
}

// Environment variables - prioritize local models
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';

// Mock user ID for development (would come from auth in production)
const MOCK_USER_ID = 'user_current';

// Helper to convert enums
function gqlStatusToTs(status: string | null | undefined): IssueStatus | undefined {
  if (!status) return undefined;
  return status.toLowerCase() as IssueStatus;
}

function gqlContribTypeToTs(type: string): ContributionType {
  return type.toLowerCase() as ContributionType;
}

function gqlLocationScopeToTs(scope: string): LocationScope {
  return scope.toLowerCase() as LocationScope;
}

export const resolvers = {
  // Custom scalar for DateTime
  DateTime: {
    serialize: (value: Date) => value.toISOString(),
    parseValue: (value: string) => new Date(value),
  },

  Query: {
    categories: () => {
      return CATEGORIES.map((id) => ({
        id: id.toUpperCase(),
        label: CATEGORY_LABELS[id],
        description: CATEGORY_DESCRIPTIONS[id],
      }));
    },

    // Collective Issue Queries
    collectiveIssue: (_: unknown, args: { id: string }) => {
      return store.getCollectiveIssue(args.id);
    },

    collectiveIssueByIssueId: (_: unknown, args: { issueId: string }) => {
      return store.getCollectiveIssueByIssueId(args.issueId);
    },

    collectiveIssues: (
      _: unknown,
      args: { category?: string; status?: string; limit?: number; offset?: number }
    ) => {
      return store.getCollectiveIssues(
        gqlCategoryToTs(args.category),
        gqlStatusToTs(args.status),
        args.limit,
        args.offset
      );
    },

    issue: (_: unknown, args: { id: string }) => {
      return store.getIssue(args.id);
    },

    issuesByCategory: (_: unknown, args: { category: string; limit?: number }) => {
      const category = gqlCategoryToTs(args.category);
      if (!category) return [];
      return store.getIssuesByCategory(category, args.limit);
    },

    contributions: (
      _: unknown,
      args: { collectiveIssueId: string; limit?: number; offset?: number }
    ) => {
      return store.getContributions(args.collectiveIssueId, args.limit, args.offset);
    },

    myContributions: (_: unknown, args: { collectiveIssueId: string }) => {
      return store.getUserContributions(args.collectiveIssueId, MOCK_USER_ID);
    },

    participants: (_: unknown, args: { collectiveIssueId: string; limit?: number }) => {
      return store.getParticipants(args.collectiveIssueId, args.limit);
    },

    activity: (_: unknown, args: { collectiveIssueId: string; limit?: number }) => {
      return store.getActivity(args.collectiveIssueId, args.limit);
    },

    myPreferences: (_: unknown, args: { collectiveIssueId: string }) => {
      return store.getPreferences(args.collectiveIssueId, MOCK_USER_ID);
    },

    relatedIssues: (_: unknown, args: { issueId: string; limit?: number }) => {
      return store.getRelatedIssues(args.issueId, args.limit);
    },

    trendingIssues: (_: unknown, args: { category?: string; limit?: number }) => {
      return store.getTrendingIssues(gqlCategoryToTs(args.category), args.limit);
    },

    search: async (
      _: unknown,
      args: { query: string; category?: string; limit?: number }
    ) => {
      const start = Date.now();
      const { query, category: gqlCategory, limit = 10 } = args;
      const category = gqlCategoryToTs(gqlCategory);

      const useDb = isDatabaseConfigured();
      let results: SearchResult[];
      let usedSource: 'local' | 'database' = 'local';

      if (useDb) {
        try {
          results = (await searchDatabase(query, { limit, category })) as SearchResult[];
          usedSource = 'database';
        } catch {
          results = await search(query, { limit, loadContent: true });
        }
      } else {
        results = await search(query, { limit, loadContent: true });
      }

      return {
        results: results.map((r) => ({
          ...r,
          category: tsCategoryToGql(r.category as Category | undefined),
        })),
        query,
        category: gqlCategory,
        source: usedSource,
        timing: Date.now() - start,
      };
    },
  },

  Mutation: {
    transcribe: async (_: unknown, args: { audio: string }): Promise<TranscriptResult> => {
      // For local models, transcription should happen client-side via Web Speech API
      // This mutation is a placeholder for future local Whisper integration
      throw new Error(
        'Server-side transcription not available. Use client-side Web Speech API.'
      );
    },

    classify: async (_: unknown, args: { text: string }): Promise<ClassificationResult> => {
      const { text } = args;

      const classifyPrompt = `Classify this user question into exactly one San Francisco city data category.

Categories:
- economy_community: Businesses, community development, economic data
- city_management_ethics: Finance, budgets, taxes, employees, elections, ethics
- transportation: Public transit, biking, driving, parking, flying
- public_safety: Crime, fire, accidents, enforcement
- health_social_services: Health, public health, family services
- geographic_boundaries: City locations, boundaries, maps
- energy_environment: Sustainability, energy use, environmental conditions
- housing_buildings: Permits, construction, housing units, rent control
- city_infrastructure: Public buildings, streets, maintenance
- culture_recreation: Arts, museums, public spaces, events

User question: "${text}"

Respond with ONLY valid JSON in this exact format:
{"category": "category_name", "confidence": 0.0-1.0, "keywords": ["word1", "word2"], "reasoning": "brief explanation"}`;

      let result: ClassificationResult;

      // Try local Ollama first, fall back to cloud
      try {
        result = await classifyWithOllama(classifyPrompt);
      } catch (ollamaError) {
        console.log('Ollama unavailable:', ollamaError);
        if (process.env.ANTHROPIC_API_KEY) {
          result = await classifyWithClaude(classifyPrompt);
        } else if (process.env.OPENAI_API_KEY) {
          result = await classifyWithOpenAI(classifyPrompt);
        } else {
          throw new Error('No LLM available. Start Ollama: ollama serve');
        }
      }

      return {
        ...result,
        category: result.category as Category,
      };
    },

    chat: async (
      _: unknown,
      args: {
        input: {
          message: string;
          category?: string;
          history?: Array<{ role: string; content: string }>;
        };
      }
    ) => {
      const start = Date.now();
      const { message, category: gqlCategory, history = [] } = args.input;
      const category = gqlCategoryToTs(gqlCategory);

      // Search with category filter
      const sources = await search(message, { limit: 5, loadContent: true });

      const context = sources
        .map((s) => s.content || s.preview || '')
        .filter(Boolean)
        .join('\n\n---\n\n');

      const categoryContext = category
        ? `\nCurrent category: ${CATEGORY_LABELS[category]}\nCategory scope: ${CATEGORY_DESCRIPTIONS[category]}`
        : '';

      const systemPrompt = `You are a helpful assistant for San Francisco city data.
You have access to official government data across multiple categories.${categoryContext}

Answer based on the provided context. If information isn't available, say so.
Keep responses concise and cite sources when relevant.

Context:
${context}`;

      let responseText: string;

      // Try local Ollama first, fall back to cloud
      try {
        responseText = await chatWithOllama(systemPrompt, message, history);
      } catch (ollamaError) {
        console.log('Ollama unavailable:', ollamaError);
        if (process.env.ANTHROPIC_API_KEY) {
          responseText = await chatWithClaude(systemPrompt, message, history);
        } else if (process.env.OPENAI_API_KEY) {
          responseText = await chatWithOpenAI(systemPrompt, message, history);
        } else {
          responseText = 'LLM unavailable. Start Ollama with: ollama serve';
        }
      }

      return {
        message: responseText,
        sources: sources.map((s) => ({
          ...s,
          category: tsCategoryToGql(s.category as Category | undefined),
        })),
        category: gqlCategory,
        timing: Date.now() - start,
      };
    },

    // Collective Issue Mutations
    createIssue: (
      _: unknown,
      args: {
        input: {
          title: string;
          summary: string;
          category: string;
          locationScope: string;
          location?: string;
        };
      }
    ) => {
      const category = gqlCategoryToTs(args.input.category);
      if (!category) throw new Error('Invalid category');

      return store.createIssue({
        ...args.input,
        category,
        locationScope: gqlLocationScopeToTs(args.input.locationScope),
      });
    },

    submitComplaint: (
      _: unknown,
      args: {
        input: {
          issueId: string;
          description: string;
          isAnonymous?: boolean;
        };
      }
    ) => {
      return store.submitComplaint({
        ...args.input,
        userId: MOCK_USER_ID,
      });
    },

    joinCollectiveIssue: (_: unknown, args: { collectiveIssueId: string }) => {
      const result = store.joinCollectiveIssue(args.collectiveIssueId, MOCK_USER_ID);
      if (!result) throw new Error('Collective issue not found');
      return result;
    },

    leaveCollectiveIssue: (_: unknown, args: { collectiveIssueId: string }) => {
      return store.leaveCollectiveIssue(args.collectiveIssueId, MOCK_USER_ID);
    },

    addContribution: (
      _: unknown,
      args: {
        input: {
          collectiveIssueId: string;
          content: string;
          type: string;
          isAnonymous?: boolean;
        };
      }
    ) => {
      return store.addContribution({
        ...args.input,
        type: gqlContribTypeToTs(args.input.type),
        userId: MOCK_USER_ID,
      });
    },

    updateContribution: (
      _: unknown,
      args: { input: { id: string; content: string } }
    ) => {
      const result = store.updateContribution(
        args.input.id,
        args.input.content,
        MOCK_USER_ID
      );
      if (!result) throw new Error('Contribution not found or unauthorized');
      return result;
    },

    deleteContribution: (_: unknown, args: { id: string }) => {
      return store.deleteContribution(args.id, MOCK_USER_ID);
    },

    updatePreferences: (
      _: unknown,
      args: {
        collectiveIssueId: string;
        input: {
          visibleToOthers?: boolean;
          emailUpdates?: boolean;
          optInCoordination?: boolean;
        };
      }
    ) => {
      return store.updatePreferences(
        args.collectiveIssueId,
        MOCK_USER_ID,
        args.input
      );
    },

    regenerateSummary: async (_: unknown, args: { collectiveIssueId: string }) => {
      // In production, this would use LLM to regenerate summary from contributions
      // For now, just return the existing collective issue
      const collective = store.getCollectiveIssue(args.collectiveIssueId);
      if (!collective) throw new Error('Collective issue not found');
      return collective;
    },

    editSummary: (_: unknown, args: { collectiveIssueId: string; summary: string }) => {
      const result = store.editSummary(args.collectiveIssueId, args.summary);
      if (!result) throw new Error('Collective issue not found');
      return result;
    },

    optInCoordination: (_: unknown, args: { collectiveIssueId: string }) => {
      store.updatePreferences(args.collectiveIssueId, MOCK_USER_ID, {
        optInCoordination: true,
      });
      return true;
    },

    optOutCoordination: (_: unknown, args: { collectiveIssueId: string }) => {
      store.updatePreferences(args.collectiveIssueId, MOCK_USER_ID, {
        optInCoordination: false,
      });
      return true;
    },
  },

  // Field resolvers for nested types
  CollectiveIssue: {
    recentContributions: (parent: { id: string }) => {
      return store.getContributions(parent.id, 5);
    },
    recentActivity: (parent: { id: string }) => {
      return store.getActivity(parent.id, 10);
    },
    stats: (parent: { id: string }) => {
      return store.getStats(parent.id);
    },
  },

  CollectiveContribution: {
    authorDisplayName: (parent: { isAnonymous: boolean; userId: string }) => {
      return parent.isAnonymous ? 'Anonymous' : `User ${parent.userId.slice(-4)}`;
    },
  },
};

// LLM Helper Functions
async function classifyWithClaude(prompt: string): Promise<ClassificationResult> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 256,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) throw new Error(`Claude API error: ${res.status}`);
  const data = await res.json();
  const text = data.content[0]?.text || '{}';
  return JSON.parse(text);
}

async function classifyWithOpenAI(prompt: string): Promise<ClassificationResult> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      max_tokens: 256,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
  const data = await res.json();
  const text = data.choices[0]?.message?.content || '{}';
  return JSON.parse(text);
}

async function classifyWithOllama(prompt: string): Promise<ClassificationResult> {
  const res = await fetch(`${OLLAMA_HOST}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      format: 'json',
    }),
  });

  if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
  const data = await res.json();
  return JSON.parse(data.response || '{}');
}

async function chatWithClaude(
  systemPrompt: string,
  message: string,
  history: Array<{ role: string; content: string }>
): Promise<string> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: systemPrompt,
      messages: [...history, { role: 'user', content: message }],
    }),
  });

  if (!res.ok) throw new Error(`Claude API error: ${res.status}`);
  const data = await res.json();
  return data.content[0]?.text || 'No response generated.';
}

async function chatWithOpenAI(
  systemPrompt: string,
  message: string,
  history: Array<{ role: string; content: string }>
): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      max_tokens: 1024,
      messages: [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: message },
      ],
    }),
  });

  if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
  const data = await res.json();
  return data.choices[0]?.message?.content || 'No response generated.';
}

async function chatWithOllama(
  systemPrompt: string,
  message: string,
  history: Array<{ role: string; content: string }>
): Promise<string> {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: message },
  ];

  const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages,
      stream: false,
    }),
  });

  if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
  const data = await res.json();
  return data.message?.content || 'No response generated.';
}
