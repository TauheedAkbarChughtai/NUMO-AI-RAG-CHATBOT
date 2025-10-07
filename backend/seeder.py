import os
import glob
import json
import fitz  # PyMuPDF
from PIL import Image
import pytesseract
from sentence_transformers import SentenceTransformer
import torch
import open_clip
import chromadb

# --- CONFIGURATION ---
# We use your specific path. The 'r' before the string is important for Windows paths.
BASE_DIR = r'C:\Users\tauhe\OneDrive\Desktop\multimodal-rag-portfolio\backend'
DATA_DIR = os.path.join(BASE_DIR, 'data')
OUTPUTS_DIR = os.path.join(BASE_DIR, 'outputs')
os.makedirs(OUTPUTS_DIR, exist_ok=True)
pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

# --- THE INGESTION LOGIC (Now in a function) ---
def ingest_documents():
    print("--- Starting Document Ingestion ---")
    
    # 1. Extract content from all PDFs in the data directory
    all_chunks = []
    pdf_files = glob.glob(os.path.join(DATA_DIR, '*.pdf'))
    if not pdf_files:
        print("No PDF files found in the 'data' directory. Exiting seeder.")
        return

    print(f"Found {len(pdf_files)} PDFs to process.")
    for pdf_path in pdf_files:
        pdf_name = os.path.basename(pdf_path)
        print(f"Processing {pdf_name}...")
        doc = fitz.open(pdf_path)
        for page_num, page in enumerate(doc):
            # Text extraction
            text = page.get_text("text")
            if text.strip():
                all_chunks.append({'type': 'text', 'content': text.strip(), 'page': page_num + 1, 'source': pdf_name})
            
            # Image extraction and OCR
            for img_index, img in enumerate(page.get_images(full=True)):
                xref = img[0]
                try:
                    base_image = doc.extract_image(xref)
                    img_bytes = base_image['image']
                    img_ext = base_image['ext']
                    img_filename = f"{OUTPUTS_DIR}/img_{pdf_name.replace('.pdf', '')}_p{page_num+1}_{img_index}.{img_ext}"
                    with open(img_filename, 'wb') as f: f.write(img_bytes)
                    ocr_text = pytesseract.image_to_string(Image.open(img_filename))
                    all_chunks.append({'type': 'image', 'content': img_filename, 'ocr': ocr_text.strip(), 'page': page_num + 1, 'source': pdf_name})
                except Exception as e:
                    print(f"  - Warning: Could not process image on page {page_num+1}. Error: {e}")

    print(f"\nTotal chunks extracted: {len(all_chunks)}")

    # 2. Generate embeddings
    print("\nLoading embedding models...")
    text_model = SentenceTransformer('all-MiniLM-L6-v2')
    clip_model, _, clip_preprocess = open_clip.create_model_and_transforms('ViT-B-32', pretrained='openai')

    # 3. Populate ChromaDB
    print("\nSetting up ChromaDB...")
    client = chromadb.PersistentClient(path=os.path.join(OUTPUTS_DIR, 'chroma_db'))
    text_collection = client.get_or_create_collection('rag_text_chunks')
    image_collection = client.get_or_create_collection('rag_image_chunks')
    
    print("Adding chunks to database collections...")
    for i, chunk in enumerate(all_chunks):
        print(f"  - Processing chunk {i+1}/{len(all_chunks)}...", end='\r')
        if chunk['type'] == 'text':
            emb = text_model.encode(chunk['content']).tolist()
            text_collection.add(ids=[f"text_{pdf_name}_{page_num}_{i}"], embeddings=[emb], documents=[json.dumps(chunk)], metadatas=[{'source': chunk['source']}])
        else: # image
            with torch.no_grad():
                img_tensor = clip_preprocess(Image.open(chunk['content']).convert('RGB')).unsqueeze(0)
                emb = clip_model.encode_image(img_tensor).squeeze().cpu().numpy().tolist()
            image_collection.add(ids=[f"image_{pdf_name}_{page_num}_{i}"], embeddings=[emb], documents=[json.dumps(chunk)], metadatas=[{'source': chunk['source']}])
            
    print("\n--- Ingestion Complete! ---")

if __name__ == '__main__':
    ingest_documents()