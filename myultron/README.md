# MyUltron (Windows · Python 3.13)

Лёгкий голосовой и текстовый AI-ассистент с управлением Windows через Google Gemini (`google-genai`, `gemini-2.5-flash`) и Function Calling, мгновенным локальным роутером команд, опциональным фолбэком на Ollama (`qwen3.5:2b`) и офлайн-озвучкой через `pyttsx3`.

## 1. Создание папки и `.venv`

```powershell
mkdir C:\Users\user\MyUltron
cd C:\Users\user\MyUltron
py -3.13 -m venv .venv
.\.venv\Scripts\Activate.ps1
```

## 2. Установка библиотек

```powershell
pip install -U pip
pip install google-genai SpeechRecognition pyttsx3 send2trash pyaudio
```

> Если `pyaudio` на Python 3.13 не соберётся из исходников, установите через `pip install pipwin && pipwin install pyaudio` либо скачайте готовый `.whl` под `cp313-win_amd64`.

## 3. Настройка `GEMINI_API_KEY`

Постоянно для текущего пользователя Windows:

```powershell
setx GEMINI_API_KEY "ВАШ_КЛЮЧ_GEMINI"
```

После `setx` перезапустите PowerShell. Для одного сеанса:

```powershell
$env:GEMINI_API_KEY = "ВАШ_КЛЮЧ_GEMINI"
```

## 4. Опционально: локальный фолбэк Ollama

```powershell
ollama pull qwen3.5:2b
```

## 5. Запуск

```powershell
python ultron.py
```

Или двойным кликом по `start.bat`.

## Безопасность

- В начале `ultron.py` находится настройка `CONFIRM_DANGEROUS = True`.
- Удаление файлов выполняется строго через корзину Windows (`send2trash`).
- Изменение и удаление системных путей (`C:\Windows`, `C:\Program Files`, `System32` и др.) заблокировано.
