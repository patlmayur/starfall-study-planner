import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import crypto from 'crypto';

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
    
    if (apiKeys.length === 0) {
      return NextResponse.json(
        { error: "API key is missing. Please add GEMINI_API_KEY to your .env.local file." },
        { status: 500 }
      );
    }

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

    // --- FAST-FIRST MODEL POOL ---
    // Prioritized by speed and reliability for instant responses.
    const models = [
      "gemini-2.0-flash",           // Modern standard (Fastest)
      "gemini-1.5-flash",           // Reliable Speed
      "gemini-1.5-flash-8b",        // Extreme Throughput
      "gemini-2.0-pro-exp-02-05",   // High Quality (Slower)
      "gemini-1.5-pro",             // Robust fallback
      "gemini-flash-latest"         // General fallback
    ];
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

    if (action === 'solveDoubt') {
        payload.contents = [{ 
            parts: [{ text: `You are an expert academic tutor. A student has the following doubt: "${prompt}". 
            Provide a clear, step-by-step explanation. Use HTML tags for formatting (<h2>, <ul>, <strong>). 
            If the question involves math or logic, explain each step clearly.` }] 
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

    // Nested rotation: Try each SHUFFLED API key, and for each key, try all available models
    const totalKeys = shuffledKeys.length;
    console.log(`[AI Planner] Starting generation with ${totalKeys} available keys.`);

    for (const [keyIndex, currentKey] of shuffledKeys.entries()) {
      let keyExhausted = false;
      const keyDisplayIndex = keyIndex + 1;
      
      for (const modelVersion of models) {
        if (keyExhausted) break; 

        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelVersion}:generateContent?key=${currentKey}`;
          console.log(`[AI Planner] [Key ${keyDisplayIndex}/${totalKeys}] [Model: ${modelVersion}] Attempting request...`);
          
          let currentPayload = { ...payload };
          // ... (rest of payload setup remains same)
          if (action === 'generatePlan') {
            currentPayload.generationConfig = {
              responseMimeType: "application/json",
              responseSchema: schema
            };
          } else if (action === 'generateQuiz') {
              currentPayload.generationConfig = {
                  responseMimeType: "application/json",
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
          } else if (action === 'fetchResources') {
             currentPayload.contents = [{ parts: [{ text: `Write comprehensive, structured study notes explaining: ${prompt}. Use HTML tags like <h2>, <h3>, <p>, <ul>, <li>, <strong> for formatting. Make it read like a textbook summary. Output ONLY the raw HTML.` }] }];
          }

          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(currentPayload),
            signal: AbortSignal.timeout(15000) // Increased to 15s for stability
          });

          if (res.ok) {
            successData = await res.json();
            console.log(`[AI Planner] Success using Key ${keyDisplayIndex} and Model ${modelVersion}`);
            break; 
          } else {
            const errStatus = res.status;
            const errText = await res.text();
            
            if (errStatus === 429) {
              console.warn(`[AI Planner] Key ${keyDisplayIndex} exhausted (Rate Limited 429).`);
              lastError = { error: "QUOTA_EXHAUSTED", message: `Key ${keyDisplayIndex}/${totalKeys} exhausted.` };
              keyExhausted = true; 
            } else {
              console.warn(`[AI Planner] Key ${keyDisplayIndex} failed with ${errStatus}: ${errText.substring(0, 100)}`);
              lastError = { error: `API Error (${errStatus})`, message: errText };
            }
          }
        } catch (err) {
          console.error(`[AI Planner] Error calling ${modelVersion} with Key ${keyDisplayIndex}:`, err.message);
          lastError = { error: "FETCH_ERROR", message: err.message };
        }
      }
      if (successData) break; 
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

      if (action === 'fetchResources' || action === 'solveDoubt' || action === 'analyzePDF') {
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
        const finishReason = candidate?.finishReason;
        
        if (!candidate || finishReason !== 'STOP') {
            const reason = finishReason || "UNKNOWN";
            console.error(`[AI Planner] AI failed to finish properly. Reason: ${reason}`);
            return NextResponse.json({ 
                error: "AI_INCOMPLETE", 
                message: `AI failed to generate a complete plan (Reason: ${reason}). Please try again.`
            }, { status: 500 });
        }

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
    const finalStatus = lastError?.error === "QUOTA_EXHAUSTED" ? 429 : 500;
    return NextResponse.json({ 
        error: lastError?.error || "AI_FAILURE", 
        message: lastError?.message || "All AI models failed to respond. Please check your internet or try again later.",
        isQuotaError: lastError?.error === "QUOTA_EXHAUSTED"
    }, { status: finalStatus });

  } catch (error) {
    console.error("Backend API Error:", error);
    return NextResponse.json({ error: "INTERNAL_ERROR", message: error.message }, { status: 500 });
  }
}
