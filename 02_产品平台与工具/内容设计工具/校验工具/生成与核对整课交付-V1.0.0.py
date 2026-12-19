"""从课程包生成家长说明底稿，或联合核对整课交付。只读输入，结果写标准输出。"""
import argparse
import base64
import json
from pathlib import Path
import re
import runpy
from urllib.parse import unquote, urlsplit

TOOLS = Path(__file__).resolve().parent
package_tools = runpy.run_path(str(TOOLS / '核对内容包-V0.1.3.py'))
Guide = runpy.run_path(str(TOOLS / '核对家长说明-V1.0.0.py'))['Guide']


class DeliveryGuide(Guide):
    """补充运行导航和图片来源检查。浏览器解码与人工验图仍单独执行。"""
    def __init__(self, page):
        super().__init__()
        self.folder = page.parent
        self.jump = None
        self.jumps = {}

    def handle_starttag(self, tag, attrs):
        super().handle_starttag(tag, attrs)
        a = dict(attrs)
        if self.article and tag == 'div' and 'jump' in a.get('class', '').split():
            self.jump = self.jumps.setdefault(self.article, [])
        if self.jump is not None and tag == 'a':
            self.jump.append(a.get('href'))
        if tag == 'img':
            src = a.get('src') or ''
            if src.startswith('data:image/'):
                header, _, data = src.partition(',')
                raw = base64.b64decode(data, validate=True) if header.endswith(';base64') else unquote(data)
                valid = bool(raw)
            else:
                ref = urlsplit(src)
                target = self.folder / unquote(ref.path)
                valid = (not ref.scheme and not ref.netloc and not ref.path.startswith('/')
                         and target.is_file() and target.stat().st_size > 0)
            if not valid:
                self.errors.append(f'{self.article or self.area} 缺少可离线使用的图片')

    def handle_endtag(self, tag):
        if tag in ('div', 'article'):
            self.jump = None
        super().handle_endtag(tag)

    def check_delivery(self, actual, meta):
        self.check(actual)
        for n, row in enumerate(actual, 1):
            key = f'l{n:02}'
            next_ref = f'#l{n+1:02}' if n < len(actual) else '#difficulty'
            if self.jumps.get(key) != ['#overview', next_ref]:
                self.errors.append(f'{key} 返回或下一关链接不符')
            design = meta.get('level_design', {}).get(row['id'], {})
            for field, source, pattern in [
                ('stars', '首通星数', r'首通\s*(\d+)\s*星'),
                ('difficulty', '建议难度', r'难度\s*(\d+)\s*/\s*5'),
            ]:
                values = re.findall(pattern, self.words(key))
                expected = row.get(field, design.get(source, {}).get('value'))
                if expected is not None and any(int(v) != expected for v in values):
                    self.errors.append(f'{key} {source}与运行关表或内容包不符')
        return self.errors


def load_course(folder):
    summary = package_tools['inspect_package'](folder)
    header = package_tools['header']
    manifest = next(folder.glob('内容包清单-*.md'))
    course = folder / header(manifest, ['course_file'])['course_file']
    rows = []
    for label, path in re.findall(r'\[([^\]\n]+)\]\((关卡/[^)]+\.md)\)', course.read_text(encoding='utf-8')):
        stable_id = header(folder / path, ['level_id'])['level_id']
        title = re.sub(r'^(?:第\s*\d+\s*关\s*|\d+\s+)', '', label.strip())
        rows.append({'id': stable_id, 'title': title})
    if len(rows) != summary['levels'] or len(rows) != len({r['id'] for r in rows}):
        raise ValueError('请检查课程总文件的关卡链接，每关应按地图顺序出现一次')
    return summary, rows


def draft(meta, rows):
    print(f"# {meta['course_id']} 家长说明底稿 · {meta['package_version']} · 待实跑和审核")
    print("\n## 本课新知\n\n先修、这次新增的决定、真实积木与最小例子、换一个条件、主线和挑战边界。")
    print("\n## 陪练\n\n除知识技能外练什么，哪关怎么练，家长看什么，何时等、帮或暂停。")
    print(f"\n## 关卡说明 · 共 {len(rows)} 关")
    for n, row in enumerate(rows, 1):
        print(f"\n### 第 {n} 关 {row['title']} · {row['id']}\n")
        print("- 关别、目标、首次开局和续搭区别、孩子自己决定什么、看什么。")
        print("- 先问一句。指哪里，比哪两样，先做什么。")
        print("- 正在尝试时怎样等，遇到什么才给下一句，何时停问。")
        print("- 核对答案。改哪里，保留什么，合法变式、流程图、原积木和结果图。")
        print("- 留证。实际错法与反馈、改后重跑、图源、盲读原答、中文复核与复测。")
    print("\n## 难度阶梯\n\n逐关写六维变化、关内参数和具体难处。")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('package', type=Path)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--draft', action='store_true', help='生成待填写底稿')
    mode.add_argument('--check', nargs=2, type=Path, metavar=('运行关表', '家长说明'))
    args = parser.parse_args()
    try:
        meta, rows = load_course(args.package)
        if args.draft:
            return draft(meta, rows)
        real, page = args.check
        actual = json.loads(real.read_text(encoding='utf-8'))
        if [(r['id'], r['title']) for r in rows] != [(r['id'], r['title']) for r in actual]:
            raise ValueError('课程包与运行关表的稳定 ID、关名或顺序不一致，请逐行比对')
        guide = DeliveryGuide(page)
        guide.feed(page.read_text(encoding='utf-8'))
        guide.close()
        errors = guide.check_delivery(actual, meta)
        if errors:
            raise ValueError('，'.join(errors))
        print(meta['course_id'], meta['package_version'], len(rows), '关，内容包、运行关表与家长说明结构一致。')
        print('仍需逐关实跑、独立盲读、中文复核、图文与手机验看。')
    except (ValueError, OSError, TypeError, KeyError, StopIteration) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
