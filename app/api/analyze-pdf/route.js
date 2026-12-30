import { NextResponse } from 'next/server';

const FAST_MODELS = [
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
];

const ANALYSIS_RESPONSE_SCHEMA = {
  type: 'object',
  required: ['executiveSummary', 'keyConcepts', 'examQuestions', 'revisionNotes'],
  properties: {
    executiveSummary: { type: 'string' },
    keyConcepts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['term', 'explanation'],
        properties: {
          term: { type: 'string' },
          explanation: { type: 'string' },
        },
      },
    },
    examQuestions: {
      type: 'object',
      required: ['mcqs', 'shortAnswers', 'longAnswers'],
      properties: {
        mcqs: {
          type: 'array',
          items: {
            type: 'object',
            required: ['question', 'options', 'answer'],
            properties: {
              question: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
              answer: { type: 'string' },
            },
          },
        },
        shortAnswers: {
          type: 'array',
          items: {
            type: 'object',
            required: ['question', 'answer'],
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
            },
          },
        },
        longAnswers: {
          type: 'array',
          items: {
            type: 'object',
            required: ['question', 'answer'],
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
            },
          },
        },
      },
    },
    revisionNotes: {
      type: 'array',
      items: { type: 'string' },
    },
  },
};

function getGeminiKeys() {
  return [
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_2,
    process.env.GEMINI_API_KEY_3,
    process.env.GEMINI_API_KEY_4,
    process.env.GEMINI_API_KEY_5,
    process.env.GEMINI_API_KEY_6,
    process.env.GEMINI_API_KEY_7,
    process.env.GEMINI_API_KEY_8,
    process.env.GEMINI_API_KEY_9,
    process.env.GEMINI_API_KEY_10,
  ].filter(Boolean);
}

function buildResultHtml(data) {
  const conceptsHtml = (data.keyConcepts || [])
    .map((c) => `<li><strong>${c.term}:</strong> ${c.explanation}</li>`)
    .join('');
  const notesHtml = (data.revisionNotes || []).map((n) => `<li>${n}</li>`).join('');
  const mcqsHtml = (data.examQuestions?.mcqs || []).map((q, i) => `
    <h3>MCQ ${i + 1}</h3>
    <p><strong>${q.question}</strong></p>
    <ul>${(q.options || []).map((option) => `<li>${option}</li>`).join('')}</ul>
    <p><strong>Answer:</strong> ${q.answer}</p>
  `).join('');
  const shortHtml = (data.examQuestions?.shortAnswers || []).map((q, i) => `
    <h3>Short Answer ${i + 1}</h3>
    <p><strong>${q.question}</strong></p>
    <p>${q.answer}</p>
  `).join('');
  const longHtml = (data.examQuestions?.longAnswers || []).map((q, i) => `
    <h3>Long Answer ${i + 1}</h3>
    <p><strong>${q.question}</strong></p>
    <p>${q.answer}</p>
  `).join('');
  return `<h2>Document Executive Summary</h2><p>${data.executiveSummary || ''}</p><h2>Key Concepts</h2><ul>${conceptsHtml}</ul><h2>Revision Notes</h2><ul>${notesHtml}</ul><h2>Exam Questions</h2>${mcqsHtml}<h2>Short Answer Questions</h2>${shortHtml}<h2>Long Answer Questions</h2>${longHtml}`;
}

async function callGeminiForPdf({ parts, timeoutMs = 45000 }) {
  const keys = getGeminiKeys();
  if (keys.length === 0) {
    throw new Error('GEMINI_API_KEY is missing in .env.local');
  }

  let lastError = 'AI request failed.';

  for (const apiKey of keys) {
    for (const model of FAST_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema: ANALYSIS_RESPONSE_SCHEMA,
                maxOutputTokens: 20000,
                temperature: 0.3,
              },
              safetySettings: [
                { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
                { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
                { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
                { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
              ],
            }),
            signal: AbortSignal.timeout(timeoutMs),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const cleaned = raw.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();
            const parsed = JSON.parse(cleaned);
            return parsed;
          }
          lastError = `Empty AI response (${data.candidates?.[0]?.finishReason || 'unknown'})`;
        } else {
          const errText = await res.text();
          lastError = errText;
          if (res.status === 401 || res.status === 403) break;
          if (res.status === 400) {
            let msg = 'The PDF could not be processed by Gemini.';
            try {
              msg = JSON.parse(errText)?.error?.message || msg;
            } catch {}
            const bad = new Error(msg);
            bad.status = 400;
            throw bad;
          }
        }
      } catch (err) {
        if (err.status === 400) throw err;
        lastError = err.message;
      }
    }
  }

  throw new Error(lastError);
}

export async function POST(req) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ message: 'No PDF file received.' }, { status: 400 });
    }

    if (file.size > 20 * 1024 * 1024) {
      return NextResponse.json({ message: 'PDF exceeds the 20 MB upload limit.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      return NextResponse.json({ message: 'The uploaded PDF file is empty.' }, { status: 400 });
    }

    let extractedText = '';
    let pageCount = 0;

    try {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const pdf = await pdfjs.getDocument({
        data: new Uint8Array(arrayBuffer),
        verbosity: 0,
        disableFontFace: true,
      }).promise;

      pageCount = pdf.numPages;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const line = content.items.map((item) => item.str || '').join(' ');
        if (line.trim()) extractedText += line + '\n';
        if (extractedText.length >= 45000) break;
      }
    } catch (pdfErr) {
      if (pdfErr?.name === 'PasswordException') {
        return NextResponse.json(
          { message: 'This PDF is password protected. Please unlock it and try again.' },
          { status: 400 }
        );
      }
      console.warn('[analyze-pdf] Text extraction fallback to direct Gemini PDF:', pdfErr.message);
    }

    const instructions = `You are a Material Intelligence System. Analyze ${
      extractedText.trim()
        ? `the following content extracted from the PDF "${file.name}":\n\n${extractedText.slice(0, 40000)}`
        : `the attached PDF document "${file.name}"`
    }

CRITICAL INSTRUCTIONS:
1. ONLY use information directly contained in the document. Do NOT invent external facts.
2. Return valid JSON matching the schema with:
   - executiveSummary: A detailed, structured overview that covers every major section, argument, process, formula, finding, and important conclusion in the document. Do not stop after a short summary.
   - keyConcepts: Every important term, theory, formula, process, definition, distinction, and high-priority concept from the document, with clear and sufficiently detailed explanations.
   - examQuestions: Comprehensive exam practice with 10-15 MCQs, 5-8 Short Answer questions with complete answers, and 3-5 Long Answer questions with detailed model answers. Include questions from every major topic.
   - revisionNotes: At least 12-20 high-value, crisp bullet points covering important facts, definitions, formulas, examples, comparisons, exceptions, and conclusions.`;

    const parts = [{ text: instructions }];
    let mode = 'text';

    if (!extractedText.trim()) {
      mode = 'vision-pdf';
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: Buffer.from(arrayBuffer).toString('base64'),
        },
      });
    }

    const analysisData = await callGeminiForPdf({ parts });
    return NextResponse.json({
      analysisData,
      resultHTML: buildResultHtml(analysisData),
      pageCount,
      mode,
    });
  } catch (err) {
    console.error('[analyze-pdf] Error:', err);
    return NextResponse.json(
      { message: err.message || 'Failed to analyze PDF.' },
      { status: err.status || 500 }
    );
  }
}
