import logging
import fitz
import asyncio
from google import genai
from google.genai import types
from sqlalchemy import text
from app.models import Document, Chunk, DocumentStatus
from app.core.config import settings
from app.db.database import AsyncSessionLocal

logger = logging.getLogger(__name__)


async def process_document(document_id: str):
    async with AsyncSessionLocal() as db:
        doc = await db.get(Document, document_id)
        if not doc:
            return

        try:
            doc.status = DocumentStatus.processing
            await db.commit()

            # Since we only have the filename right now and not the file content in the DB,
            # we need to read from the saved file.
            # Assuming file is saved in a local "uploads" directory
            filepath = f"uploads/{doc.id}_{doc.filename}"

            # 1. Extract text using PyMuPDF (fitz)
            # Run in threadpool since fitz is blocking
            def extract():
                doc_fitz = fitz.open(filepath)
                pages = []
                for i in range(len(doc_fitz)):
                    page = doc_fitz[i]
                    pages.append({"page_number": i + 1, "text": page.get_text("text")})
                return pages

            pages = await asyncio.to_thread(extract)
            doc.page_count = len(pages)

            # 2. Chunking
            chunks_data = []
            chunk_index = 0
            for page in pages:
                # Simple chunking by character for MVP, approximating 500 tokens
                text_content = page["text"]
                chunk_size = 2000  # ~500 tokens
                overlap = 200

                start = 0
                while start < len(text_content):
                    end = start + chunk_size
                    chunk_text = text_content[start:end]
                    if len(chunk_text.strip()) > 50:
                        chunks_data.append(
                            {
                                "document_id": doc.id,
                                "content": chunk_text.strip(),
                                "page_number": page["page_number"],
                                "chunk_index": chunk_index,
                            }
                        )
                        chunk_index += 1
                    start += chunk_size - overlap

            # 3. Embed chunks in batches
            if not settings.GEMINI_API_KEY:
                raise ValueError("Gemini API Key not configured")

            gemini_client = genai.Client(api_key=settings.GEMINI_API_KEY)

            batch_size = 20
            for i in range(0, len(chunks_data), batch_size):
                batch = chunks_data[i : i + batch_size]
                texts = [c["content"] for c in batch]

                response = await gemini_client.aio.models.embed_content(
                    model="gemini-embedding-2",
                    contents=texts,
                    config=types.EmbedContentConfig(output_dimensionality=768)
                )

                for j, emb in enumerate(response.embeddings):
                    batch[j]["embedding"] = emb.values

                # 4. Insert chunks
                for c in batch:
                    chunk = Chunk(
                        document_id=c["document_id"],
                        content=c["content"],
                        page_number=c["page_number"],
                        chunk_index=c["chunk_index"],
                        embedding=c["embedding"],
                    )
                    db.add(chunk)
                await db.commit()

            # Update tsv for Postgres full-text search
            await db.execute(
                text(
                    """
                UPDATE chunks 
                SET tsv = to_tsvector('english', content) 
                WHERE document_id = :doc_id
            """
                ),
                {"doc_id": doc.id},
            )

            doc.status = DocumentStatus.ready
            await db.commit()

        except Exception as e:
            logger.exception(f"Error processing document {doc.id}")
            doc.status = DocumentStatus.failed
            doc.error_message = str(e)
            await db.commit()
