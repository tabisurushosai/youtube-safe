#!/bin/bash
# run_gemini.sh: TODO 残タスクを Gemini CLI で自動消化
PROJ_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJ_DIR" || exit 1
mkdir -p logs

LOOP_COUNT=0
MAX_LOOPS=200  # 暴走防止 (約 200 * 6min = 20時間)

while [ $LOOP_COUNT -lt $MAX_LOOPS ]; do
  LOOP_COUNT=$((LOOP_COUNT + 1))
  REM=$(grep -c "^- \[ \]" TODO.md 2>/dev/null | head -1)
  REM=${REM:-0}

  if [ "$REM" -le 0 ]; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] TODO 全消化、ループ終了。"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] === COMPLETED ===" >> logs/gemini_$(date +%Y%m%d).log
    break
  fi

  echo "[$(date '+%Y-%m-%d %H:%M:%S')] [Loop $LOOP_COUNT] 残 $REM タスク、Gemini CLI 起動..." | tee -a logs/gemini_$(date +%Y%m%d).log

  gtimeout 600 gemini -p "Read SPEC.md (if exists) and TODO.md in this directory. Pick the FIRST unchecked TODO (line starting with '- [ ]'). Implement only ONE task. After implementing, update TODO.md to mark [x] for that task. Then commit with message 'T<id>: <task summary>'. Stack: Manifest V3, TypeScript+Vite, chrome.storage.local, chrome.i18n. Constraints: No external API except YouTube Data API (with user-supplied key in storage), no personal data collection, ads-free, minimum permissions. Do ONE task only this run." 2>&1 | tee -a logs/gemini_$(date +%Y%m%d).log
  RC=${PIPESTATUS[0]}

  if [ "$RC" -ne 0 ]; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Gemini エラー終了 (RC=$RC)、6分待機後リトライ..." | tee -a logs/gemini_$(date +%Y%m%d).log
    sleep 360
  else
    sleep 8
  fi
done

if [ $LOOP_COUNT -ge $MAX_LOOPS ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] === MAX_LOOPS reached, terminated ===" | tee -a logs/gemini_$(date +%Y%m%d).log
fi
