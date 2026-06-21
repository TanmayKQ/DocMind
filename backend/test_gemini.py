import asyncio
import os
from dotenv import load_dotenv
load_dotenv()
from google import genai
client = genai.Client(api_key=os.getenv('GEMINI_API_KEY'))
try:
    res = client.models.embed_content(model='text-embedding-004', contents=['Hello', 'World'])
    print('Batch list of strings works:', len(res.embeddings))
except Exception as e:
    print('Error with list of strings:', e)

try:
    res = client.models.embed_content(model='text-embedding-004', contents='Hello')
    print('Single string works:', len(res.embeddings))
except Exception as e:
    print('Error with single string:', e)
