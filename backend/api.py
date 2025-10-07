# api.py

import os
import json
import chromadb
from openai import OpenAI
import fitz  # PyMuPDF
import pytesseract
from werkzeug.utils import secure_filename
from flask import Flask, request, jsonify
from flask_cors import CORS
from sentence_transformers import SentenceTransformer
from PIL import Image
import open_clip
import torch
from dotenv import load_dotenv

# --- 1. INITIALIZATION & CONFIGURATION ---
print("Initializing Flask app and loading resources...")
load_dotenv()

app = Flask(__name__)
CORS(app)

BASE_DIR = r'C:\Users\tauhe\OneDrive\Desktop\rag\backend'
DATA_DIR = os.path.join(BASE_DIR, 'data')
OUTPUTS_DIR = os.path.join(BASE_DIR, 'outputs')
os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(OUTPUTS_DIR, exist_ok=True)
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

ALLOWED_IMAGE_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp'}

def allowed_image_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_IMAGE_EXTENSIONS

try:
    OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
    if not OPENROUTER_API_KEY:
        raise ValueError("OPENROUTER_API_KEY not found in .env file")
    openrouter_client = OpenAI(base_url="https://openrouter.ai/api/v1", api_key=OPENROUTER_API_KEY)
    text_model = SentenceTransformer('all-MiniLM-L6-v2')
    clip_model, _, clip_preprocess = open_clip.create_model_and_transforms('ViT-B-32', pretrained='openai')
    db_client = chromadb.PersistentClient(path=os.path.join(OUTPUTS_DIR, 'chroma_db'))
    text_collection = db_client.get_or_create_collection('rag_text_chunks')
    image_collection = db_client.get_or_create_collection('rag_image_chunks')
    print("✅ Resources loaded successfully. API is ready.")
except Exception as e:
    print(f"❌ FATAL ERROR during initialization: {e}")
    exit()

def query_llm(user_prompt):
    try:
        completion = openrouter_client.chat.completions.create(
          extra_headers={"HTTP-Referer": "http://localhost:5173", "X-Title": "NUMO AI"},
          model="deepseek/deepseek-chat-v3.1:free",
          messages=[{"role": "user", "content": user_prompt}]
        )
        return completion.choices[0].message.content
    except Exception as e:
        print(f"❌ ERROR calling OpenRouter: {e}")
        return "Sorry, I was unable to connect to the language model."

@app.route('/api/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files: return jsonify({"error": "No file part"}), 400
    file = request.files['file']
    if file.filename == '': return jsonify({"error": "No selected file"}), 400
    if file and file.filename.endswith('.pdf'):
        filename = secure_filename(file.filename)
        filepath = os.path.join(DATA_DIR, filename)
        file.save(filepath)
        try:
            chunk_count = process_and_store_pdf(filepath)
            return jsonify({"message": f"Successfully ingested '{filename}'", "chunks_added": chunk_count}), 200
        except Exception as e:
            return jsonify({"error": f"Failed to process PDF: {e}"}), 500
    else:
        return jsonify({"error": "Invalid file type, please upload a PDF"}), 400

@app.route('/api/upload_image', methods=['POST'])
def upload_image():
    if 'file' not in request.files: return jsonify({"error": "No file part"}), 400
    file = request.files['file']
    if file.filename == '': return jsonify({"error": "No selected file"}), 400
    if file and allowed_image_file(file.filename):
        filename = secure_filename(file.filename)
        filepath = os.path.join(OUTPUTS_DIR, filename)
        file.save(filepath)
        try:
            chunk_count = process_and_store_image(filepath)
            return jsonify({"message": f"Successfully ingested image '{filename}'", "chunks_added": chunk_count}), 200
        except Exception as e:
            import traceback
            traceback.print_exc()
            return jsonify({"error": f"Failed to process image: {e}"}), 500
    else:
        return jsonify({"error": "Invalid file type, please upload a valid image (png, jpg, jpeg)"}), 400

# --- FUNCTION WITH THE FIX ---
@app.route('/api/query', methods=['POST'])
def handle_query():
    data = request.json
    user_query = data.get('query', '')
    if not user_query: return jsonify({"error": "Query cannot be empty"}), 400
    try:
        # 1. Query text collection
        text_query_emb = text_model.encode(user_query).tolist()
        text_results = text_collection.query(query_embeddings=[text_query_emb], n_results=5)
        
        # 2. Query image collection
        if image_collection.count() > 0:
            with torch.no_grad():
                text_for_clip = open_clip.tokenize([user_query])
                multimodal_text_emb = clip_model.encode_text(text_for_clip).squeeze().cpu().numpy().tolist()
            image_results = image_collection.query(query_embeddings=[multimodal_text_emb], n_results=3)
        else:
            image_results = {'documents': [[]]}

        # 3. Combine and de-duplicate results
        retrieved_chunks = []
        seen_content = set()

        # Process text results (no changes here)
        for doc in text_results['documents'][0]:
            chunk = json.loads(doc)
            content = chunk.get('content', '')
            if content and content not in seen_content:
                retrieved_chunks.append(chunk)
                seen_content.add(content)
        
        # --- FIX IS HERE ---
        # Process image results
        for doc in image_results['documents'][0]:
            chunk = json.loads(doc)
            # Use the image file path for the uniqueness check, NOT the OCR text
            content_path = chunk.get('content', '') 
            if content_path and content_path not in seen_content:
                retrieved_chunks.append(chunk)
                seen_content.add(content_path) # Add the path to the seen set
        # --- END FIX ---

        # 4. Build context for the LLM (no changes here)
        if not retrieved_chunks:
            context = "No relevant context was found in the uploaded documents."
        else:
            context_parts = []
            for chunk in retrieved_chunks:
                if chunk['type'] == 'text':
                    context_parts.append(chunk['content'])
                else:
                    ocr_text = chunk.get('ocr', 'No text found in image.')
                    if not ocr_text.strip():
                        ocr_text = 'No text found in image.'
                    context_parts.append(f"[Image from {chunk['source']}] Description from OCR: {ocr_text}")
            context = "\n---\n".join(context_parts)

        # 5. Query LLM and return response (no changes here)
        prompt = f"""You are a helpful assistant. Answer the user's question based ONLY on the context provided below. If the context does not contain the answer, say "I could not find the answer in the provided documents."

Context:
{context}

Question: {user_query}

Answer:"""
        
        answer = query_llm(prompt)
        sources = [{"content": c.get('content', c.get('ocr', '')), "source": c['source'], "page": c.get('page', 'N/A')} for c in retrieved_chunks]
        return jsonify({"answer": answer, "sources": sources})
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": f"An internal server error occurred: {e}"}), 500

# ... (process_and_store_pdf and process_and_store_image remain the same) ...
def process_and_store_pdf(pdf_path):
    pdf_name = os.path.basename(pdf_path)
    doc = fitz.open(pdf_path)
    chunks_to_add = []
    for page_num, page in enumerate(doc):
        text = page.get_text("text").strip()
        if text: chunks_to_add.append({'type': 'text', 'content': text, 'page': page_num + 1, 'source': pdf_name})
        for img_index, img in enumerate(page.get_images(full=True)):
            xref = img[0]
            try:
                base_image = doc.extract_image(xref)
                img_bytes, img_ext = base_image['image'], base_image['ext']
                img_filename = os.path.join(OUTPUTS_DIR, f"img_{pdf_name.replace('.pdf', '')}_p{page_num+1}_{img_index}.{img_ext}")
                with open(img_filename, 'wb') as f: f.write(img_bytes)
                ocr_text = pytesseract.image_to_string(Image.open(img_filename)).strip()
                chunks_to_add.append({'type': 'image', 'content': img_filename, 'ocr': ocr_text, 'page': page_num + 1, 'source': pdf_name})
            except Exception as e: print(f"Warning: Could not process image on page {page_num+1} of {pdf_name}. Error: {e}")
    for i, chunk in enumerate(chunks_to_add):
        # A potential issue: page_num is not defined outside the loop. Let's fix this for robustness
        page_identifier = chunk.get('page', 'unknown_page')
        unique_id = f"{pdf_name}_{page_identifier}_{i}_{chunk['type']}"
        if chunk['type'] == 'text':
            emb = text_model.encode(chunk['content']).tolist()
            text_collection.add(ids=[unique_id], embeddings=[emb], documents=[json.dumps(chunk)], metadatas=[{'source': chunk['source']}])
        else:
             with torch.no_grad():
                img_tensor = clip_preprocess(Image.open(chunk['content']).convert('RGB')).unsqueeze(0)
                emb = clip_model.encode_image(img_tensor).squeeze().cpu().numpy().tolist()
                image_collection.add(ids=[unique_id], embeddings=[emb], documents=[json.dumps(chunk)], metadatas=[{'source': chunk['source']}])
    return len(chunks_to_add)

def process_and_store_image(image_path):
    print(f"Processing image: {image_path}")
    image_name = os.path.basename(image_path)
    try:
        ocr_text = pytesseract.image_to_string(Image.open(image_path)).strip()
    except Exception as e:
        print(f"Could not perform OCR on {image_name}. Error: {e}")
        ocr_text = ""
    chunk = {'type': 'image', 'content': image_path, 'ocr': ocr_text, 'page': 'N/A', 'source': image_name}
    with torch.no_grad():
        img_tensor = clip_preprocess(Image.open(image_path).convert('RGB')).unsqueeze(0)
        emb = clip_model.encode_image(img_tensor).squeeze().cpu().numpy().tolist()
    unique_id = f"image_{image_name}_{torch.randint(0, 10000, (1,)).item()}"
    image_collection.add(ids=[unique_id], embeddings=[emb], documents=[json.dumps(chunk)], metadatas=[{'source': chunk['source']}])
    print(f"Successfully added '{image_name}' to the vector database.")
    return 1

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5001, debug=True)