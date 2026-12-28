import { PROTECTED_PREFIXES, SYSTEM_PROMPT } from '../utils/ultronLogic';

const TOOL_DOCS = [
  {
    name: 'open_app(name)',
    safety: 'Безопасно',
    description:
      'Запускает WhatsApp (whatsapp:// или web.whatsapp.com), Discord, Telegram, PowerShell, Блокнот, Проводник, браузер, Spotify, VS Code и программы из меню «Пуск».',
    example: '«открой ватсап» / «open Discord»',
  },
  {
    name: 'play_music(query)',
    safety: 'Безопасно',
    description:
      'Ищет и запускает артиста или трек в Spotify (если установлен), YouTube Music или YouTube. Автоматически переводит транслит вроде «Лана Дел Рей» в «Lana Del Rey».',
    example: '«поставь музыку Лана Дел Рей»',
  },
  {
    name: 'run_powershell(command)',
    safety: 'Подтверждение для опасных',
    description:
      'Выполняет PowerShell-команду с UTF-8 выводом (stdout/stderr, таймаут 30 сек). Блокирует разрушение системных папок Windows.',
    example: '«покажи дату через PowerShell»',
  },
  {
    name: 'read_file(path)',
    safety: 'Только чтение',
    description:
      'Читает текстовый файл в UTF-8 с ограничением 20 000 символов для защиты памяти и контекста модели.',
    example: '«прочитай notes.txt на рабочем столе»',
  },
  {
    name: 'edit_file(path, old_text, new_text)',
    safety: 'Блок системных папок',
    description:
      'Аккуратно заменяет первое вхождение old_text на new_text вне системных директорий Windows.',
    example: '«замени TODO на DONE в tasks.txt»',
  },
  {
    name: 'write_file(path, content)',
    safety: 'Блок системных папок',
    description:
      'Создаёт или перезаписывает текстовый файл вне системных папок, автоматически создавая родительские директории.',
    example: '«создай файл test.py с hello world»',
  },
  {
    name: 'delete_file(path)',
    safety: 'Корзина (send2trash)',
    description:
      'Удаляет файл или папку строго через корзину Windows без безвозвратного стирания. При CONFIRM_DANGEROUS = True спрашивает подтверждение.',
    example: '«удали temp.log»',
  },
  {
    name: 'list_dir(path)',
    safety: 'Только чтение',
    description: 'Выводит список папок и файлов с размерами в байтах (до 150 записей).',
    example: '«покажи файлы в MyUltron»',
  },
];

const ALIAS_GROUPS = [
  { input: 'ватсап, вотсап, вацап, whatsapp', target: 'WhatsApp (whatsapp:// / web)' },
  { input: 'дискорд, дс, discord', target: 'Discord (Update.exe / web)' },
  { input: 'телеграм, телега, тг, tg, telegram', target: 'Telegram (Desktop / tg://)' },
  { input: 'пауэршел, повершел, терминал, powershell', target: 'Windows Terminal / PowerShell' },
  { input: 'блокнот, notepad', target: 'notepad.exe' },
  { input: 'проводник, файлы, explorer', target: 'explorer.exe' },
  { input: 'лана дел рей, уикенд, билли айлиш, эминем', target: 'Lana Del Rey, The Weeknd, Billie Eilish, Eminem' },
];

export function ToolsView() {
  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-1 flex-col bg-[#0A0809]/76 backdrop-blur-md lg:min-h-screen">
      <div className="mx-auto w-full max-w-5xl space-y-12 px-5 py-10 sm:px-8">
      <header className="max-w-2xl">
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-[#F4F4F5]">
          Инструменты и защита
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[#8E95A5]">
          8 функций Function Calling в <span className="font-mono text-[#E4E4E7]">tools.py</span>,
          подключённые через новый SDK <span className="font-mono text-[#E4E4E7]">google-genai</span>.
        </p>
      </header>

      <section aria-label="Список инструментов Function Calling">
        <h2 className="mb-4 text-xs font-semibold tracking-wide text-[#A1A1AA]">
          01. Управление Windows
        </h2>
        <div className="overflow-x-auto border-y border-[#1E222B]">
          <table className="w-full min-w-[660px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#1E222B] text-xs text-[#71717A]">
                <th className="py-3 pr-4 font-medium">Инструмент</th>
                <th className="py-3 pr-4 font-medium">Поведение</th>
                <th className="py-3 pr-4 font-medium">Режим безопасности</th>
                <th className="py-3 font-medium">Пример</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#151820]">
              {TOOL_DOCS.map((tool) => (
                <tr key={tool.name} className="transition-colors hover:bg-[#0F1116]">
                  <td className="whitespace-nowrap py-4 pr-4 align-top font-mono text-xs font-medium text-[#F4F4F5]">
                    {tool.name}
                  </td>
                  <td className="py-4 pr-4 align-top text-xs leading-relaxed text-[#B4BAC6]">
                    {tool.description}
                  </td>
                  <td className="whitespace-nowrap py-4 pr-4 align-top text-xs text-[#8E95A5]">
                    {tool.safety}
                  </td>
                  <td className="whitespace-nowrap py-4 align-top text-xs text-[#8E95A5]">
                    {tool.example}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
        <section>
          <h2 className="mb-4 text-xs font-semibold tracking-wide text-[#A1A1AA]">
            02. Быстрые алиасы RU / EN
          </h2>
          <div className="divide-y divide-[#171A23] border-y border-[#1E222B]">
            {ALIAS_GROUPS.map((item) => (
              <div key={item.input} className="py-3">
                <div className="text-xs text-[#E4E4E7]">{item.input}</div>
                <div className="mt-0.5 font-mono text-xs text-[#71717A]">→ {item.target}</div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-4 text-xs font-semibold tracking-wide text-[#A1A1AA]">
            03. Заблокированные системные пути
          </h2>
          <div className="rounded-xl border border-[#1E222B] bg-[#0E1015] p-5">
            <p className="text-xs leading-relaxed text-[#8E95A5]">
              Запись, редактирование и удаление жёстко запрещены в системных разделах Windows
              независимо от <span className="font-mono text-[#E4E4E7]">CONFIRM_DANGEROUS</span>.
            </p>
            <ul className="mt-4 grid grid-cols-1 gap-2 font-mono text-xs text-[#D4D4D8] sm:grid-cols-2">
              {PROTECTED_PREFIXES.map((p) => (
                <li key={p}>{p.toUpperCase()}</li>
              ))}
              <li>*\System32\*</li>
              <li>*\SysWOW64\*</li>
            </ul>
          </div>
        </section>
      </div>

      <section>
        <h2 className="mb-4 text-xs font-semibold tracking-wide text-[#D6CEC5]">
          04. Системная инструкция
        </h2>
        <div className="rounded-xl border border-white/12 bg-black/45 p-6 text-sm leading-relaxed text-[#F6F2ED]">
          {SYSTEM_PROMPT}
        </div>
      </section>
      </div>
    </div>
  );
}
