"""Build the localized course pages with Python 3, using only the standard library."""
from functools import lru_cache
import gzip
import hashlib
from html import escape
import json
from pathlib import Path
from string import Template
from urllib.parse import urlencode
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

import diagram_course
import trace_course

ROOT = Path(__file__).resolve().parent
TEMPLATES = ROOT / 'templates'
PAGE = Template((TEMPLATES / 'page.html').read_text())
CATALOG = Template((TEMPLATES / 'catalog.html').read_text())
LESSON = Template((TEMPLATES / 'lesson.html').read_text())
PICKER = (TEMPLATES / 'picker.html').read_text()
SITE = 'https://wikifig.github.io'
ADSENSE_META = '<meta name="google-adsense-account" content="ca-pub-7821784469210490">'
SOURCE = 'https://www.w3schools.com/html/default.asp'
TOPIC = Template((TEMPLATES / 'topic.html').read_text())
DEMO = Template((TEMPLATES / 'topic-demo.html').read_text())
RTL_SCRIPTS = {'Arab', 'Hebr', 'Nkoo', 'Thaa', 'Adlm', 'Rohg', 'Syrc'}
RTL_LANGUAGES = {'ar', 'ckb', 'dv', 'fa', 'he', 'ps', 'sd', 'ug', 'ur', 'yi', 'bal'}
PLATE = (TEMPLATES / 'html-tree.html').read_text()

def load(path):
    return json.loads(path.read_text())

def link(url, title, cls=''):
    return f'<a class="{cls}" href="{escape(url)}">{escape(title)}</a>'

def write(route, html):
    dest = ROOT.parent / route.strip('/') / 'index.html'
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(html)

@lru_cache(maxsize=None)
def asset_url(name):
    revision = hashlib.sha256((ROOT / 'assets' / name).read_bytes()).hexdigest()[:12]
    return f'/w3school/assets/{name}?v={revision}'

def lesson_assets(script_name, grammar):
    if script_name in ('catalog.js', 'diagram.js'):
        return f'<script defer src="{asset_url(script_name)}"></script>'
    if script_name == 'trace.js':
        extra = f'<script defer src="{asset_url(grammar)}"></script>\n' if grammar else ''
        return (f'<link rel="stylesheet" href="{asset_url("trace.css")}">\n'
                f'<script defer data-manual src="{asset_url("vendor/prism/prism.min.js")}"></script>\n'
                f'{extra}<script defer src="{asset_url(script_name)}"></script>')
    return f'<script defer src="/w3school/assets/{script_name}"></script>' if script_name else ''

def site_footer(tag):
    if tag == 'zh-Hans':
        return '<footer class="site-footer" lang="zh-Hans"><a href="/about/#zh">关于 WikiFig</a><a href="/privacy/#zh">隐私政策</a></footer>'
    if tag == 'zh-Hant':
        return '<footer class="site-footer" lang="zh-Hant"><a href="/about/#zh">關於 WikiFig</a><a href="/privacy/#zh">隱私政策</a></footer>'
    return '<footer class="site-footer" lang="en" dir="ltr"><a href="/about/">About WikiFig</a><a href="/privacy/">Privacy policy</a></footer>'

def page(tag, route, title, description, crumbs, body, script_name=None, entry_suffix=None, fallback=False, stylesheet=None, grammar=None):
    parts = tag.split('-')
    rtl = any(part in RTL_SCRIPTS for part in parts) or parts[0] in RTL_LANGUAGES
    nav = ' <span aria-hidden="true">/</span> '.join(link(url, label) for url, label in crumbs)
    canonical = route.replace('/w3school/' + tag + '/', '/w3school/en/', 1) if fallback else route
    meta = ADSENSE_META + ('\n<meta name="robots" content="noindex,follow">' if fallback else '')
    course_css = asset_url('course.css') if script_name == 'trace.js' else '/w3school/assets/course.css'
    write(route, PAGE.substitute(course_css=course_css, adsense_meta=meta, language=tag, direction='rtl' if rtl else 'ltr',
        title=escape(title), description=escape(description), route=canonical, breadcrumbs=nav,
        picker=PICKER, footer=site_footer(tag), body=body, body_attrs='' if entry_suffix is None else f' data-entry="{escape(entry_suffix)}"', script=((f'<link rel="stylesheet" href="{asset_url(stylesheet)}">\n' if stylesheet else '') + lesson_assets(script_name, grammar))))

def overview(course, t, base):
    lessons = course['lessons']
    copy_language = ' lang="en" dir="auto"' if t.get('_english') else ''
    cover = trace_course.cover(course) if course.get('format') == 'trace' else PLATE
    if course.get('format') == 'diagram':
        cover = diagram_course.flow(course['cover'], len(course['cover']) - 1)
    hero = (f'<div class="spread"><div><h1{copy_language}>{escape(t["title"])}</h1><p class="lead"{copy_language}>{escape(t["intro"])}</p>'
            + link(base + lessons[0]['id'] + '/', t['start'], 'cta') + '</div>' + cover + '</div>')
    atlas = []
    for group in course['groups']:
        basics = [link(base + lesson['id'] + '/', t[lesson['id']]) for lesson in lessons
                  if lesson['group'] == group and 'topics' not in lesson]
        if basics:
            atlas.append(f'<section><h3>{escape(t[group])}</h3><div>{"".join(basics)}</div></section>')
    for lesson in lessons:
        if 'topics' in lesson:
            key = lesson['id']
            anchors = [link(base + key + '/#' + topic['id'], t[key + '.' + topic['id']]) for topic in lesson['topics']]
            atlas.append(f'<section><h3{copy_language}>{link(base + key + "/", t[key])}</h3><div{copy_language}>{"".join(anchors)}</div></section>')
    index = (f'<section class="atlas-index"><h2>{escape(t["contents"])}</h2>{"".join(atlas)}</section>' if atlas else '')
    if course.get('format') == 'trace':
        hero += (f'<details class="course-run"><summary>{escape(t["localRun"])}</summary>'
                 f'<pre dir="ltr"><code>{escape(course["run"])}</code></pre></details>')
    return hero + index + f'<p class="reference">{escape(t["source"])} · {link(course.get("reference", SOURCE), course.get("referenceLabel", "W3Schools HTML"))}</p>'

def course_layout(course, t, base, body, active=None):
    copy_language = ' lang="en" dir="auto"' if t.get('_english') else ''
    def item(url, label, current, number=''):
        state = ' aria-current="page"' if current else ''
        ordinal = f'<span class="ordinal">{number}</span>' if number else ''
        return f'<a class="lesson-link" href="{url}"{state}>{ordinal}<span{copy_language if number else ""}>{escape(label)}</span></a>'

    sections = [item(base, t['courseHome'], active is None)]
    for group in course['groups']:
        rows = []
        for num, lesson in enumerate(course['lessons'], 1):
            if lesson['group'] == group:
                key = lesson['id']
                rows.append(item(base + key + '/', t[key], key == active, f'{num:02}'))
                if key == active and 'topics' in lesson:
                    anchors = ''.join(link('#' + topic['id'], t[key + '.' + topic['id']]) for topic in lesson['topics'])
                    rows.append(f'<div class="topic-links" role="group" aria-label="{escape(t["atlasTopics"])}"{copy_language}>{anchors}</div>')
        sections.append(f'<section><h3>{escape(t[group])}</h3>{"".join(rows)}</section>')
    title = escape(t['contents'])
    return (f'<div class="course-layout"><details class="course-sidebar" open>'
            f'<summary title="{title}"><i class="sidebar-icon" aria-hidden="true"></i><span>{title}</span></summary>'
            f'<nav aria-label="{title}">{"".join(sections)}</nav></details>'
            f'<main class="course-content">{body}</main><div class="course-ad-slot"></div></div>')

def lesson_paging(lessons, num, t, base):
    paging = []
    for offset, label in [(-1,'previous'), (1,'next')]:
        pos = num + offset
        if 0 <= pos < len(lessons):
            slug = lessons[pos]['id']
            title = escape(t[slug])
            if t.get('_english'):
                title = f'<span lang="en" dir="auto">{title}</span>'
            paging.append(f'<a href="{base}{slug}/"><small>{escape(t[label])}</small>{title}</a>')
        else:
            paging.append(link(base,t['courseHome']))
    return ''.join(paging)

def atlas_page(course, num, t, base):
    lesson = course['lessons'][num]
    key = lesson['id']
    cards = []
    for topic in lesson['topics']:
        anchor = topic['id']
        label = key + '.' + anchor
        editor = ''
        if 'demo' not in topic:
            editor = (f'<div class="topic-editor" hidden data-edit="{escape(t["edit"])}" data-run="{escape(t["run"])}" data-retry="{escape(t["retry"])}">'
                      f'<textarea aria-label="{escape(t["edit"])}" dir="ltr" spellcheck="false" hidden></textarea>'
                      f'<button type="button" data-edit-topic>{escape(t["edit"])}</button>'
                      f'<button type="button" data-reset-topic>{escape(t["reset"])}</button></div>')
        diagram = diagram_course.flow(topic['columns'], topic['focus']) if 'columns' in topic else ''
        cards.append(TOPIC.substitute(diagram=diagram, editor=editor, anchor=anchor, title=escape(t[label]), note=escape(t[label+'.note']),
            code=escape(topic['code']), code_label=escape(topic.get('syntax', t['code'])),
            reference=link(topic['reference'], 'W3Schools · ' + t[label], 'topic-reference') if 'reference' in topic else '',
            result_label=escape(t['atlasDiagram'] if 'demo' in topic else t['preview']),
            url=f'/w3school/assets/demos/{course["id"]}/{key}/{anchor}.html'))
    paging = lesson_paging(course['lessons'], num, t, base)
    reference = ''
    if course.get('editable'):
        reference = f'<p class="reference">{escape(t["source"])} · {link(lesson["reference"], course["referenceLabel"])}</p>'
    lang = ' lang="en" dir="ltr"' if t.get('_english') else ''
    article = f'<article{lang}>{"".join(cards)}</article>' if lang else ''.join(cards)
    return (f'<header class="lesson-head"><h1{lang}>{escape(t[key])}</h1></header>{article}{reference}'
            f'<nav class="paging">{paging}</nav>')

def prepare_atlas(course):
    folder = ROOT/'courses'/course['id']
    english = trace_course.source_text(course, 0) if course.get('editable') else load(folder/'locales/en.json')
    for lesson in course['lessons']:
        key = lesson['id']
        if lesson.get('atlas'):
            lesson['topics'] = load(folder/'atlas'/f'{key}.json')['topics']
        elif not course.get('editable'):
            continue
        dest = ROOT/'assets/demos'/course['id']/key
        dest.mkdir(parents=True, exist_ok=True)
        for topic in lesson['topics']:
            name = topic['id']
            html = DEMO.substitute(title=escape(english[key+'.'+name]), example=topic.get('demo',topic['code']).removeprefix('<!doctype html>'))
            (dest/f'{name}.html').write_text(html)

def lesson_page(course, num, t, base):
    lessons = course['lessons']
    lesson = lessons[num]
    key, examples = lesson['id'], lesson['examples']
    notes, steps = [], []
    for i in range(len(examples)):
        step_key = f'{key}.{i + 1}'
        notes.append(t[step_key + '.note'])
        steps.append(f'<button class="step-button" type="button" data-step="{i}" aria-pressed="{str(i == 0).lower()}"><span>{i + 1:02}</span>{escape(t[step_key])}</button>')
    choices = ' '.join(f'<button data-answer type="button" aria-pressed="false"><code dir="ltr">{escape(c)}</code></button>' for c in lesson['quiz']['choices'])
    model = {k:t[k] for k in ('edit','run','correct','retry')}
    model.update(examples=examples, notes=notes, focus=lesson['focus'], answer=lesson['quiz']['answer'])
    download = f'<button class="action-button" type="button" data-download>{escape(t["download"])}</button>' if key == 'field-guide' else ''
    return LESSON.substitute(**{k:escape(t[k]) for k in ('code','edit','reset','tree','preview','check')},
        title=escape(t[key]), step_label=escape(t['step']), steps=''.join(steps),
        first_note=escape(notes[0]), first_code=escape(examples[0]), select_node=escape(t['selectNode']),
        download=download, question=escape(t[key+'.question']), choices=choices, paging=lesson_paging(lessons, num, t, base),
        model=json.dumps(model, ensure_ascii=False).replace('<',r'\u003c'))

def course_card(course, text, url, fallback=False):
    terms = ' · '.join(course.get('terms', []))
    keywords = ' '.join([course['id'], course['label'], text['intro'], *(text[lesson['id']] for lesson in course['lessons'])])
    lang = ' lang="en" dir="auto"' if fallback else ''
    language = ' · English' if fallback else ''
    return (f'<a class="course-entry" href="{escape(url)}" data-course="{escape(course["id"])}" data-search="{escape(keywords)}">'
            f'<span class="course-symbol" aria-hidden="true" dir="ltr">{escape(course.get("symbol", course["label"]))}</span>'
            f'<span><b{lang}>{escape(text["title"])}</b><span class="terms" dir="ltr">{escape(terms)}</span></span>'
            f'<span class="chapter-count">{escape(text["lessons"])} · {len(course["lessons"])}{language}</span><i aria-hidden="true"></i></a>')

def catalog_body(text, ui, subjects, groups, upcoming):
    roadmap = ''
    if upcoming:
        items = ''.join(f'<li><bdi>{escape(name)}</bdi></li>' for name in upcoming)
        roadmap = f'<section class="catalog-section"><h2>{escape(text["planned"])}</h2><ul class="roadmap">{items}</ul></section>'
    total = sum(len(entries) for entries in groups.values())
    navigation = [f'<a href="#courses">{escape(text["available"])}<small>{total}</small></a>']
    sections = []
    for key, entries in groups.items():
        label = escape(subjects.get(key, key))
        navigation.append(f'<a href="#{key}">{label}<small>{len(entries)}</small></a>')
        sections.append(f'<section class="subject" id="{key}" data-group><h2>{label}</h2>'
                        f'<div class="subject-list">{"".join(entries)}</div></section>')
    return CATALOG.substitute(available=escape(text['available']), search=escape(subjects['search']),
                              reset=escape(ui['reset']), empty=escape(subjects['empty']), navigation=''.join(navigation),
                              sections=''.join(sections), roadmap=roadmap)

def translation_link(route, tag, name):
    english = route.replace('/w3school/' + tag + '/', '/w3school/en/', 1)
    query = urlencode({'sl': 'en', 'tl': tag, 'u': SITE + english})
    return (f'<div class="course-translation"><span lang="en">English</span> → '
            f'<button type="button" hidden>{escape(name)}</button> '
            + link('https://translate.google.com/translate?' + query, name + ' · Google Translate')
            + '</div>')

def course_entry(course):
    suffix = course['id'] + '/'
    target = '/w3school/en/' + suffix
    write('/w3school/' + suffix, f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(course['label'])} · WikiFig</title><link rel="stylesheet" href="/w3school/assets/course.css"><link rel="stylesheet" href="/shared/site-info.css"><script type="module" src="/w3school/assets/navigation.js"></script></head><body data-entry="{suffix}"><main class="shell"><h1>W3School</h1><p>{link(target, course["label"], "cta")}</p></main>{site_footer("en")}</body></html>''')

XML = '<?xml version="1.0" encoding="UTF-8"?>\n'
SITEMAP_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9'

def url_entry(path, alternates=''):
    return f'<url><loc>{SITE}{escape(path)}</loc>{alternates}</url>\n'

def urlset(entries):
    return (XML + f'<urlset xmlns="{SITEMAP_NS}" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
            + ''.join(entries) + '</urlset>\n')

def write_sitemaps(tags, urls):
    # Retain the previously published course sitemap URL for existing subscribers.
    (ROOT/'sitemap.xml').write_text(urlset(url_entry(path) for path in urls))
    game_root = ROOT.parent / 'games'
    game_paths = [f'/games/{page.parent.name}/' for page in sorted(game_root.glob('*/index.html'))]
    home_paths = ['/', '/about/', '/privacy/', '/w3school/', '/games/', *game_paths]
    (ROOT.parent/'sitemap-home.xml').write_text(urlset(url_entry(path) for path in home_paths))
    maps = ['/sitemap-home.xml']
    localized = {tag: [] for tag in tags}
    for path in urls:
        if path != '/w3school/':
            _, _, tag, topic = path.split('/', 3)
            localized[tag].append(topic)

    # Google accepts two-letter primary language codes, including script variants.
    supported = [tag for tag in tags if len(tag.split('-')[0]) == 2]
    annotations = {}
    available = {tag: set(routes) for tag, routes in localized.items()}
    for topic in localized['en']:
        variants = [(tag, f'/w3school/{tag}/{topic}') for tag in supported if topic in available[tag]]
        variants.append(('x-default', f'/w3school/en/{topic}'))
        annotations[topic] = ''.join(f'<xhtml:link rel="alternate" hreflang="{tag}" href="{SITE}{escape(path)}"/>'
                                     for tag, path in variants)
    for tag, topics in localized.items():
        base = f'/w3school/{tag}/'
        entries = [url_entry(base + topic, annotations[topic] if tag in supported else '') for topic in topics]
        (ROOT/tag/'sitemap.xml.gz').write_bytes(gzip.compress(urlset(entries).encode(), mtime=0))
        maps.append(base + 'sitemap.xml.gz')
    index = ''.join(f'<sitemap><loc>{SITE}{path}</loc></sitemap>\n' for path in maps)
    (ROOT.parent/'sitemap.xml').write_text(XML + f'<sitemapindex xmlns="{SITEMAP_NS}">\n{index}</sitemapindex>\n')

def build():
    tags = load(ROOT.parent/'shared/i18n/languages.json')
    courses = [load(p) for p in sorted((ROOT/'courses').glob('*/course.json'))]
    courses.sort(key=lambda course: course['id'] != 'html')
    urls = []
    trace_ui = load(ROOT/'catalog/trace-ui.json')
    catalog_text = load(ROOT/'catalog/languages.json')
    subject_names = load(ROOT/'catalog/subjects.json')
    planned = load(ROOT/'catalog/planned.json')
    published = {course['id'] for course in courses}
    upcoming = [name for slug, name in planned.items() if slug not in published]
    for course in courses:
        if 'labBundle' in course:
            folder = ROOT / 'courses' / course['id'] / course['labBundle']
            with ZipFile(folder.with_suffix('.zip'), 'w') as archive:
                for name in course['labFiles']:
                    entry = ZipInfo(f'{folder.name}/{name}')
                    archive.writestr(entry, (folder / name).read_bytes(), compress_type=ZIP_DEFLATED)
        if course.get('format') == 'trace':
            trace_course.prepare_programs(course)
        elif course.get('format') != 'diagram' or course.get('editable'):
            prepare_atlas(course)
        course_entry(course)
    for tag in tags:
        project = f'/w3school/{tag}/'
        crumbs = [(project, 'W3School')]
        groups = {}
        html_text = load(ROOT/'courses/html/locales'/f'{tag}.json')
        for course in courses:
            slug = course['id']
            base = project + slug + '/'
            trace = course.get('format') == 'trace'
            diagram = course.get('format') == 'diagram'
            if trace or diagram:
                translation = trace_course.translations(course, tag)
                fallback = translation is None
                controls = trace_ui.get(tag) or trace_course.diagram_labels(html_text, course['label'])
                t = html_text | controls | (trace_course.source_text(course, 0) if fallback else translation)
                if fallback:
                    t.update({key: controls[key] for key in course.get('groupTitles', {})})
                t['_english'] = fallback
            else:
                fallback = False
                t = html_text if slug == 'html' else load(ROOT/'courses'/slug/'locales'/f'{tag}.json')
            groups.setdefault(course['category'], []).append(course_card(course, t, base, fallback))
            course_crumbs = crumbs + [(base, course['label'])]
            intro = overview(course,t,base)
            if fallback:
                intro = translation_link(base, tag, tags[tag]['name']) + intro
            page(tag, base, t['title'], t['intro'], course_crumbs, course_layout(course, t, base, intro), fallback=fallback, stylesheet='diagram.css' if diagram else None)
            if not fallback:
                urls.append(base)
            for num, lesson in enumerate(course['lessons']):
                key = lesson['id']
                route = base + key + '/'
                atlas = 'topics' in lesson
                if course.get('editable'):
                    content = atlas_page(course, num, t, base)
                    script = 'atlas.js'
                elif trace or diagram:
                    paging = lesson_paging(course['lessons'], num, t, base)
                    renderer = diagram_course if diagram else trace_course
                    content = renderer.lesson_body(course, lesson, t) + f'<nav class="paging">{paging}</nav>'
                    script = 'diagram.js' if diagram else 'trace.js'
                elif atlas:
                    content = atlas_page(course,num,t,base)
                    script = 'atlas.js'
                else:
                    content = lesson_page(course,num,t,base)
                    script = 'lab.js'
                if fallback:
                    content = translation_link(route, tag, tags[tag]['name']) + content
                body = course_layout(course, t, base, content, active=key)
                first = lesson['topics'][0]['id'] if atlas else '1'
                page(tag, route, t[key] + ' · ' + t['title'], t[key+'.'+first+'.note'],
                     course_crumbs + [(route,t[key])], body, script_name=script, fallback=fallback, stylesheet='diagram.css' if diagram else None,
                     grammar=course.get('grammar'))
                if not fallback:
                    urls.append(route)
        copy = catalog_text[tag]
        subjects = subject_names.get(tag) or subject_names.get(tag.split('-')[0])
        if subjects is None:
            subjects = dict(web='Web', code='Code', cloud='Cloud', search=html_text['allCourses'], empty='0 · ' + html_text['allCourses'])
        body = '<main>' + catalog_body(copy, html_text, subjects, groups, upcoming) + '</main>'
        description = copy['available'] + ' · ' + ', '.join(course['label'] for course in courses)
        hub_crumbs = [('/', 'WikiFig'), (project, 'W3School')]
        page(tag, project, 'W3School · ' + copy['available'], description, hub_crumbs, body, script_name='catalog.js', stylesheet='catalog.css')
        if tag == 'en':
            page(tag, '/w3school/', 'W3School · ' + copy['available'], description, hub_crumbs, body, script_name='catalog.js', stylesheet='catalog.css', entry_suffix='')
            urls.append('/w3school/')
        urls.append(project)
    write_sitemaps(tags, urls)
    print(f'Generated course pages and sitemaps for {len(tags)} locales.')
if __name__ == '__main__':
    build()
