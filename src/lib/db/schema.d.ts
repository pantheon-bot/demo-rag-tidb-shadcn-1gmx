import { Generated } from 'kysely';

export interface DB {
  documents: {
    id: Generated<number>;
    content: string;
    embedding: string; // TiDB VECTOR stored as string '[x, y, z, ...]'
    title: string | null;
    source: string | null;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
  };
  chat_messages: {
    id: Generated<number>;
    conversation_id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    created_at: Generated<Date>;
  };
}