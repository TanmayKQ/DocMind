import json
import time
from uuid import UUID
from google import genai
from google.genai import types
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from app.models import QueryLog
from app.core.config import settings


async def generate_chat_response(workspace_id: UUID, question: str, db: AsyncSession):
    start_time = time.time()

    gemini_client = genai.Client(api_key=settings.GEMINI_API_KEY)

    # 1. Embed question
    emb_res = await gemini_client.aio.models.embed_content(
        model="gemini-embedding-2",
        contents=question,
        config=types.EmbedContentConfig(output_dimensionality=768)
    )
    question_embedding = emb_res.embeddings[0].values

    # 2. Hybrid Search
    # We combine vector search and full text search.
    # Postgres doesn't have a built-in hybrid query easily accessible through ORM, so we use raw SQL.
    query = text(
        """
        WITH vector_search AS (
            SELECT c.id, c.document_id, c.content, c.page_number, d.filename,
                   1 - (c.embedding <=> CAST(:embedding AS vector)) AS vector_score
            FROM chunks c
            JOIN documents d ON c.document_id = d.id
            WHERE d.workspace_id = :workspace_id
            ORDER BY c.embedding <=> CAST(:embedding AS vector)
            LIMIT 10
        ),
        keyword_search AS (
            SELECT c.id, c.document_id, c.content, c.page_number, d.filename,
                   ts_rank(c.tsv, plainto_tsquery('english', :question)) AS keyword_score
            FROM chunks c
            JOIN documents d ON c.document_id = d.id
            WHERE d.workspace_id = :workspace_id
              AND c.tsv @@ plainto_tsquery('english', :question)
            ORDER BY keyword_score DESC
            LIMIT 10
        ),
        combined AS (
            SELECT 
                COALESCE(v.id, k.id) AS id,
                COALESCE(v.document_id, k.document_id) AS document_id,
                COALESCE(v.content, k.content) AS content,
                COALESCE(v.page_number, k.page_number) AS page_number,
                COALESCE(v.filename, k.filename) AS filename,
                COALESCE(v.vector_score, 0) AS vector_score,
                COALESCE(k.keyword_score, 0) AS keyword_score
            FROM vector_search v
            FULL OUTER JOIN keyword_search k ON v.id = k.id
        )
        SELECT 
            id, document_id, content, page_number, filename, vector_score, keyword_score,
            (0.7 * (CASE WHEN vector_score < 0 THEN 0 ELSE vector_score END) + 0.3 * (CASE WHEN keyword_score > 1 THEN 1 ELSE keyword_score END)) AS final_score
        FROM combined
        ORDER BY final_score DESC
        LIMIT 5
    """
    )

    result = await db.execute(
        query,
        {
            "embedding": str(question_embedding),
            "workspace_id": workspace_id,
            "question": question,
        },
    )

    chunks = result.mappings().all()
    retrieval_latency = int((time.time() - start_time) * 1000)

    sources = []
    retrieved_chunk_ids = []
    context_text = ""
    for i, c in enumerate(chunks):
        sources.append(
            {
                "id": str(c["id"]),
                "document_name": c["filename"],
                "page_number": c["page_number"],
                "vector_score": float(c["vector_score"]),
                "keyword_score": float(c["keyword_score"]),
                "final_score": float(c["final_score"]),
                "snippet": c["content"][:200] + "...",
            }
        )
        retrieved_chunk_ids.append(c["id"])
        context_text += f"Source [{i+1}] (Doc: {c['filename']}, Page: {c['page_number']}):\n{c['content']}\n\n"

    yield {"event": "sources", "data": json.dumps({"chunks": sources})}

    gen_start = time.time()

    prompt = f"""You are a helpful assistant. Answer the user's question based ONLY on the provided documents.
If you don't have enough information in the provided documents, say exactly "I don't have enough information in the provided documents".
Cite your sources using the source number in brackets, e.g., [1] or [2].

Context Documents:
{context_text}

Question: {question}
"""

    response_stream = await gemini_client.aio.models.generate_content_stream(
        model="gemini-2.5-flash",
        contents=prompt,
    )

    full_answer = ""
    async for chunk in response_stream:
        if chunk.text:
            text_chunk = chunk.text
            full_answer += text_chunk
            yield {"event": "token", "data": json.dumps({"text": text_chunk})}

    generation_latency = int((time.time() - gen_start) * 1000)

    # Estimate tokens
    total_tokens = int(len(prompt) / 4) + int(len(full_answer) / 4)

    # Save QueryLog
    # Need new session as the original one might be tied to request context which is closing
    # Wait, SSE generators can still use the db session if it's not closed.
    log = QueryLog(
        workspace_id=workspace_id,
        question=question,
        answer=full_answer,
        retrieved_chunk_ids=retrieved_chunk_ids,
        retrieval_latency_ms=retrieval_latency,
        generation_latency_ms=generation_latency,
        total_tokens=total_tokens,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)

    yield {"event": "done", "data": json.dumps({"query_log_id": str(log.id)})}
