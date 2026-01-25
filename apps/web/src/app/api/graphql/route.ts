import { NextRequest, NextResponse } from 'next/server';
import { graphql } from 'graphql';
import { schema } from '@/lib/graphql/schema';

export async function POST(request: NextRequest) {
  try {
    const { query, variables, operationName } = await request.json();

    if (!query) {
      return NextResponse.json(
        { errors: [{ message: 'Query required' }] },
        { status: 400 }
      );
    }

    const result = await graphql({
      schema,
      source: query,
      variableValues: variables,
      operationName,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('GraphQL error:', error);
    return NextResponse.json(
      { errors: [{ message: 'GraphQL execution failed' }] },
      { status: 500 }
    );
  }
}

// Optional: Support GET for GraphQL Playground/introspection
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const query = searchParams.get('query');

  if (!query) {
    // Return simple playground HTML
    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>SF City Data GraphQL</title>
  <style>
    body { font-family: system-ui; padding: 2rem; background: #1a1a1a; color: #fff; }
    pre { background: #2a2a2a; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    code { color: #4ade80; }
  </style>
</head>
<body>
  <h1>SF City Data GraphQL API</h1>
  <p>POST queries to this endpoint.</p>
  <h2>Example Queries</h2>
  <pre><code>query {
  categories {
    id
    label
    description
  }
}</code></pre>
  <pre><code>query Search($q: String!) {
  search(query: $q, limit: 5) {
    results {
      id
      title
      preview
      score
    }
    timing
  }
}</code></pre>
  <pre><code>mutation Classify($text: String!) {
  classify(text: $text) {
    category
    confidence
    keywords
    reasoning
  }
}</code></pre>
</body>
</html>`;
    return new NextResponse(html, {
      headers: { 'Content-Type': 'text/html' },
    });
  }

  const variables = searchParams.get('variables');
  const operationName = searchParams.get('operationName');

  const result = await graphql({
    schema,
    source: query,
    variableValues: variables ? JSON.parse(variables) : undefined,
    operationName: operationName || undefined,
  });

  return NextResponse.json(result);
}
