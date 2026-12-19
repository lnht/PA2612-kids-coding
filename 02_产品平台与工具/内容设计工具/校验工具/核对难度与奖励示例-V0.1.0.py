"""以临时副本检验课程设计交接。合成值仅测格式，不作为课程建议或验收。"""
from pathlib import Path
from tempfile import TemporaryDirectory
import runpy
import shutil

tools = Path(__file__).resolve().parent
inspect = runpy.run_path(str(tools / "核对内容包-V0.1.3.py"))["inspect_package"]
source = tools.parents[2] / "04_官方课程工程/BP-I02-指挥跳舞/教学设计/森林劲舞团-V0.5.0"
table = """
## 难度与奖励

| 项目 | 数值 | 设计依据 |
|---|---|---|
| 建议难度 | 2 | 固定领舞，补全另一列的三拍 |
| 首通星数 | 1 | 奖励整段通过，排练不重复给星 |
"""


def test():
    old = inspect(source, True)
    assert old["levels"] == 12 and "level_design" not in old
    with TemporaryDirectory() as temp:
        dest = Path(temp) / "course"
        shutil.copytree(source, dest)
        manifest = next(dest.glob("内容包清单-*.md"))
        meta = manifest.read_text().replace("standard_version: V0.14.2", "standard_version: V0.14.3")
        manifest.write_text(meta)
        paths = sorted((dest / "关卡").glob("*.md"))
        target = paths[-1]
        body = target.read_text()
        for path in paths[:-1]:
            path.write_text(path.read_text() + table)

        def reject(label, data):
            target.write_text(body + data)
            try:
                inspect(dest)
            except ValueError as e:
                assert target.stem.split("-V")[0] + "：" in str(e), e
                print(label, "已拦截", e)
            else:
                raise AssertionError(label)

        reject("仅一关缺表", "")
        reject("空依据", table.replace("固定领舞，补全另一列的三拍", " "))
        reject("奖励依据占位", table.replace("奖励整段通过，排练不重复给星", "待补"))
        reject("缺首通星数", table.split("| 首通星数")[0])
        reject("复制理由", table.replace("奖励整段通过，排练不重复给星", "固定领舞，补全另一列的三拍"))
        reject("理由只改标点", table.replace("奖励整段通过，排练不重复给星", "固定领舞。补全另一列的 三拍！"))
        reject("同前", table.replace("奖励整段通过，排练不重复给星", "同前"))
        reject("表格断行", table.replace("| 首通星数", "\n| 首通星数"))
        reject("同一节出现两次", table + table)
        reject("重复项目", table.replace("首通星数", "建议难度"))
        reject("注释里的表", "<!--" + table + "-->")
        reject("代码中的表", "\n```md" + table + "```\n")
        for n in ("0", "6", "2.5", "五"):
            reject("难度 " + n, table.replace("| 2 |", "| " + n + " |"))
        for n in ("-1", "1.5", "一", ""):
            reject("奖励 " + n, table.replace("| 1 |", "| " + n + " |"))
        target.write_text(body + table)
        new = inspect(dest, True)
        assert len(new["level_design"]) == 12 and new["views"] == old["views"]
        assert new["level_design"]["wave"]["首通星数"]["value"] == 1
        print("旧包兼容、新包 12 关、两入口读稿一致")
        # 普通 Markdown 与结构化关混合交接。
        manifest.write_text(meta.replace(", wave]", "]"))
        body = "---\ncourse_id: BP-I02\nlevel_id: wave\nfile_version: V0.5.0\n---\n# 人浪\n"
        reject("普通关缺表", "")
        target.write_text(body + table.replace("| 2 |", "| 5 |").replace("| 1 |", "| 0 |").replace(
            "奖励整段通过，排练不重复给星", "只保存练习作品，不参与计星"))
        assert inspect(dest)["level_design"]["wave"]["首通星数"]["value"] == 0
        print("混合交接和零星练习通过")


if __name__ == "__main__":
    test()
