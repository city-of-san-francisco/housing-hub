import { NextRequest, NextResponse } from 'next/server';

// Local Ollama/Whisper endpoint
const OLLAMA_HOST = process.env.OLLAMA_HOST || 'http://localhost:11434';
const WHISPER_MODEL = process.env.WHISPER_MODEL || 'whisper';

export async function POST(request: NextRequest) {
  const start = Date.now();

  try {
    const { audio } = await request.json();

    if (!audio) {
      return NextResponse.json({ error: 'Audio data required' }, { status: 400 });
    }

    // Try local Whisper via Ollama first
    try {
      const result = await transcribeWithOllama(audio);
      return NextResponse.json({
        ...result,
        timing: Date.now() - start,
        source: 'local',
      });
    } catch (ollamaError) {
      console.error('Local transcription failed:', ollamaError);

      // Fallback: return the audio as a prompt for manual transcription
      // In production, you'd want a real fallback
      return NextResponse.json(
        {
          error: 'Transcription service unavailable. Please type your message.',
          hint: 'Start Ollama with whisper model: ollama pull whisper'
        },
        { status: 503 }
      );
    }
  } catch (error) {
    console.error('Transcribe error:', error);
    return NextResponse.json({ error: 'Transcription failed' }, { status: 500 });
  }
}

async function transcribeWithOllama(audioBase64: string): Promise<{
  text: string;
  confidence: number;
  language?: string;
}> {
  // Ollama doesn't have native audio support yet
  // For now, we'll use a workaround or return an error
  // In production, you'd use whisper.cpp or a local Whisper server

  // Check if Ollama is running
  const healthCheck = await fetch(`${OLLAMA_HOST}/api/tags`, {
    method: 'GET',
  });

  if (!healthCheck.ok) {
    throw new Error('Ollama not running');
  }

  // For actual transcription, you would:
  // 1. Use whisper.cpp directly
  // 2. Use a local Whisper HTTP server
  // 3. Use Ollama's future audio capabilities

  // Placeholder - throw to trigger fallback
  throw new Error('Whisper transcription not yet configured. Use text input.');
}

// Alternative: Use Web Speech API on client side and just validate here
export async function OPTIONS() {
  return NextResponse.json({
    supported: false,
    message: 'Use client-side Web Speech API for transcription',
    setup: 'For local transcription, run: whisper.cpp with HTTP server'
  });
}
