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
    for id in $(node check-tasks.mjs list); do
      echo "=== $id ==="
      blind "$id"
    done
    node verify-tasks.cjs "${TRIAL_FOLDER:-dist/V0.7.1/少儿编程教学平台}"
    bash review-chinese.sh rules
    ;;
  rules)
    node check-tasks.mjs
    {
      echo '只读下文，无工具。现在做第三轮核对。06、08、12 的新题与13、15只按设计检查，旧题 missing、shutter、wave 与其余11关按实际程序检查。以每关任务说明为独立题面，对照下方程序判定与设计参考，查找题面漏说的强制要求、多解被限制、时机顺序歧义。另分列中文流畅度、精确性问题。只报可定位的问题，区分旧题和新版设计，最多800字。'
      node check-tasks.mjs wiki
      cat src/festival.mjs src/trials.mjs src/world.mjs
      node -e 'const current=new Map([...require("./src/levels.json").levels,...require("./src/trials.json"),...require("./src/festival.json")].map(l=>[l.number,l])); for (const {id,number,roles,beats,actions,fixed,seeds,model,hint} of current.values())console.log(JSON.stringify({id,number,roles,beats,actions,fixed,seeds,model,hint}))'
      cat ../../01_wiki/课程设计/森林劲舞团课程设计-V0.7.1.md
    } | review
    ;;
  *) echo 'review-chinese.sh [all | blind ID | rules]' >&2; exit 2;;
esac
