# RAG Chat App with TiDB Vector Search

A production-ready demo RAG (Retrieval-Augmented Generation) application built with Next.js 16, TiDB Cloud Serverless native vector search, OpenAI embeddings, and shadcn/ui components.

## Features

- **TiDB Native Vector Search**: Uses TiDB's built-in `VECTOR` data type and HNSW indexes for fast semantic search
- **OpenAI Embeddings**: Generates 1536-dimensional embeddings using `text-embedding-3-small` model
- **AI SDK Integration**: Streaming chat responses powered by OpenAI GPT-4o-mini via Vercel AI SDK
- **Type-Safe Database**: Kysely query builder with full TypeScript type safety
- **Modern UI**: Beautiful chat interface built with shadcn/ui components (new-york style)
- **Message Persistence**: Chat history stored in TiDB for conversation continuity

## Architecture

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   Next.js   │ ───> │  API Routes  │ ───> │  TiDB Cloud │
│  (App Router)│      │              │      │  Serverless │
│             │      │ - /api/ingest│      │             │
│   shadcn/ui │      │ - /api/chat  │      │  - VECTOR   │
│  Components │      │ - /api/msgs  │      │  - HNSW idx │
└─────────────┘      └──────────────┘      └─────────────┘
                            │
                            v
                     ┌──────────────┐
                     │   OpenAI     │
                     │  Embeddings  │
                     │   & Chat     │
                     └──────────────┘
```

## Tech Stack

- **Framework**: Next.js 16.0.3 (App Router)
- **Database**: TiDB Cloud Serverless (MySQL-compatible)
- **Query Builder**: Kysely 0.28.8
- **AI SDK**: Vercel AI SDK 5.0 + @ai-sdk/openai
- **UI**: shadcn/ui + Tailwind CSS 4
- **Language**: TypeScript 5

## Getting Started

### Prerequisites

1. TiDB Cloud Serverless cluster (free tier available)
2. OpenAI API key

### Installation

1. Clone the repository:
   ```bash
   git clone <your-repo-url>
   cd <repo-name>
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create `.env.local` with your credentials:
   ```bash
   DATABASE_URL=mysql://[user]:[password]@[host]/[database]
   OPENAI_API_KEY=sk-...
   ```

4. Run database migrations:
   ```bash
   npx tsx scripts/run-migration.ts
   ```

5. Seed demo documents:
   ```bash
   npx tsx scripts/seed-documents.ts
   ```

6. Start the development server:
   ```bash
   npm run dev
   ```

7. Open [http://localhost:3000](http://localhost:3000) and click "Start Chatting"

## Database Schema

### `documents` Table

Stores documents with vector embeddings for semantic search.

```sql
CREATE TABLE documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    content TEXT NOT NULL,
    embedding VECTOR(1536) NOT NULL,  -- OpenAI text-embedding-3-small
    title VARCHAR(255),
    source VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Vector index for fast similarity search (requires TiFlash)
ALTER TABLE documents
  ADD VECTOR INDEX idx_documents_embedding
  ((VEC_COSINE_DISTANCE(embedding)))
  USING HNSW
  ADD_COLUMNAR_REPLICA_ON_DEMAND;
```

### `chat_messages` Table

Stores conversation history.

```sql
CREATE TABLE chat_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    conversation_id VARCHAR(255) NOT NULL,
    role ENUM('user', 'assistant', 'system') NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_conversation (conversation_id, created_at)
);
```

## API Endpoints

### POST `/api/ingest`

Ingest documents with automatic embedding generation.

**Request:**
```json
{
  "documents": [
    {
      "title": "Document Title",
      "content": "Document content...",
      "source": "docs"
    }
  ]
}
```

**Response:**
```json
{
  "message": "Documents ingested successfully",
  "count": 1,
  "documents": [{ "id": 1, "title": "Document Title" }]
}
```

### POST `/api/chat`

Send a message and get a streaming RAG-powered response.

**Request:**
```json
{
  "messages": [
    { "role": "user", "content": "What is TiDB?" }
  ],
  "conversationId": "default"
}
```

**Response:** Streaming text response with relevant context from vector search.

### GET `/api/messages?conversationId=xxx&limit=50`

Fetch message history for a conversation.

## How RAG Works in This App

1. **User asks a question** → Message saved to `chat_messages`
2. **Generate query embedding** → OpenAI `text-embedding-3-small`
3. **Vector similarity search** → TiDB `VEC_COSINE_DISTANCE()` finds top 3 relevant docs
4. **Build context prompt** → Retrieved documents + user question
5. **Stream AI response** → OpenAI GPT-4o-mini generates answer based on context
6. **Save response** → Assistant message persisted to `chat_messages`

## Key Implementation Details

### Vector Search Query (src/app/api/chat/route.ts:46)

```typescript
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
```

### Embedding Generation (src/app/api/ingest/route.ts:30)

```typescript
const { embedding } = await embed({
  model: openai.embedding('text-embedding-3-small'),
  value: doc.content,
});

const embeddingStr = `[${embedding.join(',')}]`;
```

### Streaming Chat Response (src/app/api/chat/route.ts:71)

```typescript
const result = streamText({
  model: openai('gpt-4o-mini'),
  messages: [
    { role: 'system', content: systemPrompt },
    ...messages,
  ],
  async onFinish({ text }) {
    // Save to database after streaming completes
  },
});

return result.toTextStreamResponse();
```

## Project Structure

```
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts          # RAG chat endpoint
│   │   │   ├── ingest/route.ts        # Document ingestion
│   │   │   └── messages/route.ts      # Message history
│   │   ├── chat/page.tsx              # Chat UI
│   │   ├── page.tsx                   # Homepage
│   │   ├── layout.tsx                 # Root layout
│   │   └── globals.css                # Tailwind styles
│   ├── components/ui/                 # shadcn/ui components
│   └── lib/
│       ├── db/
│       │   ├── db.ts                  # Kysely instance
│       │   ├── schema.d.ts            # Database types
│       │   └── index.ts               # Re-exports
│       └── utils.ts                   # cn() utility
├── migrations/
│   └── 001_create_rag_tables.sql      # Database schema
├── scripts/
│   ├── run-migration.ts               # Migration runner
│   └── seed-documents.ts              # Demo data seeding
└── components.json                    # shadcn/ui config
```

## Development Commands

```bash
npm run dev     # Start dev server (localhost:3000)
npm run build   # Build for production
npm start       # Serve production build
npm run lint    # Run ESLint
```

## Demo Documents

The seed script includes 6 demo documents covering:
- TiDB Overview
- TiDB Vector Search
- Next.js App Router
- RAG Architecture
- Kysely Query Builder
- OpenAI Embeddings

Ask questions like:
- "What is TiDB?"
- "How does vector search work in TiDB?"
- "Explain RAG architecture"
- "What is Kysely used for?"

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Import project to Vercel
3. Add environment variables:
   - `DATABASE_URL`
   - `OPENAI_API_KEY`
4. Deploy!

### Other Platforms

Ensure Node.js 18+ and set environment variables. Run migrations before first deployment:

```bash
npx tsx scripts/run-migration.ts
npx tsx scripts/seed-documents.ts
```

## Troubleshooting

**Build fails with "DATABASE_URL is not defined"**
- Add `DATABASE_URL` to `.env.local`
- Restart dev server

**Vector index creation fails**
- TiDB Cloud Serverless clusters support vector indexes
- Ensure you're using TiDB 8.4.0+ (Cloud Serverless uses latest)

**Embeddings are slow**
- OpenAI API rate limits apply
- Consider batching with `embedMany()` for bulk ingestion

**Chat doesn't stream**
- Check browser DevTools Network tab for response
- Ensure `toTextStreamResponse()` is used (not `toDataStreamResponse`)

## Learn More

- [TiDB Vector Search Documentation](https://docs.pingcap.com/tidbcloud/vector-search-overview)
- [AI SDK Documentation](https://ai-sdk.dev/)
- [Kysely Documentation](https://kysely.dev/)
- [shadcn/ui Documentation](https://ui.shadcn.com/)
- [Next.js App Router](https://nextjs.org/docs/app)

## License

MIT

## Contributing

PRs welcome! Please follow the existing code style and add tests where appropriate.
