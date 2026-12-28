"""
MyUltron — лёгкий, быстрый голосовой и текстовый AI-ассистент для Windows (Python 3.13).
Расположение проекта: C:\\Users\\user\\MyUltron

Использует:
  - Google Gemini API (новый SDK `google-genai`, модель `gemini-2.5-flash`) + Function Calling
  - Опциональный фолбэк на локальную модель Ollama (`qwen3.5:2b`)
  - Офлайн-озвучку Windows (`pyttsx3`), БЕЗ Microsoft `edge-tts`
  - Push-to-talk микрофон (`SpeechRecognition`) с переключением RU / EN
  - Безопасное удаление строго в корзину (`send2trash`)
"""

from __future__ import annotations

import json
import os
import queue
import re
import threading
import time
import tkinter as tk
from tkinter import messagebox, scrolledtext
import urllib.error
import urllib.request

from google import genai
from google.genai import types
import pyttsx3
import speech_recognition as sr

from tools import UltronTools, try_fast_command

# ──────────────────────────────────────────────────────────────────────────────
# Основные настройки
# ──────────────────────────────────────────────────────────────────────────────
CONFIRM_DANGEROUS: bool = True  # True — спрашивать подтверждение перед удалением/опасным PS
GEMINI_MODEL: str = "gemini-2.5-flash"  # Для новых ключей можно заменить на "gemini-3.5-flash-lite"
OLLAMA_URL: str = "http://localhost:11434/api/chat"
OLLAMA_MODEL: str = "qwen3.5:2b"
MAX_TOOL_STEPS: int = 6

SYSTEM_PROMPT = (
    "Ты — Панда, спокойный, дружелюбный и очень шустрый AI-ассистент для Windows. "
    "Отвечай всегда только на русском языке, кратко, естественно и по делу, как живой помощник. "
    "Не используй эмодзи, смайлики и markdown-разметку (звёздочки, решётки, обратные кавычки), чтобы ответы чисто звучали вслух. "
    "Понимай русский, английский и смешанную речь (включая транслит названий песен, артистов и программ). "
    "Оригинальные английские названия песен, артистов и программ сохраняй как есть. "
    "Если пользователь просит выполнить действие на ПК (открыть программу, включить музыку, "
    "запустить PowerShell, прочитать, изменить, создать, просмотреть или удалить файл) — "
    "сразу вызывай подходящий инструмент, не ограничивайся текстовым советом."
)

# Палитра японского тушевого стиля под обои Фудзияма и красное солнце
BG_ROOT = "#0B0809"
BG_SURFACE = "#120E0F"
BG_INPUT = "#1A1415"
BORDER = "#33282A"
TEXT_PRIMARY = "#F6F2ED"
TEXT_MUTED = "#B7AEA5"
ACCENT = "#DC2626"
ACCENT_TEXT = "#FFFFFF"
ACCENT_HOVER = "#B91C1C"
STATUS_READY = "#E7DFD6"
STATUS_LISTEN = "#F59E0B"
STATUS_RUN = "#EF4444"


def _enable_windows_dpi() -> None:
    """Чёткий шрифт на HiDPI-экранах Windows."""
    try:
        import ctypes

        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass


class OfflineTTSWorker:
    """Отдельный поток для офлайн-озвучки Windows через pyttsx3 (SAPI5)."""

    def __init__(self) -> None:
        self._queue: queue.Queue[str | None] = queue.Queue()
        self._thread = threading.Thread(target=self._run, daemon=True)
        self._thread.start()

    def speak(self, text: str) -> None:
        clean = self._clean_text_for_speech(text)
        if clean:
            self._queue.put(clean[:700])

    def stop(self) -> None:
        self._queue.put(None)

    @staticmethod
    def _clean_text_for_speech(text: str) -> str:
        text = re.sub(r"```[\s\S]*?```", " ", text)
        text = re.sub(r"`([^`]+)`", r"\1", text)
        text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
        text = re.sub(
            r"\b(?:https?|whatsapp|spotify)://[^\s)]*",
            lambda m: (re.search(r"[.,;!?]+$", m.group(0)) or re.match(r"", "")).group(0),
            text,
            flags=re.IGNORECASE,
        )
        text = re.sub(
            r"\b(?:web\.whatsapp\.com|music\.youtube\.com|youtube\.com)[^\s)]*",
            lambda m: (re.search(r"[.,;!?]+$", m.group(0)) or re.match(r"", "")).group(0),
            text,
            flags=re.IGNORECASE,
        )
        text = re.sub(r"[A-Za-z]:\\(?:[^\\\s\"'),;]+\\)+([^\\\s\"'),;]+)", r"\1", text)
        text = re.sub(r"[*_~#>|]+", " ", text)
        text = re.sub(r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f]", "", text)
        text = re.sub(r"\(\s*(?:или|и|,|/|\s)*\)", "", text, flags=re.IGNORECASE)
        text = re.sub(r"\s+([,.!?;:])", r"\1", text)
        return re.sub(r"\s+", " ", text).strip()

    @staticmethod
    def _create_engine():
        engine = pyttsx3.init()
        engine.setProperty("rate", 165)
        # Автоматически выбираем русский голос Windows, если установлен
        voices = engine.getProperty("voices") or []
        for voice in voices:
            info = f"{getattr(voice, 'id', '')} {getattr(voice, 'name', '')}".lower()
            if any(tag in info for tag in ("russian", "ru-ru", "ru_ru", "irina", "pavel", "elena")):
                engine.setProperty("voice", voice.id)
                break
        return engine

    def _run(self) -> None:
        engine = None
        try:
            engine = self._create_engine()
        except Exception:
            engine = None

        while True:
            item = self._queue.get()
            if item is None:
                break
            if engine is None:
                continue
            try:
                engine.say(item)
                engine.runAndWait()
            except Exception:
                # Переинициализация SAPI5 с повторным выбором русского голоса и скорости
                try:
                    engine = self._create_engine()
                    engine.say(item)
                    engine.runAndWait()
                except Exception:
                    pass


class UltronBrain:
    """Оркестратор запросов: fast-path -> Gemini (google-genai) -> Ollama fallback."""

    def __init__(self, tools: UltronTools) -> None:
        self.tools = tools
        self.api_key = os.environ.get("GEMINI_API_KEY", "").strip()
        self.client = genai.Client(api_key=self.api_key) if self.api_key else None
        self.history: list[types.Content] = []
        self._ollama_history: list[dict[str, str]] = []
        self._tool_map = {
            "open_app": self.tools.open_app,
            "play_music": self.tools.play_music,
            "run_powershell": self.tools.run_powershell,
            "read_file": self.tools.read_file,
            "edit_file": self.tools.edit_file,
            "write_file": self.tools.write_file,
            "delete_file": self.tools.delete_file,
            "list_dir": self.tools.list_dir,
        }
        self._declarations = list(self._tool_map.values())

    def reset(self) -> None:
        self.history.clear()
        self._ollama_history.clear()

    def ask(self, user_text: str) -> str:
        # 1. Мгновенный локальный fast-path
        fast_result = try_fast_command(user_text, self.tools)
        if fast_result is not None:
            return fast_result

        # 2. Основной движок — Google Gemini API (google-genai)
        if self.client is not None:
            try:
                return self._ask_gemini(user_text)
            except Exception as exc:
                self.tools._log(f"Gemini недоступен ({exc}), пробую Ollama...")

        # 3. Опциональный фолбэк — локальная модель Ollama (qwen3.5:2b)
        return self._ask_ollama(user_text)

    def _ask_gemini(self, user_text: str) -> str:
        assert self.client is not None
        self.history.append(
            types.Content(role="user", parts=[types.Part.from_text(text=user_text)])
        )
        # Ограничиваем контекст для скорости и экономии токенов
        if len(self.history) > 24:
            self.history = self.history[-24:]

        config = types.GenerateContentConfig(
            system_instruction=SYSTEM_PROMPT,
            tools=self._declarations,
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
            temperature=0.3,
        )

        final_text = ""
        for _ in range(MAX_TOOL_STEPS):
            response = self.client.models.generate_content(
                model=GEMINI_MODEL,
                contents=self.history,
                config=config,
            )

            candidate = response.candidates[0] if response.candidates else None
            if candidate and candidate.content:
                self.history.append(candidate.content)

            fn_calls = response.function_calls or []
            if not fn_calls:
                final_text = (response.text or "").strip()
                break

            fn_response_parts: list[types.Part] = []
            for call in fn_calls:
                name = call.name or ""
                args = dict(call.args or {})
                fn = self._tool_map.get(name)
                if fn is None:
                    result = f"Неизвестный инструмент: {name}"
                else:
                    try:
                        result = fn(**args)
                    except TypeError as exc:
                        result = f"Неверные аргументы для {name}: {exc}"
                    except Exception as exc:
                        result = f"Ошибка выполнения {name}: {exc}"
                fn_response_parts.append(
                    types.Part.from_function_response(
                        name=name,
                        response={"result": str(result)},
                    )
                )

            self.history.append(types.Content(role="user", parts=fn_response_parts))

        return final_text or "Выполнено."

    def _ask_ollama(self, user_text: str) -> str:
        self._ollama_history.append({"role": "user", "content": user_text})
        if len(self._ollama_history) > 12:
            self._ollama_history = self._ollama_history[-12:]

        payload = {
            "model": OLLAMA_MODEL,
            "stream": False,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                *self._ollama_history,
            ],
        }
        req = urllib.request.Request(
            OLLAMA_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            answer = (data.get("message", {}).get("content") or "").strip()
            if answer:
                self._ollama_history.append({"role": "assistant", "content": answer})
                self.tools._log(f"ollama({OLLAMA_MODEL}): ok")
                return answer
            return "Ollama вернула пустой ответ."
        except urllib.error.URLError:
            if not self.api_key:
                return (
                    "Не задан GEMINI_API_KEY, а локальная Ollama не запущена. "
                    "Установи переменную GEMINI_API_KEY или запусти Ollama с моделью qwen3.5:2b."
                )
            return "Нет ответа от Gemini API и локальной Ollama."
        except Exception as exc:
            return f"Ошибка фолбэка Ollama: {exc}"


class MyUltronApp:
    """Минималистичное тёмное окно Tkinter для ассистента MyUltron."""

    def __init__(self, root: tk.Tk) -> None:
        self.root = root
        self.root.title("MyUltron")
        self.root.geometry("920x620")
        self.root.minsize(720, 480)
        self.root.configure(bg=BG_ROOT)

        self.tts = OfflineTTSWorker()
        self.recognizer = sr.Recognizer()
        self.mic_lang = tk.StringVar(value="RU")
        self.auto_tts = tk.BooleanVar(value=True)
        self._busy = False
        self._listening = False
        self._log_visible = False

        self.tools = UltronTools(
            confirm_dangerous=CONFIRM_DANGEROUS,
            on_log=lambda msg: self.root.after(0, self._append_log, msg),
            on_confirm=self._confirm_from_thread,
        )
        self.brain = UltronBrain(self.tools)

        self._build_ui()
        self._append_message(
            "Панда",
            "Привет, я Панда! Готов к работе — понимаю русский, английский и смешанные команды.",
        )
        if not self.brain.api_key:
            self._append_log("ВНИМАНИЕ: GEMINI_API_KEY не найден (доступны fast-path и Ollama)")
        else:
            self._append_log(f"Gemini SDK готов ({GEMINI_MODEL})")

        self.root.protocol("WM_DELETE_WINDOW", self._on_close)

    def _build_ui(self) -> None:
        # Верхняя панель статуса и настроек
        header = tk.Frame(self.root, bg=BG_SURFACE, height=52)
        header.pack(fill=tk.X, side=tk.TOP)
        header.pack_propagate(False)

        title = tk.Label(
            header,
            text="Панда · MyUltron",
            font=("Segoe UI", 13, "bold"),
            fg=TEXT_PRIMARY,
            bg=BG_SURFACE,
        )
        title.pack(side=tk.LEFT, padx=(18, 12))

        self.status_label = tk.Label(
            header,
            text="READY",
            font=("Consolas", 10, "bold"),
            fg=STATUS_READY,
            bg=BG_SURFACE,
        )
        self.status_label.pack(side=tk.LEFT)

        # Кнопка показа/скрытия журнала действий
        self.log_toggle_btn = tk.Button(
            header,
            text="Журнал",
            font=("Segoe UI", 9),
            fg=TEXT_MUTED,
            bg=BG_INPUT,
            activebackground=BORDER,
            activeforeground=TEXT_PRIMARY,
            relief=tk.FLAT,
            highlightbackground=BORDER,
            highlightthickness=1,
            padx=10,
            pady=3,
            cursor="hand2",
            command=self._toggle_log,
        )
        self.log_toggle_btn.pack(side=tk.RIGHT, padx=(6, 16))

        # Переключатель авто-озвучки
        tts_check = tk.Checkbutton(
            header,
            text="Авто-озвучка",
            variable=self.auto_tts,
            font=("Segoe UI", 9),
            fg=TEXT_PRIMARY,
            bg=BG_SURFACE,
            selectcolor=BG_INPUT,
            activebackground=BG_SURFACE,
            activeforeground=TEXT_PRIMARY,
            bd=0,
            highlightthickness=0,
        )
        tts_check.pack(side=tk.RIGHT, padx=(8, 6))

        # Компактный переключатель языка микрофона RU / EN
        lang_frame = tk.Frame(header, bg=BG_INPUT, highlightbackground=BORDER, highlightthickness=1)
        lang_frame.pack(side=tk.RIGHT, padx=8, pady=12)

        self.btn_ru = tk.Button(
            lang_frame,
            text="RU",
            font=("Consolas", 9, "bold"),
            width=4,
            relief=tk.FLAT,
            bd=0,
            cursor="hand2",
            command=lambda: self._set_lang("RU"),
        )
        self.btn_ru.pack(side=tk.LEFT)

        self.btn_en = tk.Button(
            lang_frame,
            text="EN",
            font=("Consolas", 9, "bold"),
            width=4,
            relief=tk.FLAT,
            bd=0,
            cursor="hand2",
            command=lambda: self._set_lang("EN"),
        )
        self.btn_en.pack(side=tk.LEFT)
        self._set_lang("RU")

        tk.Frame(self.root, bg=BORDER, height=1).pack(fill=tk.X)

        # Основная область: чат слева, короткий журнал действий справа
        body = tk.Frame(self.root, bg=BG_ROOT)
        body.pack(fill=tk.BOTH, expand=True, padx=14, pady=12)

        self.chat_wrap = tk.Frame(body, bg=BG_SURFACE, highlightbackground=BORDER, highlightthickness=1)
        self.chat_wrap.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)

        self.chat = scrolledtext.ScrolledText(
            self.chat_wrap,
            wrap=tk.WORD,
            font=("Segoe UI", 10),
            bg=BG_SURFACE,
            fg=TEXT_PRIMARY,
            insertbackground=TEXT_PRIMARY,
            bd=0,
            padx=16,
            pady=14,
            state=tk.DISABLED,
        )
        self.chat.pack(fill=tk.BOTH, expand=True)
        self.chat.tag_configure("user_name", foreground=TEXT_MUTED, font=("Segoe UI", 9, "bold"))
        self.chat.tag_configure("bot_name", foreground=TEXT_PRIMARY, font=("Segoe UI", 9, "bold"))
        self.chat.tag_configure("msg", foreground="#E4E4E7", font=("Segoe UI", 10))

        self.log_wrap = tk.Frame(body, bg=BG_SURFACE, width=260, highlightbackground=BORDER, highlightthickness=1)
        self.log_wrap.pack_propagate(False)

        log_title = tk.Label(
            self.log_wrap,
            text="Журнал действий",
            font=("Segoe UI", 9, "bold"),
            fg=TEXT_MUTED,
            bg=BG_SURFACE,
            anchor="w",
        )
        log_title.pack(fill=tk.X, padx=10, pady=(10, 4))

        self.action_log = scrolledtext.ScrolledText(
            self.log_wrap,
            wrap=tk.WORD,
            font=("Consolas", 8),
            bg=BG_SURFACE,
            fg=TEXT_MUTED,
            bd=0,
            padx=10,
            pady=4,
            state=tk.DISABLED,
        )
        self.action_log.pack(fill=tk.BOTH, expand=True)

        # Нижняя панель ввода
        composer = tk.Frame(self.root, bg=BG_ROOT)
        composer.pack(fill=tk.X, side=tk.BOTTOM, padx=14, pady=(0, 14))

        self.entry = tk.Entry(
            composer,
            font=("Segoe UI", 11),
            bg=BG_INPUT,
            fg=TEXT_PRIMARY,
            insertbackground=TEXT_PRIMARY,
            relief=tk.FLAT,
            highlightbackground=BORDER,
            highlightcolor=ACCENT,
            highlightthickness=1,
        )
        self.entry.pack(side=tk.LEFT, fill=tk.X, expand=True, ipady=9, padx=(0, 8))
        self.entry.bind("<Return>", lambda _e: self._on_send())
        self.entry.focus_set()

        self.mic_btn = tk.Button(
            composer,
            text="Микрофон",
            font=("Segoe UI", 10, "bold"),
            fg=TEXT_PRIMARY,
            bg=BG_INPUT,
            activebackground="#242A38",
            activeforeground=TEXT_PRIMARY,
            relief=tk.FLAT,
            highlightbackground=BORDER,
            highlightthickness=1,
            padx=14,
            pady=7,
            cursor="hand2",
            command=self._on_mic_click,
        )
        self.mic_btn.pack(side=tk.LEFT, padx=(0, 8))

        self.send_btn = tk.Button(
            composer,
            text="Отправить",
            font=("Segoe UI", 10, "bold"),
            fg=ACCENT_TEXT,
            bg=ACCENT,
            activebackground=ACCENT_HOVER,
            activeforeground=ACCENT_TEXT,
            relief=tk.FLAT,
            bd=0,
            padx=18,
            pady=8,
            cursor="hand2",
            command=self._on_send,
        )
        self.send_btn.pack(side=tk.LEFT)

    def _toggle_log(self) -> None:
        if self._log_visible:
            self.log_wrap.pack_forget()
            self.chat_wrap.pack_configure(padx=0)
            self.log_toggle_btn.configure(fg=TEXT_MUTED)
            self._log_visible = False
        else:
            self.chat_wrap.pack_configure(padx=(0, 10))
            self.log_wrap.pack(side=tk.RIGHT, fill=tk.Y)
            self.log_toggle_btn.configure(fg=TEXT_PRIMARY)
            self._log_visible = True

    def _set_lang(self, lang: str) -> None:
        self.mic_lang.set(lang)
        if lang == "RU":
            self.btn_ru.configure(bg=ACCENT, fg=ACCENT_TEXT)
            self.btn_en.configure(bg=BG_INPUT, fg=TEXT_MUTED)
        else:
            self.btn_en.configure(bg=ACCENT, fg=ACCENT_TEXT)
            self.btn_ru.configure(bg=BG_INPUT, fg=TEXT_MUTED)

    def _set_status(self, text: str, color: str) -> None:
        self.status_label.configure(text=text, fg=color)

    def _append_message(self, sender: str, text: str) -> None:
        self.chat.configure(state=tk.NORMAL)
        tag = "user_name" if sender == "Вы" else "bot_name"
        self.chat.insert(tk.END, f"{sender}\n", tag)
        self.chat.insert(tk.END, f"{text}\n\n", "msg")
        self.chat.see(tk.END)
        self.chat.configure(state=tk.DISABLED)

    def _append_log(self, text: str) -> None:
        stamp = time.strftime("%H:%M:%S")
        self.action_log.configure(state=tk.NORMAL)
        self.action_log.insert(tk.END, f"[{stamp}] {text}\n")
        self.action_log.see(tk.END)
        self.action_log.configure(state=tk.DISABLED)

    def _confirm_from_thread(self, title: str, detail: str) -> bool:
        """Безопасный вызов окна подтверждения в главном потоке Tkinter."""
        result = {"approved": False}
        event = threading.Event()

        def ask() -> None:
            result["approved"] = messagebox.askyesno(title, detail, parent=self.root)
            event.set()

        self.root.after(0, ask)
        event.wait()
        return result["approved"]

    def _on_send(self) -> None:
        if self._busy:
            return
        text = self.entry.get().strip()
        if not text:
            return
        self.entry.delete(0, tk.END)
        self._dispatch_prompt(text)

    def _dispatch_prompt(self, text: str) -> None:
        self._busy = True
        self._append_message("Вы", text)
        self._set_status("ВЫПОЛНЯЮ...", STATUS_RUN)
        self.send_btn.configure(state=tk.DISABLED)
        self.mic_btn.configure(state=tk.DISABLED)

        def worker() -> None:
            try:
                answer = self.brain.ask(text)
            except Exception as exc:
                answer = f"Произошла ошибка: {exc}"
            self.root.after(0, self._finish_prompt, answer)

        threading.Thread(target=worker, daemon=True).start()

    def _finish_prompt(self, answer: str) -> None:
        self._append_message("Панда", answer)
        if self.auto_tts.get():
            self.tts.speak(answer)
        self._set_status("READY", STATUS_READY)
        self.send_btn.configure(state=tk.NORMAL)
        self.mic_btn.configure(state=tk.NORMAL)
        self._busy = False

    def _on_mic_click(self) -> None:
        if self._busy or self._listening:
            return
        self._listening = True
        lang_code = "ru-RU" if self.mic_lang.get() == "RU" else "en-US"
        self._set_status("СЛУШАЮ...", STATUS_LISTEN)
        self.mic_btn.configure(bg="#D97706", text="Слушаю...")
        self.send_btn.configure(state=tk.DISABLED)

        def listen_worker() -> None:
            recognized: str | None = None
            err: str | None = None
            try:
                with sr.Microphone() as source:
                    self.recognizer.adjust_for_ambient_noise(source, duration=0.4)
                    audio = self.recognizer.listen(source, timeout=6, phrase_time_limit=12)
                recognized = self.recognizer.recognize_google(audio, language=lang_code)
            except sr.WaitTimeoutError:
                err = "Речь не обнаружена."
            except sr.UnknownValueError:
                err = "Не удалось распознать фразу."
            except sr.RequestError as exc:
                err = f"Ошибка сервиса распознавания: {exc}"
            except Exception as exc:
                err = f"Ошибка микрофона: {exc}"

            self.root.after(0, self._finish_mic, recognized, err)

        threading.Thread(target=listen_worker, daemon=True).start()

    def _finish_mic(self, text: str | None, err: str | None) -> None:
        self._listening = False
        self.mic_btn.configure(bg=BG_INPUT, text="Микрофон")
        self.send_btn.configure(state=tk.NORMAL)

        if text:
            self._append_log(f"STT ({self.mic_lang.get()}): {text}")
            self._dispatch_prompt(text)
        else:
            if err:
                self._append_log(f"STT: {err}")
            self._set_status("READY", STATUS_READY)

    def _on_close(self) -> None:
        self.tts.stop()
        self.root.destroy()


def main() -> None:
    _enable_windows_dpi()
    root = tk.Tk()
    MyUltronApp(root)
    root.mainloop()


if __name__ == "__main__":
    main()
