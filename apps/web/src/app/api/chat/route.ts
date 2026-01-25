import { NextRequest, NextResponse } from 'next/server';
import { search } from '@/lib/housing';
import type { SearchResult, Category } from '@/lib/types';
import { CATEGORY_LABELS, CATEGORY_DESCRIPTIONS } from '@/lib/types';

// Complaint detection keywords (simple heuristic)
const COMPLAINT_KEYWORDS = [
  'problem', 'issue', 'broken', 'complaint', 'frustrated', 'unfair',
  'illegal', 'violation', 'unsafe', 'dangerous', 'report', 'help',
  'terrible', 'awful', 'bad', 'worse', 'wrong', 'abuse', 'neglect',
  'harassment', 'discrimination', 'eviction', 'notice', 'increase',
  'landlord', 'tenant', 'rent', 'mold', 'rodent', 'pest', 'repair',
  'noise', 'crime', 'theft', 'vandalism', 'homeless', 'encampment',
];

interface ComplaintInfo {
  isComplaint: boolean;
  confidence: number;
  suggestedIssueTitle?: string;
}

type HistoryMessage = { role: 'user' | 'assistant'; content: string };

const BASE_SYSTEM_PROMPT = `You are a helpful assistant for San Francisco city data.
You have access to official government data across multiple categories.`;

function getSystemPrompt(category?: Category): string {
  if (!category) {
    return `${BASE_SYSTEM_PROMPT}

Answer based on the provided context from official SF government data.
Keep responses concise and cite sources when relevant.`;
  }

  return `${BASE_SYSTEM_PROMPT}

Current category: ${CATEGORY_LABELS[category]}
Category scope: ${CATEGORY_DESCRIPTIONS[category]}

Answer based on the provided context from official SF government data.
Keep responses concise and cite sources when relevant.`;
}

// Local Ollama endpoint - prioritize local models
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2:3b';

export async function POST(request: NextRequest) {
  const start = Date.now();

  try {
    const { message, history = [], category } = await request.json();

    if (!message) {
      return NextResponse.json({ error: 'Message required' }, { status: 400 });
    }

    const sources = await search(message, { limit: 5, loadContent: true });
    const context = sources
      .map((s) => s.content || s.preview || '')
      .filter(Boolean)
      .join('\n\n---\n\n');

    const systemPrompt = getSystemPrompt(category);
    const response = await generateResponse(message, context, history, sources, systemPrompt);

    // Detect if this looks like a complaint
    const complaintInfo = detectComplaint(message);

    return NextResponse.json({
      message: response,
      sources,
      category,
      timing: Date.now() - start,
      complaint: complaintInfo.isComplaint ? complaintInfo : undefined,
    });
  } catch (error) {
    console.error('Chat error:', error);
    return NextResponse.json({ error: 'Chat failed' }, { status: 500 });
  }
}

async function generateResponse(
  query: string,
  context: string,
  history: HistoryMessage[],
  sources: SearchResult[],
  systemPrompt: string
): Promise<string> {
  // Priority: Local Ollama first > Cloud APIs > Fallback
  try {
    return await callOllama(query, context, history, systemPrompt);
  } catch (ollamaError) {
    console.log('Ollama unavailable, trying cloud fallbacks:', ollamaError);

    // Fall back to cloud if configured
    if (process.env.ANTHROPIC_API_KEY) {
      return callClaude(query, context, history, systemPrompt);
    }
    if (process.env.OPENAI_API_KEY) {
      return callOpenAI(query, context, history, systemPrompt);
    }

    return fallbackResponse(sources);
  }
}

async function callOllama(
  query: string,
  context: string,
  history: HistoryMessage[],
  systemPrompt: string
): Promise<string> {
  const messages = [
    { role: 'system', content: `${systemPrompt}\n\nContext:\n${context}` },
    ...history,
    { role: 'user', content: query },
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

async function callClaude(
  query: string,
  context: string,
  history: HistoryMessage[],
  systemPrompt: string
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
      system: `${systemPrompt}\n\nContext:\n${context}`,
      messages: [...history, { role: 'user', content: query }],
    }),
  });

  if (!res.ok) throw new Error(`Claude API error: ${res.status}`);
  const data = await res.json();
  return data.content[0]?.text || 'No response generated.';
}

async function callOpenAI(
  query: string,
  context: string,
  history: HistoryMessage[],
  systemPrompt: string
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
        { role: 'system', content: `${systemPrompt}\n\nContext:\n${context}` },
        ...history,
        { role: 'user', content: query },
      ],
    }),
  });

  if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
  const data = await res.json();
  return data.choices[0]?.message?.content || 'No response generated.';
}

function fallbackResponse(sources: SearchResult[]): string {
  if (sources.length === 0) {
    return `No matching records found. Try different keywords.\n\nTopics available: eviction notices, building permits, rent control, code violations, property taxes.`;
  }

  const top = sources[0];
  let msg = `**${top.title || 'Record'}**\n${top.preview || top.content?.slice(0, 300) || ''}`;

  if (sources.length > 1) {
    msg += `\n\n---\nFound ${sources.length} records. See sources below.`;
  }

  msg += `\n\n_Ollama not available. Start ollama on GB10 or add API key._`;
  return msg;
}

// Simple heuristic-based complaint detection
function detectComplaint(message: string): ComplaintInfo {
  const lowerMessage = message.toLowerCase();

  // Count matching keywords
  let matchCount = 0;
  const matchedKeywords: string[] = [];

  for (const keyword of COMPLAINT_KEYWORDS) {
    if (lowerMessage.includes(keyword)) {
      matchCount++;
      matchedKeywords.push(keyword);
    }
  }

  // Check for question marks (questions are usually not complaints)
  const isQuestion = message.trim().endsWith('?');

  // Sentiment indicators
  const hasNegativeSentiment = /\b(can't|won't|doesn't|isn't|aren't|wasn't|weren't|haven't|hasn't|hadn't|shouldn't|wouldn't|couldn't|never|nothing|nobody|nowhere)\b/i.test(message);
  const hasFirstPerson = /\b(my|i|we|our|me|us)\b/i.test(message);

  // Calculate confidence
  let confidence = 0;
  if (matchCount >= 3) confidence += 0.4;
  else if (matchCount >= 2) confidence += 0.3;
  else if (matchCount >= 1) confidence += 0.2;

  if (hasNegativeSentiment) confidence += 0.2;
  if (hasFirstPerson) confidence += 0.2;
  if (!isQuestion) confidence += 0.1;

  // Normalize confidence
  confidence = Math.min(confidence, 1);

  const isComplaint = confidence >= 0.4;

  // Generate suggested issue title from matched keywords
  let suggestedIssueTitle: string | undefined;
  if (isComplaint && matchedKeywords.length > 0) {
    const capitalizedKeywords = matchedKeywords.slice(0, 2).map(k => k.charAt(0).toUpperCase() + k.slice(1));
    suggestedIssueTitle = `${capitalizedKeywords.join(' ')} Issue`;
  }

  return {
    isComplaint,
    confidence,
    suggestedIssueTitle,
  };
}
