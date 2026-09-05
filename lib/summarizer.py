import sys
import os
import json
from transformers import pipeline

def summarize(text):
    try:
        # Load the BART summarization pipeline
        # This will download the model (1.6GB) on first run
        print(f"DEBUG: Initializing BART pipeline...", file=sys.stderr)
        pipe = pipeline("summarization", model="facebook/bart-large-cnn")
        
        # Split text if it's too long for BART (max 1024 tokens)
        # For simplicity, we sample the first 3000 characters which usually fits
        input_text = text[:3000]
        
        print(f"DEBUG: Running inference...", file=sys.stderr)
        result = pipe(input_text, max_length=150, min_length=40, do_sample=False)
        
        summary = result[0]['summary_text']
        return summary
    except Exception as e:
        print(f"ERROR: {str(e)}", file=sys.stderr)
        return None

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python summarizer.py 'text_to_summarize'")
        sys.exit(1)
        
    input_data = sys.argv[1]
    
    # Run summarization
    summary_result = summarize(input_data)
    
    if summary_result:
        # We output a structured response that mimics what the Next.js API expects
        # (A executive summary, critical insights, and revision points)
        
        # Since BART only gives a summary, we'll format it into the expected HTML sections
        formatted_html = f"""
        <h2>Document Executive Summary (Local AI)</h2>
        <p>{summary_result}</p>
        <h2>Critical Insights (Local AI)</h2>
        <ul>
            <li>Model used: facebook/bart-large-cnn (Local Inference)</li>
            <li>Summary generated locally via transformers pipeline.</li>
        </ul>
        <h2>Note</h2>
        <p><strong>This summary was generated on your local machine using BART because cloud AI quotas were reached.</strong></p>
        """
        print(formatted_html)
    else:
        print("Local summarization failed.")
        sys.exit(1)
