import { NextResponse } from 'next/server';
import { embed } from 'ai';
import { openai } from '@ai-sdk/openai';
import db from '@/lib/db';

/**
 * API route to ingest documents and generate embeddings
 * POST /api/ingest
 * Body: { documents: Array<{ title?: string, content: string, source?: string }> }
 */
export async function POST(req: Request) {
  try {
    const { documents } = await req.json();

    if (!Array.isArray(documents) || documents.length === 0) {
      return NextResponse.json(
        { error: 'Invalid request: documents array is required' },
        { status: 400 }
      );
    }

    const results = [];

    for (const doc of documents) {
      if (!doc.content) {
        continue;
      }

      // Generate embedding using OpenAI text-embedding-3-small (1536 dimensions)
      const { embedding } = await embed({
        model: openai.embedding('text-embedding-3-small'),
        value: doc.content,
      });

      // Convert embedding array to TiDB VECTOR string format
      const embeddingStr = `[${embedding.join(',')}]`;

      // Insert document with embedding into TiDB
      const insertResult = await db
        .insertInto('documents')
        .values({
          content: doc.content,
          embedding: embeddingStr,
          title: doc.title || null,
          source: doc.source || null,
        })
        .executeTakeFirst();

      // Get the inserted document by ID
      const insertedId = Number(insertResult.insertId);
      const inserted = await db
        .selectFrom('documents')
        .selectAll()
        .where('id', '=', insertedId)
        .executeTakeFirst();

      results.push(inserted);
    }

    return NextResponse.json({
      message: 'Documents ingested successfully',
      count: results.length,
      documents: results.map(d => ({ id: d?.id, title: d?.title })),
    });
  } catch (error: any) {
    console.error('Document ingestion error:', error);
    return NextResponse.json(
      { error: 'Failed to ingest documents', details: error.message },
      { status: 500 }
    );
  }
}
