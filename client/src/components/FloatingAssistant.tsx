import React, { useState } from 'react';
import { Bot, Mic, MicOff, Send, Volume2, X, Languages, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  suggestions?: string[];
}

export function FloatingAssistant() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'kn'>('en');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content:
        'Namaskara! I am the AgriDirect AI Assistant. Ask me about buyers, indicative crop prices, pending offers, or supply matches in English or Kannada.',
      suggestions: [
        'Show buyers looking for tomatoes',
        'What is the indicative price of onions?',
        'Show my pending offers',
        'ನನ್ನ ಈರುಳ್ಳಿಗೆ ಖರೀದಿದಾರರನ್ನು ತೋರಿಸಿ',
      ],
    },
  ]);

  if (!user) return null;

  const speakText = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'kn' ? 'kn-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  const startVoiceInput = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            'Browser speech recognition is not supported in this browser. Please type your command in the box below.',
        },
      ]);
      return;
    }

    const recognition = new SpeechRecognition() as {
      lang: string;
      interimResults: boolean;
      onstart: () => void;
      onend: () => void;
      onerror: () => void;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      start: () => void;
    };
    recognition.lang = language === 'kn' ? 'kn-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };
    recognition.start();
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setLoading(true);
    try {
      const data = await apiFetch<{
        sessionId: string;
        reply: string;
        suggestions?: string[];
      }>('/intelligence/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ message: text, language, sessionId }),
      });
      setSessionId(data.sessionId);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.reply, suggestions: data.suggestions },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Error: ${(err as Error).message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full bg-forest px-4 py-3 text-sm font-semibold text-white shadow-xl hover:bg-forest-700 transition-all"
        >
          <Sparkles className="h-4 w-4 text-emerald-300" />
          <span>AgriDirect AI ({language === 'kn' ? 'ಕನ್ನಡ' : 'EN'})</span>
        </button>
      ) : (
        <div className="w-[360px] sm:w-[400px] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[540px]">
          <div className="bg-forest px-4 py-3 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-emerald-300" />
              <div>
                <p className="text-sm font-bold leading-tight">AgriDirect AI Assistant</p>
                <p className="text-[11px] text-emerald-200">Voice-First • English & ಕನ್ನಡ</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setLanguage((l) => (l === 'en' ? 'kn' : 'en'))}
                className="flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-xs font-medium hover:bg-white/25"
                title="Switch English / Kannada"
              >
                <Languages className="h-3.5 w-3.5" />
                {language === 'en' ? 'EN' : 'KN'}
              </button>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1 hover:bg-white/15">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 bg-warmwhite">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-forest text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-sm'
                  }`}
                >
                  <p>{m.content}</p>
                  {m.role === 'assistant' && (
                    <button
                      onClick={() => speakText(m.content)}
                      className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-forest hover:underline"
                    >
                      <Volume2 className="h-3 w-3" /> Read aloud
                    </button>
                  )}
                </div>
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.suggestions.map((s) => (
                      <button
                        key={s}
                        onClick={() => void sendMessage(s)}
                        className="rounded-full bg-forest-50 border border-forest-200 px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest-100"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <p className="text-xs text-slate-500 italic">Analyzing authorized AgriDirect records...</p>}
          </div>

          <div className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
            <button
              onClick={startVoiceInput}
              className={`rounded-xl p-2 border transition-colors ${
                listening
                  ? 'bg-red-50 border-red-300 text-red-600 animate-pulse'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
              title="Voice Input (English / Kannada)"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void sendMessage()}
              placeholder={language === 'kn' ? 'ಕನ್ನಡ ಅಥವಾ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಕೇಳಿ...' : 'Ask about prices, buyers, offers...'}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-forest/30"
            />
            <button
              onClick={() => void sendMessage()}
              disabled={loading || !input.trim()}
              className="rounded-xl bg-forest p-2 text-white hover:bg-forest-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
