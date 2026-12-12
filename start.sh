#!/usr/bin/env bash
set -euo pipefail

export PORT="${PORT:-8000}"

# Запускаем Telegram-бота в фоне, если задан токен
if [ -n "${BOT_TOKEN:-${TG_BOT_TOKEN:-${TELEGRAM_BOT_TOKEN:-}}}" ]; then
  python3 bot/main.py &
fi

exec node --disable-warning=ExperimentalWarning server.js
