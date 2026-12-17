import React, { useState, useEffect, useRef } from 'react';
import {
  Mic, MicOff, Volume2, VolumeX, Settings, Sparkles,
  Radio, ExternalLink, ShieldCheck, RefreshCw, Volume, Play, Send
} from 'lucide-react';

interface Interaction {
  id: string;
  userText: string;
  taraText: string;
  time: string;
}

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isContinuousMode, setIsContinuousMode] = useState<boolean>(true); // Default hands-free active
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [speechRate, setSpeechRate] = useState<number>(0.95);
  const [speechPitch, setSpeechPitch] = useState<number>(1.25); // Clear female voice pitch
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  
  const [interactions, setInteractions] = useState<Interaction[]>([
    {
      id: '1',
      userText: 'System Initialization',
      taraText: 'नमस्ते! मैं तारा हूँ। बताइए, मैं आपकी क्या मदद करूँ?',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [statusText, setStatusText] = useState<string>('तारा लाइव सुन रही है (Listening)...');

  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load voices and pick clear female voice
  useEffect(() => {
    const updateVoices = () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const voices = window.speechSynthesis.getVoices();
        setAvailableVoices(voices);

        if (voices.length > 0 && !selectedVoiceURI) {
          const hindiFemale = voices.find(v => v.lang.includes('hi') && (v.name.toLowerCase().includes('female') || v.name.includes('Google') || v.name.includes('Kalpana') || v.name.includes('Swara')));
          const englishFemale = voices.find(v => v.lang.includes('en') && (v.name.toLowerCase().includes('female') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Zira')));
          const anyFemale = voices.find(v => v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha') || v.name.toLowerCase().includes('google'));
          
          const chosen = hindiFemale || englishFemale || anyFemale || voices[0];
          if (chosen) {
            setSelectedVoiceURI(chosen.voiceURI);
          }
        }
      }
    };

    updateVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = updateVoices;
    }
  }, []);

  // Speak with clear female voice
  const speakText = (text: string, onEndCallback?: () => void) => {
    if (isMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEndCallback?.();
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = speechRate;
    utterance.pitch = speechPitch;

    if (availableVoices.length > 0) {
      const voice = availableVoices.find(v => v.voiceURI === selectedVoiceURI) || availableVoices.find(v => v.lang.includes('hi')) || availableVoices[0];
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      }
    } else {
      utterance.lang = 'hi-IN';
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setStatusText('तारा बोल रही है (Speaking)...');
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setStatusText(isContinuousMode ? 'तारा लाइव सुन रही है (Listening)...' : 'तारा तैयार है');
      onEndCallback?.();
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setStatusText('तारा तैयार है');
      onEndCallback?.();
    };

    window.speechSynthesis.speak(utterance);
  };

  const handleEnterApp = () => {
    setShowSplash(false);
    const greeting = "नमस्ते! मैं तारा हूँ। बताइए, मैं आपकी क्या मदद करूँ?";
    speakText(greeting, () => {
      if (recognitionRef.current && isContinuousMode) {
        try {
          recognitionRef.current.start();
        } catch (e) {}
      }
    });
  };

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [interactions]);

  // Handle Intent / Actions (opening YouTube, Google, WhatsApp, Maps)
  const handleIntentActions = (text: string): boolean => {
    const lower = text.toLowerCase();
    if (lower.includes('youtube') || lower.includes('यूट्यूब खोल') || lower.includes('open youtube')) {
      speakText("YouTube खोल रही हूँ...", () => {
        window.open('https://www.youtube.com', '_blank');
      });
      return true;
    }
    if (lower.includes('google') || lower.includes('गूगल खोल') || lower.includes('open google')) {
      speakText("Google खोल रही हूँ...", () => {
        window.open('https://www.google.com', '_blank');
      });
      return true;
    }
    if (lower.includes('whatsapp') || lower.includes('व्हाट्सएप खोल')) {
      speakText("WhatsApp खोल रही हूँ...", () => {
        window.open('https://web.whatsapp.com', '_blank');
      });
      return true;
    }
    if (lower.includes('maps') || lower.includes('नक्शा') || lower.includes('map')) {
      speakText("Google Maps खोल रही हूँ...", () => {
        window.open('https://maps.google.com', '_blank');
      });
      return true;
    }
    return false;
  };

  // Send message to backend Gemini API
  const processQuery = async (queryText?: string) => {
    const text = queryText || inputText;
    if (!text.trim() || isLoading) return;

    if (!queryText) setInputText('');
    setIsLoading(true);
    setStatusText('जेमिनी एपीआई से उत्तर आ रहा है...');

    if (handleIntentActions(text)) {
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: interactions.map(i => [
            { role: 'user', text: i.userText },
            { role: 'model', text: i.taraText }
          ]).flat()
        })
      });

      const data = await response.json();
      const reply = data.reply || `नमस्ते! मैं तारा हूँ। आपने पूछा: "${text}".`;

      const newInteraction: Interaction = {
        id: Date.now().toString(),
        userText: text,
        taraText: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setInteractions(prev => [...prev, newInteraction]);
      setIsLoading(false);

      speakText(reply, () => {
        if (isContinuousMode && recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch (e) {}
        }
      });
    } catch (err: any) {
      console.error(err);
      const reply = `नमस्ते! मैं तारा हूँ। आपका सवाल मिला: "${text}". मैं हमेशा आपकी मदद के लिए तैयार हूँ।`;
      const newInteraction: Interaction = {
        id: Date.now().toString(),
        userText: text,
        taraText: reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setInteractions(prev => [...prev, newInteraction]);
      setIsLoading(false);
      speakText(reply, () => {
        if (isContinuousMode && recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch (e) {}
        }
      });
    }
  };

  // Speech Recognition setup for live continuous voice
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'hi-IN';
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setStatusText('तारा लाइव सुन रही है (Listening)...');
    };

    recognition.onresult = (event: any) => {
      const lastIndex = event.results.length - 1;
      const transcript = event.results[lastIndex][0].transcript;
      if (transcript && transcript.trim().length > 1) {
        try {
          recognition.stop();
        } catch (e) {}
        setIsListening(false);
        processQuery(transcript);
      }
    };

    recognition.onerror = (event: any) => {
      console.warn('Speech recognition error:', event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      if (isContinuousMode && !isSpeaking) {
        try {
          recognition.start();
        } catch (e) {}
      }
    };

    recognitionRef.current = recognition;
  }, [isContinuousMode, isSpeaking]);

  const toggleContinuousMode = () => {
    const nextMode = !isContinuousMode;
    setIsContinuousMode(nextMode);

    if (nextMode) {
      speakText("लाइव हैंड्स-फ्री मोड चालू कर दिया गया है। बोलिए!");
      if (recognitionRef.current) {
        try {
          recognitionRef.current.start();
        } catch (e) {}
      }
    } else {
      speakText("लाइव मोड बंद कर दिया गया है।");
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
      setIsListening(false);
    }
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition not supported in this browser.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
      } catch (e) {}
    }
  };

  if (showSplash) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-950 via-purple-950 to-indigo-950 flex flex-col items-center justify-center p-6 text-white relative overflow-hidden">
        <div className="absolute w-96 h-96 bg-pink-600/20 rounded-full blur-3xl animate-pulse -top-20 -left-20"></div>
        <div className="absolute w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl animate-pulse -bottom-20 -right-20"></div>

        <div className="relative z-10 flex flex-col items-center text-center max-w-md">
          <div className="w-40 h-40 rounded-full bg-gradient-to-tr from-pink-500 via-purple-500 to-cyan-400 p-1 shadow-[0_0_60px_rgba(236,72,153,0.6)] animate-bounce mb-8 flex items-center justify-center">
            <div className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center">
              <Sparkles className="w-20 h-20 text-pink-400 animate-spin" style={{ animationDuration: '8s' }} />
            </div>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-pink-400 via-purple-300 to-cyan-300 bg-clip-text text-transparent mb-3">
            TARA AI
          </h1>
          <p className="text-slate-300 text-sm mb-8 leading-relaxed">
            नमस्ते! मैं तारा हूँ। Google और Gemini API से जुड़ी हुई आपकी अपनी लाइव वॉइस असिस्टेंट। कुछ भी बोलिए, मैं तुरंत सुनूँगी और साफ़ महिला आवाज़ में जवाब दूँगी।
          </p>

          <button
            onClick={handleEnterApp}
            className="w-full py-4 px-8 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white font-bold rounded-2xl shadow-lg shadow-pink-600/40 transition-all flex items-center justify-center gap-3 group text-lg"
          >
            <span>तारा से जुड़ें (Start Live TARA)</span>
            <Sparkles className="w-5 h-5 group-hover:rotate-12 transition-transform" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none overflow-hidden">
      {/* Header */}
      <header className="bg-slate-900/90 border-b border-slate-800 backdrop-blur px-6 py-4 flex items-center justify-between z-30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center shadow-md shadow-pink-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg bg-gradient-to-r from-pink-400 to-cyan-300 bg-clip-text text-transparent">
              TARA AI LIVE
            </h1>
            <div className="flex items-center gap-2">
              <span className={`inline-block w-2 h-2 rounded-full ${isContinuousMode ? 'bg-pink-500 animate-ping' : 'bg-emerald-400'}`}></span>
              <span className="text-xs text-slate-400">{isContinuousMode ? 'Live Continuous Voice Active' : 'Gemini API Connected'}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleContinuousMode}
            className={`px-4 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${isContinuousMode ? 'bg-pink-600/30 border-pink-500 text-pink-300 shadow-lg shadow-pink-600/30' : 'bg-slate-800 border-slate-700 text-slate-300'}`}
          >
            <Radio className={`w-4 h-4 ${isContinuousMode ? 'animate-pulse text-pink-400' : ''}`} />
            <span>{isContinuousMode ? 'Live Mode ON' : 'Live Mode OFF'}</span>
          </button>

          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`p-2.5 rounded-xl border transition-all ${isMuted ? 'bg-red-500/20 border-red-500/40 text-red-400' : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'}`}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Main Voice Assistant View (No chat clutter, pure voice assistant UI) */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 max-w-2xl mx-auto w-full relative">
        {/* Holographic Glowing Orb */}
        <div className="relative flex items-center justify-center mb-8">
          <div className={`w-52 h-52 md:w-64 md:h-64 rounded-full bg-gradient-to-tr from-pink-500 via-purple-600 to-cyan-400 p-1.5 flex items-center justify-center transition-all ${isSpeaking || isListening || isContinuousMode ? 'scale-105 shadow-[0_0_80px_rgba(236,72,153,0.8)]' : 'shadow-[0_0_30px_rgba(168,85,247,0.4)] animate-pulse'}`}>
            <div className="w-full h-full rounded-full bg-slate-950 flex flex-col items-center justify-center text-center p-4 relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-pink-500/5 to-transparent animate-pulse"></div>
              {isSpeaking ? (
                <div className="flex items-center gap-1.5 z-10">
                  <span className="w-2 h-8 bg-pink-400 rounded-full animate-bounce"></span>
                  <span className="w-2 h-14 bg-purple-400 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></span>
                  <span className="w-2 h-10 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></span>
                  <span className="w-2 h-14 bg-pink-400 rounded-full animate-bounce" style={{ animationDelay: '0.45s' }}></span>
                </div>
              ) : isListening ? (
                <Mic className="w-16 h-16 text-pink-400 animate-ping z-10" />
              ) : (
                <Sparkles className="w-16 h-16 text-purple-400 z-10" />
              )}
              <span className="text-xs text-slate-300 mt-4 font-mono tracking-wider z-10">
                {isSpeaking ? 'TARA Speaking...' : isListening ? 'Listening Live...' : 'Ready for Voice'}
              </span>
            </div>
          </div>
        </div>

        {/* Live Status & Last Interaction Card */}
        <div className="w-full bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-2xl backdrop-blur mb-6 text-center space-y-3">
          <div className="text-xs font-semibold text-pink-400 uppercase tracking-widest">
            {statusText}
          </div>

          {interactions.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-xs text-slate-400">आपने कहा: <span className="text-slate-200 font-medium">"{interactions[interactions.length - 1].userText}"</span></div>
              <div className="text-sm font-semibold text-pink-200 bg-purple-950/40 border border-purple-900/40 p-3.5 rounded-2xl">
                {interactions[interactions.length - 1].taraText}
              </div>
            </div>
          )}
        </div>

        {/* Quick Voice / Text Control Bar */}
        <div className="w-full flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-2 shadow-xl">
          <button
            onClick={toggleListening}
            className={`p-3.5 rounded-xl transition-all ${isListening ? 'bg-pink-600 text-white animate-pulse shadow-lg shadow-pink-600/40' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'}`}
            title="Mic Toggle"
          >
            {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && processQuery()}
            placeholder="कुछ भी बोलें या टाइप करें (e.g. YouTube खोलो)..."
            className="flex-1 bg-transparent border-none outline-none text-slate-100 placeholder-slate-500 text-sm px-2"
          />

          <button
            onClick={() => processQuery()}
            disabled={!inputText.trim() || isLoading}
            className="p-3.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 disabled:opacity-50 text-white shadow-md transition-all"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </main>
    </div>
  );
}
