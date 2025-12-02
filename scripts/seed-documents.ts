/**
 * Seed script to ingest demo documents into TiDB with embeddings
 * Run with: npx tsx scripts/seed-documents.ts
 */

const DEMO_DOCUMENTS = [
  {
    title: 'TiDB Overview',
    content: `TiDB is an open-source, distributed SQL database that supports Hybrid Transactional and Analytical Processing (HTAP) workloads.
It is MySQL-compatible and features horizontal scalability, strong consistency, and high availability.
TiDB separates computing from storage, allowing independent scaling of each layer.`,
    source: 'docs',
  },
  {
    title: 'TiDB Vector Search',
    content: `TiDB Vector Search is a built-in feature that enables semantic search and RAG applications.
It uses the VECTOR data type to store embeddings and supports HNSW indexes for fast approximate nearest neighbor search.
You can perform similarity searches using functions like VEC_COSINE_DISTANCE and VEC_L2_DISTANCE.`,
    source: 'docs',
  },
  {
    title: 'Next.js App Router',
    content: `Next.js App Router is a new paradigm for building React applications introduced in Next.js 13.
It uses React Server Components by default, supports streaming, has built-in loading and error states, and enables nested layouts.
The file system-based routing uses special files like page.tsx, layout.tsx, and route.ts for API endpoints.`,
    source: 'docs',
  },
  {
    title: 'RAG Architecture',
    content: `Retrieval-Augmented Generation (RAG) combines information retrieval with large language models.
When a user asks a question, relevant documents are retrieved from a vector database,
and these documents are provided as context to the LLM to generate accurate, grounded responses.
This approach reduces hallucinations and provides up-to-date information.`,
    source: 'docs',
  },
  {
    title: 'Kysely Query Builder',
    content: `Kysely is a type-safe TypeScript SQL query builder that provides end-to-end type safety without code generation.
It works with multiple databases including MySQL, PostgreSQL, and SQLite.
Kysely ensures compile-time type checking for your queries, making database interactions safer and more maintainable.`,
    source: 'docs',
  },
  {
    title: 'OpenAI Embeddings',
    content: `OpenAI provides embedding models like text-embedding-3-small and text-embedding-3-large that convert text into vector representations.
These embeddings capture semantic meaning and can be used for similarity search, clustering, and recommendation systems.
The text-embedding-3-small model produces 1536-dimensional vectors and is cost-effective for most applications.`,
    source: 'docs',
  },
];

async function seedDocuments() {
  try {
    console.log('Starting document ingestion...');
    console.log(`Ingesting ${DEMO_DOCUMENTS.length} demo documents\n`);

    const response = await fetch('http://localhost:3000/api/ingest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        documents: DEMO_DOCUMENTS,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to ingest documents: ${error.error}`);
    }

    const result = await response.json();
    console.log('✅ Documents ingested successfully!');
    console.log(`   Total documents: ${result.count}`);
    console.log('\nIngested documents:');
    result.documents.forEach((doc: any, idx: number) => {
      console.log(`   ${idx + 1}. ${DEMO_DOCUMENTS[idx].title} (ID: ${doc.id})`);
    });

    console.log('\n🎉 Seeding complete! You can now start chatting at http://localhost:3000/chat');
  } catch (error: any) {
    console.error('❌ Seeding failed:', error.message);
    process.exit(1);
  }
}

seedDocuments();
