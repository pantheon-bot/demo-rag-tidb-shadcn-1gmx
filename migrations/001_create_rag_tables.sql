-- Migration: Create tables for RAG chat app with TiDB vector search
-- Date: 2025-12-02

-- Create documents table with vector embeddings
-- Using VECTOR(1536) for OpenAI text-embedding-3-small model (1536 dimensions)
CREATE TABLE IF NOT EXISTS documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    content TEXT NOT NULL,
    embedding VECTOR(1536) NOT NULL,
    title VARCHAR(255),
    source VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Create vector index on embeddings using cosine distance with TiFlash replica on demand
-- This creates a columnar replica automatically for vector search
ALTER TABLE documents ADD VECTOR INDEX idx_documents_embedding ((VEC_COSINE_DISTANCE(embedding))) USING HNSW ADD_COLUMNAR_REPLICA_ON_DEMAND;

-- Create chat_messages table for message history
CREATE TABLE IF NOT EXISTS chat_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    conversation_id VARCHAR(255) NOT NULL,
    role ENUM('user', 'assistant', 'system') NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_conversation (conversation_id, created_at)
);
