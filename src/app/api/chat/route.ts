import { streamText, embed } from 'ai';
import { openai } from '@ai-sdk/openai';
import db from '@/lib/db';
import { sql } from 'kysely';

/**
 * API route for RAG-powered chat
 * POST /api/chat
 * Body: { messages: Array<{ role, content }>, conversationId: string }
 */
export async function POST(req: Request) {
  try {
    const { messages, conversationId = 'default' } = await req.json();

    if (!Array.isArray(messages) || messages.length === 0) {
      return new Response('Invalid request: messages array is required', {
        status: 400,
      });
    }

    // Get the latest user message
    const latestMessage = messages[messages.length - 1];
    const userQuery = latestMessage.content;

    // Save user message to database
    await db
      .insertInto('chat_messages')
      .values({
        conversation_id: conversationId,
        role: 'user',
        content: userQuery,
      })
      .execute();

    // Generate embedding for the user's query
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-3-small'),
      value: userQuery,
    });

    const embeddingStr = `[${embedding.join(',')}]`;

    // Perform vector similarity search using TiDB
    // Retrieve top 3 most relevant documents using cosine distance
    const relevantDocs = await db
      .selectFrom('documents')
      .select([
        'id',
        'content',
        'title',
        sql<number>`VEC_COSINE_DISTANCE(embedding, ${embeddingStr})`.as('distance'),
      ])
      .orderBy('distance', 'asc')
      .limit(3)
      .execute();

    // Build context from retrieved documents
    const context = relevantDocs
      .map((doc, idx) => `[Document ${idx + 1}${doc.title ? `: ${doc.title}` : ''}]\n${doc.content}`)
      .join('\n\n');

    // Build system prompt with context
    const systemPrompt = `You are a helpful AI assistant. Use the following context to answer the user's question. If the context doesn't contain relevant information, say so.

Context:
${context}

Answer the user's question based on the context above. Be concise and accurate.`;

    // Stream the AI response with onFinish callback to save to DB
    const result = streamText({
      model: openai('gpt-4o-mini'),
      messages: [
        { role: 'system', content: systemPrompt },
        ...messages.map((m: any) => ({
          role: m.role,
          content: m.content,
        })),
      ],
      async onFinish({ text }) {
        // Save assistant message to database after streaming completes
        if (text) {
          await db
            .insertInto('chat_messages')
            .values({
              conversation_id: conversationId,
              role: 'assistant',
              content: text,
            })
            .execute();
        }
      },
    });

    // Return the streaming response
    return result.toTextStreamResponse();
  } catch (error: any) {
    console.error('Chat API error:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to process chat', details: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
