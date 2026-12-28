import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

interface CodeBlockProps {
  id: string;
  code: string;
  copiedId: string | null;
  onCopy: (id: string, text: string) => void;
}

function CommandBlock({ id, code, copiedId, onCopy }: CodeBlockProps) {
  return (
    <div className="flex flex-col items-stretch justify-between gap-2.5 rounded-xl border border-[#1E222B] bg-[#0C0E13] p-4 sm:flex-row sm:items-start sm:gap-3">
      <pre className="w-full flex-1 overflow-x-auto font-mono text-xs leading-6 text-[#E4E4E7]">
        {code}
      </pre>
      <button
        type="button"
        onClick={() => onCopy(id, code)}
        aria-label="Скопировать команду"
        className="inline-flex shrink-0 items-center justify-center gap-1.5 self-end whitespace-nowrap rounded-lg border border-[#262B37] bg-[#151820] px-2.5 py-1.5 text-xs text-[#E4E4E7] transition-colors hover:bg-[#1E222D] sm:self-start"
      >
        {copiedId === id ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
            <span>Готово</span>
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Копировать</span>
          </>
        )}
      </button>
    </div>
  );
}

export function SetupView() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-1 flex-col bg-[#0A0809]/76 backdrop-blur-md lg:min-h-screen">
      <div className="mx-auto w-full max-w-4xl space-y-10 px-5 py-10 sm:px-8">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h1 className="text-balance text-3xl font-semibold tracking-tight text-[#F6F2ED]">
              Установка на Windows
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#D6CEC5]">
              <span className="font-mono text-white">C:\Users\user\MyUltron</span> · Python 3.13 ·
              только <span className="font-mono text-white">google-genai</span> и офлайн{' '}
              <span className="font-mono text-white">pyttsx3</span>. Обои <span className="font-mono text-white">wallpaper.jpg</span> уже в архиве.
            </p>
          </div>

          <a
            href="/api/download-zip"
            download="MyUltron.zip"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#DC2626] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Скачать MyUltron.zip</span>
          </a>
        </header>

      <ol className="divide-y divide-[#1A1E27] border-y border-[#1E222B]">
        <li className="space-y-3 py-7">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              01. Папка проекта и виртуальное окружение .venv
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              Распакуйте MyUltron.zip и активируйте окружение в PowerShell.
            </p>
          </div>
          <CommandBlock
            id="venv"
            copiedId={copiedId}
            onCopy={handleCopy}
            code={`mkdir C:\\Users\\user\\MyUltron -Force
cd C:\\Users\\user\\MyUltron
py -3.13 -m venv .venv
.\\.venv\\Scripts\\Activate.ps1`}
          />
        </li>

        <li className="space-y-3 py-7">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              02. Установка библиотек в .venv
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              Без устаревшего <span className="font-mono text-[#D4D4D8]">google-generativeai</span> и без{' '}
              <span className="font-mono text-[#D4D4D8]">edge-tts</span>.
            </p>
          </div>
          <CommandBlock
            id="pip"
            copiedId={copiedId}
            onCopy={handleCopy}
            code={`pip install -U pip
pip install google-genai SpeechRecognition pyttsx3 send2trash pyaudio`}
          />
          <p className="text-xs leading-relaxed text-[#71717A]">
            Если <span className="font-mono text-[#A1A1AA]">pyaudio</span> не соберётся на Python 3.13,
            установите готовый wheel <span className="font-mono text-[#A1A1AA]">cp313-win_amd64</span>.
          </p>
        </li>

        <li className="space-y-3 py-7">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              03. Переменная окружения GEMINI_API_KEY
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              После <span className="font-mono text-[#D4D4D8]">setx</span> перезапустите PowerShell.
            </p>
          </div>
          <CommandBlock
            id="key-persist"
            copiedId={copiedId}
            onCopy={handleCopy}
            code={`setx GEMINI_API_KEY "ВАШ_КЛЮЧ_ИЗ_GOOGLE_AI_STUDIO"`}
          />
          <CommandBlock
            id="key-session"
            copiedId={copiedId}
            onCopy={handleCopy}
            code={`# Только для текущей сессии PowerShell:
$env:GEMINI_API_KEY = "ВАШ_КЛЮЧ_ИЗ_GOOGLE_AI_STUDIO"`}
          />
        </li>

        <li className="space-y-3 py-7">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              04. Опционально: локальный фолбэк Ollama
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              Автоматический резерв при недоступности Gemini API.
            </p>
          </div>
          <CommandBlock
            id="ollama"
            copiedId={copiedId}
            onCopy={handleCopy}
            code={`ollama pull qwen3.5:2b`}
          />
        </li>

        <li className="space-y-3 py-7">
          <div>
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              05. Первый запуск
            </h2>
            <p className="mt-1 text-xs text-[#8E95A5]">
              Переключатель <span className="font-mono text-[#D4D4D8]">CONFIRM_DANGEROUS = True</span> находится в начале <span className="font-mono text-[#D4D4D8]">ultron.py</span>.
            </p>
          </div>
          <CommandBlock
            id="run"
            copiedId={copiedId}
            onCopy={handleCopy}
            code={`python ultron.py
# или двойным кликом по start.bat`}
          />
        </li>
      </ol>
      </div>
    </div>
  );
}
