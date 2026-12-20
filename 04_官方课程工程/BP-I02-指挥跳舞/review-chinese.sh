#!/bin/bash
# Only published exercise copy and synthetic examples. No saved drafts or learner data.
set -euo pipefail
cd "$(dirname "$0")"
review() {
  local result
  result=$(pi --no-tools --no-mcp --no-session --no-extensions --no-skills --no-context-files --model deepseek/deepseek-flash --thinking low -p) || return 1
  if [[ -z "$result" || "$result" == *DSML* ]]; then echo "未获得有效复核结果" >&2; return 1; fi
  printf '%s\n' "$result"
}
blind() {
  {
    echo '第一次看到下面的任务说明。只根据正文，用简短中文按时间顺序复述一套满足要求的实际动作，谁做什么，能在哪里自由选择。把你不得不猜的地方和可能导致误解的句子另列。无缺漏则写无。别补隐藏规则，别改稿。最多320字。'
    node check-tasks.mjs "$1"
  } | review
}
case "${1:-all}" in
  blind) blind "${2:?task id}";;
  all)
    node check-tasks.mjs
    for id in {1..16}; do
      echo "=== $id ==="
      blind "$id"
    done
    node verify-tasks.cjs "${TRIAL_FOLDER:-online}"
    bash review-chinese.sh rules
    ;;
  rules)
    node check-tasks.mjs
    {
      echo '只审以下16关现行任务正文，逐拍核对程序判定与参考解，重点检查必做内容未写、多解被拒、理解歧义。另列中文自然流畅度、表意精确性。分开报告阻断与建议，标明具体关号与原句，限900字。'
      for id in {1..16}; do echo "关 $id"; node check-tasks.mjs "$id"; done
      cat src/festival.mjs src/world.mjs
      node -e 'for(const l of [...require("./src/levels.json").levels.slice(0,5),...require("./src/festival.json")])console.log(JSON.stringify(l))'
    } | review
    ;;
  *) echo 'review-chinese.sh [all | blind ID | rules]' >&2; exit 2;;
esac
