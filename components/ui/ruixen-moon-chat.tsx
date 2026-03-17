"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ImageIcon,
  FileUp,
  MonitorIcon,
  CircleUserRound,
  ArrowUpIcon,
  Paperclip,
  Code2,
  Palette,
  Layers,
  Rocket,
} from "lucide-react";

interface AutoResizeProps {
  minHeight: number;
  maxHeight?: number;
}

function useAutoResizeTextarea({ minHeight, maxHeight }: AutoResizeProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = useCallback(
    (reset?: boolean) => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      if (reset) {
        textarea.style.height = `${minHeight}px`;
        return;
      }

      textarea.style.height = `${minHeight}px`; // reset first
      const newHeight = Math.max(
        minHeight,
        Math.min(textarea.scrollHeight, maxHeight ?? Infinity)
      );
      textarea.style.height = `${newHeight}px`;
    },
    [minHeight, maxHeight]
  );

  useEffect(() => {
    if (textareaRef.current) textareaRef.current.style.height = `${minHeight}px`;
  }, [minHeight]);

  return { textareaRef, adjustHeight };
}

import { CoreSpinLoader } from "./core-spin-loader";

interface Message {
  role: 'user' | 'ai';
  content: string;
}

export default function RuixenMoonChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { textareaRef, adjustHeight } = useAutoResizeTextarea({
    minHeight: 48,
    maxHeight: 150,
  });

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = { role: 'user' as const, content: input };
    setMessages(prev => [...prev, userMsg]);
    const currentInput = input;
    setInput("");
    adjustHeight(true);
    setIsLoading(true);

    try {
        const res = await fetch('/api/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'solveDoubt', prompt: currentInput })
        });

        if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.message || "Failed to solve doubt.");
        }

        const data = await res.json();
        setMessages(prev => [...prev, { role: 'ai', content: data.resultHTML }]);
    } catch (err: any) {
        setMessages(prev => [...prev, { role: 'ai', content: `<p class="text-red-500">Error: ${err.message}</p>` }]);
    } finally {
        setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div
      className="relative w-full h-[75vh] rounded-xl overflow-hidden bg-cover bg-center flex flex-col items-center"
      style={{
        backgroundImage:
          "url('https://pub-940ccf6255b54fa799a9b01050e6c227.r2.dev/ruixen_moon_2.png')",
        backgroundAttachment: "scroll",
      }}
    >
      {/* Messages Area */}
      <div 
        ref={scrollRef}
        className="flex-1 w-full max-w-4xl px-4 py-8 overflow-y-auto custom-scrollbar flex flex-col gap-6 scroll-smooth z-10"
      >
        {messages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center h-full pt-10">
            <div className="text-center px-4">
              <h1 className="text-4xl font-semibold text-white drop-shadow-md pb-2">
                Neural AI Interface
              </h1>
              <p className="mt-2 text-neutral-200 drop-shadow-sm max-w-md mx-auto">
                Upload your study material, ask complex academic questions, or generate a full study plan.
              </p>
            </div>
            
            <div className="flex items-center justify-center flex-wrap gap-2 mt-8 max-w-2xl">
              <QuickAction icon={<FileUp className="w-4 h-4" />} label="Analyze Syllabus PDF" onClick={() => setInput("Can you evaluate my syllabus PDF?")} />
              <QuickAction icon={<Code2 className="w-4 h-4" />} label="Explain Algo" onClick={() => setInput("Explain the binary search algorithm step by step.")} />
              <QuickAction icon={<Layers className="w-4 h-4" />} label="Generate Quiz" onClick={() => setInput("Give me a 5 question quiz on Newton's Laws.")} />
              <QuickAction icon={<Rocket className="w-4 h-4" />} label="Create Study Plan" onClick={() => setInput("Create a 7-day study plan for my AP History exam.")} />
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, i) => (
              <div key={i} className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] sm:max-w-[75%] p-4 rounded-2xl shadow-xl backdrop-blur-md ${
                  msg.role === 'user' 
                    ? 'bg-indigo-600/90 text-white border-none' 
                    : 'bg-slate-900/80 text-slate-200 border border-slate-700/50'
                }`}>
                  {msg.role === 'ai' ? (
                    <div className="prose prose-sm max-w-none prose-invert prose-headings:text-indigo-300 prose-a:text-indigo-400" dangerouslySetInnerHTML={{ __html: msg.content }} />
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  )}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start w-full">
                <div className="py-2 px-6">
                  <div className="scale-[0.25] origin-left -my-16 -ml-4">
                      <CoreSpinLoader />
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Input Box Section */}
      <div className="w-full max-w-4xl pb-6 px-4 z-20 shrink-0">
        <div className="relative bg-black/60 backdrop-blur-xl rounded-2xl border border-neutral-700 shadow-[0_0_30px_rgba(0,0,0,0.5)]">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              adjustHeight();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Query the neural network..."
            className={cn(
              "w-full px-5 py-4 resize-none border-none",
              "bg-transparent text-white text-[15px] leading-relaxed",
              "focus-visible:ring-0 focus-visible:ring-offset-0",
              "placeholder:text-neutral-400/70 min-h-[56px] custom-scrollbar"
            )}
            style={{ overflow: "hidden" }}
          />

          {/* Footer Buttons */}
          <div className="flex items-center justify-between p-3 border-t border-neutral-800/50">
            <Button
              variant="ghost"
              size="icon"
              title="Attach context (mock)"
              className="text-white hover:bg-neutral-700/50 rounded-full w-10 h-10"
            >
              <Paperclip className="w-5 h-5" />
            </Button>

            <Button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className={cn(
                "flex items-center gap-1.5 px-5 py-2 rounded-xl transition-all duration-300",
                input.trim() && !isLoading
                  ? "bg-indigo-600 text-white hover:bg-indigo-500 hover:shadow-[0_0_20px_rgba(79,70,229,0.4)] scale-100" 
                  : "bg-neutral-800 text-neutral-500 cursor-not-allowed border border-neutral-700"
              )}
            >
              <ArrowUpIcon className="w-4 h-4" />
              <span className="hidden sm:inline-block font-medium text-sm">Send</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface QuickActionProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}

function QuickAction({ icon, label, onClick }: QuickActionProps) {
  return (
    <Button
      variant="outline"
      onClick={onClick}
      className="flex items-center gap-2 rounded-full border-neutral-700 bg-black/40 text-neutral-300 hover:text-white hover:bg-neutral-700/80 backdrop-blur-sm"
    >
      {icon}
      <span className="text-xs">{label}</span>
    </Button>
  );
}
