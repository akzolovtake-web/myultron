import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LIVE_OUTPUT_SAMPLE_RATE,
  buildLiveWsUrl,
  clampAnnotationPercent,
  computeRmsLevel,
  downsampleTo16k,
  float32ToPcm16Base64,
  pcm16Base64ToFloat32,
} from '../utils/liveAudio';

export type LiveConnectionState = 'idle' | 'connecting' | 'connected' | 'error';
export type LiveVoiceName = 'Puck' | 'Kore' | 'Zephyr' | 'Charon';

export interface ScreenAnnotation {
  id: string;
  x: number; // 0-100 %
  y: number; // 0-100 %
  label: string;
  createdAt: number;
}

export interface LiveTranscriptItem {
  id: string;
  sender: 'Вы' | 'Панда';
  text: string;
  isPartial?: boolean;
}

export interface LiveToolEvent {
  id: string;
  name: string;
  summary: string;
}

interface UseSkydiveLiveOptions {
  onExecuteTool: (name: string, args: Record<string, string>) => Promise<string>;
}

const FRAME_INTERVAL_MS = 1000; // Live API max 1 FPS
const MAX_FRAME_WIDTH = 1024;

export function useSkydiveLive({ onExecuteTool }: UseSkydiveLiveOptions) {
  const [connectionState, setConnectionState] = useState<LiveConnectionState>('idle');
  const [voice, setVoice] = useState<LiveVoiceName>('Puck');
  const [micEnabled, setMicEnabled] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<LiveTranscriptItem[]>([]);
  const [toolEvents, setToolEvents] = useState<LiveToolEvent[]>([]);
  const [annotations, setAnnotations] = useState<ScreenAnnotation[]>([]);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const nextStartTimeRef = useRef(0);
  const micEnabledRef = useRef(true);
  const onExecuteToolRef = useRef(onExecuteTool);
  const frameIntervalRef = useRef<number | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastLevelUpdateRef = useRef(0);
  const speakingTimerRef = useRef<number | null>(null);
  const lastEscTimeRef = useRef(0);

  useEffect(() => {
    micEnabledRef.current = micEnabled;
  }, [micEnabled]);

  useEffect(() => {
    onExecuteToolRef.current = onExecuteTool;
  }, [onExecuteTool]);

  // Auto-fade screen annotations after 7 seconds
  useEffect(() => {
    if (annotations.length === 0) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - 7000;
      setAnnotations((prev) => prev.filter((item) => item.createdAt > cutoff));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [annotations.length]);

  const stopPlaybackQueue = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setIsSpeaking(false);
    if (speakingTimerRef.current) {
      window.clearTimeout(speakingTimerRef.current);
      speakingTimerRef.current = null;
    }
  }, []);

  const stopScreenShare = useCallback(() => {
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
      screenVideoRef.current = null;
    }
    setScreenStream(null);
    setScreenSharing(false);
    setAnnotations([]);
  }, []);

  const disconnect = useCallback(() => {
    stopScreenShare();
    stopPlaybackQueue();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore
      }
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // Ignore
      }
      wsRef.current = null;
    }

    setMicLevel(0);
    setIsSpeaking(false);
    setConnectionState('idle');
  }, [stopPlaybackQueue, stopScreenShare]);

  useEffect(() => disconnect, [disconnect]);

  const appendTranscript = useCallback((sender: 'Вы' | 'Панда', delta: string) => {
    const clean = delta;
    if (!clean) return;
    setTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.sender === sender && last.isPartial) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text}${clean}` },
        ];
      }
      return [
        ...prev.slice(-24),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender,
          text: clean.trimStart(),
          isPartial: true,
        },
      ];
    });
  }, []);

  const finalizeTranscripts = useCallback(() => {
    setTranscripts((prev) => prev.map((t) => (t.isPartial ? { ...t, isPartial: false } : t)));
  }, []);

  const playAudioChunk = useCallback((base64Pcm24: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const samples = pcm16Base64ToFloat32(base64Pcm24);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, LIVE_OUTPUT_SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.push(source);
    setIsSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((item) => item !== source);
      if (activeSourcesRef.current.length === 0) {
        if (speakingTimerRef.current) window.clearTimeout(speakingTimerRef.current);
        speakingTimerRef.current = window.setTimeout(() => {
          setIsSpeaking(false);
        }, 180);
      }
    };
  }, []);

  const sendTextPrompt = useCallback((text: string) => {
    const trimmed = text.trim();
    const ws = wsRef.current;
    if (!trimmed || !ws || ws.readyState !== WebSocket.OPEN) return;
    finalizeTranscripts();
    setTranscripts((prev) => [
      ...prev.slice(-24),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'Вы',
        text: trimmed,
        isPartial: false,
      },
    ]);
    ws.send(JSON.stringify({ type: 'text', text: trimmed }));
  }, [finalizeTranscripts]);

  const startScreenShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setErrorMessage('Браузер не поддерживает захват экрана (getDisplayMedia).');
      return;
    }
    setErrorMessage(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 2, max: 5 } },
        audio: false,
      });

      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play();

      const canvas = document.createElement('canvas');
      screenStreamRef.current = stream;
      screenVideoRef.current = video;
      canvasRef.current = canvas;
      setScreenStream(stream);
      setScreenSharing(true);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener('ended', () => {
          stopScreenShare();
        });
      }

      const pushFrame = () => {
        const ws = wsRef.current;
        const vid = screenVideoRef.current;
        const cnv = canvasRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN || !vid || !cnv || vid.videoWidth === 0) {
          return;
        }
        const scale = Math.min(1, MAX_FRAME_WIDTH / vid.videoWidth);
        const w = Math.max(1, Math.round(vid.videoWidth * scale));
        const h = Math.max(1, Math.round(vid.videoHeight * scale));
        cnv.width = w;
        cnv.height = h;
        const ctx = cnv.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(vid, 0, 0, w, h);
        const dataUrl = cnv.toDataURL('image/jpeg', 0.65);
        const base64 = dataUrl.split(',')[1];
        if (base64) {
          ws.send(JSON.stringify({ type: 'video', data: base64 }));
        }
      };

      pushFrame();
      frameIntervalRef.current = window.setInterval(pushFrame, FRAME_INTERVAL_MS);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        return; // User canceled picker
      }
      setErrorMessage(
        err instanceof Error ? `Не удалось показать экран: ${err.message}` : 'Ошибка захвата экрана.',
      );
    }
  }, [stopScreenShare]);

  const toggleScreenShare = useCallback(() => {
    if (screenSharing) {
      stopScreenShare();
    } else {
      void startScreenShare();
    }
  }, [screenSharing, startScreenShare, stopScreenShare]);

  const connect = useCallback(
    async (selectedVoice: LiveVoiceName = voice) => {
      disconnect();
      setErrorMessage(null);
      setTranscripts([]);
      setToolEvents([]);
      setConnectionState('connecting');

      try {
        // Initialize audio output immediately inside user gesture
        const outputCtx = new AudioContext({ sampleRate: LIVE_OUTPUT_SAMPLE_RATE });
        outputCtxRef.current = outputCtx;
        nextStartTimeRef.current = outputCtx.currentTime;
        if (outputCtx.state === 'suspended') {
          await outputCtx.resume().catch(() => {});
        }

        const wsUrl = buildLiveWsUrl(window.location, selectedVoice);
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onmessage = (event) => {
          let msg: Record<string, unknown>;
          try {
            msg = JSON.parse(String(event.data)) as Record<string, unknown>;
          } catch {
            return;
          }

          if (msg.type === 'ready') {
            setConnectionState('connected');
            setErrorMessage(null);
          } else if (msg.type === 'audio' && typeof msg.data === 'string') {
            playAudioChunk(msg.data);
          } else if (msg.type === 'interrupted') {
            stopPlaybackQueue();
            finalizeTranscripts();
          } else if (msg.type === 'turn_complete') {
            finalizeTranscripts();
          } else if (msg.type === 'input_transcript' && typeof msg.text === 'string') {
            appendTranscript('Вы', msg.text);
          } else if (msg.type === 'output_transcript' && typeof msg.text === 'string') {
            appendTranscript('Панда', msg.text);
          } else if (msg.type === 'tool_call' && Array.isArray(msg.calls)) {
            void (async () => {
              const responses: Array<{ id: string; name: string; result: string }> = [];
              for (const rawCall of msg.calls as Array<{
                id: string;
                name: string;
                args: Record<string, string>;
              }>) {
                if (rawCall.name === 'annotate_screen') {
                  const coords = clampAnnotationPercent(
                    Number(rawCall.args?.x ?? 500),
                    Number(rawCall.args?.y ?? 500),
                  );
                  const label = String(rawCall.args?.label ?? 'Сюда').slice(0, 48);
                  setAnnotations((prev) => [
                    ...prev.slice(-4),
                    {
                      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      x: coords.x,
                      y: coords.y,
                      label,
                      createdAt: Date.now(),
                    },
                  ]);
                  const result = `Подсветка «${label}» отображена на экране.`;
                  setToolEvents((prev) => [
                    {
                      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      name: 'annotate_screen',
                      summary: label,
                    },
                    ...prev.slice(0, 11),
                  ]);
                  responses.push({ id: rawCall.id, name: rawCall.name, result });
                } else {
                  const result = await onExecuteToolRef.current(rawCall.name, rawCall.args ?? {});
                  setToolEvents((prev) => [
                    {
                      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      name: rawCall.name,
                      summary: result.slice(0, 120),
                    },
                    ...prev.slice(0, 11),
                  ]);
                  responses.push({ id: rawCall.id, name: rawCall.name, result });
                }
              }
              if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ type: 'tool_response', responses }));
              }
            })();
          } else if (msg.type === 'error' && typeof msg.message === 'string') {
            setErrorMessage(msg.message);
            setConnectionState('error');
          } else if (msg.type === 'closed') {
            if (wsRef.current === ws) {
              setConnectionState((prev) => (prev === 'error' ? 'error' : 'idle'));
            }
          }
        };

        ws.onerror = () => {
          setErrorMessage('Потеряно WebSocket-соединение с сервером /live.');
          setConnectionState('error');
        };

        ws.onclose = () => {
          if (wsRef.current === ws) {
            stopScreenShare();
            stopPlaybackQueue();
            setConnectionState((prev) => (prev === 'error' ? 'error' : 'idle'));
          }
        };

        // Start microphone capture if permitted (graceful fallback to text+screen if denied)
        if (navigator.mediaDevices?.getUserMedia) {
          try {
            const micStream = await navigator.mediaDevices.getUserMedia({
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            });
            micStreamRef.current = micStream;

            const inputCtx = new AudioContext();
            inputCtxRef.current = inputCtx;
            const source = inputCtx.createMediaStreamSource(micStream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (audioEvent) => {
              const channel = audioEvent.inputBuffer.getChannelData(0);
              const now = performance.now();
              if (now - lastLevelUpdateRef.current > 80) {
                lastLevelUpdateRef.current = now;
                setMicLevel(micEnabledRef.current ? computeRmsLevel(channel) : 0);
              }
              if (!micEnabledRef.current || ws.readyState !== WebSocket.OPEN) return;
              const downsampled = downsampleTo16k(channel, inputCtx.sampleRate);
              const base64 = float32ToPcm16Base64(downsampled);
              ws.send(JSON.stringify({ type: 'audio', data: base64 }));
            };

            source.connect(processor);
            processor.connect(inputCtx.destination);
            setMicEnabled(true);
          } catch {
            setMicEnabled(false);
            setErrorMessage(
              'Нет доступа к микрофону — можно продолжать в режиме текста и трансляции экрана.',
            );
          }
        } else {
          setMicEnabled(false);
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? `Ошибка запуска Live-режима: ${err.message}`
            : 'Не удалось запустить Live-режим.',
        );
        setConnectionState('error');
      }
    },
    [
      appendTranscript,
      disconnect,
      finalizeTranscripts,
      playAudioChunk,
      stopPlaybackQueue,
      stopScreenShare,
      voice,
    ],
  );

  const toggleMic = useCallback(() => {
    setMicEnabled((prev) => !prev);
  }, []);

  const changeVoice = useCallback(
    (nextVoice: LiveVoiceName) => {
      setVoice(nextVoice);
      if (connectionState === 'connected') {
        void connect(nextVoice);
      }
    },
    [connect, connectionState],
  );

  const interrupt = useCallback(() => {
    stopPlaybackQueue();
    finalizeTranscripts();
  }, [finalizeTranscripts, stopPlaybackQueue]);

  // Double-tap Escape to interrupt/stop like Skydive
  useEffect(() => {
    if (connectionState !== 'connected' && connectionState !== 'connecting') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const now = Date.now();
      if (now - lastEscTimeRef.current < 450) {
        disconnect();
      } else {
        interrupt();
      }
      lastEscTimeRef.current = now;
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [connectionState, disconnect, interrupt]);

  return {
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
    connect,
    disconnect,
    toggleMic,
    toggleScreenShare,
    changeVoice,
    interrupt,
    sendTextPrompt,
  };
}
