import type { ClassificationResult } from './types';

export async function classifyInput(text: string): Promise<ClassificationResult> {
  const response = await fetch('/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    throw new Error('Classification failed');
  }

  return response.json();
}
