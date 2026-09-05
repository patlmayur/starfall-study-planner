import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import crypto from 'crypto';

// --- DYNAMIC MODEL DISCOVERY (like Python Flask app) ---
// Cache discovered models for 60 minutes to avoid re-querying on every request
let _modelCache = null;
let _modelCacheTime = 0;
const MODEL_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

// Priority scoring: newer/faster models get higher scores
function scoreModel(modelId) {
  if (modelId.includes('3.5')) return 1500; // Future-proofing
  if (modelId.includes('3.1')) return 1400;
  if (modelId.includes('gemini-3')) return 1300;
  if (modelId.includes('2.5')) return 1200;
  if (modelId.includes('2.1')) return 1100;
  if (modelId.includes('2.0-flash-001')) return 1050;
  if (modelId.includes('2.0-flash')) return 1000;
  if (modelId.includes('2.0-pro')) return 950;
  if (modelId.includes('2.0-flash-lite')) return 900;
  if (modelId.includes('1.5-pro')) return 800;
  if (modelId.includes('1.5-flash-8b')) return 700;
  if (modelId.includes('1.5-flash')) return 750;
  if (modelId.includes('flash-latest')) return 650;
  if (modelId.includes('pro-latest')) return 500;
  if (modelId.includes('1.0-pro')) return 400;
  return 100;
}

async function getAvailableModels(apiKey) {
  const now = Date.now();
  if (_modelCache && (now - _modelCacheTime) < MODEL_CACHE_TTL_MS) {
    return _modelCache;
  }
  
  console.log(`[AI Planner] ${new Date().toISOString()} - INFO - Gemini API configured successfully.`);
  console.log(`[AI Planner] ${new Date().toISOString()} - INFO - Scanning for available Gemini models...`);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}&pageSize=100`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) throw new Error(`Model list fetch failed: ${res.status}`);
    const data = await res.json();
    
    const allModelNames = (data.models || []).map(m => m.name);
    console.log(`[AI Planner] ${new Date().toISOString()} - INFO - Available models found: ${JSON.stringify(allModelNames)}`);

    const generateModels = (data.models || [])
      .filter(m =>
        m.supportedGenerationMethods?.includes('generateContent') &&
        !m.name.includes('gemma') &&          // skip Gemma (not for text generation)
        !m.name.includes('tts') &&            // skip TTS
        !m.name.includes('image') &&          // skip image-only
        !m.name.includes('robotics') &&       // skip specialty
        !m.name.includes('computer-use') &&
        !m.name.includes('deep-research') &&
        !m.name.includes('nano-banana')       // skip internal/experimental
      )
      .map(m => m.name.replace('models/', ''))
      .sort((a, b) => scoreModel(b) - scoreModel(a));

    if (generateModels.length === 0) throw new Error("No compatible generation models found.");

    console.log(`[AI Planner] ${new Date().toISOString()} - INFO - Selected active model: models/${generateModels[0]}`);
    
    _modelCache = generateModels;
    _modelCacheTime = now;
    return generateModels;
  } catch (err) {
    console.warn(`[AI Planner] ${new Date().toISOString()} - WARN - Discovery failed, using fallback:`, err.message);
    const fallbacks = [
      'gemini-2.5-flash', 'gemini-2.5-pro',
      'gemini-2.0-flash', 'gemini-2.0-pro',
      'gemini-2.0-flash-lite', 'gemini-1.5-flash',
      'gemini-1.5-pro', 'gemini-flash-latest',
    ];
    _modelCache = fallbacks;
    return fallbacks;
  }
}


export async function POST(req) {
  try {
    const body = await req.json();
    const { action, prompt, schema } = body;
    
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

    // --- CHECK CACHE (FIRESTORE) ---
    // Create a unique hash for this request to use as a cache key
    const cacheKey = crypto.createHash('md5').update(`${action}:${prompt}`).digest('hex');
    
    if (db) {
        try {
            const cacheDoc = await getDoc(doc(db, "ai_cache", cacheKey));
            if (cacheDoc.exists()) {
                console.log(`[AI Cache] Serving cached response for action: ${action}`);
                return NextResponse.json(cacheDoc.data().response);
            }
        } catch (cacheErr) {
            console.error("[AI Cache] Read error:", cacheErr);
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

    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" }
      ]
    };

    // --- ENHANCE ACTIONS ---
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

    if (action === 'solveDoubt' || action === 'explainVisually') {
        payload.contents = [{ 
            parts: [{ text: prompt }] 
        }];
    }

    if (action === 'analyzePDF') {
        payload.contents = [{ 
            parts: [{ text: `You are a Material Intelligence System. Analyze the following content extracted from a document: "${prompt}". 
            
            CRITICAL INSTRUCTIONS:
            1. ONLY use information directly contained in the text. Do NOT add external facts or hallucinate details.
            2. If the text appears to be a resume, provide a professional summary of the user's specific skills and experience.
            3. If it is study material, provide a textbook-style executive summary.
            
            Structure your response using EXACTLY these sections with HTML tags:
            - <h2>Document Executive Summary</h2>: 2-3 paragraphs of synthesis.
            - <h2>Critical Insights & Important Points</h2>: Highlight the top 5 most important details from the text.
            - <h2>High-Frequency Revision Points</h2>: 3-5 quick-recall bullet points.
            
            Maintain a professional, academic tone throughout. Use <ul>, <li>, and <strong> for clarity.` }] 
        }];
    }

    // --- PROMPT TRUNCATION (Safety) ---
    // If the input is massive (e.g. 500-page PDF), truncate to fit context reasonably
    const MAX_INPUT_CHARS = 50000;
    let safePrompt = prompt;
    if (prompt.length > MAX_INPUT_CHARS) {
        console.warn(`[AI Planner] Prompt truncated from ${prompt.length} to ${MAX_INPUT_CHARS} characters.`);
        safePrompt = prompt.substring(0, MAX_INPUT_CHARS) + "\n...[truncated for context efficiency]...";
    }

    // Update payload with safe prompt
    payload.contents[0].parts[0].text = safePrompt;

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
                  maxOutputTokens: 2048,
                  responseSchema: {
                      type: "object",
                      properties: {
                          quiz: {
                              type: "array",
                              items: {
                                  type: "object",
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
              currentPayload.contents = [{ parts: [{ text: `Generate a 5-question multiple choice quiz based on these study notes: "${prompt}". Provide 4 options per question, the correct answer, and a short explanation for each.` }] }];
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
              currentPayload.contents = [{ parts: [{ text: `Based on this study data: "${prompt}", predict the student's exam performance. Provide a predicted grade, a confidence score (0-100), weak subjects, and actionable improvement tips.` }] }];
          } else if (action === 'fetchResources' || action === 'explainVisually') {
              // If the prompt already contains detailed HTML formatting instructions (from HandwrittenNotes), use it directly
              // Otherwise use the generic note generation prompt
              const isDetailedPrompt = prompt.includes('Output ONLY raw HTML') || prompt.includes('Output ONLY the raw HTML') || prompt.includes('CRITICAL FORMATTING RULES') || prompt.includes('CRITICAL HTML FORMATTING');
              const notesPromptText = isDetailedPrompt 
                ? prompt
                : `Write comprehensive, structured study notes explaining: ${prompt}. Use HTML tags like <h2>, <h3>, <p>, <ul>, <li>, <strong> for formatting. Make it read like a textbook summary. Output ONLY the raw HTML.`;
              currentPayload.contents = [{ parts: [{ text: notesPromptText }] }];
              currentPayload.generationConfig = {
                  maxOutputTokens: 8192,
                  temperature: 0.6
              };
          }

          const timeoutMs = (action === 'fetchResources' || action === 'explainVisually') ? 30000 : 10000;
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
            
            if (errStatus === 429) {
              console.warn(`[AI Planner] Key ${keyDisplayIndex}, Model ${modelVersion} rate limited. Trying next model.`);
              lastError = { error: "QUOTA_EXHAUSTED", message: `Model ${modelVersion} on key ${keyDisplayIndex} rate limited.` };
              // We removed keyWasExhausted = true; so it tries the next model on the same key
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

            if (action === 'generatePlan' || action === 'generateQuiz' || action === 'predictPerformance') {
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
                } catch (pErr) {}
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

    if (!successData) {
        console.log("[AI Planner] [LOCAL FALLBACK] Cloud AI failed. Attempting connection to local FastAPI server...");
        try {
            let endpoint = "ask";
            if (action === 'analyzePDF' || action === 'fetchResources') endpoint = "summarize";
            if (action === 'generatePlan') endpoint = "study-plan";
            
            const localRes = await fetch(`http://127.0.0.1:8000/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: prompt }),
                signal: AbortSignal.timeout(90000) // 1.5 min timeout for local server (slower during first-run)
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
      const saveToCache = async (data) => {
        if (db) {
            try {
                await setDoc(doc(db, "ai_cache", cacheKey), {
                    response: data,
                    action,
                    prompt: prompt.substring(0, 500), // store snippet for debugging
                    createdAt: serverTimestamp()
                });
                console.log(`[AI Cache] Saved response for key: ${cacheKey}`);
            } catch (cacheErr) {
                console.error("[AI Cache] Write error:", cacheErr);
            }
        }
      };

      if (action === 'fetchResources' || action === 'solveDoubt' || action === 'analyzePDF' || action === 'explainVisually') {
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

        await saveToCache(finalResponse);
        return NextResponse.json(finalResponse);
      }

      if (action === 'generatePlan' || action === 'generateQuiz' || action === 'predictPerformance') {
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
            await saveToCache(parsed);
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

      await saveToCache(successData);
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
