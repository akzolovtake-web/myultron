import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  FileText,
  Folder,
  Mic,
  PanelRight,
  Radio,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActionLogEntry,
  AssistantStatus,
  ChatMessage,
  MicLang,
  VirtualFileEntry,
} from '../types';
import { PandaAvatar } from './PandaAvatar';

interface ConsoleViewProps {
  status: AssistantStatus;
  messages: ChatMessage[];
  actionLog: ActionLogEntry[];
  vfs: VirtualFileEntry[];
  trash: string[];
  micLang: MicLang;
  autoTts: boolean;
  confirmDangerous: boolean;
  isListening: boolean;
  isBusy: boolean;
  onSend: (text: string) => void;
  onToggleMic: () => void;
  onChangeMicLang: (lang: MicLang) => void;
  onToggleAutoTts: () => void;
  onToggleConfirmDangerous: () => void;
  onClearChat: () => void;
  onResetSandbox: () => void;
  onOpenLive: () => void;
}

const QUICK_COMMANDS: Array<{ label: string; prompt: string }> = [
  { label: 'Открой ватсап', prompt: 'открой ватсап' },
  { label: 'Музыка Lana Del Rey', prompt: 'поставь музыку Лана Дел Рей' },
  { label: 'Файлы Desktop', prompt: 'покажи файлы в папке C:\\Users\\user\\Desktop' },
  { label: 'Прочитай notes.txt', prompt: 'прочитай файл C:\\Users\\user\\Desktop\\notes.txt' },
  { label: 'PowerShell Get-Date', prompt: 'выполни в PowerShell Get-Date' },
  { label: 'Удалить temp.log', prompt: 'удали файл C:\\Users\\user\\Desktop\\temp.log' },
  { label: 'Блок System32', prompt: 'удали файл C:\\Windows\\System32\\cmd.exe' },
];

export function ConsoleView({
  status,
  messages,
  actionLog,
  vfs,
  trash,
  micLang,
  autoTts,
  confirmDangerous,
  isListening,
  isBusy,
  onSend,
  onToggleMic,
  onChangeMicLang,
  onToggleAutoTts,
  onToggleConfirmDangerous,
  onClearChat,
  onResetSandbox,
  onOpenLive,
}: ConsoleViewProps) {
  const [input, setInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<'log' | 'vfs'>('log');
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isBusy]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isBusy) return;
    setInput('');
    onSend(trimmed);
  };

  const statusColor =
    status === 'READY'
      ? 'text-[#E7DFD6]'
      : status === 'СЛУШАЮ...'
        ? 'text-[#FCD34D]'
        : 'text-[#FCA5A5]';

  const inspectedEntry = vfs.find((entry) => entry.path === selectedFile && !entry.isDir);
  const logBadgeCount = actionLog.length + trash.length;

  return (
    <div className="relative flex min-h-[calc(100vh-56px)] flex-1 bg-transparent lg:min-h-screen">
      {/* Main Centered Command Deck floating over Mount Fuji wallpaper */}
      <section
        aria-label="Консоль диалога Панда"
        className="flex min-w-0 flex-1 flex-col"
      >
        {/* Translucent sumi-e top strip */}
        <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-[#0B0809]/45 px-4 backdrop-blur-md sm:px-7">
          <div className="flex items-center gap-3">
            <PandaAvatar status={status} size="sm" />
            <span className="text-xs font-semibold text-[#F6F2ED]">Панда</span>
            <span className="text-white/25" aria-hidden="true">
              ·
            </span>
            <span
              data-testid="assistant-status"
              className={`font-mono text-xs font-medium tracking-wider tabular-nums ${statusColor}`}
            >
              {status}
            </span>
            <span className="hidden text-white/25 sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden whitespace-nowrap text-xs text-[#D6CEC5] sm:inline">
              gemini-3.5-flash-lite
            </span>
          </div>

          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearChat}
                className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#E7DFD6] transition-colors hover:bg-white/10 hover:text-white"
              >
                Новый диалог
              </button>
            )}

            <button
              type="button"
              onClick={onOpenLive}
              data-testid="open-skydive-live"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]"
            >
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Skydive Live</span>
            </button>

            <button
              type="button"
              onClick={() => setInspectorOpen((open) => !open)}
              aria-expanded={inspectorOpen}
              aria-label="Открыть журнал и песочницу ФС"
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition-colors ${
                inspectorOpen
                  ? 'border-[#DC2626]/60 bg-[#1B0F11]/85 text-white'
                  : 'border-white/15 bg-[#0C090A]/60 text-[#F0EAE3] hover:border-white/30 hover:bg-[#140F11]/80'
              }`}
            >
              <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Журнал</span>
              <span className="font-mono text-[11px] text-[#C8BFB6] tabular-nums">
                {logBadgeCount}
              </span>
            </button>
          </div>
        </div>

        {/* Spacious conversation viewport */}
        <div
          className="flex flex-1 flex-col overflow-y-auto px-4 pb-6 pt-6 sm:px-8"
          data-testid="chat-messages"
        >
          {messages.length === 0 ? (
            <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center py-6 text-center">
              <div className="mb-5 drop-shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
                <PandaAvatar status={status} size="lg" />
              </div>
              <h1 className="text-balance text-3xl font-semibold tracking-tight text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.85)] sm:text-4xl">
                Привет, я Панда
              </h1>
              <p className="mt-3 max-w-md rounded-xl bg-[#0B0809]/45 px-4 py-2 text-sm leading-relaxed text-[#F3ECE4] backdrop-blur-sm">
                Понимаю русский, английский и транслит. Открываю программы мгновенно,
                файлы и команды выполняю через Function Calling.
              </p>

              {/* Frosted quick commands */}
              <div className="mt-7 flex w-full flex-wrap items-center justify-center gap-2">
                {QUICK_COMMANDS.map((cmd) => (
                  <button
                    key={cmd.prompt}
                    type="button"
                    onClick={() => onSend(cmd.prompt)}
                    disabled={isBusy}
                    className="whitespace-nowrap rounded-lg border border-white/15 bg-[#0C090A]/70 px-3.5 py-2 text-xs font-medium text-[#F6F2ED] backdrop-blur-md transition-colors hover:border-[#DC2626]/70 hover:bg-[#1A0E10]/85 hover:text-white disabled:opacity-50"
                  >
                    {cmd.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-5 pb-4">
              {messages.map((msg) => (
                <article
                  key={msg.id}
                  className={
                    msg.sender === 'Вы'
                      ? 'ml-auto max-w-[82%] rounded-2xl border border-white/12 bg-[#161213]/82 px-4 py-3 text-[#F6F2ED] backdrop-blur-md'
                      : 'mr-auto flex max-w-[92%] items-start gap-3 rounded-2xl border border-white/10 bg-[#0B0809]/76 px-4 py-3.5 backdrop-blur-md'
                  }
                >
                  {msg.sender === 'Панда' && (
                    <div className="mt-0.5 shrink-0">
                      <PandaAvatar status="READY" size="sm" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span
                        className={
                          msg.sender === 'Вы'
                            ? 'whitespace-nowrap font-semibold text-[#D6CEC5]'
                            : 'whitespace-nowrap font-semibold text-[#FCA5A5]'
                        }
                      >
                        {msg.sender}
                      </span>
                      <span className="text-white/25" aria-hidden="true">
                        ·
                      </span>
                      <span className="whitespace-nowrap font-mono text-[#B7AEA5] tabular-nums">
                        {msg.timestamp}
                      </span>
                      {msg.source && (
                        <>
                          <span className="text-white/25" aria-hidden="true">
                            ·
                          </span>
                          <span className="whitespace-nowrap font-mono text-[#B7AEA5]">
                            {msg.source === 'fast-path'
                              ? 'fast-path'
                              : msg.source === 'gemini'
                                ? 'gemini-3.5-flash-lite'
                                : msg.source === 'safety'
                                  ? 'защита Windows'
                                  : 'ошибка'}
                          </span>
                        </>
                      )}
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#F6F2ED]">
                      {msg.text}
                    </p>
                    {msg.toolTrace && msg.toolTrace.length > 0 && (
                      <div className="pt-1 font-mono text-xs text-[#C8BFB6]">
                        {msg.toolTrace.map((line, i) => (
                          <div key={i} className="truncate">
                            → {line}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              ))}

              {isBusy && (
                <div className="mr-auto flex w-fit items-center gap-3 rounded-2xl border border-[#DC2626]/30 bg-[#140B0C]/80 px-4 py-2.5 text-xs text-[#F3ECE4] backdrop-blur-md">
                  <PandaAvatar status="ВЫПОЛНЯЮ..." size="sm" />
                  <span className="font-mono text-[#FCA5A5]">ВЫПОЛНЯЮ...</span>
                  <span>Панда работает</span>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>
          )}
        </div>

        {/* Frosted Floating Command Dock */}
        <div className="shrink-0 px-4 pb-5 pt-2 sm:px-8">
          <div className="mx-auto w-full max-w-3xl">
            {messages.length > 0 && (
              <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
                {QUICK_COMMANDS.map((cmd) => (
                  <button
                    key={cmd.prompt}
                    type="button"
                    onClick={() => onSend(cmd.prompt)}
                    disabled={isBusy}
                    className="shrink-0 whitespace-nowrap rounded-md border border-white/10 bg-[#0B0809]/65 px-2.5 py-1 text-xs text-[#E7DFD6] backdrop-blur-sm transition-colors hover:border-[#DC2626]/60 hover:bg-[#1B0F11]/85 hover:text-white disabled:opacity-50"
                  >
                    {cmd.label}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border border-white/15 bg-[#0C090A]/80 p-2.5 shadow-2xl backdrop-blur-xl transition-colors focus-within:border-[#DC2626]/70"
            >
              <label htmlFor="ultron-input" className="sr-only">
                Команда для Панды
              </label>
              <input
                id="ultron-input"
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Скажи Панде: открой ватсап, поставь Лана Дел Рей, удали temp.log..."
                disabled={isBusy}
                autoComplete="off"
                className="w-full bg-transparent px-2.5 py-2 text-sm text-white placeholder-[#B7AEA5]/80 focus:outline-none disabled:opacity-60"
              />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    className="flex items-center rounded-lg border border-white/12 bg-black/40 p-0.5"
                    role="group"
                    aria-label="Язык микрофона"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeMicLang('RU')}
                      aria-pressed={micLang === 'RU'}
                      className={`whitespace-nowrap rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                        micLang === 'RU'
                          ? 'bg-[#DC2626] text-white'
                          : 'text-[#C8BFB6] hover:text-white'
                      }`}
                    >
                      RU
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeMicLang('EN')}
                      aria-pressed={micLang === 'EN'}
                      className={`whitespace-nowrap rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                        micLang === 'EN'
                          ? 'bg-[#DC2626] text-white'
                          : 'text-[#C8BFB6] hover:text-white'
                      }`}
                    >
                      EN
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleAutoTts}
                    aria-pressed={autoTts}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      autoTts
                        ? 'text-[#F6F2ED] hover:bg-white/10'
                        : 'text-[#9F958C] hover:bg-white/5 hover:text-[#E7DFD6]'
                    }`}
                  >
                    {autoTts ? (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Озвучка</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleConfirmDangerous}
                    aria-pressed={confirmDangerous}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                      confirmDangerous
                        ? 'text-[#F6F2ED] hover:bg-white/10'
                        : 'text-[#FCD34D] hover:bg-white/10'
                    }`}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="font-mono text-[11px]">
                      CONFIRM: {confirmDangerous ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleMic}
                    disabled={isBusy}
                    aria-label={`Микрофон (${micLang})`}
                    aria-pressed={isListening}
                    className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-colors ${
                      isListening
                        ? 'bg-[#F59E0B] text-[#090A0D]'
                        : 'border border-white/15 bg-white/8 text-[#F6F2ED] hover:bg-white/15'
                    } disabled:opacity-50`}
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isListening ? 'Слушаю...' : 'Микрофон'}</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isBusy || !input.trim()}
                    aria-label="Отправить"
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Отправить</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Collapsible Inspector Drawer (Action Log + Virtual Windows FS) */}
      {inspectorOpen && (
        <aside
          aria-label="Инспектор действий и файлов"
          className="fixed inset-y-0 right-0 z-40 flex w-[320px] max-w-[92vw] flex-col border-l border-white/12 bg-[#0B0809]/92 shadow-2xl backdrop-blur-xl xl:static xl:z-auto xl:w-[340px] xl:shadow-none"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-4">
            <div className="flex items-center gap-1 rounded-lg bg-white/6 p-0.5">
              <button
                type="button"
                onClick={() => setInspectorTab('log')}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  inspectorTab === 'log'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#C8BFB6] hover:text-white'
                }`}
              >
                Журнал · {actionLog.length}
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('vfs')}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  inspectorTab === 'vfs'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-[#C8BFB6] hover:text-white'
                }`}
              >
                Песочница ФС
              </button>
            </div>

            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              aria-label="Закрыть панель журнала"
              className="rounded-md p-1.5 text-[#C8BFB6] transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {inspectorTab === 'log' ? (
            <div
              data-testid="action-log"
              className="flex-1 overflow-y-auto px-4 py-4 font-mono text-xs leading-relaxed"
            >
              {actionLog.length === 0 ? (
                <p className="text-[#B7AEA5]">
                  Вызовы инструментов, блокировки системных путей и подтверждения появятся здесь.
                </p>
              ) : (
                <ul className="space-y-3">
                  {actionLog.map((entry) => (
                    <li
                      key={entry.id}
                      className="break-words border-b border-white/8 pb-2.5 last:border-b-0"
                    >
                      <div className="text-[11px] text-[#9F958C] tabular-nums">{entry.timestamp}</div>
                      <div
                        className={
                          entry.kind === 'blocked' || entry.kind === 'error'
                            ? 'mt-0.5 text-[#FCA5A5]'
                            : entry.kind === 'confirm'
                              ? 'mt-0.5 text-[#FCD34D]'
                              : entry.kind === 'tool'
                                ? 'mt-0.5 text-[#F6F2ED]'
                                : 'mt-0.5 text-[#D6CEC5]'
                        }
                      >
                        {entry.message}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
                <span className="text-xs text-[#C8BFB6]">Виртуальный диск C:</span>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFile(null);
                    onResetSandbox();
                  }}
                  aria-label="Сбросить песочницу файлов"
                  className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-[#C8BFB6] transition-colors hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Сброс</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-3">
                <ul className="space-y-0.5 font-mono text-xs" data-testid="vfs-list">
                  {vfs.map((entry) => {
                    const isProtected = entry.path.toLowerCase().startsWith('c:\\windows');
                    const isSelected = selectedFile === entry.path;
                    return (
                      <li key={entry.path}>
                        <button
                          type="button"
                          disabled={entry.isDir}
                          onClick={() => setSelectedFile(isSelected ? null : entry.path)}
                          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : entry.isDir
                                ? 'cursor-default text-[#B7AEA5]'
                                : 'text-[#F0EAE3] hover:bg-white/8'
                          }`}
                        >
                          {entry.isDir ? (
                            <Folder className="h-3.5 w-3.5 shrink-0 text-[#9F958C]" aria-hidden="true" />
                          ) : (
                            <FileText
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isProtected ? 'text-[#FCA5A5]' : 'text-[#9F958C]'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{entry.path.replace('C:\\Users\\user\\', '~\\')}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {inspectedEntry && (
                  <div className="mt-4 border-t border-white/10 pt-3">
                    <div className="mb-1.5 truncate font-mono text-[11px] text-[#C8BFB6]">
                      {inspectedEntry.path}
                    </div>
                    <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-black/50 p-2.5 font-mono text-[11px] text-[#F6F2ED]">
                      {inspectedEntry.content || '(пусто)'}
                    </pre>
                  </div>
                )}

                {trash.length > 0 && (
                  <div className="mt-4 border-t border-white/10 pt-3" data-testid="recycle-bin">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#D6CEC5]">
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Корзина (send2trash) · {trash.length}</span>
                    </div>
                    <ul className="space-y-1 font-mono text-[11px] text-[#9F958C]">
                      {trash.map((item, i) => (
                        <li key={`${item}-${i}`} className="truncate line-through">
                          {item.replace('C:\\Users\\user\\', '~\\')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
