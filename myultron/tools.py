"""
tools.py — Набор инструментов (Function Calling) и слой безопасности для MyUltron.
Совместимо с Windows и Python 3.13.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import urllib.parse
import webbrowser
from pathlib import Path
from typing import Callable

from send2trash import send2trash

# ──────────────────────────────────────────────────────────────────────────────
# Защищённые системные директории Windows (изменение и удаление запрещено)
# ──────────────────────────────────────────────────────────────────────────────
PROTECTED_PREFIXES: tuple[str, ...] = (
    r"c:\windows",
    r"c:\program files",
    r"c:\program files (x86)",
    r"c:\programdata",
    r"c:\system volume information",
    r"c:\recovery",
    r"c:\perflogs",
    r"c:\boot",
    r"c:\efi",
    r"c:\$recycle.bin",
)

PROTECTED_PARTS: tuple[str, ...] = (
    "system32",
    "syswow64",
    "winsxs",
    "drivers",
    "bootmgr",
)

# Паттерны потенциально опасных PowerShell-команд
DANGEROUS_PS_PATTERNS: tuple[str, ...] = (
    r"\bremove-item\b",
    r"\brm\b",
    r"\bdel\b",
    r"\berase\b",
    r"\brd\b",
    r"\brmdir\b",
    r"\bri\b",
    r"\bformat-volume\b",
    r"\bclear-disk\b",
    r"\bdiskpart\b",
    r"\bbcdedit\b",
    r"\bstop-computer\b",
    r"\brestart-computer\b",
    r"\bshutdown\b",
    r"\breg\s+delete\b",
    r"\bremove-itemproperty\b",
    r"\bclear-content\b",
    r"\bset-executionpolicy\b",
    r"\bstop-process\b",
    r"\btaskkill\b",
    r"\bsfc\b",
    r"\bdism\b",
)

# Словарь алиасов приложений (русский / транслит / английский)
APP_ALIASES: dict[str, str] = {
    "whatsapp": "whatsapp",
    "ватсап": "whatsapp",
    "вотсап": "whatsapp",
    "вацап": "whatsapp",
    "ватцап": "whatsapp",
    "васап": "whatsapp",
    "discord": "discord",
    "дискорд": "discord",
    "дс": "discord",
    "telegram": "telegram",
    "телеграм": "telegram",
    "телеграмм": "telegram",
    "телега": "telegram",
    "тг": "telegram",
    "tg": "telegram",
    "powershell": "powershell",
    "пауэршел": "powershell",
    "павершел": "powershell",
    "повершел": "powershell",
    "повершелл": "powershell",
    "пауэршелл": "powershell",
    "терминал": "powershell",
    "terminal": "powershell",
    "wt": "powershell",
    "cmd": "cmd",
    "командная строка": "cmd",
    "notepad": "notepad",
    "блокнот": "notepad",
    "explorer": "explorer",
    "проводник": "explorer",
    "файлы": "explorer",
    "мой компьютер": "explorer",
    "browser": "browser",
    "браузер": "browser",
    "хром": "chrome",
    "chrome": "chrome",
    "google chrome": "chrome",
    "эдж": "edge",
    "edge": "edge",
    "firefox": "firefox",
    "файрфокс": "firefox",
    "лиса": "firefox",
    "яндекс браузер": "yandex",
    "yandex": "yandex",
    "spotify": "spotify",
    "спотифай": "spotify",
    "споти": "spotify",
    "youtube": "youtube",
    "ютуб": "youtube",
    "ютюб": "youtube",
    "youtube music": "ytmusic",
    "ютуб мьюзик": "ytmusic",
    "ютуб музыка": "ytmusic",
    "calc": "calc",
    "calculator": "calc",
    "калькулятор": "calc",
    "taskmgr": "taskmgr",
    "диспетчер задач": "taskmgr",
    "settings": "settings",
    "настройки": "settings",
    "параметры": "settings",
    "vscode": "vscode",
    "vs code": "vscode",
    "вскод": "vscode",
    "вс код": "vscode",
    "код": "vscode",
    "paint": "paint",
    "пейнт": "paint",
    "пэйнт": "paint",
    "steam": "steam",
    "стим": "steam",
}

# Частые кириллические транслиты артистов/запросов для быстрого старта
MUSIC_TRANSLIT_MAP: dict[str, str] = {
    "лана дел рей": "Lana Del Rey",
    "лана дель рей": "Lana Del Rey",
    "уикенд": "The Weeknd",
    "викенд": "The Weeknd",
    "билли айлиш": "Billie Eilish",
    "эминем": "Eminem",
    "дрейк": "Drake",
    "арктик манкис": "Arctic Monkeys",
    "радиохэд": "Radiohead",
    "нирвана": "Nirvana",
    "линкен парк": "Linkin Park",
    "линкин парк": "Linkin Park",
    "имаджин драгонс": "Imagine Dragons",
    "тейлор свифт": "Taylor Swift",
    "канди": "Kanye West",
    "канье уэст": "Kanye West",
    "тревис скотт": "Travis Scott",
    "трэвис скотт": "Travis Scott",
    "пост малон": "Post Malone",
    "дуа липа": "Dua Lipa",
    "адель": "Adele",
    "риана": "Rihanna",
    "рианна": "Rihanna",
    "миллионари": "Miyagi",
    "мияги": "Miyagi",
    "моргенштерн": "Morgenshtern",
    "скриптонит": "Skryptonite",
    "ог буда": "OG Buda",
    "фейс": "FACE",
    "кино": "Кино Виктор Цой",
    "цой": "Виктор Цой",
}


def resolve_path(raw_path: str) -> Path:
    """Раскрывает ~, переменные окружения и приводит путь к абсолютному."""
    expanded = os.path.expandvars(os.path.expanduser(raw_path.strip().strip('"')))
    path = Path(expanded)
    if not path.is_absolute():
        path = Path.home() / path
    try:
        return path.resolve(strict=False)
    except Exception:
        return Path(os.path.abspath(str(path)))


def is_protected_path(path: Path | str) -> bool:
    """Проверяет, относится ли путь к системным директориям Windows."""
    normalized = str(resolve_path(str(path))).lower().replace("/", "\\")
    if re.match(r"^[a-z]:\\?$", normalized):
        return True
    for prefix in PROTECTED_PREFIXES:
        if normalized == prefix or normalized.startswith(prefix + "\\"):
            return True
    parts = [p for p in normalized.split("\\") if p]
    for part in parts:
        if part in PROTECTED_PARTS:
            return True
    return False


def is_dangerous_powershell(command: str) -> bool:
    """Определяет, содержит ли PowerShell-команда потенциально опасные операции."""
    lowered = command.lower()
    for pattern in DANGEROUS_PS_PATTERNS:
        if re.search(pattern, lowered):
            return True
    # Проверка обращения к защищённым папкам с флагами удаления/записи
    if any(p in lowered for p in ("c:\\windows", "system32", "program files")):
        if re.search(r"\b(remove|del|rm|set-|new-|move-|rename-|clear-)\b", lowered):
            return True
    return False


def normalize_music_query(query: str) -> str:
    """Заменяет частые кириллические транслиты популярных артистов на оригинал."""
    cleaned = query.strip()
    lowered = cleaned.lower()
    for ru_name, en_name in MUSIC_TRANSLIT_MAP.items():
        if ru_name in lowered:
            pattern = re.compile(re.escape(ru_name), re.IGNORECASE)
            cleaned = pattern.sub(en_name, cleaned)
    return cleaned


def _find_start_menu_shortcut(query: str) -> Path | None:
    """Ищет ярлык .lnk в меню «Пуск» Windows по имени приложения."""
    search_dirs = [
        Path(os.environ.get("PROGRAMDATA", r"C:\ProgramData"))
        / "Microsoft"
        / "Windows"
        / "Start Menu"
        / "Programs",
        Path(os.environ.get("APPDATA", ""))
        / "Microsoft"
        / "Windows"
        / "Start Menu"
        / "Programs",
    ]
    q = query.lower().strip()
    if not q:
        return None
    for base in search_dirs:
        if not base.exists():
            continue
        for lnk in base.rglob("*.lnk"):
            if q in lnk.stem.lower():
                return lnk
    return None


def _is_spotify_installed() -> bool:
    """Проверяет, установлен ли клиент Spotify на Windows."""
    if shutil.which("spotify"):
        return True
    local_app_data = Path(os.environ.get("LOCALAPPDATA", ""))
    roaming_app_data = Path(os.environ.get("APPDATA", ""))
    candidates = [
        roaming_app_data / "Spotify" / "Spotify.exe",
        local_app_data / "Microsoft" / "WindowsApps" / "Spotify.exe",
    ]
    if any(p.exists() for p in candidates):
        return True
    return _find_start_menu_shortcut("spotify") is not None


class UltronTools:
    """
    Инкапсулирует все инструменты управления Windows для MyUltron.
    Принимает коллбэки для логирования действий и подтверждения опасных операций.
    """

    def __init__(
        self,
        confirm_dangerous: bool = True,
        on_log: Callable[[str], None] | None = None,
        on_confirm: Callable[[str, str], bool] | None = None,
    ) -> None:
        self.confirm_dangerous = confirm_dangerous
        self._on_log = on_log
        self._on_confirm = on_confirm

    def _log(self, message: str) -> None:
        if self._on_log:
            self._on_log(message)

    def _ask_confirmation(self, title: str, detail: str) -> bool:
        if not self.confirm_dangerous:
            return True
        if self._on_confirm is None:
            return False
        return self._on_confirm(title, detail)

    def open_app(self, name: str) -> str:
        """Запускает приложение Windows по имени (поддерживает RU/EN и транслит)."""
        raw = name.strip()
        key = APP_ALIASES.get(raw.lower(), raw.lower())
        self._log(f"open_app({raw!r}) -> {key}")

        try:
            if key == "whatsapp":
                try:
                    os.startfile("whatsapp://")  # type: ignore[attr-defined]
                    return "Открыт WhatsApp (desktop)."
                except OSError:
                    webbrowser.open("https://web.whatsapp.com")
                    return "Открыт WhatsApp Web (desktop-клиент не найден)."

            if key == "discord":
                local = Path(os.environ.get("LOCALAPPDATA", ""))
                updater = local / "Discord" / "Update.exe"
                if updater.exists():
                    subprocess.Popen(
                        [str(updater), "--processStart", "Discord.exe"],
                        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                    )
                    return "Запущен Discord."
                if lnk := _find_start_menu_shortcut("discord"):
                    os.startfile(str(lnk))  # type: ignore[attr-defined]
                    return "Запущен Discord через меню Пуск."
                webbrowser.open("https://discord.com/app")
                return "Открыт Discord Web."

            if key == "telegram":
                roaming = Path(os.environ.get("APPDATA", ""))
                tg_exe = roaming / "Telegram Desktop" / "Telegram.exe"
                if tg_exe.exists():
                    subprocess.Popen([str(tg_exe)])
                    return "Запущен Telegram Desktop."
                try:
                    os.startfile("tg://")  # type: ignore[attr-defined]
                    return "Открыт Telegram."
                except OSError:
                    if lnk := _find_start_menu_shortcut("telegram"):
                        os.startfile(str(lnk))  # type: ignore[attr-defined]
                        return "Запущен Telegram."
                    webbrowser.open("https://web.telegram.org")
                    return "Открыт Telegram Web."

            if key == "powershell":
                if shutil.which("wt"):
                    subprocess.Popen(["wt.exe", "powershell.exe"])
                else:
                    subprocess.Popen(["powershell.exe"], creationflags=subprocess.CREATE_NEW_CONSOLE)
                return "Открыт PowerShell."

            if key == "cmd":
                subprocess.Popen(["cmd.exe"], creationflags=subprocess.CREATE_NEW_CONSOLE)
                return "Открыта командная строка (cmd)."

            if key == "notepad":
                subprocess.Popen(["notepad.exe"])
                return "Открыт Блокнот."

            if key == "explorer":
                subprocess.Popen(["explorer.exe"])
                return "Открыт Проводник."

            if key == "calc":
                subprocess.Popen(["calc.exe"])
                return "Открыт Калькулятор."

            if key == "taskmgr":
                subprocess.Popen(["taskmgr.exe"])
                return "Открыт Диспетчер задач."

            if key == "paint":
                subprocess.Popen(["mspaint.exe"])
                return "Открыт Paint."

            if key == "settings":
                os.startfile("ms-settings:")  # type: ignore[attr-defined]
                return "Открыты параметры Windows."

            if key == "vscode":
                if exe := shutil.which("code"):
                    subprocess.Popen([exe])
                    return "Запущен Visual Studio Code."
                if lnk := _find_start_menu_shortcut("visual studio code"):
                    os.startfile(str(lnk))  # type: ignore[attr-defined]
                    return "Запущен Visual Studio Code."
                return "Visual Studio Code не найден."

            if key == "spotify":
                if _is_spotify_installed():
                    os.startfile("spotify:")  # type: ignore[attr-defined]
                    return "Открыт Spotify."
                webbrowser.open("https://open.spotify.com")
                return "Открыт Spotify Web."

            if key == "youtube":
                webbrowser.open("https://www.youtube.com")
                return "Открыт YouTube."

            if key == "ytmusic":
                webbrowser.open("https://music.youtube.com")
                return "Открыт YouTube Music."

            if key == "browser":
                webbrowser.open("https://www.google.com")
                return "Открыт браузер по умолчанию."

            if key in ("chrome", "edge", "firefox", "yandex"):
                binary_map = {
                    "chrome": ("chrome.exe", "google chrome"),
                    "edge": ("msedge.exe", "microsoft edge"),
                    "firefox": ("firefox.exe", "firefox"),
                    "yandex": ("browser.exe", "yandex"),
                }
                exe_name, lnk_hint = binary_map[key]
                if exe := shutil.which(exe_name):
                    subprocess.Popen([exe])
                    return f"Открыт {raw}."
                if lnk := _find_start_menu_shortcut(lnk_hint):
                    os.startfile(str(lnk))  # type: ignore[attr-defined]
                    return f"Открыт {raw}."
                webbrowser.open("https://www.google.com")
                return f"{raw} не найден, открыт браузер по умолчанию."

            if key == "steam":
                try:
                    os.startfile("steam://open/main")  # type: ignore[attr-defined]
                    return "Открыт Steam."
                except OSError:
                    if lnk := _find_start_menu_shortcut("steam"):
                        os.startfile(str(lnk))  # type: ignore[attr-defined]
                        return "Открыт Steam."
                    return "Steam не найден."

            # Универсальный поиск: PATH -> меню «Пуск» -> прямой запуск URI/exe
            if exe := shutil.which(raw):
                subprocess.Popen([exe])
                return f"Запущено приложение: {raw}."

            if lnk := _find_start_menu_shortcut(raw):
                os.startfile(str(lnk))  # type: ignore[attr-defined]
                return f"Запущено приложение: {lnk.stem}."

            if raw.endswith((".exe", ".lnk", ".bat")) and Path(raw).exists():
                os.startfile(raw)  # type: ignore[attr-defined]
                return f"Запущен файл: {raw}."

            return f"Не удалось найти приложение «{raw}» на этом компьютере."
        except Exception as exc:
            return f"Ошибка запуска «{raw}»: {exc}"

    def play_music(self, query: str) -> str:
        """Ищет и включает музыку по запросу (Spotify, YouTube Music или YouTube)."""
        clean_query = normalize_music_query(query)
        encoded = urllib.parse.quote_plus(clean_query)
        self._log(f"play_music({clean_query!r})")

        try:
            if _is_spotify_installed() and "youtube" not in query.lower() and "ютуб" not in query.lower():
                try:
                    os.startfile(f"spotify:search:{encoded}")  # type: ignore[attr-defined]
                    return f"Открыл поиск музыки «{clean_query}» в Spotify."
                except OSError:
                    pass

            if "ютуб" in query.lower() or "youtube" in query.lower():
                url = f"https://www.youtube.com/results?search_query={encoded}"
                webbrowser.open(url)
                return f"Открыл поиск «{clean_query}» на YouTube."

            yt_music_url = f"https://music.youtube.com/search?q={encoded}"
            webbrowser.open(yt_music_url)
            return f"Включаю поиск «{clean_query}» в YouTube Music."
        except Exception as exc:
            return f"Ошибка запуска музыки «{clean_query}»: {exc}"

    def run_powershell(self, command: str) -> str:
        """Выполняет PowerShell-команду и возвращает stdout/stderr."""
        cmd = command.strip()
        if not cmd:
            return "Пустая PowerShell-команда."

        self._log(f"run_powershell({cmd!r})")

        lowered = cmd.lower()
        # Жёсткий блок модификаций системных разделов Windows
        if any(p in lowered for p in ("c:\\windows", "system32", "syswow64", "c:\\program files")):
            if re.search(r"\b(remove-item|rm|del|rd|rmdir|erase|clear-content|format)\b", lowered):
                return "ЗАБЛОКИРОВАНО: изменение или удаление системных папок Windows запрещено."

        if is_dangerous_powershell(cmd):
            approved = self._ask_confirmation(
                "Подтверждение PowerShell",
                f"Команда может изменить или удалить данные:\n\n{cmd}\n\nВыполнить?",
            )
            if not approved:
                self._log("run_powershell: отменено пользователем")
                return "Выполнение опасной PowerShell-команды отменено пользователем."

        try:
            full_cmd = (
                "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; "
                f"{cmd}"
            )
            result = subprocess.run(
                [
                    "powershell.exe",
                    "-NoProfile",
                    "-NonInteractive",
                    "-ExecutionPolicy",
                    "Bypass",
                    "-Command",
                    full_cmd,
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=30,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
            stdout = (result.stdout or "").strip()
            stderr = (result.stderr or "").strip()
            parts: list[str] = [f"Код возврата: {result.returncode}"]
            if stdout:
                parts.append(f"STDOUT:\n{stdout[:4000]}")
            if stderr:
                parts.append(f"STDERR:\n{stderr[:2000]}")
            if not stdout and not stderr:
                parts.append("(вывод пуст)")
            return "\n".join(parts)
        except subprocess.TimeoutExpired:
            return "Превышен таймаут выполнения PowerShell (30 сек)."
        except Exception as exc:
            return f"Ошибка PowerShell: {exc}"

    def read_file(self, path: str) -> str:
        """Читает содержимое текстового файла (с ограничением 20 000 символов)."""
        target = resolve_path(path)
        self._log(f"read_file({target})")
        if not target.exists():
            return f"Файл не найден: {target}"
        if target.is_dir():
            return f"Это папка, а не файл: {target}. Используй list_dir."
        try:
            content = target.read_text(encoding="utf-8", errors="replace")
            if len(content) > 20000:
                return content[:20000] + "\n\n... [файл обрезан: показано 20 000 символов]"
            return content if content else "(файл пуст)"
        except Exception as exc:
            return f"Ошибка чтения файла {target}: {exc}"

    def write_file(self, path: str, content: str) -> str:
        """Создаёт или полностью перезаписывает файл вне системных папок."""
        target = resolve_path(path)
        self._log(f"write_file({target})")
        if is_protected_path(target):
            return f"ЗАБЛОКИРОВАНО: запись в системную папку запрещена ({target})."
        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8")
            return f"Файл успешно записан: {target} ({len(content)} симв.)."
        except Exception as exc:
            return f"Ошибка записи файла {target}: {exc}"

    def edit_file(self, path: str, old_text: str, new_text: str) -> str:
        """Безопасно заменяет фрагмент текста в файле."""
        target = resolve_path(path)
        self._log(f"edit_file({target})")
        if is_protected_path(target):
            return f"ЗАБЛОКИРОВАНО: редактирование системного файла запрещено ({target})."
        if not target.exists():
            return f"Файл не найден: {target}"
        if not old_text:
            return "Не указан фрагмент old_text для замены."
        try:
            original = target.read_text(encoding="utf-8", errors="replace")
            count = original.count(old_text)
            if count == 0:
                return f"Фрагмент old_text не найден в файле {target}."
            updated = original.replace(old_text, new_text, 1)
            target.write_text(updated, encoding="utf-8")
            return f"Файл обновлён: {target} (заменено 1 из {count} вхождений)."
        except Exception as exc:
            return f"Ошибка редактирования файла {target}: {exc}"

    def delete_file(self, path: str) -> str:
        """Удаляет файл или папку СТРОГО в корзину Windows (send2trash)."""
        target = resolve_path(path)
        self._log(f"delete_file({target})")
        if is_protected_path(target):
            return f"ЗАБЛОКИРОВАНО: удаление системного пути запрещено ({target})."
        if not target.exists():
            return f"Путь не найден: {target}"

        approved = self._ask_confirmation(
            "Переместить в корзину",
            f"Переместить в корзину Windows?\n\n{target}",
        )
        if not approved:
            self._log("delete_file: отменено пользователем")
            return f"Удаление «{target}» отменено пользователем."

        try:
            send2trash(str(target))
            return f"Перемещено в корзину: {target}"
        except Exception as exc:
            return f"Ошибка перемещения в корзину {target}: {exc}"

    def list_dir(self, path: str = ".") -> str:
        """Показывает содержимое папки."""
        target = resolve_path(path)
        self._log(f"list_dir({target})")
        if not target.exists():
            return f"Папка не найдена: {target}"
        if not target.is_dir():
            return f"Указанный путь не является папкой: {target}"
        try:
            entries = sorted(
                target.iterdir(),
                key=lambda p: (not p.is_dir(), p.name.lower()),
            )
            if not entries:
                return f"Папка пуста: {target}"
            lines = [f"Содержимое {target} ({len(entries)} эл.):"]
            for entry in entries[:150]:
                if entry.is_dir():
                    lines.append(f"[DIR]  {entry.name}")
                else:
                    try:
                        size = entry.stat().st_size
                    except OSError:
                        size = 0
                    lines.append(f"[FILE] {entry.name} ({size} байт)")
            if len(entries) > 150:
                lines.append(f"... и ещё {len(entries) - 150} элементов.")
            return "\n".join(lines)
        except Exception as exc:
            return f"Ошибка просмотра папки {target}: {exc}"


# Быстрый локальный роутер без обращения к API (мгновенная реакция на базовые команды)
_OPEN_PREFIXES = (
    "открой ",
    "открыть ",
    "запусти ",
    "запустить ",
    "open ",
    "launch ",
    "start ",
)

_MUSIC_PREFIXES = (
    "поставь музыку ",
    "включи музыку ",
    "поставь ",
    "включи ",
    "сыграй ",
    "play music ",
    "play ",
)

_DIRECT_MUSIC_BLOCKERS = (
    "свет",
    "звук",
    "микрофон",
    "вайфай",
    "wifi",
    "bluetooth",
    "блютуз",
    "озвучку",
    "автоозвучку",
)


def try_fast_command(user_text: str, tools: UltronTools) -> str | None:
    """
    Проверяет, является ли команда простой и мгновенно выполнимой локально.
    Возвращает текст ответа или None, если запрос лучше отправить в Gemini.
    """
    text = user_text.strip()
    lowered = text.lower().rstrip(".!?")

    # Точное совпадение с коротким названием приложения (например, просто «ватсап»)
    if lowered in APP_ALIASES:
        return tools.open_app(lowered)

    # Команда «открой <приложение>»
    for prefix in _OPEN_PREFIXES:
        if lowered.startswith(prefix):
            target = lowered[len(prefix):].strip()
            # Сложные фразы вроде «открой файл readme и прочитай» отдаём в Gemini
            if len(target.split()) <= 3 and ("файл" not in target and "папк" not in target):
                if target in APP_ALIASES or any(k in target for k in ("whatsapp", "ватсап", "discord", "дискорд", "telegram", "телеграм", "powershell", "notepad", "блокнот", "проводник", "explorer", "chrome", "хром", "spotify", "спотифай")):
                    return tools.open_app(target)

    # Команда «поставь музыку <запрос>» / «включи <артиста>»
    for prefix in _MUSIC_PREFIXES:
        if lowered.startswith(prefix):
            query = text[len(prefix):].strip().rstrip(".!?")
            if not query:
                continue
            if any(b in query.lower() for b in _DIRECT_MUSIC_BLOCKERS):
                return None
            # Если сказано «включи ютуб» — открываем YouTube, иначе музыку
            if query.lower() in APP_ALIASES and query.lower() not in ("спотифай", "spotify"):
                return tools.open_app(query)
            return tools.play_music(query)

    return None
