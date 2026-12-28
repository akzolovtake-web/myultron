import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Download, FileCode2, Terminal, Wrench } from 'lucide-react';
import { PandaAvatar } from './components/PandaAvatar';
import type {
  ActionLogEntry,
  AssistantStatus,
  ChatMessage,
  MicLang,
  NavTab,
  PendingConfirmation,
  ProjectFile,
  ToolCallPayload,
  VirtualFileEntry,
} from './types';
import {
  INITIAL_VFS,
  cleanTextForSpeech,
  executeVirtualTool,
  isDangerousPowerShell,
  isProtectedPath,
  matchFastCommand,
  normalizeWinPath,
} from './utils/ultronLogic';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ConsoleView } from './components/ConsoleView';
import { SkydiveLiveStage } from './components/SkydiveLiveStage';
import { FilesView } from './components/FilesView';
import { ToolsView } from './components/ToolsView';
import { SetupView } from './components/SetupView';
import { useSkydiveLive } from './hooks/useSkydiveLive';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface QueuedToolRun {
  prompt: string;
  priorSteps: unknown[];
  remainingCalls: ToolCallPayload[];
  results: Array<{ call_id: string; name: string; result: string }>;
  traces: string[];
}

function nowTime(): string {
  return new Date().toLocaleTimeString('ru-RU', { hour12: false });
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'console', label: 'Консоль' },
  { id: 'files', label: 'Файлы' },
  { id: 'tools', label: 'Инструменты' },
  { id: 'setup', label: 'Установка' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('console');
  const [liveMode, setLiveMode] = useState(false);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filesError, setFilesError] = useState<string | null>(null);

  const [status, setStatus] = useState<AssistantStatus>('READY');
  const [micLang, setMicLang] = useState<MicLang>('RU');
  const [autoTts, setAutoTts] = useState(true);
  const [confirmDangerous, setConfirmDangerous] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [actionLog, setActionLog] = useState<ActionLogEntry[]>([]);
  const [vfs, setVfs] = useState<VirtualFileEntry[]>(INITIAL_VFS);
  const [trash, setTrash] = useState<string[]>([]);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const queuedRunRef = useRef<QueuedToolRun | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const vfsRef = useRef(vfs);
  const trashRef = useRef(trash);

  vfsRef.current = vfs;
  trashRef.current = trash;

  const appendLog = useCallback(
    (message: string, kind: ActionLogEntry['kind'] = 'info') => {
      setActionLog((prev) => [
        { id: makeId(), timestamp: nowTime(), message, kind },
        ...prev.slice(0, 79),
      ]);
    },
    [],
  );

  const appendMessage = useCallback(
    (
      sender: ChatMessage['sender'],
      text: string,
      source?: ChatMessage['source'],
      toolTrace?: string[],
    ) => {
      setMessages((prev) => [
        ...prev,
        { id: makeId(), sender, text, timestamp: nowTime(), source, toolTrace },
      ]);
    },
    [],
  );

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      try {
        voicesRef.current = window.speechSynthesis.getVoices();
      } catch {
        // Ignore in headless environments
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (!autoTts || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      const cleaned = cleanTextForSpeech(text).slice(0, 500);
      if (!cleaned) return;
      try {
        window.speechSynthesis.cancel();
        const voices =
          voicesRef.current.length > 0
            ? voicesRef.current
            : window.speechSynthesis.getVoices();
        const ruVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('ru'));
        const scoreVoice = (v: SpeechSynthesisVoice): number => {
          const name = v.name.toLowerCase();
          let score = 0;
          if (v.lang.toLowerCase() === 'ru-ru') score += 2;
          if (/natural|online|neural|premium/.test(name)) score += 6;
          if (/google|microsoft|yandex|siri|milena|katya|irina|pavel|elena|dmitry/.test(name)) {
            score += 4;
          }
          if (v.localService) score += 1;
          return score;
        };
        const bestRuVoice = [...ruVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];

        // If voices are loaded but none speaks Russian, skip rather than reading Cyrillic with an English voice.
        if (voices.length > 0 && !bestRuVoice) {
          return;
        }

        const utterance = new SpeechSynthesisUtterance(cleaned);
        utterance.lang = 'ru-RU';
        utterance.rate = 0.98;
        utterance.pitch = 1.0;
        if (bestRuVoice) utterance.voice = bestRuVoice;
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore TTS failures in headless browsers
      }
    },
    [autoTts],
  );

  useEffect(() => {
    let cancelled = false;
    fetch('/api/files')
      .then((res) => {
        if (!res.ok) throw new Error('Не удалось загрузить исходные файлы проекта.');
        return res.json();
      })
      .then((data: { files: ProjectFile[] }) => {
        if (!cancelled) {
          setFiles(data.files ?? []);
          setFilesLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setFilesError(err instanceof Error ? err.message : 'Ошибка загрузки файлов.');
          setFilesLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const finalizeRun = useCallback(
    async (run: QueuedToolRun) => {
      try {
        const response = await fetch('/api/ultron', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: run.prompt,
            priorSteps: run.priorSteps,
            toolResults: run.results,
          }),
        });
        const data = (await response.json()) as { text?: string; error?: string };
        if (!response.ok || data.error) {
          const errNote = data.error || 'Ошибка ответа Gemini.';
          const traceSummary = run.results.map((r) => r.result).join('\n');
          appendLog(errNote, 'error');
          appendMessage(
            'Панда',
            traceSummary ? `${traceSummary}\n\n${errNote}` : errNote,
            'error',
            run.traces,
          );
        } else {
          const reply = data.text?.trim() || 'Выполнено.';
          appendMessage('Панда', reply, 'gemini', run.traces);
          speakText(reply);
        }
      } catch (err) {
        const errNote = err instanceof Error ? `Ошибка сети: ${err.message}` : 'Ошибка сети.';
        appendLog(errNote, 'error');
        appendMessage('Панда', errNote, 'error', run.traces);
      } finally {
        queuedRunRef.current = null;
        setPendingConfirm(null);
        setIsBusy(false);
        setStatus('READY');
      }
    },
    [appendMessage, speakText],
  );

  const processNextToolCall = useCallback(
    async (run: QueuedToolRun) => {
      while (run.remainingCalls.length > 0) {
        const call = run.remainingCalls[0];

        // Check CONFIRM_DANGEROUS gate before deleting non-protected files or running risky PS
        if (confirmDangerous && call.name === 'delete_file') {
          const target = normalizeWinPath(call.args.path ?? '');
          const exists = vfsRef.current.some(
            (e) => e.path.toLowerCase() === target.toLowerCase(),
          );
          if (!isProtectedPath(target) && exists) {
            queuedRunRef.current = run;
            setPendingConfirm({
              callId: call.id,
              name: call.name,
              args: call.args,
              title: 'Переместить файл в корзину?',
              detail: `Путь: ${target}\n\nУдаление выполняется строго через send2trash (в корзину Windows).`,
            });
            return;
          }
        }

        if (confirmDangerous && call.name === 'run_powershell') {
          const cmd = (call.args.command ?? '').trim();
          const targetsSystem =
            /c:\\windows|system32|program files/i.test(cmd) &&
            /\b(remove-item|rm|del|rd|rmdir|erase|clear-content|format)\b/i.test(cmd);
          if (!targetsSystem && isDangerousPowerShell(cmd)) {
            queuedRunRef.current = run;
            setPendingConfirm({
              callId: call.id,
              name: call.name,
              args: call.args,
              title: 'Подтверждение PowerShell',
              detail: cmd,
            });
            return;
          }
        }

        run.remainingCalls.shift();
        const outcome = executeVirtualTool(call.name, call.args, vfsRef.current, trashRef.current);
        vfsRef.current = outcome.updatedVfs;
        trashRef.current = outcome.updatedTrash;
        setVfs(outcome.updatedVfs);
        setTrash(outcome.updatedTrash);
        appendLog(outcome.logMessage, outcome.logKind);
        run.traces.push(outcome.logMessage);
        run.results.push({ call_id: call.id, name: call.name, result: outcome.result });
      }

      await finalizeRun(run);
    },
    [appendLog, confirmDangerous, finalizeRun],
  );

  const handleConfirmDecision = useCallback(
    (approved: boolean) => {
      const run = queuedRunRef.current;
      const pending = pendingConfirm;
      if (!run || !pending) return;

      setPendingConfirm(null);
      run.remainingCalls.shift();

      if (approved) {
        const outcome = executeVirtualTool(
          pending.name,
          pending.args,
          vfsRef.current,
          trashRef.current,
        );
        vfsRef.current = outcome.updatedVfs;
        trashRef.current = outcome.updatedTrash;
        setVfs(outcome.updatedVfs);
        setTrash(outcome.updatedTrash);
        appendLog(`Подтверждено: ${outcome.logMessage}`, outcome.logKind);
        run.traces.push(outcome.logMessage);
        run.results.push({ call_id: pending.callId, name: pending.name, result: outcome.result });
      } else {
        const msg = `Операция ${pending.name} отменена пользователем.`;
        appendLog(`Отменено: ${pending.name}`, 'confirm');
        run.traces.push(`${pending.name} — отменено`);
        run.results.push({ call_id: pending.callId, name: pending.name, result: msg });
      }

      void processNextToolCall(run);
    },
    [appendLog, pendingConfirm, processNextToolCall],
  );

  const executeLiveTool = useCallback(
    async (name: string, args: Record<string, string>): Promise<string> => {
      if (confirmDangerous && name === 'delete_file') {
        const target = normalizeWinPath(args.path ?? '');
        const exists = vfsRef.current.some(
          (e) => e.path.toLowerCase() === target.toLowerCase(),
        );
        if (!isProtectedPath(target) && exists) {
          appendLog(`Skydive Live: требуется подтверждение для delete_file('${target}')`, 'confirm');
          return `Нужно подтверждение пользователя перед удалением ${target}. Спроси его голосом, точно ли перенести файл в корзину, или попроси отключить CONFIRM.`;
        }
      }
      if (confirmDangerous && name === 'run_powershell') {
        const cmd = (args.command ?? '').trim();
        const targetsSystem =
          /c:\\windows|system32|program files/i.test(cmd) &&
          /\b(remove-item|rm|del|rd|rmdir|erase|clear-content|format)\b/i.test(cmd);
        if (!targetsSystem && isDangerousPowerShell(cmd)) {
          appendLog(`Skydive Live: опасная команда PS ожидает подтверждения (${cmd})`, 'confirm');
          return `Команда PowerShell «${cmd}» помечена как опасная при CONFIRM=ON. Попроси подтверждение в обычной консоли или отключи CONFIRM.`;
        }
      }
      const outcome = executeVirtualTool(name, args, vfsRef.current, trashRef.current);
      vfsRef.current = outcome.updatedVfs;
      trashRef.current = outcome.updatedTrash;
      setVfs(outcome.updatedVfs);
      setTrash(outcome.updatedTrash);
      appendLog(`[Live] ${outcome.logMessage}`, outcome.logKind);
      return outcome.result;
    },
    [appendLog, confirmDangerous],
  );

  const skydiveLive = useSkydiveLive({ onExecuteTool: executeLiveTool });

  const handleSend = useCallback(
    async (rawText: string) => {
      const prompt = rawText.trim();
      if (!prompt || isBusy) return;

      appendMessage('Вы', prompt);
      setIsBusy(true);
      setStatus('ВЫПОЛНЯЮ...');

      // 1. Instant local fast-path (no API latency)
      const fast = matchFastCommand(prompt);
      if (fast) {
        appendLog(fast.logLabel, 'tool');
        appendMessage('Панда', fast.reply, 'fast-path', [fast.logLabel]);
        speakText(fast.reply);
        setIsBusy(false);
        setStatus('READY');
        return;
      }

      // 2. Deterministic offline safety fallback check for explicit delete/powershell if API is down
      const tryLocalSafetyFallback = (apiErrorMessage: string) => {
        const lower = prompt.toLowerCase();
        const winPathMatch = prompt.match(/[a-zA-Z]:\\[^\s"']+/);
        if ((lower.includes('удали') || lower.includes('delete')) && winPathMatch) {
          const run: QueuedToolRun = {
            prompt,
            priorSteps: [],
            remainingCalls: [
              {
                id: makeId(),
                name: 'delete_file',
                args: { path: winPathMatch[0] },
              },
            ],
            results: [],
            traces: [],
          };
          void processNextToolCall(run);
          return;
        }
        const psMatch = prompt.match(/(get-date|get-process|get-childitem|dir|ls)/i);
        if (lower.includes('powershell') && psMatch) {
          const outcome = executeVirtualTool(
            'run_powershell',
            { command: psMatch[0] },
            vfsRef.current,
            trashRef.current,
          );
          appendLog(outcome.logMessage, outcome.logKind);
          appendMessage('Панда', outcome.result, 'safety', [outcome.logMessage]);
          speakText('Команда выполнена в песочнице.');
          setIsBusy(false);
          setStatus('READY');
          return;
        }
        appendLog(apiErrorMessage, 'error');
        appendMessage('Панда', apiErrorMessage, 'error');
        setIsBusy(false);
        setStatus('READY');
      };

      // 3. Server-side Gemini API (@google/genai) with Function Calling
      try {
        const response = await fetch('/api/ultron', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        });
        const data = (await response.json()) as {
          type?: 'text' | 'function_calls';
          text?: string;
          calls?: ToolCallPayload[];
          steps?: unknown[];
          error?: string;
        };

        if (!response.ok || data.error) {
          tryLocalSafetyFallback(data.error || 'Не удалось связаться с Gemini API.');
          return;
        }

        if (data.type === 'function_calls' && data.calls && data.calls.length > 0) {
          const run: QueuedToolRun = {
            prompt,
            priorSteps: data.steps ?? [],
            remainingCalls: [...data.calls],
            results: [],
            traces: [],
          };
          await processNextToolCall(run);
          return;
        }

        const reply = data.text?.trim() || 'Готово.';
        appendMessage('Панда', reply, 'gemini');
        speakText(reply);
        setIsBusy(false);
        setStatus('READY');
      } catch (err) {
        tryLocalSafetyFallback(
          err instanceof Error ? `Ошибка сети: ${err.message}` : 'Ошибка сети.',
        );
      }
    },
    [appendLog, appendMessage, isBusy, processNextToolCall, speakText],
  );

  const handleToggleMic = useCallback(() => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      setStatus('READY');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Recognition) {
      appendLog('STT недоступен в этом браузере. В Windows работает SpeechRecognition + pyaudio.', 'info');
      appendMessage(
        'Панда',
        'Голосовой ввод в браузере недоступен. В desktop-версии на Windows используется SpeechRecognition и pyaudio.',
        'safety',
      );
      return;
    }

    try {
      const rec = new Recognition();
      rec.lang = micLang === 'RU' ? 'ru-RU' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          appendLog(`STT (${micLang}): ${transcript}`, 'info');
          void handleSend(transcript);
        }
      };

      rec.onerror = (event) => {
        appendLog(`STT ошибка: ${event.error}`, 'error');
        setIsListening(false);
        setStatus('READY');
      };

      rec.onend = () => {
        setIsListening(false);
        setStatus((prev) => (prev === 'СЛУШАЮ...' ? 'READY' : prev));
      };

      recognitionRef.current = rec;
      setIsListening(true);
      setStatus('СЛУШАЮ...');
      rec.start();
    } catch {
      appendLog('Не удалось запустить микрофон.', 'error');
      setIsListening(false);
      setStatus('READY');
    }
  }, [appendLog, appendMessage, handleSend, isListening, micLang]);

  return (
    <div className="relative flex min-h-screen flex-col bg-[#0B0809] text-[#F6F2ED] lg:flex-row">
      {/* Full-bleed Mount Fuji crimson sun wallpaper backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <img
          src="/assets/aistudio/fuji-wallpaper.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
        {/* Measured ink scrim keeping Mount Fuji & red sun vivid with AA text readability */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0C0809]/60 via-[#0A0708]/50 to-[#070506]/78" />
      </div>

      {/* Desktop Left Navigation Rail */}
      <aside className="relative z-20 hidden w-[224px] shrink-0 flex-col justify-between border-r border-white/12 bg-[#0B0809]/76 px-3 py-5 backdrop-blur-xl lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div>
          <button
            type="button"
            onClick={() => setActiveTab('console')}
            className="mb-7 flex w-full items-center gap-2.5 px-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626]"
          >
            <PandaAvatar status={status} size="sm" />
            <span className="text-base font-semibold tracking-tight text-white">Панда</span>
          </button>

          <nav className="space-y-1" aria-label="Основная навигация">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const Icon =
                item.id === 'console'
                  ? Terminal
                  : item.id === 'files'
                    ? FileCode2
                    : item.id === 'tools'
                      ? Wrench
                      : BookOpen;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#DC2626]/22 text-white'
                      : 'text-[#D6CEC5] hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-[#FCA5A5]' : 'text-[#A89E94]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-4">
          <a
            href="/api/download-zip"
            download="MyUltron.zip"
            className="flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#DC2626] px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Скачать ZIP</span>
          </a>
          <div className="px-1 font-mono text-[11px] text-[#B7AEA5]">
            MyUltron · Python 3.13
          </div>
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="sticky top-0 z-30 border-b border-white/12 bg-[#0B0809]/82 backdrop-blur-xl lg:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={() => setActiveTab('console')}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold tracking-tight text-white"
          >
            <PandaAvatar status={status} size="sm" />
            <span>Панда</span>
          </button>

          <nav
            className="flex items-center gap-3 overflow-x-auto"
            aria-label="Мобильная навигация"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 whitespace-nowrap border-b-2 py-4 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border-[#DC2626] text-white'
                      : 'border-transparent text-[#D6CEC5] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex min-w-0 flex-1 flex-col">
        {activeTab === 'console' && liveMode && (
          <SkydiveLiveStage
            connectionState={skydiveLive.connectionState}
            voice={skydiveLive.voice}
            micEnabled={skydiveLive.micEnabled}
            screenSharing={skydiveLive.screenSharing}
            screenStream={skydiveLive.screenStream}
            isSpeaking={skydiveLive.isSpeaking}
            micLevel={skydiveLive.micLevel}
            errorMessage={skydiveLive.errorMessage}
            transcripts={skydiveLive.transcripts}
            toolEvents={skydiveLive.toolEvents}
            annotations={skydiveLive.annotations}
            onConnect={(v) => void skydiveLive.connect(v)}
            onDisconnect={skydiveLive.disconnect}
            onToggleMic={skydiveLive.toggleMic}
            onToggleScreenShare={skydiveLive.toggleScreenShare}
            onChangeVoice={skydiveLive.changeVoice}
            onInterrupt={skydiveLive.interrupt}
            onSendText={skydiveLive.sendTextPrompt}
            onClose={() => setLiveMode(false)}
          />
        )}

        {activeTab === 'console' && !liveMode && (
          <ConsoleView
            status={status}
            messages={messages}
            actionLog={actionLog}
            vfs={vfs}
            trash={trash}
            micLang={micLang}
            autoTts={autoTts}
            confirmDangerous={confirmDangerous}
            isListening={isListening}
            isBusy={isBusy}
            onSend={handleSend}
            onToggleMic={handleToggleMic}
            onChangeMicLang={(lang) => {
              setMicLang(lang);
              appendLog(`Язык микрофона: ${lang}`, 'info');
            }}
            onToggleAutoTts={() => setAutoTts((v) => !v)}
            onToggleConfirmDangerous={() => {
              setConfirmDangerous((prev) => {
                const next = !prev;
                appendLog(`CONFIRM_DANGEROUS = ${next ? 'True' : 'False'}`, 'info');
                return next;
              });
            }}
            onClearChat={() => {
              setMessages([]);
              setActionLog([]);
            }}
            onResetSandbox={() => {
              setVfs(INITIAL_VFS);
              setTrash([]);
              appendLog('Песочница ФС сброшена', 'info');
            }}
            onOpenLive={() => {
              setLiveMode(true);
              void skydiveLive.connect();
            }}
          />
        )}

        {activeTab === 'files' && (
          <FilesView files={files} loading={filesLoading} error={filesError} />
        )}

        {activeTab === 'tools' && <ToolsView />}

        {activeTab === 'setup' && <SetupView />}
      </main>

      {pendingConfirm && (
        <ConfirmDialog
          pending={pendingConfirm}
          onApprove={() => handleConfirmDecision(true)}
          onCancel={() => handleConfirmDecision(false)}
        />
      )}
    </div>
  );
}
