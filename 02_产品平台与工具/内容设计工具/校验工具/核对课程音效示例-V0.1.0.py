"""Use temporary copies of a historical package and the course artwork, never modify either."""
from pathlib import Path
from tempfile import TemporaryDirectory
import runpy
import shutil

tools = Path(__file__).resolve().parent
course = tools.parents[2] / "04_官方课程工程/BP-I03-星光印刷坊"
inspect = runpy.run_path(str(tools / "核对内容包-V0.1.2.py"))["inspect_package"]
source = course / "教学设计/星光印刷坊-V0.2.0"
art = course / "src/wordmark-V0.2.1.svg"


def test():
    old = inspect(source, True)
    assert "course_logo" not in old and old["levels"] == 14
    with TemporaryDirectory() as temp:
        dest = Path(temp) / "example"
        shutil.copytree(source, dest)
        manifest = next(dest.glob("内容包清单-*.md"))
        overview = next(dest.glob("课程总文件-*.md"))
        original = overview.read_text()
        logo = dest / art.name
        files = manifest.read_text().replace("V0.14.0", "V0.14.2")
        files += f"\n|课程 Logo| [原图]({art.name}) | V0.2.1 |\n"
        manifest.write_text(files)
        shutil.copyfile(art, logo)
        entry = (
            "| course-logo | 地图、任务、编程，返回地图 | 星光印刷坊 | "
            "项目原创笑脸印刷机与金星，紧凑版取左侧方形 | "
            f"[横版]({art.name}) [图标]({art.name}) | 星光印刷坊，返回关卡地图 |"
        )

        audio = "| sound-stamp | 真正印出，空转不响 | 轻落章，数重复次数 | 每枚一次，切关停 | 画面印迹 | 自制 stamp |"
        def case(label, row, error=None):
            overview.write_text(original.replace("## C09 课程资源", "## C09 课程资源\n\n" + row))
            try:
                result = inspect(dest, True)
            except ValueError as e:
                if not error or error not in str(e):
                    raise
            else:
                assert error is None, label
                assert set(result["course_logo"]) == {"横版", "图标"}
                shared = len(set(result["course_logo"].values())) == 1
                assert any("共用原图" in item for item in result["logo_manual_review"]) == shared
                assert result["views"] == old["views"]
            print("通过", label)

        case("缺音效",entry,"音效表")
        case("重复音效",entry+"\n"+audio+"\n"+audio,"重复")
        case("缺静音表现",entry+"\n"+audio.replace("画面印迹",""),"六项")
        entry += "\n"+audio
        case("同图两用，逐关读稿不变", entry)
        case("漏填", audio, "course-logo")
        case("重复登记", entry + "\n" + entry.split("\n")[0], "course-logo")
        case("只交横版", entry.split("[图标]")[0] + " | 星光印刷坊 |\n"+audio, "图标")
        case("漏课名", entry.replace("星光印刷坊，", ""), "可访问名称")
        case("有占位", entry.replace("项目原创", "待补"), "占位")
        case("错误引用", entry.replace(art.name, "漏交-V0.2.1.svg"), "缺件")
        case("外部路径", entry.replace(art.name, "../课外-V0.2.1.svg"), "越界")
        logo.write_text("<svg/>")
        case("空图", entry, "无效")
        logo.unlink()
        case("已列但缺文件", entry, "缺件")
        shutil.copyfile(art, logo)
        icon = dest / "图标-V0.2.1.svg"
        # Duplicate bytes only test paths and counts, not the compact rendering.
        shutil.copyfile(art, icon)
        pair = entry.replace("[图标](" + art.name, "[图标](" + icon.name)
        case("未列第二份文件", pair, "漏列")
        manifest.write_text(files + f"|图标| [紧凑版]({icon.name}) | V0.2.1 |\n")
        case("分别交付", pair)
        manifest.write_text(files + f"|图标| [紧凑版]({icon.name}) | V0.2.0 |\n")
        case("版本不符", pair, "版本不符")


if __name__ == "__main__":
    test()
