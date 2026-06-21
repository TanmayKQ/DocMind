import os
from dotenv import load_dotenv
load_dotenv()
from google import genai
client = genai.Client(api_key=os.getenv('GEMINI_API_KEY'))
try:
    res = client.models.embed_content(model='gemini-embedding-2', contents=['Hello'])
    print('Dim:', len(res.embeddings[0].values))
except Exception as e:
    print('Error:', e)
