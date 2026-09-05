from fastapi import FastAPI
from pydantic import BaseModel
from transformers import pipeline
import uvicorn
from datetime import datetime

app = FastAPI()

def get_timestamp():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")

# 🔥 Load models once (not inside function for performance)
print(f"[LOCAL AI] {get_timestamp()} - INFO - Initializing local AI engine...")

print(f"[LOCAL AI] {get_timestamp()} - INFO - Loading Summarization Model (BART)... This may take 1-2 minutes.")
summarizer = pipeline("summarization", model="facebook/bart-large-cnn")
print(f"[LOCAL AI] {get_timestamp()} - INFO - Summarization model LOADED successfully.")

print(f"[LOCAL AI] {get_timestamp()} - INFO - Loading Tutoring Model (TinyLlama)... This may take 1-2 minutes.")
# Using a slightly different model name if needed, but keeping user's choice
generator = pipeline("text-generation", model="TinyLlama/TinyLlama-1.1B-Chat-v1.0")
print(f"[LOCAL AI] {get_timestamp()} - INFO - Tutoring model LOADED successfully.")

print(f"[LOCAL AI] {get_timestamp()} - SUCCESS - Local AI server is ready to handle requests.")

class TextInput(BaseModel):
    text: str

@app.get("/")
def home():
    return {"status": "AI Server is running locally", "port": 8000}

@app.post("/summarize")
def summarize(data: TextInput):
    print(f"DEBUG: Processing /summarize request for {len(data.text)} characters")
    # Process text for BART
    input_text = data.text[:3000] # Cap input to avoid OOM
    result = summarizer(input_text, max_length=150, min_length=40, do_sample=False, truncation=True)
    
    # Format into consistent HTML structure for the Study Planner
    summary_text = result[0]["summary_text"]
    formatted_html = f"""
    <h2>Document Executive Summary (Local AI)</h2>
    <p>{summary_text}</p>
    <h2>Critical Insights (Local AI)</h2>
    <ul>
        <li>Model used: BART (Local Inference)</li>
        <li>Summary generated locally via FastAPI pipeline.</li>
    </ul>
    """
    return {"summary": summary_text, "resultHTML": formatted_html}

@app.post("/study-plan")
def study_plan(data: TextInput):
    # Cap input and request plan
    input_text = data.text[:5000]
    prompt = f"Create a structured 5-day study plan for: {input_text}. Output in JSON format if possible."
    result = generator(prompt, max_new_tokens=400, truncation=True)
    return {"plan": result[0]["generated_text"]}

@app.post("/ask")
def ask_question(data: TextInput):
    # Simulating a "tutor" persona for TinyLlama
    input_text = data.text[:2000]
    prompt = f"<|system|>\nYou are a helpful academic tutor. Explain in simple terms.\n<|user|>\n{input_text}\n<|assistant|>\n"
    result = generator(prompt, max_new_tokens=250, do_sample=True, temperature=0.7, truncation=True)
    
    answer = result[0]["generated_text"].split("<|assistant|>")[-1].strip()
    formatted_html = f"<div>{answer}</div><p><small><i>(Answered by local TinyLlama model)</i></small></p>"
    
    return {"answer": answer, "resultHTML": formatted_html}

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
