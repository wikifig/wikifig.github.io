"""Build the localized course pages with Python 3, using only the standard library."""
from html import escape
import json
from pathlib import Path
from string import Template

ROOT = Path(__file__).resolve().parent
TEMPLATES = ROOT / 'templates'
PAGE = Template((TEMPLATES / 'page.html').read_text())
LESSON = Template((TEMPLATES / 'lesson.html').read_text())
PICKER = (TEMPLATES / 'picker.html').read_text()
SITE = 'https://wikifig.github.io'
SOURCE = 'https://www.w3school.com.cn/html/index.asp'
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

def page(tag, route, title, description, crumbs, body, lab=False):
    parts = tag.split('-')
    rtl = any(part in RTL_SCRIPTS for part in parts) or parts[0] in RTL_LANGUAGES
    nav = ' <span aria-hidden="true">/</span> '.join(link(url, label) for url, label in crumbs)
    write(route, PAGE.substitute(language=tag, direction='rtl' if rtl else 'ltr',
        title=escape(title), description=escape(description), route=route, breadcrumbs=nav,
        picker=PICKER, body=body, script='<script defer src="/w3school/assets/lab.js"></script>' if lab else ''))

def overview(course, t, base):
    lessons = course['lessons']
    hero = (f'<div class="spread"><div><h1>{escape(t["title"])}</h1><p class="lead">{escape(t["intro"])}</p>'
            + link(base + lessons[0]['id'] + '/', t['start'], 'cta') + '</div>' + PLATE + '</div>')
    groups = []
    for group in course['groups']:
        rows = []
        for num, lesson in enumerate(lessons, 1):
            if lesson['group'] == group:
                key = lesson['id']
                rows.append(f'<a class="lesson-link" href="{base}{key}/"><span class="ordinal">{num:02}</span>{escape(t[key])}</a>')
        groups.append(f'<section class="group"><h3>{escape(t[group])}</h3>{"".join(rows)}</section>')
    return (hero + f'<section class="outline"><h2>{escape(t["contents"])}</h2><div class="groups">{"".join(groups)}</div></section>'
            + f'<p class="reference">{escape(t["source"])} · {link(SOURCE, "W3School HTML")}</p>')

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
    paging = []
    for offset, label in [(-1,'previous'), (1,'next')]:
        pos = num + offset
        if 0 <= pos < len(lessons):
            slug = lessons[pos]['id']
            paging.append(f'<a href="{base}{slug}/"><small>{escape(t[label])}</small>{escape(t[slug])}</a>')
        else:
            paging.append(link(base,t['courseHome']))
    download = f'<button class="action-button" type="button" data-download>{escape(t["download"])}</button>' if key == 'field-guide' else ''
    return LESSON.substitute(**{k:escape(t[k]) for k in ('code','edit','reset','tree','preview','check')},
        title=escape(t[key]), step_label=escape(t['step']), steps=''.join(steps),
        first_note=escape(notes[0]), first_code=escape(examples[0]), select_node=escape(t['selectNode']),
        download=download, question=escape(t[key+'.question']), choices=choices, paging=''.join(paging),
        model=json.dumps(model, ensure_ascii=False).replace('<',r'\u003c'))

def entry(suffix):
    target = '/w3school/en/' + suffix
    write('/w3school/' + suffix, f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>W3School · WikiFig</title><link rel="stylesheet" href="/w3school/assets/course.css"><script type="module" src="/w3school/assets/navigation.js"></script></head><body data-entry="{suffix}"><main class="shell"><h1>W3School</h1><p>{link(target, "HTML", "cta")}</p></main></body></html>''')

def build():
    tags = load(ROOT.parent/'shared/i18n/languages.json')
    courses = [load(p) for p in sorted((ROOT/'courses').glob('*/course.json'))]
    urls = []
    entry('')
    for course in courses:
        entry(course['id']+'/')
    for tag in tags:
        project = f'/w3school/{tag}/'
        crumbs = [(project, 'W3School')]
        cards = []
        for course in courses:
            slug = course['id']
            base = project + slug + '/'
            t = load(ROOT/'courses'/slug/'locales'/f'{tag}.json')
            cards.append(f'<section><h2>{link(base,t["title"])}</h2><p class="lead">{escape(t["intro"])}</p>{link(base,t["openCourse"],"cta")}</section>')
            course_crumbs = crumbs + [(base, course['label'])]
            page(tag, base, t['title'], t['intro'], course_crumbs, overview(course,t,base))
            urls.append(base)
            for num, lesson in enumerate(course['lessons']):
                key = lesson['id']
                route = base + key + '/'
                page(tag,route,t[key],t[key+'.1.note'],course_crumbs+[(route,t[key])],lesson_page(course,num,t,base),True)
                urls.append(route)
        body = f'<div class="spread"><div><h1>W3School</h1><div class="project-courses">{"".join(cards)}</div></div>{PLATE}</div>'
        page(tag,project,'W3School',t['allCourses'],crumbs,body)
        urls.append(project)
    (ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join(f'<url><loc>{SITE}{u}</loc></url>\n' for u in urls)+'</urlset>\n')
    print(f'Generated {len(urls)} localized pages for {len(tags)} locales.')
if __name__ == '__main__':
    build()
