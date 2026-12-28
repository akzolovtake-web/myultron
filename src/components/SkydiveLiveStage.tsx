import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Hand,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  Radio,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { PandaAvatar } from './PandaAvatar';
import type {
  LiveConnectionState,
  LiveToolEvent,
  LiveTranscriptItem,
  LiveVoiceName,
  ScreenAnnotation,
} from '../hooks/useSkydiveLive';

interface SkydiveLiveStageProps {
  connectionState: LiveConnectionState;
  voice: LiveVoiceName;
  micEnabled: boolean;
  screenSharing: boolean;
  screenStream: MediaStream | null;
  isSpeaking: boolean;
  micLevel: number;
  errorMessage: string | null;
  transcripts: LiveTranscriptItem[];
  toolEvents: LiveToolEvent[];
  annotations: ScreenAnnotation[];
  onConnect: (voice?: LiveVoiceName) => void;
  onDisconnect: () => void;
  onToggleMic: () => void;
  onToggleScreenShare: () => void;
  onChangeVoice: (voice: LiveVoiceName) => void;
  onInterrupt: () => void;
  onSendText: (text: string) => void;
  onClose: () => void;
}

const VOICE_OPTIONS: Array<{ id: LiveVoiceName; label: string }> = [
  { id: 'Puck', label: 'Puck · живой' },
  { id: 'Kore', label: 'Kore · мягкий' },
  { id: 'Zephyr', label: 'Zephyr · светлый' },
  { id: 'Charon', label: 'Charon · спокойный' },
];

export function SkydiveLiveStage({
  connectionState,
  voice,
  micEnabled,
  screenSharing,
  screenStream,
  isSpeaking,
  micLevel,
  errorMessage,
  transcripts,
  toolEvents,
  annotations,
  onConnect,
  onDisconnect,
  onToggleMic,
  onToggleScreenShare,
  onChangeVoice,
  onInterrupt,
  onSendText,
  onClose,
}: SkydiveLiveStageProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const [textDraft, setTextDraft] = useState('');

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (screenStream) {
      vid.srcObject = screenStream;
      void vid.play().catch(() => {});
    } else {
      vid.srcObject = null;
    }
  }, [screenStream]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts.length, transcripts[transcripts.length - 1]?.text]);

  const avatarStatus =
    isSpeaking
      ? 'ВЫПОЛНЯЮ...'
      : connectionState === 'connected' && micEnabled
        ? 'СЛУШАЮ...'
        : 'READY';

  const statusLabel =
    connectionState === 'connecting'
      ? 'Подключаю Gemini 4 Live...'
      : connectionState === 'error'
        ? 'Ошибка соединения'
        : connectionState === 'idle'
          ? 'Готов к запуску'
          : isSpeaking
            ? 'Панда говорит'
            : micEnabled
              ? 'Слушаю в реальном времени'
              : 'Микрофон выключен';

  const energyScale = isSpeaking ? 1.12 : 1 + micLevel * 0.24;

  const handleSubmitText = (event: React.FormEvent) => {
    event.preventDefault();
    const value = textDraft.trim();
    if (!value || connectionState !== 'connected') return;
    setTextDraft('');
    onSendText(value);
  };

  return (
    <section
      aria-label="Режим Skydive Live"
      className="flex min-h-[calc(100vh-56px)] flex-1 flex-col lg:h-screen lg:overflow-hidden"
      data-testid="skydive-live-stage"
    >
      {/* Top live strip */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0B0809]/60 px-3 backdrop-blur-md sm:gap-3 sm:px-7">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Radio
            className={`h-4 w-4 shrink-0 ${
              connectionState === 'connected'
                ? 'animate-pulse text-[#EF4444]'
                : 'text-[#B7AEA5]'
            }`}
            aria-hidden="true"
          />
          <span className="whitespace-nowrap text-xs font-semibold text-white">
            Skydive Live
          </span>
          <span className="hidden text-white/25 sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden truncate font-mono text-[11px] text-[#E7DFD6] sm:inline">
            {statusLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="live-voice-select" className="sr-only">
            Голос Панды
          </label>
          <select
            id="live-voice-select"
            value={voice}
            onChange={(e) => onChangeVoice(e.target.value as LiveVoiceName)}
            className="max-w-[138px] rounded-lg border border-white/15 bg-[#0C090A]/80 px-2 py-1.5 font-mono text-[11px] text-[#F6F2ED] focus:border-[#DC2626] focus:outline-none sm:max-w-none sm:px-2.5"
          >
            {VOICE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#120E0F] text-white">
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              onDisconnect();
              onClose();
            }}
            className="whitespace-nowrap rounded-lg border border-white/15 bg-[#0C090A]/70 px-3 py-1.5 text-xs font-medium text-[#F0EAE3] transition-colors hover:border-white/30 hover:text-white"
          >
            В чат
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#DC2626]/50 bg-[#1B0B0D]/88 px-4 py-2.5 text-xs text-[#FECACA] backdrop-blur-md sm:mx-8"
        >
          <span>{errorMessage}</span>
          {connectionState === 'error' && (
            <button
              type="button"
              onClick={() => onConnect(voice)}
              className="shrink-0 whitespace-nowrap rounded-md bg-[#DC2626] px-2.5 py-1 font-medium text-white hover:bg-[#B91C1C]"
            >
              Повторить
            </button>
          )}
        </div>
      )}

      {/* Main Live viewport */}
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-8 lg:flex-row">
        {/* Left: Screen Share Stage OR Centered Panda Presence */}
        <div className="relative flex min-h-[280px] flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/12 bg-[#0B0809]/68 backdrop-blur-xl">
          {screenSharing && screenStream ? (
            <div className="relative flex h-full w-full items-center justify-center bg-black/75 p-2">
              <div className="relative max-h-full max-w-full overflow-hidden rounded-xl border border-white/15">
                <video
                  ref={videoRef}
                  muted
                  playsInline
                  className="block max-h-[60vh] w-auto max-w-full object-contain"
                />
                {/* Skydive visual overlay pins drawn by annotate_screen */}
                {annotations.map((ann) => (
                  <div
                    key={ann.id}
                    style={{ left: `${ann.x}%`, top: `${ann.y}%` }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <span className="absolute -inset-4 animate-ping rounded-full border-2 border-[#EF4444]/80" />
                    <span className="relative block h-5 w-5 rounded-full border-2 border-white bg-[#DC2626] shadow-[0_0_16px_rgba(220,38,38,0.9)]" />
                    <span className="mt-2 block whitespace-nowrap rounded-md border border-[#EF4444]/60 bg-[#0B0809]/92 px-2 py-0.5 text-[11px] font-semibold text-white shadow-lg">
                      {ann.label}
                    </span>
                  </div>
                ))}
              </div>
              {/* Compact Panda PiP while screen sharing */}
              <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-white/15 bg-[#0B0809]/85 py-1 pl-1 pr-3 backdrop-blur-md">
                <PandaAvatar status={avatarStatus} size="sm" />
                <span className="font-mono text-[11px] text-[#F6F2ED]">
                  {isSpeaking ? 'Говорю' : 'Смотрю экран · 1 FPS'}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
              <div className="relative mb-6 flex items-center justify-center">
                <div
                  aria-hidden="true"
                  style={{
                    transform: `scale(${energyScale.toFixed(3)})`,
                    opacity: connectionState === 'connected' ? (isSpeaking ? 0.55 : 0.25 + micLevel * 0.45) : 0.16,
                  }}
                  className={`absolute h-36 w-36 rounded-full blur-2xl transition-transform duration-150 ${
                    isSpeaking ? 'bg-[#DC2626]' : 'bg-[#F59E0B]'
                  }`}
                />
                <div
                  aria-hidden="true"
                  style={{ transform: `scale(${(1 + (energyScale - 1) * 0.65).toFixed(3)})` }}
                  className={`absolute h-32 w-32 rounded-full border transition-transform duration-150 ${
                    isSpeaking
                      ? 'border-[#EF4444]/70'
                      : connectionState === 'connected'
                        ? 'border-[#F59E0B]/45'
                        : 'border-white/15'
                  }`}
                />
                <PandaAvatar status={avatarStatus} size="lg" />
              </div>

              <h2 className="text-xl font-semibold text-white">
                {connectionState === 'idle'
                  ? 'Живой поток Панды'
                  : connectionState === 'connecting'
                    ? 'Подключаюсь...'
                    : isSpeaking
                      ? 'Говорю с тобой'
                      : 'Говори или покажи экран'}
              </h2>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#D6CEC5]">
                Потоковый голос Gemini 4 Live без ожидания пауз: можно перебивать на
                полуслове, показывать экран (1 FPS) и просить выделить нужную кнопку.
                Esc — перебить, двойной Esc — завершить.
              </p>

              {connectionState === 'idle' && (
                <button
                  type="button"
                  onClick={() => onConnect(voice)}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C]"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Запустить Skydive Live</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Live Transcript + Tool Actions */}
        <aside className="flex w-full shrink-0 flex-col gap-3 lg:w-[320px]">
          <div className="flex min-h-[200px] flex-1 flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0B0809]/74 backdrop-blur-xl">
            <div className="border-b border-white/10 px-4 py-2.5 text-[11px] font-semibold text-[#D6CEC5]">
              Живые субтитры
            </div>
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3 text-xs leading-relaxed">
              {transcripts.length === 0 ? (
                <p className="text-[#9F958C]">
                  Здесь в реальном времени появятся твоя речь и ответы Панды.
                </p>
              ) : (
                transcripts.map((item) => (
                  <div key={item.id} className="space-y-0.5">
                    <span
                      className={`text-[10px] font-semibold ${
                        item.sender === 'Вы' ? 'text-[#D6CEC5]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {item.sender}
                    </span>
                    <p className="text-[#F6F2ED]">{item.text}</p>
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>

            {connectionState === 'connected' && (
              <form
                onSubmit={handleSubmitText}
                className="flex items-center gap-1.5 border-t border-white/10 p-2"
              >
                <label htmlFor="live-text-input" className="sr-only">
                  Сообщение в живой сессии
                </label>
                <input
                  id="live-text-input"
                  type="text"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  placeholder="Написать в эфир..."
                  className="min-w-0 flex-1 bg-transparent px-2 py-1 text-xs text-white placeholder-[#9F958C] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!textDraft.trim()}
                  aria-label="Отправить в живой поток"
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#DC2626] text-white hover:bg-[#B91C1C] disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>

          <div className="max-h-44 overflow-y-auto rounded-2xl border border-white/12 bg-[#0B0809]/74 p-3.5 backdrop-blur-xl">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[#D6CEC5]">
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Действия в потоке</span>
            </div>
            {toolEvents.length === 0 ? (
              <p className="text-[11px] text-[#9F958C]">
                Инструменты и подсветки экрана будут отображаться здесь.
              </p>
            ) : (
              <ul className="space-y-1.5 font-mono text-[11px] text-[#E7DFD6]">
                {toolEvents.map((ev) => (
                  <li key={ev.id} className="truncate">
                    <span className="text-[#FCA5A5]">{ev.name}</span> · {ev.summary}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Live Control Dock */}
      <div className="sticky bottom-0 z-20 shrink-0 px-3 pb-4 pt-2 sm:static sm:px-8 sm:pb-5 sm:pt-1">
        <div className="mx-auto flex w-fit max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-[#0C090A]/90 px-2.5 py-2 shadow-2xl backdrop-blur-xl sm:gap-2 sm:px-3 sm:py-2.5">
          <button
            type="button"
            onClick={onToggleMic}
            disabled={connectionState !== 'connected'}
            aria-pressed={micEnabled}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[11px] font-medium transition-colors disabled:opacity-40 sm:gap-2 sm:px-3.5 sm:text-xs ${
              micEnabled
                ? 'bg-white/12 text-white hover:bg-white/20'
                : 'bg-[#F59E0B] text-[#0B0809]'
            }`}
          >
            {micEnabled ? (
              <Mic className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <MicOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            )}
            <span>{micEnabled ? 'Микрофон' : 'Без звука'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleScreenShare}
            disabled={connectionState !== 'connected'}
            aria-pressed={screenSharing}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[11px] font-medium transition-colors disabled:opacity-40 sm:gap-2 sm:px-3.5 sm:text-xs ${
              screenSharing
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'bg-white/12 text-white hover:bg-white/20'
            }`}
          >
            {screenSharing ? (
              <MonitorOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Monitor className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            )}
            <span>{screenSharing ? 'Скрыть' : 'Экран'}</span>
          </button>

          <button
            type="button"
            onClick={onInterrupt}
            disabled={!isSpeaking}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 px-2.5 py-2 text-[11px] font-medium text-[#F6F2ED] transition-colors hover:bg-white/10 disabled:opacity-35 sm:gap-2 sm:px-3.5 sm:text-xs"
          >
            <Hand className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>Перебить</span>
          </button>

          {connectionState === 'connected' || connectionState === 'connecting' ? (
            <button
              type="button"
              onClick={onDisconnect}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#DC2626] px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#B91C1C] sm:gap-2 sm:px-4 sm:text-xs"
            >
              <PhoneOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>Стоп</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onConnect(voice)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#DC2626] px-3 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#B91C1C] sm:gap-2 sm:px-4 sm:text-xs"
            >
              <Radio className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              <span>В эфир</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
