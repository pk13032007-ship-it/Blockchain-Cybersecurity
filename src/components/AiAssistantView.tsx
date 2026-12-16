import { useState } from 'react';
import { Bot, Loader2, Send, ShieldCheck, User } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { UserProfile } from '../types/cybershield';
import { DemoDataBanner } from './RiskIndicator';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
  isError?: boolean;
}

const SUGGESTED_PROMPTS = [
  'Which states show increasing cybercrime complaint trends?',
  'Which fraud categories are increasing?',
  'What are the recent regional risk changes?',
  'Which areas require further investigation?',
  'What factors contributed to a high-risk classification?',
  'Summarize the latest regional intelligence report.',
  'What is the current bank coordination status?',
  'Generate an investigation briefing.',
];

export function AiAssistantView({ currentUser }: { currentUser: UserProfile }) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hello ${currentUser.name}. I am CyberShield Intelligence Assistant, grounded in your authorized ${currentUser.assignedState === 'ALL' ? 'National' : currentUser.assignedState} synthetic demonstration dataset. Ask any analytical question below—I will clearly separate observed demo data from model-estimated risk indicators.`,
      meta: 'Grounded in Authorized Demo Scope · Defensive Decision Support',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{ reply: string; model: string; groundedScope: string }>(
        '/api/ai/assistant',
        {
          method: 'POST',
          body: JSON.stringify({
            message: trimmed,
            history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        }
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          meta: `${res.model} · ${res.groundedScope}`,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach Gemini AI service.',
          meta: 'Service Notice',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <DemoDataBanner scopeLabel="Google Gemini Server-Side Grounded Analytics" />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-100 tracking-tight">
            CyberShield Intelligence Assistant
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Natural-language analytics over authorized aggregate regional data, fraud typologies, and bank coordination status.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          <span>Safety Guardrails Enforced · No PII / ATM Coordinates</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        {/* Suggested Intelligence Queries */}
        <div className="p-4 rounded-xl bg-[#0B1221] border border-slate-800/80 space-y-3 h-fit">
          <div className="text-xs font-semibold text-slate-200">Quick Intelligence Queries</div>
          <p className="text-[11px] text-slate-400">
            Select a standardized briefing prompt to analyze the active demonstration scope.
          </p>
          <div className="space-y-2">
            {SUGGESTED_PROMPTS.map((q) => (
              <button
                key={q}
                disabled={loading}
                onClick={() => sendPrompt(q)}
                className="w-full text-left p-2.5 rounded-lg bg-[#0D1628] border border-slate-800 hover:border-sky-500/60 text-xs text-slate-300 hover:text-white transition-colors"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Chat Thread */}
        <div className="xl:col-span-3 rounded-xl bg-[#0B1221] border border-slate-800/80 flex flex-col h-[620px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-lg bg-[#0D172B] border border-sky-500/30 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-cyan-400" />
                  </div>
                )}

                <div
                  className={`max-w-3xl rounded-xl p-4 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-sky-600 text-white'
                      : m.isError
                      ? 'bg-red-950/35 border border-red-500/40 text-red-200'
                      : 'bg-[#0D1628] border border-slate-800 text-slate-200'
                  }`}
                >
                  {m.meta && (
                    <div className="text-[11px] text-cyan-400 font-medium mb-1.5">{m.meta}</div>
                  )}
                  <div className="whitespace-pre-wrap">{m.text}</div>
                </div>

                {m.role === 'user' && (
                  <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-slate-300" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                <span>Analyzing authorized regional aggregates via Gemini...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="p-4 border-t border-slate-800/80 flex gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about regional risk drivers, fraud category shifts, or investigation briefings..."
              className="flex-1 px-4 py-2.5 text-xs rounded-lg bg-[#0D1628] border border-slate-800 text-slate-100 focus:outline-none focus:border-sky-500"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
