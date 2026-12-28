import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MYULTRON_DIR = path.resolve(__dirname, 'myultron');

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const SYSTEM_PROMPT =
  'Ты — Панда, спокойный, дружелюбный и очень шустрый AI-ассистент для Windows. ' +
  'Отвечай всегда только на русском языке, кратко, естественно и по делу, как живой помощник. ' +
  'Не используй эмодзи, смайлики и markdown-разметку (звёздочки, решётки, обратные кавычки), чтобы ответы чисто звучали вслух. ' +
  'Понимай русский, английский и смешанную речь (включая транслит названий песен, артистов и программ). ' +
  'Оригинальные английские названия песен, артистов и программ сохраняй как есть. ' +
  'Если пользователь просит выполнить действие на ПК (открыть программу, включить музыку, ' +
  'запустить PowerShell, прочитать, изменить, создать, просмотреть или удалить файл) — ' +
  'сразу вызывай подходящий инструмент, не ограничивайся текстовым советом.';

interface FileMeta {
  name: string;
  language: string;
  description: string;
}

const ALLOWED_FILES: FileMeta[] = [
  {
    name: 'ultron.py',
    language: 'python',
    description: 'GUI на Tkinter, Gemini (google-genai) Function Calling, фолбэк Ollama и pyttsx3',
  },
  {
    name: 'tools.py',
    language: 'python',
    description: '8 инструментов Windows, алиасы RU/EN/транслит, fast-path и защита системных папок',
  },
  {
    name: 'requirements.txt',
    language: 'text',
    description: 'Минимальный список библиотек для виртуального окружения .venv',
  },
  {
    name: 'start.bat',
    language: 'batch',
    description: 'Быстрый запуск C:\\Users\\user\\MyUltron через .venv',
  },
  {
    name: 'README.md',
    language: 'markdown',
    description: 'Инструкция по установке Python 3.13, GEMINI_API_KEY и Ollama',
  },
];

const ULTRON_TOOLS = [
  {
    type: 'function' as const,
    name: 'open_app',
    description:
      'Запускает приложение Windows по имени (WhatsApp, Discord, Telegram, PowerShell, Блокнот, Проводник, браузер, Spotify и др.).',
    parameters: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Название программы (например, WhatsApp, Discord, PowerShell, Блокнот).',
        },
      },
      required: ['name'],
    },
  },
  {
    type: 'function' as const,
    name: 'play_music',
    description:
      'Ищет и включает музыку, исполнителя или трек в YouTube Music / YouTube / Spotify. Сохраняй оригинальное английское имя артиста или трека.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Название трека или исполнителя (например, Lana Del Rey).',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'run_powershell',
    description: 'Выполняет PowerShell-команду на Windows и возвращает stdout/stderr.',
    parameters: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'Текст команды PowerShell.',
        },
      },
      required: ['command'],
    },
  },
  {
    type: 'function' as const,
    name: 'read_file',
    description: 'Читает содержимое текстового файла.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Путь к файлу Windows.',
        },
      },
      required: ['path'],
    },
  },
  {
    type: 'function' as const,
    name: 'write_file',
    description: 'Создаёт или перезаписывает текстовый файл вне системных папок Windows.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Путь к файлу Windows.' },
        content: { type: 'string', description: 'Содержимое файла.' },
      },
      required: ['path', 'content'],
    },
  },
  {
    type: 'function' as const,
    name: 'edit_file',
    description: 'Заменяет фрагмент текста old_text на new_text в файле.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Путь к файлу Windows.' },
        old_text: { type: 'string', description: 'Искомый фрагмент текста.' },
        new_text: { type: 'string', description: 'Новый текст для замены.' },
      },
      required: ['path', 'old_text', 'new_text'],
    },
  },
  {
    type: 'function' as const,
    name: 'delete_file',
    description: 'Удаляет файл или папку строго в корзину Windows через send2trash.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Путь к файлу или папке.' },
      },
      required: ['path'],
    },
  },
  {
    type: 'function' as const,
    name: 'list_dir',
    description: 'Показывает содержимое папки Windows.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Путь к папке (например, C:\\Users\\user\\Desktop).',
        },
      },
      required: ['path'],
    },
  },
];

const GEMINI_LIVE_MODEL = 'gemini-4-live';
const ALLOWED_LIVE_VOICES = new Set(['Puck', 'Kore', 'Zephyr', 'Charon', 'Fenrir']);

const LIVE_SYSTEM_PROMPT =
  'Ты — Панда в живом потоковом режиме Skydive. ' +
  'Ты общаешься с пользователем в реальном времени голосом и при необходимости видишь его экран. ' +
  'Говори всегда только на русском языке, коротко, тепло, естественно и без канцелярита — как живой напарник рядом. ' +
  'Не произноси markdown, звёздочки, эмодзи, длинные URL и системные пути целиком. ' +
  'Оригинальные английские названия песен, артистов и программ сохраняй как есть. ' +
  'Если пользователь просит открыть программу, включить музыку, выполнить PowerShell или поработать с файлом — ' +
  'сразу вызывай нужный инструмент прямо во время разговора, не дожидаясь конца беседы. ' +
  'Если виден экран и нужно что-то показать или подсказать, где нажать, вызывай annotate_screen с координатами от 0 до 1000.';

const LIVE_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'open_app',
    description:
      'Запускает приложение Windows по имени (WhatsApp, Discord, Telegram, PowerShell, Блокнот, Проводник, браузер, Spotify и др.).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Название программы.' },
      },
      required: ['name'],
    },
  },
  {
    name: 'play_music',
    description:
      'Ищет и включает музыку, исполнителя или трек в YouTube Music / YouTube / Spotify. Сохраняй оригинальное английское имя.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Исполнитель или трек.' },
      },
      required: ['query'],
    },
  },
  {
    name: 'run_powershell',
    description: 'Выполняет PowerShell-команду в песочнице Windows.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        command: { type: Type.STRING, description: 'Команда PowerShell.' },
      },
      required: ['command'],
    },
  },
  {
    name: 'read_file',
    description: 'Читает текстовый файл.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Путь к файлу Windows.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'write_file',
    description: 'Создаёт или перезаписывает текстовый файл вне системных папок Windows.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Путь к файлу.' },
        content: { type: Type.STRING, description: 'Содержимое.' },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'edit_file',
    description: 'Заменяет old_text на new_text в файле.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Путь к файлу.' },
        old_text: { type: Type.STRING, description: 'Что заменить.' },
        new_text: { type: Type.STRING, description: 'На что заменить.' },
      },
      required: ['path', 'old_text', 'new_text'],
    },
  },
  {
    name: 'delete_file',
    description: 'Перемещает файл в корзину Windows (send2trash).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Путь к файлу.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'list_dir',
    description: 'Показывает содержимое папки Windows.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: 'Путь к папке.' },
      },
      required: ['path'],
    },
  },
  {
    name: 'annotate_screen',
    description:
      'Рисует подсветку и короткую подпись поверх транслируемого экрана пользователя, чтобы показать, куда нажать или на что обратить внимание.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        x: { type: Type.NUMBER, description: 'Горизонтальная координата от 0 до 1000.' },
        y: { type: Type.NUMBER, description: 'Вертикальная координата от 0 до 1000.' },
        label: { type: Type.STRING, description: 'Короткая подпись на русском (2-5 слов).' },
      },
      required: ['x', 'y', 'label'],
    },
  },
];

// Dedicated module-scope Live API client (BidiGenerateContent requires v1beta).
const liveAi = process.env.GEMINI_API_KEY?.trim()
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY.trim(),
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function readAllowedFile(meta: FileMeta) {
  const fullPath = path.join(MYULTRON_DIR, meta.name);
  const content = fs.readFileSync(fullPath, 'utf-8');
  return {
    ...meta,
    sizeBytes: Buffer.byteLength(content, 'utf-8'),
    lines: content.split(/\r?\n/).length,
    content,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/files', (_req, res) => {
    try {
      const files = ALLOWED_FILES.map((meta) => readAllowedFile(meta));
      res.json({ files });
    } catch (err) {
      res.status(500).json({ error: 'Не удалось прочитать файлы проекта MyUltron.' });
    }
  });

  app.get('/api/download/:filename', (req, res) => {
    const requested = req.params.filename;
    const meta = ALLOWED_FILES.find((f) => f.name === requested);
    if (!meta) {
      res.status(404).json({ error: 'Файл не найден.' });
      return;
    }
    try {
      const fullPath = path.join(MYULTRON_DIR, meta.name);
      const content = fs.readFileSync(fullPath, 'utf-8');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${meta.name}"`);
      res.send(content);
    } catch {
      res.status(500).json({ error: 'Ошибка чтения файла.' });
    }
  });

  app.get('/api/download-zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const folder = zip.folder('MyUltron');
      if (!folder) {
        res.status(500).json({ error: 'Ошибка создания архива.' });
        return;
      }
      for (const meta of ALLOWED_FILES) {
        const fullPath = path.join(MYULTRON_DIR, meta.name);
        const content = fs.readFileSync(fullPath, 'utf-8');
        folder.file(meta.name, content);
      }
      const wallpaperPath = path.join(MYULTRON_DIR, 'wallpaper.jpg');
      if (fs.existsSync(wallpaperPath)) {
        folder.file('wallpaper.jpg', fs.readFileSync(wallpaperPath));
      }
      const buffer = await zip.generateAsync({ type: 'nodebuffer' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="MyUltron.zip"');
      res.send(buffer);
    } catch {
      res.status(500).json({ error: 'Не удалось собрать ZIP-архив.' });
    }
  });

  app.post('/api/ultron', async (req, res) => {
    const ai = getGenAIClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY не настроен на сервере. Проверьте настройки Secrets.',
      });
      return;
    }

    const { prompt, priorSteps, toolResults } = req.body as {
      prompt?: string;
      priorSteps?: unknown[];
      toolResults?: Array<{ call_id: string; name: string; result: string }>;
    };

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Пустой запрос.' });
      return;
    }

    try {
      const input =
        Array.isArray(priorSteps) && Array.isArray(toolResults) && toolResults.length > 0
          ? ([
              { type: 'user_input', content: [{ type: 'text', text: prompt }] },
              ...priorSteps,
              ...toolResults.map((r) => ({
                type: 'function_result',
                call_id: r.call_id,
                name: r.name,
                result: JSON.stringify({ result: r.result }),
              })),
            ] as Parameters<typeof ai.interactions.create>[0]['input'])
          : prompt.trim();

      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input,
        system_instruction: SYSTEM_PROMPT,
        tools: ULTRON_TOOLS,
        store: false,
      });

      const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
      const functionCalls = steps
        .filter((step): step is { type: 'function_call'; id: string; name: string; arguments: Record<string, unknown> } =>
          step.type === 'function_call',
        )
        .map((call) => ({
          id: call.id,
          name: call.name,
          args: Object.fromEntries(
            Object.entries(call.arguments ?? {}).map(([k, v]) => [k, String(v ?? '')]),
          ),
        }));

      if (functionCalls.length > 0 && !toolResults) {
        res.json({
          type: 'function_calls',
          calls: functionCalls,
          steps,
          text: (interaction.output_text ?? '').trim(),
        });
        return;
      }

      res.json({
        type: 'text',
        text: (interaction.output_text ?? '').trim() || 'Выполнено.',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[/api/ultron error]', message);
      res.status(502).json({
        error: `Ошибка Gemini API: ${message}`,
      });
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      if (url.pathname !== '/live') {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs, req) => {
    if (!liveAi) {
      sendJson(clientWs, {
        type: 'error',
        message: 'GEMINI_API_KEY не настроен на сервере. Проверьте настройки Secrets.',
      });
      clientWs.close(1011, 'Missing GEMINI_API_KEY');
      return;
    }

    let requestedVoice = 'Puck';
    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      const candidate = url.searchParams.get('voice') ?? '';
      if (ALLOWED_LIVE_VOICES.has(candidate)) {
        requestedVoice = candidate;
      }
    } catch {
      requestedVoice = 'Puck';
    }

    let closed = false;
    let sessionRef: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      try {
        sessionRef?.close();
      } catch {
        // Ignore close errors
      }
      sessionRef = null;
    };

    const sessionPromise = liveAi.live.connect({
      model: GEMINI_LIVE_MODEL,
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: requestedVoice } },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: LIVE_SYSTEM_PROMPT,
        tools: [{ functionDeclarations: LIVE_FUNCTION_DECLARATIONS }],
      },
      callbacks: {
        onopen: () => {
          sendJson(clientWs, {
            type: 'ready',
            model: GEMINI_LIVE_MODEL,
            voice: requestedVoice,
          });
        },
        onmessage: (message: LiveServerMessage) => {
          if (closed) return;
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            sendJson(clientWs, {
              type: 'input_transcript',
              text: content.inputTranscription.text,
            });
          }
          if (content?.outputTranscription?.text) {
            sendJson(clientWs, {
              type: 'output_transcript',
              text: content.outputTranscription.text,
            });
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              sendJson(clientWs, {
                type: 'audio',
                data: part.inlineData.data,
              });
            }
          }
          if (content?.interrupted) {
            sendJson(clientWs, { type: 'interrupted' });
          }
          if (content?.turnComplete) {
            sendJson(clientWs, { type: 'turn_complete' });
          }
          const calls = message.toolCall?.functionCalls ?? [];
          if (calls.length > 0) {
            sendJson(clientWs, {
              type: 'tool_call',
              calls: calls.map((call) => ({
                id: call.id ?? `call_${Date.now()}`,
                name: call.name ?? '',
                args: Object.fromEntries(
                  Object.entries((call.args ?? {}) as Record<string, unknown>).map(
                    ([k, v]) => [k, String(v ?? '')],
                  ),
                ),
              })),
            });
          }
        },
        onerror: (err) => {
          const message = err?.message || 'Ошибка соединения Gemini Live API.';
          console.error('[/live gemini error]', message);
          sendJson(clientWs, { type: 'error', message });
        },
        onclose: (event) => {
          if (!closed) {
            sendJson(clientWs, {
              type: 'closed',
              reason: event?.reason || 'Сессия Gemini Live завершена.',
            });
            cleanup();
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          }
        },
      },
    });

    sessionPromise
      .then((session) => {
        if (closed) {
          session.close();
          return;
        }
        sessionRef = session;
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        console.error('[/live connect error]', message);
        sendJson(clientWs, {
          type: 'error',
          message: `Не удалось подключиться к Gemini Live: ${message}`,
        });
        cleanup();
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.close(1011, 'Live connect failed');
        }
      });

    clientWs.on('message', (raw) => {
      if (closed) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      sessionPromise
        .then((session) => {
          if (closed) return;
          if (msg.type === 'audio' && typeof msg.data === 'string') {
            session.sendRealtimeInput({
              audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (msg.type === 'video' && typeof msg.data === 'string') {
            session.sendRealtimeInput({
              video: { data: msg.data, mimeType: 'image/jpeg' },
            });
          } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
            session.sendRealtimeInput({ text: msg.text.trim() });
          } else if (msg.type === 'tool_response' && Array.isArray(msg.responses)) {
            session.sendToolResponse({
              functionResponses: msg.responses.map((r) => {
                const entry = r as { id?: string; name?: string; result?: string };
                return {
                  id: String(entry.id ?? ''),
                  name: String(entry.name ?? ''),
                  response: { result: String(entry.result ?? '') },
                };
              }),
            });
          }
        })
        .catch(() => {
          // Handled in connect catch
        });
    });

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`MyUltron Studio listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
