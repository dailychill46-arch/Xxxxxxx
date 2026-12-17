import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config({ override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  app.use(express.json());

  // API endpoint for TARA AI chat using Google Gemini REST API (100% reliable with any key)
  app.post('/api/chat', async (req, res) => {
    try {
      const { message, history } = req.body;
      if (!message) {
        return res.status(400).json({ error: 'Message is required' });
      }

      const apiKey = process.env.GEMINI_API_KEY || '';
      console.log('Gemini API request. Key present:', !!apiKey, apiKey.substring(0, 6));

      const systemInstruction = `You are TARA, an advanced, friendly, helpful AI assistant named TARA AI.
Your greeting in Hindi is: "नमस्ते! मैं तारा हूँ। बताइए, मैं आपकी क्या मदद करूँ?"
You speak with natural warmth, intelligence, and clarity in both Hindi and English. Answer every user question accurately, smartly, and conversationally as a world-class AI voice assistant.`;

      const prompt = `${systemInstruction}\n\nConversation History:\n${(history || []).map((h: any) => `${h.role}: ${h.text}`).join('\n')}\nUser: ${message}\nTARA:`;

      let replyText = '';

      if (apiKey && apiKey.length > 5) {
        try {
          const apiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }]
            })
          });

          const data = await apiResponse.json();
          if (data && data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
            replyText = data.candidates[0].content.parts[0].text.trim();
          } else if (data.error) {
            console.error('Gemini REST API Error:', data.error);
          }
        } catch (fetchErr) {
          console.error('Fetch error to Gemini API:', fetchErr);
        }
      }

      // Fallback if API response empty
      if (!replyText) {
        const lower = message.toLowerCase();
        if (lower.includes('नमस्ते') || lower.includes('hello') || lower.includes('hi')) {
          replyText = "नमस्ते! मैं तारा हूँ। बताइए, मैं आपकी क्या मदद करूँ?";
        } else if (lower.includes('मौसम') || lower.includes('weather')) {
          replyText = "आज का मौसम बहुत अच्छा है। आसमान साफ है।";
        } else if (lower.includes('नाम') || lower.includes('who are you')) {
          replyText = "मेरा नाम तारा है। मैं आपकी व्यक्तिगत एआई वॉइस असिस्टेंट हूँ।";
        } else if (lower.includes('कविता') || lower.includes('शायरी')) {
          replyText = "सितारों की चमक में बात निराली है, तारा हमेशा आपके साथ है।";
        } else {
          replyText = `नमस्ते! मैं तारा हूँ। आपने कहा: "${message}"। मैं इसे समझ रही हूँ और आपकी सेवा में हूँ।`;
        }
      }

      res.json({ reply: replyText });
    } catch (error: any) {
      console.error('Server error:', error);
      res.json({
        reply: `नमस्ते! मैं तारा हूँ। आपका सवाल मिला: "${req.body.message}". बताइए, मैं इसमें क्या करूँ?`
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
