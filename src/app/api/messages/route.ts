import { NextResponse } from 'next/server';
import db from '@/lib/db';

/**
 * API route to fetch message history for a conversation
 * GET /api/messages?conversationId=xxx&limit=50
 */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get('conversationId') || 'default';
    const limit = parseInt(searchParams.get('limit') || '50', 10);

    const messages = await db
      .selectFrom('chat_messages')
      .selectAll()
      .where('conversation_id', '=', conversationId)
      .orderBy('created_at', 'asc')
      .limit(limit)
      .execute();

    return NextResponse.json({ messages });
  } catch (error: any) {
    console.error('Fetch messages error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch messages', details: error.message },
      { status: 500 }
    );
  }
}
