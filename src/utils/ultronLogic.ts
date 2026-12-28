import type { VirtualFileEntry } from '../types';

export const SYSTEM_PROMPT =
  'Ты — Панда, спокойный, дружелюбный и очень шустрый AI-ассистент для Windows. ' +
  'Отвечай всегда только на русском языке, кратко, естественно и по делу, как живой помощник. ' +
  'Не используй эмодзи, смайлики и markdown-разметку (звёздочки, решётки, обратные кавычки), чтобы ответы чисто звучали вслух. ' +
  'Понимай русский, английский и смешанную речь (включая транслит названий песен, артистов и программ). ' +
  'Оригинальные английские названия песен, артистов и программ сохраняй как есть. ' +
  'Если пользователь просит выполнить действие на ПК (открыть программу, включить музыку, ' +
  'запустить PowerShell, прочитать, изменить, создать, просмотреть или удалить файл) — ' +
  'сразу вызывай подходящий инструмент, не ограничивайся текстовым советом.';

export const PROTECTED_PREFIXES: readonly string[] = [
  'c:\\windows',
  'c:\\program files',
  'c:\\program files (x86)',
  'c:\\programdata',
  'c:\\system volume information',
  'c:\\recovery',
  'c:\\perflogs',
  'c:\\boot',
  'c:\\efi',
  'c:\\$recycle.bin',
];

export const PROTECTED_PARTS: readonly string[] = [
  'system32',
  'syswow64',
  'winsxs',
  'drivers',
  'bootmgr',
];

export const DANGEROUS_PS_PATTERNS: readonly RegExp[] = [
  /\bremove-item\b/i,
  /\brm\b/i,
  /\bdel\b/i,
  /\berase\b/i,
  /\brd\b/i,
  /\brmdir\b/i,
  /\bri\b/i,
  /\bformat-volume\b/i,
  /\bclear-disk\b/i,
  /\bdiskpart\b/i,
  /\bbcdedit\b/i,
  /\bstop-computer\b/i,
  /\brestart-computer\b/i,
  /\bshutdown\b/i,
  /\breg\s+delete\b/i,
  /\bremove-itemproperty\b/i,
  /\bclear-content\b/i,
  /\bset-executionpolicy\b/i,
  /\bstop-process\b/i,
  /\btaskkill\b/i,
  /\bsfc\b/i,
  /\bdism\b/i,
];

export const APP_ALIASES: Record<string, string> = {
  whatsapp: 'whatsapp',
  'ватсап': 'whatsapp',
  'вотсап': 'whatsapp',
  'вацап': 'whatsapp',
  'ватцап': 'whatsapp',
  'васап': 'whatsapp',
  discord: 'discord',
  'дискорд': 'discord',
  'дс': 'discord',
  telegram: 'telegram',
  'телеграм': 'telegram',
  'телеграмм': 'telegram',
  'телега': 'telegram',
  'тг': 'telegram',
  tg: 'telegram',
  powershell: 'powershell',
  'пауэршел': 'powershell',
  'павершел': 'powershell',
  'повершел': 'powershell',
  'повершелл': 'powershell',
  'пауэршелл': 'powershell',
  'терминал': 'powershell',
  terminal: 'powershell',
  wt: 'powershell',
  cmd: 'cmd',
  'командная строка': 'cmd',
  notepad: 'notepad',
  'блокнот': 'notepad',
  explorer: 'explorer',
  'проводник': 'explorer',
  'файлы': 'explorer',
  'мой компьютер': 'explorer',
  browser: 'browser',
  'браузер': 'browser',
  'хром': 'chrome',
  chrome: 'chrome',
  'google chrome': 'chrome',
  'эдж': 'edge',
  edge: 'edge',
  firefox: 'firefox',
  'файрфокс': 'firefox',
  'яндекс браузер': 'yandex',
  yandex: 'yandex',
  spotify: 'spotify',
  'спотифай': 'spotify',
  'споти': 'spotify',
  youtube: 'youtube',
  'ютуб': 'youtube',
  'ютюб': 'youtube',
  'youtube music': 'ytmusic',
  'ютуб мьюзик': 'ytmusic',
  'ютуб музыка': 'ytmusic',
  calc: 'calc',
  calculator: 'calc',
  'калькулятор': 'calc',
  taskmgr: 'taskmgr',
  'диспетчер задач': 'taskmgr',
  settings: 'settings',
  'настройки': 'settings',
  'параметры': 'settings',
  vscode: 'vscode',
  'vs code': 'vscode',
  'вскод': 'vscode',
  'вс код': 'vscode',
  paint: 'paint',
  'пейнт': 'paint',
  steam: 'steam',
  'стим': 'steam',
};

export const APP_DISPLAY_NAMES: Record<string, string> = {
  whatsapp: 'WhatsApp',
  discord: 'Discord',
  telegram: 'Telegram',
  powershell: 'PowerShell',
  cmd: 'Command Prompt (cmd)',
  notepad: 'Блокнот',
  explorer: 'Проводник',
  browser: 'Браузер по умолчанию',
  chrome: 'Google Chrome',
  edge: 'Microsoft Edge',
  firefox: 'Firefox',
  yandex: 'Яндекс Браузер',
  spotify: 'Spotify',
  youtube: 'YouTube',
  ytmusic: 'YouTube Music',
  calc: 'Калькулятор',
  taskmgr: 'Диспетчер задач',
  settings: 'Параметры Windows',
  vscode: 'Visual Studio Code',
  paint: 'Paint',
  steam: 'Steam',
};

export const MUSIC_TRANSLIT_MAP: Array<[string, string]> = [
  ['лана дел рей', 'Lana Del Rey'],
  ['лана дель рей', 'Lana Del Rey'],
  ['уикенд', 'The Weeknd'],
  ['викенд', 'The Weeknd'],
  ['билли айлиш', 'Billie Eilish'],
  ['эминем', 'Eminem'],
  ['дрейк', 'Drake'],
  ['арктик манкис', 'Arctic Monkeys'],
  ['радиохэд', 'Radiohead'],
  ['нирвана', 'Nirvana'],
  ['линкен парк', 'Linkin Park'],
  ['линкин парк', 'Linkin Park'],
  ['имаджин драгонс', 'Imagine Dragons'],
  ['тейлор свифт', 'Taylor Swift'],
  ['канье уэст', 'Kanye West'],
  ['тревис скотт', 'Travis Scott'],
  ['трэвис скотт', 'Travis Scott'],
  ['пост малон', 'Post Malone'],
  ['дуа липа', 'Dua Lipa'],
  ['адель', 'Adele'],
  ['риана', 'Rihanna'],
  ['рианна', 'Rihanna'],
  ['мияги', 'Miyagi'],
  ['скриптонит', 'Skryptonite'],
  ['кино', 'Кино Виктор Цой'],
  ['цой', 'Виктор Цой'],
];

export const INITIAL_VFS: VirtualFileEntry[] = [
  { path: 'C:\\Users\\user\\Desktop', isDir: true },
  {
    path: 'C:\\Users\\user\\Desktop\\notes.txt',
    isDir: false,
    content: 'Список задач:\n- Проверить микрофон RU/EN\n- Добавить любимые треки Lana Del Rey\n- Запустить MyUltron через start.bat',
  },
  {
    path: 'C:\\Users\\user\\Desktop\\temp.log',
    isDir: false,
    content: '[00:14:22] Тестовый временный лог\n[00:14:25] Можно безопасно удалить в корзину',
  },
  { path: 'C:\\Users\\user\\Documents', isDir: true },
  {
    path: 'C:\\Users\\user\\Documents\\project.md',
    isDir: false,
    content: '# MyUltron Notes\n\nОсновная модель: gemini-2.5-flash\nФолбэк: Ollama qwen3.5:2b',
  },
  { path: 'C:\\Users\\user\\MyUltron', isDir: true },
  {
    path: 'C:\\Users\\user\\MyUltron\\config.txt',
    isDir: false,
    content: 'CONFIRM_DANGEROUS=True\nMIC_LANG=RU\nAUTO_TTS=True',
  },
  { path: 'C:\\Windows\\System32', isDir: true },
  {
    path: 'C:\\Windows\\System32\\cmd.exe',
    isDir: false,
    content: '[системный исполняемый файл Windows]',
  },
];

export function normalizeWinPath(rawPath: string): string {
  const cleaned = rawPath.trim().replace(/^["']|["']$/g, '').replace(/\//g, '\\');
  if (!cleaned || cleaned === '.') {
    return 'C:\\Users\\user\\Desktop';
  }
  if (cleaned.startsWith('~\\')) {
    return `C:\\Users\\user\\${cleaned.slice(2)}`.replace(/\\+$/, '');
  }
  if (cleaned === '~') {
    return 'C:\\Users\\user';
  }
  if (/^[a-zA-Z]:\\/.test(cleaned)) {
    return cleaned.length > 3 ? cleaned.replace(/\\+$/, '') : cleaned;
  }
  if (/^[a-zA-Z]:$/.test(cleaned)) {
    return `${cleaned}\\`;
  }
  return `C:\\Users\\user\\Desktop\\${cleaned}`.replace(/\\+$/, '');
}

export function isProtectedPath(rawPath: string): boolean {
  const normalized = normalizeWinPath(rawPath).toLowerCase();
  if (/^[a-z]:\\?$/.test(normalized)) {
    return true;
  }
  for (const prefix of PROTECTED_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(`${prefix}\\`)) {
      return true;
    }
  }
  const parts = normalized.split('\\').filter(Boolean);
  return parts.some((part) => PROTECTED_PARTS.includes(part));
}

export function isDangerousPowerShell(command: string): boolean {
  for (const pattern of DANGEROUS_PS_PATTERNS) {
    if (pattern.test(command)) {
      return true;
    }
  }
  const lower = command.toLowerCase();
  if (
    lower.includes('c:\\windows') ||
    lower.includes('system32') ||
    lower.includes('program files')
  ) {
    if (/\b(remove|del|rm|set-|new-|move-|rename-|clear-)\b/i.test(lower)) {
      return true;
    }
  }
  return false;
}

export function normalizeMusicQuery(query: string): string {
  let result = query.trim();
  for (const [ru, en] of MUSIC_TRANSLIT_MAP) {
    const escaped = ru.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'gi');
    result = result.replace(regex, en);
  }
  return result;
}

export interface FastCommandMatch {
  tool: 'open_app' | 'play_music';
  arg: string;
  logLabel: string;
  reply: string;
}

const OPEN_PREFIXES = [
  'открой ',
  'открыть ',
  'запусти ',
  'запустить ',
  'open ',
  'launch ',
  'start ',
];

const MUSIC_PREFIXES = [
  'поставь музыку ',
  'включи музыку ',
  'поставь ',
  'включи ',
  'сыграй ',
  'play music ',
  'play ',
];

const MUSIC_BLOCKERS = [
  'свет',
  'звук',
  'микрофон',
  'вайфай',
  'wifi',
  'bluetooth',
  'блютуз',
  'озвучку',
  'автоозвучку',
];

export function matchFastCommand(userText: string): FastCommandMatch | null {
  const trimmed = userText.trim();
  const lowered = trimmed.toLowerCase().replace(/[.!?]+$/, '');

  if (lowered in APP_ALIASES) {
    const key = APP_ALIASES[lowered];
    const display = APP_DISPLAY_NAMES[key] ?? trimmed;
    return {
      tool: 'open_app',
      arg: display,
      logLabel: `open_app('${trimmed}') -> ${key}`,
      reply:
        key === 'whatsapp'
          ? 'Открыт WhatsApp (whatsapp:// или web.whatsapp.com).'
          : `Открыт ${display}.`,
    };
  }

  for (const prefix of OPEN_PREFIXES) {
    if (lowered.startsWith(prefix)) {
      const target = lowered.slice(prefix.length).trim();
      if (
        target &&
        target.split(/\s+/).length <= 3 &&
        !target.includes('файл') &&
        !target.includes('папк') &&
        target in APP_ALIASES
      ) {
        const key = APP_ALIASES[target];
        const display = APP_DISPLAY_NAMES[key] ?? target;
        return {
          tool: 'open_app',
          arg: display,
          logLabel: `open_app('${target}') -> ${key}`,
          reply:
            key === 'whatsapp'
              ? 'Открыт WhatsApp (whatsapp:// или web.whatsapp.com).'
              : `Открыт ${display}.`,
        };
      }
    }
  }

  for (const prefix of MUSIC_PREFIXES) {
    if (lowered.startsWith(prefix)) {
      const rawQuery = trimmed.slice(prefix.length).trim().replace(/[.!?]+$/, '');
      if (!rawQuery) continue;
      const rawLower = rawQuery.toLowerCase();
      if (MUSIC_BLOCKERS.some((b) => rawLower.includes(b))) {
        return null;
      }
      if (rawLower in APP_ALIASES && rawLower !== 'спотифай' && rawLower !== 'spotify') {
        const key = APP_ALIASES[rawLower];
        const display = APP_DISPLAY_NAMES[key] ?? rawQuery;
        return {
          tool: 'open_app',
          arg: display,
          logLabel: `open_app('${rawQuery}') -> ${key}`,
          reply: `Открыт ${display}.`,
        };
      }
      const normalized = normalizeMusicQuery(rawQuery);
      const isYoutube = rawLower.includes('ютуб') || rawLower.includes('youtube');
      return {
        tool: 'play_music',
        arg: normalized,
        logLabel: `play_music('${normalized}')`,
        reply: isYoutube
          ? `Открыл поиск «${normalized}» на YouTube.`
          : `Включаю «${normalized}» в YouTube Music.`,
      };
    }
  }

  return null;
}

export interface VirtualToolExecution {
  result: string;
  updatedVfs: VirtualFileEntry[];
  updatedTrash: string[];
  logKind: 'tool' | 'blocked' | 'info';
  logMessage: string;
}

export function executeVirtualTool(
  name: string,
  args: Record<string, string>,
  vfs: VirtualFileEntry[],
  trash: string[],
): VirtualToolExecution {
  const nextVfs = vfs.map((entry) => ({ ...entry }));
  const nextTrash = [...trash];

  if (name === 'open_app') {
    const raw = (args.name ?? '').trim();
    const key = APP_ALIASES[raw.toLowerCase()] ?? raw.toLowerCase();
    const display = APP_DISPLAY_NAMES[key] ?? raw;
    return {
      result:
        key === 'whatsapp'
          ? 'Открыт WhatsApp (whatsapp://).'
          : `Запущено приложение: ${display}.`,
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `open_app('${raw}') -> ${key}`,
    };
  }

  if (name === 'play_music') {
    const normalized = normalizeMusicQuery(args.query ?? '');
    return {
      result: `Включаю поиск «${normalized}» в YouTube Music.`,
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `play_music('${normalized}')`,
    };
  }

  if (name === 'run_powershell') {
    const cmd = (args.command ?? '').trim();
    const lower = cmd.toLowerCase();
    if (
      (lower.includes('c:\\windows') || lower.includes('system32') || lower.includes('program files')) &&
      /\b(remove-item|rm|del|rd|rmdir|erase|clear-content|format)\b/i.test(lower)
    ) {
      return {
        result: 'ЗАБЛОКИРОВАНО: изменение или удаление системных папок Windows запрещено.',
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'blocked',
        logMessage: `BLOCKED run_powershell('${cmd}')`,
      };
    }

    let simulatedOutput = `(симуляция песочницы) Команда выполнена: ${cmd}`;
    if (/get-date/i.test(cmd)) {
      simulatedOutput = `Код возврата: 0\nSTDOUT:\n${new Date().toLocaleString('ru-RU')}`;
    } else if (/get-process/i.test(cmd)) {
      simulatedOutput =
        'Код возврата: 0\nSTDOUT:\nName       CPU(s)\nexplorer   14.2\nDiscord    42.7\npython      1.8';
    } else if (/get-childitem|dir|\bls\b/i.test(cmd)) {
      const names = nextVfs
        .filter((e) => e.path.toLowerCase().startsWith('c:\\users\\user\\desktop\\'))
        .map((e) => e.path.split('\\').pop())
        .join('\n');
      simulatedOutput = `Код возврата: 0\nSTDOUT:\n${names || '(пусто)'}`;
    } else if (/\$psversiontable|python\s+--version/i.test(cmd)) {
      simulatedOutput = 'Код возврата: 0\nSTDOUT:\nPython 3.13.1 / PowerShell 7.4';
    }
    return {
      result: simulatedOutput,
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `run_powershell('${cmd}')`,
    };
  }

  if (name === 'list_dir') {
    const target = normalizeWinPath(args.path ?? 'C:\\Users\\user\\Desktop');
    const prefix = target.toLowerCase().endsWith('\\')
      ? target.toLowerCase()
      : `${target.toLowerCase()}\\`;
    const children = nextVfs.filter((entry) => {
      const low = entry.path.toLowerCase();
      if (!low.startsWith(prefix)) return false;
      const rest = entry.path.slice(prefix.length);
      return rest.length > 0 && !rest.includes('\\');
    });
    if (children.length === 0) {
      return {
        result: `Папка пуста или не найдена: ${target}`,
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'tool',
        logMessage: `list_dir('${target}')`,
      };
    }
    const lines = [`Содержимое ${target} (${children.length} эл.):`];
    for (const c of children) {
      const itemName = c.path.split('\\').pop() ?? c.path;
      lines.push(
        c.isDir
          ? `[DIR]  ${itemName}`
          : `[FILE] ${itemName} (${(c.content ?? '').length} байт)`,
      );
    }
    return {
      result: lines.join('\n'),
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `list_dir('${target}')`,
    };
  }

  if (name === 'read_file') {
    const target = normalizeWinPath(args.path ?? '');
    const found = nextVfs.find(
      (e) => !e.isDir && e.path.toLowerCase() === target.toLowerCase(),
    );
    return {
      result: found ? found.content ?? '(файл пуст)' : `Файл не найден: ${target}`,
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `read_file('${target}')`,
    };
  }

  if (name === 'write_file') {
    const target = normalizeWinPath(args.path ?? '');
    if (isProtectedPath(target)) {
      return {
        result: `ЗАБЛОКИРОВАНО: запись в системную папку запрещена (${target}).`,
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'blocked',
        logMessage: `BLOCKED write_file('${target}')`,
      };
    }
    const content = args.content ?? '';
    const idx = nextVfs.findIndex((e) => e.path.toLowerCase() === target.toLowerCase());
    if (idx >= 0) {
      nextVfs[idx] = { path: target, isDir: false, content };
    } else {
      nextVfs.push({ path: target, isDir: false, content });
    }
    return {
      result: `Файл записан: ${target} (${content.length} симв.).`,
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `write_file('${target}')`,
    };
  }

  if (name === 'edit_file') {
    const target = normalizeWinPath(args.path ?? '');
    if (isProtectedPath(target)) {
      return {
        result: `ЗАБЛОКИРОВАНО: редактирование системного файла запрещено (${target}).`,
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'blocked',
        logMessage: `BLOCKED edit_file('${target}')`,
      };
    }
    const found = nextVfs.find(
      (e) => !e.isDir && e.path.toLowerCase() === target.toLowerCase(),
    );
    if (!found) {
      return {
        result: `Файл не найден: ${target}`,
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'tool',
        logMessage: `edit_file('${target}') — не найден`,
      };
    }
    const oldText = args.old_text ?? '';
    const newText = args.new_text ?? '';
    const source = found.content ?? '';
    if (!oldText || !source.includes(oldText)) {
      return {
        result: `Фрагмент old_text не найден в файле ${target}.`,
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'tool',
        logMessage: `edit_file('${target}') — фрагмент не найден`,
      };
    }
    found.content = source.replace(oldText, newText);
    return {
      result: `Файл обновлён: ${target}`,
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `edit_file('${target}')`,
    };
  }

  if (name === 'delete_file') {
    const target = normalizeWinPath(args.path ?? '');
    if (isProtectedPath(target)) {
      return {
        result: `ЗАБЛОКИРОВАНО: удаление системного пути запрещено (${target}).`,
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'blocked',
        logMessage: `BLOCKED delete_file('${target}')`,
      };
    }
    const idx = nextVfs.findIndex((e) => e.path.toLowerCase() === target.toLowerCase());
    if (idx < 0) {
      return {
        result: `Путь не найден: ${target}`,
        updatedVfs: nextVfs,
        updatedTrash: nextTrash,
        logKind: 'tool',
        logMessage: `delete_file('${target}') — не найден`,
      };
    }
    const [removed] = nextVfs.splice(idx, 1);
    nextTrash.unshift(removed.path);
    return {
      result: `Перемещено в корзину (send2trash): ${removed.path}`,
      updatedVfs: nextVfs,
      updatedTrash: nextTrash,
      logKind: 'tool',
      logMessage: `send2trash('${removed.path}')`,
    };
  }

  return {
    result: `Неизвестный инструмент: ${name}`,
    updatedVfs: nextVfs,
    updatedTrash: nextTrash,
    logKind: 'info',
    logMessage: `unknown tool '${name}'`,
  };
}

/**
 * Strips emojis, markdown symbols, URLs, and raw Windows path slashes so TTS
 * reads replies naturally instead of spelling out punctuation.
 */
export function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\b(?:https?|whatsapp|spotify):\/\/[^\s)]*/gi, (m) => m.match(/[.,;!?]+$/)?.[0] ?? '')
    .replace(
      /\b(?:web\.whatsapp\.com|music\.youtube\.com|youtube\.com)[^\s)]*/gi,
      (m) => m.match(/[.,;!?]+$/)?.[0] ?? '',
    )
    .replace(/[A-Za-z]:\\(?:[^\\\s"'),;]+\\)+([^\\\s"'),;]+)/g, '$1')
    .replace(/[*_~#>|]+/g, ' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/\(\s*(?:или|и|,|\/|\s)*\)/gi, '')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

