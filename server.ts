import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'alexura-motion-studio' });
  });

  app.post('/api/copilot/chat', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured in the server environment.',
        });
        return;
      }

      const {
        prompt,
        projectTitle,
        playheadTimecode,
        bpm,
        colorSpace,
        history,
      } = req.body ?? {};

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'A directorial prompt is required.' });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const conversationContext = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) =>
              `${m.role === 'user' ? 'Director' : 'Copilot'}: ${m.text ?? ''}`
            )
            .join('\n')
        : '';

      const systemInstruction = `You are Alexura Copilot, a senior multimodal cinema & music-video AI director embedded inside Alexura Motion Studio AI.
You collaborate with film directors, colorists, and editors on live timelines.
Active project context:
- Project: ${projectTitle || "Neon Horizon - Director's Cut"}
- Current Playhead Timecode: ${playheadTimecode || '01:02:14:09'}
- Tempo Lock: ${bpm || 128} BPM
- Color Pipeline: ${colorSpace || 'ACEScct 16-bit HDR'}

Respond concisely in an authentic, technical cinema/VFX/DAW directorial voice (camera rigs, anamorphic focal lengths, volumetric fog, beat-locked cuts, LUT transforms, audio RMS peaks).
When the user asks for an edit, cue, camera move, lighting adjustment, or beat-synced transition, provide both a clear creative reply AND a structured timeline proposal that can be approved onto the timeline.
Keep replies focused (2-4 crisp sentences).`;

      const fullPrompt = conversationContext
        ? `${conversationContext}\n\nDirector: ${prompt.trim()}`
        : `Director: ${prompt.trim()}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: fullPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description:
                  'Concise cinema directorial response addressing the timeline request.',
              },
              includeProposal: {
                type: Type.BOOLEAN,
                description:
                  'True when recommending a concrete timeline cue, camera move, or grade shift.',
              },
              proposalTitle: {
                type: Type.STRING,
                description: 'Short title for the timeline cue action card.',
              },
              proposalTimecode: {
                type: Type.STRING,
                description: 'SMPTE timecode target, e.g. 01:02:18:12.',
              },
              proposalSummary: {
                type: Type.STRING,
                description:
                  'Specific technical summary of camera, lens, lighting, or stem sync change.',
              },
              cameraSpec: {
                type: Type.STRING,
                description: 'Camera / lens spec tag, e.g. 35mm Anamorphic f/2.0.',
              },
              audioTrigger: {
                type: Type.STRING,
                description: 'Audio cue trigger tag, e.g. 128 BPM Snare Peak (-1.2 dB).',
              },
            },
            required: ['reply', 'includeProposal'],
          },
        },
      });

      const rawText = response.text;
      if (!rawText) {
        res.status(502).json({ error: 'Empty response returned from Gemini API.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({
        reply: parsed.reply,
        proposal: parsed.includeProposal
          ? {
              title: parsed.proposalTitle || 'Timeline Cue Adjustment',
              timecode: parsed.proposalTimecode || playheadTimecode || '01:02:14:09',
              summary:
                parsed.proposalSummary ||
                'Apply beat-locked camera push and volumetric specular accent.',
              cameraSpec: parsed.cameraSpec || '35mm Anamorphic',
              audioTrigger: parsed.audioTrigger || `${bpm || 128} BPM Beat Lock`,
            }
          : null,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to generate AI Copilot response.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Alexura Motion Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
