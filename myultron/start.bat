@echo off
chcp 65001 >nul
cd /d "C:\Users\user\MyUltron"
if not exist ".venv\Scripts\activate.bat" (
    echo [MyUltron] Виртуальное окружение .venv не найдено.
    pause
    exit /b 1
)
call ".venv\Scripts\activate.bat"
python ultron.py
