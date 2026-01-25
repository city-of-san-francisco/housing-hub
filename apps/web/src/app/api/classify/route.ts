import { NextRequest, NextResponse } from 'next/server';
import {
  CATEGORIES,
  type Category,
  type ClassificationResult,
} from '@/lib/types';

// Local Ollama - prioritize local models
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';

const CLASSIFY_PROMPT = `Classify this user question into exactly one San Francisco city data category.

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

User question: "{query}"

Respond with ONLY valid JSON in this exact format:
{"category": "category_name", "confidence": 0.0-1.0, "keywords": ["word1", "word2"], "reasoning": "brief explanation"}`;

export async function POST(request: NextRequest) {
  const start = Date.now();

  try {
    const { text } = await request.json();

    if (!text) {
      return NextResponse.json({ error: 'Text required' }, { status: 400 });
    }

    const prompt = CLASSIFY_PROMPT.replace('{query}', text);
    let result: ClassificationResult;

    // Try local Ollama first, fall back to cloud if configured
    try {
      result = await classifyWithOllama(prompt);
    } catch (ollamaError) {
      console.log('Ollama unavailable, trying cloud fallbacks:', ollamaError);
      if (process.env.ANTHROPIC_API_KEY) {
        result = await classifyWithClaude(text);
      } else if (process.env.OPENAI_API_KEY) {
        result = await classifyWithOpenAI(prompt);
      } else {
        throw new Error('No LLM available. Start Ollama: ollama serve');
      }
    }

    // Validate category
    if (!CATEGORIES.includes(result.category as Category)) {
      result.category = 'housing_buildings' as Category; // Default fallback
      result.confidence = Math.min(result.confidence, 0.5);
    }

    return NextResponse.json({
      ...result,
      timing: Date.now() - start,
    });
  } catch (error) {
    console.error('Classify error:', error);
    return NextResponse.json({ error: 'Classification failed' }, { status: 500 });
  }
}

async function classifyWithClaude(text: string): Promise<ClassificationResult> {
  const tool = {
    name: 'classify_query',
    description: 'Classify user query into a San Francisco city data category',
    input_schema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: CATEGORIES,
          description: 'The most relevant category for this query',
        },
        confidence: {
          type: 'number',
          minimum: 0,
          maximum: 1,
          description: 'Confidence score from 0 to 1',
        },
        keywords: {
          type: 'array',
          items: { type: 'string' },
          description: 'Key terms extracted from the query',
        },
        reasoning: {
          type: 'string',
          description: 'Brief explanation for the classification',
        },
      },
      required: ['category', 'confidence', 'keywords', 'reasoning'],
    },
  };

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
      tools: [tool],
      tool_choice: { type: 'tool', name: 'classify_query' },
      messages: [
        {
          role: 'user',
          content: `Classify this San Francisco city data query: "${text}"`,
        },
      ],
    }),
  });

  if (!res.ok) throw new Error(`Claude API error: ${res.status}`);

  const data = await res.json();
  const toolUse = data.content.find(
    (block: { type: string }) => block.type === 'tool_use'
  );

  if (!toolUse?.input) {
    throw new Error('No tool use response from Claude');
  }

  return toolUse.input as ClassificationResult;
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
