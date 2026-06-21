import os
from dotenv import load_dotenv
load_dotenv()
from google import genai
from google.genai import types
client = genai.Client(api_key=os.getenv('GEMINI_API_KEY'))
try:
    res = client.models.embed_content(model='text-embedding-004', contents=['Hello'])
    print('text-embedding-004 Dim:', len(res.embeddings[0].values))
except Exception as e:
    print('Error text-embedding-004:', e)

try:
    res = client.models.embed_content(model='gemini-embedding-2', contents=['Hello'], config=types.EmbedContentConfig(output_dimensionality=768))
    print('gemini-embedding-2 Dim:', len(res.embeddings[0].values))
except Exception as e:
    print('Error gemini-embedding-2:', e)
