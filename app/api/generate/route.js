import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import crypto from 'crypto';

// --- DYNAMIC MODEL DISCOVERY (like Python Flask app) ---
// Cache discovered models for 60 minutes to avoid re-querying on every request
let _modelCache = null;
let _modelCacheTime = 0;
const MODEL_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const VOICE_COMMAND_SCHEMA = {
    type: "object",
    required: ["intent", "target", "value", "direction"],
    properties: {
        intent: {
            type: "string",
            enum: ["navigate", "click", "fill", "select", "scroll", "home", "help", "unknown"]
        },
        target: { type: "string" },
        value: { type: "string" },
        direction: { type: "string" }
    }
};

// Priority scoring: fast, reliable Flash-Lite / Flash models first for snappy UI responses
function scoreModel(modelId) {
    if (modelId.includes('customtools')) return 50;
    if (modelId.includes('3.1-flash-lite')) return 1600;
    if (modelId.includes('flash-lite-latest')) return 1550;
    if (modelId.includes('3-flash')) return 1500;
    if (modelId.includes('2.5-flash-lite')) return 1400;
    if (modelId.includes('2.5-flash')) return 1350;
    if (modelId.includes('2.0-flash-lite')) return 1250;
    if (modelId.includes('2.0-flash')) return 1200;
    if (modelId.includes('flash-latest')) return 1100;
    if (modelId.includes('3.1-pro')) return 900;
    if (modelId.includes('2.5-pro')) return 850;
    if (modelId.includes('pro-latest')) return 700;
    if (modelId.includes('1.5-flash')) return 600;
    if (modelId.includes('1.5-pro')) return 500;
    return 100;
}

async function getAvailableModels(apiKey) {
    const now = Date.now();
    if (_modelCache && (now - _modelCacheTime) < MODEL_CACHE_TTL_MS) {
        return _modelCache;
    }

    console.log(`[AI Planner] ${new Date().toISOString()} - INFO - Scanning for available Gemini models...`);

    try {
        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}&pageSize=100`,
            { signal: AbortSignal.timeout(5000) }
        );
        if (!res.ok) throw new Error(`Model list fetch failed: ${res.status}`);
        const data = await res.json();

        const generateModels = (data.models || [])
            .filter(m =>
                m.supportedGenerationMethods?.includes('generateContent') &&
                !m.name.includes('gemma') &&          // skip Gemma
                !m.name.includes('tts') &&            // skip TTS
                !m.name.includes('image') &&          // skip image-only
                !m.name.includes('robotics') &&       // skip specialty
                !m.name.includes('computer-use') &&
                !m.name.includes('deep-research') &&
                !m.name.includes('customtools') &&    // skip tool-use-only preview
                !m.name.includes('lyria') &&          // skip music/audio models
                !m.name.includes('transcribe') &&     // skip speech transcription models
                !m.name.includes('omni') &&
                !m.name.includes('nano-banana')       // skip internal/experimental
            )
            .map(m => m.name.replace('models/', ''))
            .sort((a, b) => scoreModel(b) - scoreModel(a));

        if (generateModels.length === 0) throw new Error("No compatible generation models found.");

        console.log(`[AI Planner] ${new Date().toISOString()} - INFO - Top active model: models/${generateModels[0]}`);

        _modelCache = generateModels;
        _modelCacheTime = now;
        return generateModels;
    } catch (err) {
        console.warn(`[AI Planner] ${new Date().toISOString()} - WARN - Discovery failed, using fallback:`, err.message);
        const fallbacks = [
            'gemini-3.1-flash-lite-preview',
            'gemini-flash-lite-latest',
            'gemini-3-flash-preview',
            'gemini-2.5-flash',
            'gemini-2.0-flash',
            'gemini-flash-latest',
        ];
        _modelCache = fallbacks;
        _modelCacheTime = now;
        return fallbacks;
    }
}


export async function POST(req) {
    try {
        const body = await req.json();
        const { action, prompt, schema, context } = body;
        if (action === 'interpretVoiceCommand' && (typeof prompt !== 'string' || prompt.length > 500)) {
            return NextResponse.json(
                { error: "Voice commands must be plain text under 500 characters." },
                { status: 400 }
            );
        }

        // In Next.js, env variables without NEXT_PUBLIC_ are securely hidden on the server
        // Collect up to 20 Gemini API keys for rotation
        const apiKeys = [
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
            process.env.GEMINI_API_KEY_11,
            process.env.GEMINI_API_KEY_12,
            process.env.GEMINI_API_KEY_13,
            process.env.GEMINI_API_KEY_14,
            process.env.GEMINI_API_KEY_15,
            process.env.GEMINI_API_KEY_16,
            process.env.GEMINI_API_KEY_17,
            process.env.GEMINI_API_KEY_18,
            process.env.GEMINI_API_KEY_19,
            process.env.GEMINI_API_KEY_20
        ].filter(Boolean);

        if (apiKeys.length === 0 && !process.env.OPENAI_API_KEY) {
            return NextResponse.json(
                { error: "API key is missing. Please add GEMINI_API_KEY or OPENAI_API_KEY to your .env.local file." },
                { status: 500 }
            );
        }

        const openAIKey = process.env.OPENAI_API_KEY;

        // --- STRATEGY: SHUFFLE KEYS ---
        // Randomize the order of keys to distribute load evenly across all accounts
        const shuffledKeys = [...apiKeys].sort(() => Math.random() - 0.5);

        // --- CHECK CACHE (FIRESTORE, best-effort with short timeout) ---
        const cacheSource = body.pdfBase64 ? `${action}:${prompt}:${body.pdfBase64.slice(0, 2000)}:${body.pdfBase64.length}` : `${action}:${prompt}`;
        const cacheKey = crypto.createHash('md5').update(cacheSource).digest('hex');

        if (db && action !== 'interpretVoiceCommand') {
            try {
                const cacheDoc = await Promise.race([
                    getDoc(doc(db, "ai_cache", cacheKey)),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Cache read timeout')), 1000))
                ]);
                if (cacheDoc.exists()) {
                    console.log(`[AI Cache] Serving cached response for action: ${action}`);
                    return NextResponse.json(cacheDoc.data().response);
                }
            } catch (cacheErr) {
                console.warn("[AI Cache] Read skipped:", cacheErr.message);
            }
        }

        // --- DYNAMIC MODEL DISCOVERY ---
        // Scans the Gemini API for all available models (cached for 1 hour)
        // Automatically picks up new models (gemini-2.5, gemini-3.x, etc.) without any code changes!
        const models = await getAvailableModels(shuffledKeys[0]);

        let lastError = null;
        let successData = null;
        let realVideos = [];
        if (action === 'fetchResources') {
            const youtubeKey = process.env.YOUTUBE_API_KEY;
            if (youtubeKey) {
                try {
                    const ytUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(prompt + " tutorial")}&type=video&maxResults=2&key=${youtubeKey}`;
                    const ytRes = await fetch(ytUrl);
                    if (ytRes.ok) {
                        const ytData = await ytRes.json();
                        realVideos = ytData.items.map(item => ({
                            title: item.snippet.title,
                            searchUrl: `https://www.youtube.com/watch?v=${item.id.videoId}`
                        }));
                    } else {
                        console.error("YouTube API fetching failed", await ytRes.text());
                    }
                } catch (ytErr) {
                    console.error("YouTube Error", ytErr);
                }
            }
        }

        // --- PROMPT TRUNCATION (Safety) ---
        const MAX_INPUT_CHARS = 50000;
        let safePrompt = typeof prompt === 'string' ? prompt : String(prompt ?? '');
        if (safePrompt.length > MAX_INPUT_CHARS) {
            console.warn(`[AI Planner] Prompt truncated from ${safePrompt.length} to ${MAX_INPUT_CHARS} characters.`);
            safePrompt = safePrompt.substring(0, MAX_INPUT_CHARS) + "\n...[truncated for context efficiency]...";
        }

        const payload = {
            contents: [{ parts: [{ text: safePrompt }] }],
            safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
            ]
        };

        // --- ENHANCE ACTIONS ---
        if (action === 'interpretVoiceCommand') {
            const sections = Array.isArray(context?.sections)
                ? context.sections.filter(item => typeof item === 'string').map(item => item.slice(0, 100)).slice(0, 40)
                : [];
            const fieldLabels = Array.isArray(context?.fieldLabels)
                ? context.fieldLabels.filter(item => typeof item === 'string').map(item => item.slice(0, 100)).slice(0, 40)
                : [];
            payload.contents = [{
                parts: [{
                    text: `Interpret one voice command for the Starfall Study website. Return only JSON matching the response schema. Do not answer questions, explain, or perform actions yourself.

Allowed intents:
- navigate: open one of the known website sections.
- click: activate a visible button or link by its label.
- fill: enter the spoken value in a visible non-password field.
- select: choose a spoken option in a visible menu.
- scroll: scroll up, down, to top, or to bottom.
- home: return to the landing page.
- help: explain available voice commands.
- unknown: use when the request is not a clear website action or cannot be mapped safely.

Known sections: ${JSON.stringify(sections)}
Visible text field and menu labels: ${JSON.stringify(fieldLabels)}

For navigate, use a known section name as target. For click, use a short control label from the command. For fill, target is the field label and value is only the text the user wants entered. For select, target is the menu label and value is the option. For scroll, set direction to up, down, top, or bottom. For home or help, leave other fields empty.
Do not invent controls or fields. Do not treat questions as commands. The client will validate the requested action and ask for confirmation before destructive actions.

Voice command: ${JSON.stringify(safePrompt)}`
                }]
            }];
            payload.generationConfig = {
                responseMimeType: "application/json",
                responseSchema: VOICE_COMMAND_SCHEMA,
                maxOutputTokens: 256,
                temperature: 0
            };
        }

        if (action === 'generatePlan') {
            const useRevision = body.enableSmartRevision;
            if (useRevision) {
                payload.contents[0].parts[0].text += `
            
            CRITICAL: Implement a Spaced Repetition Revision Strategy. 
            For EVERY major topic introduced, schedule:
            1. An initial study session (Day X).
            2. A "First Review & Quick Quiz" session 2 days later (Day X+2).
            3. A "Deep Revision & Application" session 6 days later (Day X+6).
            Ensure the total daily hours still never exceed the limit.`;
            }
        }

        if (action === 'solveDoubt') {
            payload.contents = [{
                parts: [{ text: `Answer the following student question clearly, concisely, and accurately. Format the answer using clean semantic HTML tags (<p>, <h3>, <ul>, <li>, <strong>, <pre><code>) without markdown fences or <html>/<body> wrappers.\n\nQuestion: ${safePrompt}` }]
            }];
        }

        if (action === 'explainVisually') {
            payload.contents = [{
                parts: [{ text: safePrompt }]
            }];
        }

        if (action === 'analyzePDF') {
            const pdfPromptText = `You are a Material Intelligence System. Analyze ${body.pdfBase64 ? 'the attached PDF document' : `the following content extracted from a document:\n\n"${safePrompt}"`}. 
            
CRITICAL INSTRUCTIONS:
1. ONLY use information directly contained in the document. Do NOT add external facts.
2. Return valid JSON with:
   - executiveSummary: A detailed, structured overview covering every major section, argument, process, formula, finding, and conclusion. Do not return only a short summary.
   - keyConcepts: Every important term, theory, formula, process, definition, distinction, and high-priority concept ({ term, detailed explanation }).
   - examQuestions: Comprehensive exam practice with 10-15 MCQs, 5-8 Short Answer questions with complete answers, and 3-5 Long Answer questions with detailed model answers.
   - revisionNotes: At least 12-20 high-value bullet strings covering facts, definitions, formulas, examples, comparisons, exceptions, and conclusions.`;

            const parts = [{ text: pdfPromptText }];
            if (body.pdfBase64) {
                parts.push({
                    inlineData: {
                        mimeType: 'application/pdf',
                        data: body.pdfBase64
                    }
                });
            }
            payload.contents = [{ parts }];
        }

        // Nested rotation: Try each SHUFFLED API key, and for each key, try all available models
        const totalKeys = shuffledKeys.length;
        console.log(`[AI Planner] Starting generation with ${totalKeys} available keys.`);

        let keyWasExhausted = false;

        for (const [keyIndex, currentKey] of shuffledKeys.entries()) {
            const keyDisplayIndex = keyIndex + 1;
            keyWasExhausted = false;

            for (const modelVersion of models) {
                if (keyWasExhausted) break; // Skip all other models for this key if it's rate limited

                try {
                    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelVersion}:generateContent?key=${currentKey}`;
                    console.log(`[AI Planner] [Key ${keyDisplayIndex}/${totalKeys}] [Model: ${modelVersion}] Attempting request...`);

                    let currentPayload = { ...payload };
                    if (action === 'generatePlan') {
                        currentPayload.generationConfig = {
                            responseMimeType: "application/json",
                            responseSchema: schema,
                            maxOutputTokens: 8192,
                            temperature: 0.1 // More deterministic for JSON
                        };
                    } else if (action === 'generateQuiz') {
                        currentPayload.generationConfig = {
                            responseMimeType: "application/json",
                            maxOutputTokens: 4096,
                            temperature: 0.2,
                            responseSchema: {
                                type: "object",
                                required: ["quiz"],
                                properties: {
                                    quiz: {
                                        type: "array",
                                        items: {
                                            type: "object",
                                            required: ["question", "options", "correctAnswer", "explanation"],
                                            properties: {
                                                question: { type: "string" },
                                                options: { type: "array", items: { type: "string" } },
                                                correctAnswer: { type: "string" },
                                                explanation: { type: "string" }
                                            }
                                        }
                                    }
                                }
                            }
                        };
                        currentPayload.contents = [{ parts: [{ text: `Generate a 10-question multiple choice quiz based on: "${safePrompt}". Each object in the quiz array MUST include all four fields: question (without listing options inside it), options (exactly 4 distinct strings), correctAnswer (matching one of the 4 options exactly), and explanation (1-2 sentences).` }] }];
                    } else if (action === 'predictPerformance') {
                        currentPayload.generationConfig = {
                            responseMimeType: "application/json",
                            responseSchema: {
                                type: "object",
                                properties: {
                                    predictedGrade: { type: "string" },
                                    confidenceScore: { type: "number" },
                                    weakSubjects: { type: "array", items: { type: "string" } },
                                    improvementTips: { type: "array", items: { type: "string" } }
                                }
                            }
                        };
                        currentPayload.contents = [{ parts: [{ text: `Based on this study data: "${safePrompt}", predict the student's exam performance. Provide a predicted grade, a confidence score (0-100), weak subjects, and actionable improvement tips.` }] }];
                    } else if (action === 'solveDoubt') {
                        currentPayload.generationConfig = {
                            maxOutputTokens: 2048,
                            temperature: 0.5
                        };
                    } else if (action === 'analyzePDF') {
                        currentPayload.generationConfig = {
                            responseMimeType: "application/json",
                            maxOutputTokens: 4096,
                            temperature: 0.3,
                            responseSchema: {
                                type: "object",
                                required: ["executiveSummary", "keyConcepts", "examQuestions", "revisionNotes"],
                                properties: {
                                    executiveSummary: { type: "string" },
                                    keyConcepts: {
                                        type: "array",
                                        items: {
                                            type: "object",
                                            required: ["term", "explanation"],
                                            properties: {
                                                term: { type: "string" },
                                                explanation: { type: "string" }
                                            }
                                        }
                                    },
                                    examQuestions: {
                                        type: "object",
                                        required: ["mcqs", "shortAnswers", "longAnswers"],
                                        properties: {
                                            mcqs: {
                                                type: "array",
                                                items: {
                                                    type: "object",
                                                    required: ["question", "options", "answer"],
                                                    properties: {
                                                        question: { type: "string" },
                                                        options: { type: "array", items: { type: "string" } },
                                                        answer: { type: "string" }
                                                    }
                                                }
                                            },
                                            shortAnswers: {
                                                type: "array",
                                                items: {
                                                    type: "object",
                                                    required: ["question", "answer"],
                                                    properties: {
                                                        question: { type: "string" },
                                                        answer: { type: "string" }
                                                    }
                                                }
                                            },
                                            longAnswers: {
                                                type: "array",
                                                items: {
                                                    type: "object",
                                                    required: ["question", "answer"],
                                                    properties: {
                                                        question: { type: "string" },
                                                        answer: { type: "string" }
                                                    }
                                                }
                                            }
                                        }
                                    },
                                    revisionNotes: {
                                        type: "array",
                                        items: { type: "string" }
                                    }
                                }
                            }
                        };
                    } else if (action === 'fetchResources' || action === 'explainVisually') {
                        // If the prompt already contains detailed HTML formatting instructions (from HandwrittenNotes), use it directly
                        // Otherwise use the generic note generation prompt
                        const isDetailedPrompt = safePrompt.includes('Output ONLY raw HTML') || safePrompt.includes('Output ONLY the raw HTML') || safePrompt.includes('CRITICAL FORMATTING RULES') || safePrompt.includes('CRITICAL HTML FORMATTING');
                        const notesPromptText = isDetailedPrompt
                            ? safePrompt
                            : `Write comprehensive, structured study notes explaining: ${safePrompt}. Use HTML tags like <h2>, <h3>, <p>, <ul>, <li>, <strong> for formatting. Make it read like a textbook summary. Output ONLY the raw HTML.`;
                        currentPayload.contents = [{ parts: [{ text: notesPromptText }] }];
                        currentPayload.generationConfig = {
                            maxOutputTokens: 8192,
                            temperature: 0.6
                        };
                    }

                    const timeoutMs = (action === 'fetchResources' || action === 'explainVisually' || action === 'analyzePDF') ? 30000 : 15000;
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(currentPayload),
                        signal: AbortSignal.timeout(timeoutMs)
                    });

                    if (res.ok) {
                        const data = await res.json();

                        // CRITICAL: Check if response actually has content (handle safety filter rejections)
                        const candidate = data.candidates?.[0];
                        const finishReason = candidate?.finishReason;
                        const hasText = !!candidate?.content?.parts?.[0]?.text;

                        if (candidate && finishReason === 'STOP' && hasText) {
                            successData = data;
                            console.log(`[AI Planner] Success using Key ${keyDisplayIndex} and Model ${modelVersion}`);
                            break;
                        } else {
                            const reason = finishReason || "NO_CANDIDATES";
                            console.warn(`[AI Planner] Model ${modelVersion} returned invalid response (Reason: ${reason}). Retrying...`);
                            lastError = { error: "AI_INCOMPLETE", message: `AI failed to generate a complete answer (Reason: ${reason}). Please try again with a shorter request.` };
                        }
                    } else {
                        const errStatus = res.status;
                        const errText = await res.text();

                        if (errStatus === 401 || errStatus === 403) {
                            console.warn(`[AI Planner] Key ${keyDisplayIndex} unauthorized/invalid (${errStatus}). Skipping remaining models for this key.`);
                            lastError = { error: `API Error (${errStatus})`, message: errText };
                            keyWasExhausted = true;
                        } else if (errStatus === 400) {
                            console.warn(`[AI Planner] Bad request (${errStatus}) on ${modelVersion}: ${errText.substring(0, 120)}`);
                            lastError = { error: `API Error (${errStatus})`, message: errText };
                            keyWasExhausted = true;
                        } else if (errStatus === 429) {
                            console.warn(`[AI Planner] Key ${keyDisplayIndex}, Model ${modelVersion} rate limited. Trying next model.`);
                            lastError = { error: "QUOTA_EXHAUSTED", message: `Model ${modelVersion} on key ${keyDisplayIndex} rate limited.` };
                        } else {
                            console.warn(`[AI Planner] [Key ${keyDisplayIndex}] model ${modelVersion} failed with ${errStatus}: ${errText.substring(0, 100)}`);
                            lastError = { error: `API Error (${errStatus})`, message: errText };
                        }
                    }
                } catch (err) {
                    console.error(`[AI Planner] Error calling ${modelVersion} with Key ${keyDisplayIndex}:`, err.message);
                    lastError = { error: "FETCH_ERROR", message: err.message };
                }
            }
            if (successData) break;

            // OPTIMIZATION: If we hit 3 consecutive rate limits, assume total exhaustion and skip to OpenAI/Local
            if (keyIndex >= 2 && lastError?.error === "QUOTA_EXHAUSTED") {
                console.warn("[AI Planner] Multiple keys exhausted. Skipping remaining Gemini keys to save time.");
                break;
            }
        }

        // --- ULTIMATE FALLBACK: OPENAI ---
        if (!successData && openAIKey) {
            console.log("[AI Planner] [FALLBACK] All Gemini attempts failed. Trying OpenAI...");
            try {
                const openaiUrl = "https://api.openai.com/v1/chat/completions";
                const isDetailedPrompt = prompt.includes('Output ONLY raw HTML') || prompt.includes('Output ONLY the raw HTML') || prompt.includes('CRITICAL FORMATTING RULES') || prompt.includes('CRITICAL HTML FORMATTING');
                const userContent = ((action === 'fetchResources' || action === 'explainVisually') && isDetailedPrompt)
                    ? prompt
                    : (payload.contents[0]?.parts?.[0]?.text || prompt);

                const openaiPayload = {
                    model: "gpt-4o-mini",
                    messages: [{ role: "user", content: userContent }],
                    temperature: 0.7,
                    max_tokens: (action === 'fetchResources' || action === 'explainVisually') ? 4000 : 2000
                };

                if (action === 'generatePlan' || action === 'generateQuiz' || action === 'predictPerformance' || action === 'interpretVoiceCommand') {
                    openaiPayload.response_format = { type: "json_object" };
                    openaiPayload.messages[0].content += "\nOutput MUST be valid JSON.";
                }

                const oaiRes = await fetch(openaiUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${openAIKey}`
                    },
                    body: JSON.stringify(openaiPayload),
                    signal: AbortSignal.timeout(30000)
                });

                if (oaiRes.ok) {
                    const oaiData = await oaiRes.json();
                    const content = oaiData.choices?.[0]?.message?.content;
                    if (content) {
                        // Map OpenAI format to a structure that the rest of the script can process
                        console.log("[AI Planner] [FALLBACK] Success using OpenAI!");
                        successData = {
                            candidates: [{
                                content: { parts: [{ text: content }] },
                                finishReason: 'STOP'
                            }]
                        };
                    }
                } else {
                    let oaiErr = await oaiRes.text();
                    try {
                        const parsedErr = JSON.parse(oaiErr);
                        if (parsedErr.error?.code === "insufficient_quota") {
                            oaiErr = "OpenAI API quota exceeded. Please check your billing or add more Gemini keys.";
                        } else {
                            oaiErr = parsedErr.error?.message || oaiErr;
                        }
                    } catch (pErr) { }
                    console.error("[AI Planner] OpenAI Fallback failed:", oaiErr);
                    lastError = { error: "OPENAI_FAILURE", message: oaiErr };
                }
            } catch (err) {
                console.error("[AI Planner] OpenAI Fetch Error:", err.message);
                lastError = { error: "FETCH_ERROR", message: err.message };
            }
        }

        // --- ULTIMATE LOCAL FALLBACK: FASTAPI SERVER (Port 8000) ---
        let localAiStatus = "NOT_TRIED";

        if (!successData && action !== 'interpretVoiceCommand') {
            console.log("[AI Planner] [LOCAL FALLBACK] Cloud AI failed. Attempting connection to local FastAPI server...");
            try {
                let endpoint = "ask";
                if (action === 'analyzePDF' || action === 'fetchResources') endpoint = "summarize";
                if (action === 'generatePlan') endpoint = "study-plan";

                const localRes = await fetch(`http://127.0.0.1:8000/${endpoint}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ text: prompt }),
                    signal: AbortSignal.timeout(2500)
                });

                if (localRes.ok) {
                    const localData = await localRes.json();
                    console.log(`[AI Planner] [LOCAL FALLBACK] Success using ${endpoint} via FastAPI!`);

                    let textContent = localData.resultHTML || localData.plan || localData.answer || localData.summary;

                    successData = {
                        candidates: [{
                            content: { parts: [{ text: textContent }] },
                            finishReason: 'STOP'
                        }]
                    };
                    localAiStatus = "SUCCESS";
                } else {
                    console.warn("[AI Planner] Local FastAPI server is still loading models or had an internal error.");
                    localAiStatus = "SERVER_ERROR";
                }
            } catch (err) {
                console.warn("[AI Planner] Local AI Server is not reachable (not started or still booting).", err.message);
                localAiStatus = "OFFLINE";
            }
        }

        if (successData) {
            const saveToCache = (data) => {
                if (db && action !== 'interpretVoiceCommand') {
                    setDoc(doc(db, "ai_cache", cacheKey), {
                        response: data,
                        action,
                        prompt: safePrompt.substring(0, 500),
                        createdAt: serverTimestamp()
                    }).catch((cacheErr) => {
                        console.warn("[AI Cache] Write skipped:", cacheErr.message);
                    });
                }
            };

            if (action === 'analyzePDF') {
                let raw = successData.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
                raw = raw.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();
                let parsed = {};
                try {
                    parsed = JSON.parse(raw);
                } catch {
                    parsed = { executiveSummary: raw, keyConcepts: [], examQuestions: { mcqs: [], shortAnswers: [], longAnswers: [] }, revisionNotes: [] };
                }
                const conceptsHtml = (parsed.keyConcepts || []).map(c => `<li><strong>${c.term}:</strong> ${c.explanation}</li>`).join('');
                const notesHtml = (parsed.revisionNotes || []).map(n => `<li>${n}</li>`).join('');
                const mcqsHtml = (parsed.examQuestions?.mcqs || []).map((q, i) => `<h3>MCQ ${i + 1}</h3><p><strong>${q.question}</strong></p><ul>${(q.options || []).map(option => `<li>${option}</li>`).join('')}</ul><p><strong>Answer:</strong> ${q.answer}</p>`).join('');
                const shortsHtml = (parsed.examQuestions?.shortAnswers || []).map((q, i) => `<h3>Short Answer ${i + 1}</h3><p><strong>${q.question}</strong></p><p>${q.answer}</p>`).join('');
                const longsHtml = (parsed.examQuestions?.longAnswers || []).map((q, i) => `<h3>Long Answer ${i + 1}</h3><p><strong>${q.question}</strong></p><p>${q.answer}</p>`).join('');
                const finalResponse = {
                    analysisData: parsed,
                    resultHTML: `<h2>Document Executive Summary</h2><p>${parsed.executiveSummary || ''}</p><h2>Key Concepts</h2><ul>${conceptsHtml}</ul><h2>Revision Notes</h2><ul>${notesHtml}</ul><h2>Exam Questions</h2>${mcqsHtml}<h2>Short Answer Questions</h2>${shortsHtml}<h2>Long Answer Questions</h2>${longsHtml}`
                };
                saveToCache(finalResponse);
                return NextResponse.json(finalResponse);
            }

            if (action === 'fetchResources' || action === 'solveDoubt' || action === 'explainVisually') {
                let textResult = successData.candidates?.[0]?.content?.parts?.[0]?.text || "<p>Analysis failed.</p>";
                textResult = textResult.replace(/```html\n?/gi, '').replace(/```\n?/g, '').trim();

                let finalResponse;
                if (action === 'fetchResources') {
                    finalResponse = {
                        youtubeQueries: realVideos.length > 0 ? realVideos : [
                            { title: "Search YouTube manually (API Limit hit)", searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(prompt)}` }
                        ],
                        notesHTML: textResult
                    };
                } else {
                    finalResponse = { resultHTML: textResult };
                }

                saveToCache(finalResponse);
                return NextResponse.json(finalResponse);
            }

            if (action === 'generatePlan' || action === 'generateQuiz' || action === 'predictPerformance' || action === 'interpretVoiceCommand') {
                const candidate = successData.candidates?.[0];
                // Note: Validation is now done inside the retry loop, so we should always have a valid candidate here

                let textResult = candidate.content?.parts?.[0]?.text || "{}";
                textResult = textResult.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();

                const firstBrace = textResult.indexOf('{');
                const firstBracket = textResult.indexOf('[');
                const startIdx = (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) ? firstBrace : firstBracket;
                const lastBrace = textResult.lastIndexOf('}');
                const lastBracket = textResult.lastIndexOf(']');
                const endIdx = (lastBrace !== -1 && (lastBracket === -1 || lastBrace > lastBracket)) ? lastBrace : lastBracket;

                if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
                    textResult = textResult.substring(startIdx, endIdx + 1);
                }

                try {
                    const parsed = JSON.parse(textResult);
                    saveToCache(parsed);
                    return NextResponse.json(parsed);
                } catch (parseErr) {
                    console.error("[AI Planner] JSON Parse Error:", parseErr, "Raw Text:", textResult);
                    return NextResponse.json({
                        error: "PARSE_ERROR",
                        message: "AI returned invalid data format. Please try again.",
                        rawText: textResult
                    }, { status: 500 });
                }
            }

            saveToCache(successData);
            return NextResponse.json(successData);
        }

        // If we reach here, all models failed
        const finalStatus = (lastError?.error === "QUOTA_EXHAUSTED" || lastError?.error === "OPENAI_FAILURE") ? 429 : 500;

        let finalMessage = lastError?.message || "All AI models failed to respond. Please check your internet or try again later.";

        if (finalMessage.includes("quota") || finalMessage.includes("rate limit") || lastError?.error === "QUOTA_EXHAUSTED") {
            if (localAiStatus === "OFFLINE" || localAiStatus === "SERVER_ERROR") {
                finalMessage = "All Cloud Quotas Exceeded. Your Local AI Server is currently starting up (loading models). Please wait 2-3 minutes for the first run to complete, then try again!";
            } else {
                finalMessage = "All AI Quotas Exceeded (Gemini & OpenAI). Please add more Gemini API keys to your .env.local file to continue using the service for free.";
            }
        }

        return NextResponse.json({
            error: lastError?.error || "AI_FAILURE",
            message: finalMessage,
            isQuotaError: lastError?.error === "QUOTA_EXHAUSTED" || lastError?.error === "OPENAI_FAILURE"
        }, { status: finalStatus });

    } catch (error) {
        console.error("Backend API Error:", error);
        return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message }, { status: 500 });
    }
}
