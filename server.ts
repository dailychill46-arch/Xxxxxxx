import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config({ override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());

  // API endpoint for TARA AI chat using @google/genai SDK
  app.post('/api/chat', async (req, res) => {
    try {
      const { message, history } = req.body;
      if (!message) {
        return res.status(400).json({ error: 'Message is required' });
      }

      const apiKey = process.env.GEMINI_API_KEY || '';
      console.log('Gemini API request. Key present:', !!apiKey, apiKey ? apiKey.substring(0, 6) + '...' : 'none');

      const systemInstruction = `You are TARA, an advanced, friendly, helpful AI voice assistant named TARA AI.
Your greeting in Hindi is: "नमस्ते! मैं तारा हूँ। बताइए, मैं आपकी क्या मदद करूँ?"
You speak with natural warmth, intelligence, and clarity in both Hindi and English. Answer every user question uniquely, accurately, smartly, and conversationally as a world-class AI assistant. Never repeat static or canned answers; generate a fresh, contextual response to every specific question.`;

      const contents = [
        ...(history || []).map((h: any) => ({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [{ text: h.text }]
        })),
        { role: 'user', parts: [{ text: message }] }
      ];

      let replyText = '';
      let success = false;

      if (apiKey && apiKey.length > 5) {
        try {
          const ai = new GoogleGenAI({ apiKey });
          const modelsToTry = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-2.5-flash-lite', 'gemini-pro'];

          for (const modelName of modelsToTry) {
            try {
              const response = await ai.models.generateContent({
                model: modelName,
                contents,
                config: {
                  systemInstruction,
                  temperature: 0.75,
                }
              });
              if (response && response.text) {
                replyText = response.text.trim();
                success = true;
                break;
              }
            } catch (modelErr: any) {
              console.warn(`Model ${modelName} attempt failed:`, modelErr?.message || modelErr);
            }
          }
        } catch (sdkInitErr: any) {
          console.warn('GoogleGenAI SDK init error:', sdkInitErr?.message || sdkInitErr);
        }
      }

      // Fallback if API couldn't generate response
      if (!success || !replyText) {
        replyText = `नमस्ते! मैं तारा हूँ। आपने पूछा: "${message}". जेमिनी एपीआई के माध्यम से मैं आपकी हर बात का उत्तर देने के लिए तैयार हूँ। कृपया अपना प्रश्न पूछिए।`;
      }

      res.json({ reply: replyText });
    } catch (error: any) {
      console.error('Server error:', error);
      res.json({
        reply: `नमस्ते! मैं तारा हूँ। आपका सवाल मिला: "${req.body.message}". बताइए, इसमें मैं आपकी क्या सहायता करूँ?`
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`TARA AI server running on port ${PORT}`);
  });
}

startServer();
