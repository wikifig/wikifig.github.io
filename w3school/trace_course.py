"""Render source-level execution diagrams and their downloadable programs."""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SUFFIXES = {'c': 'c', 'cpp': 'cpp', 'go': 'go'}


def source_text(course, index):
    text = {key: course[key][index] for key in ('title', 'intro')}
    for lesson in course['lessons']:
        key = lesson['id']
        text[key] = lesson['title'][index]
        for topic in lesson['topics']:
            prefix = key + '.' + topic['id']
            text[prefix] = topic['title'][index]
            text[prefix + '.note'] = topic['note'][index]
    return text


def translations(course, tag):
    if tag in ('en', 'zh-Hans'):
        return source_text(course, 0 if tag == 'en' else 1)
    path = ROOT / 'courses' / course['id'] / 'locales' / (tag + '.json')
    return json.loads(path.read_text()) if path.is_file() else None


def diagram_labels(text, label):
    return {
        'fundamentals': text['lessons'] + ' I', 'techniques': text['lessons'] + ' II',
        'practice': text['lessons'] + ' III', 'predict': text['run'],
        'fullSource': text['code'].replace('HTML', label), 'localRun': text['run'],
        'backStep': text['step'] + ' −1', 'nextStep': text['step'] + ' +1',
    }


def sample_path(course, lesson, topic):
    name = 'main.' + SUFFIXES[course['id']]
    return f'/w3school/assets/examples/{course["id"]}/{lesson["id"]}/{topic["id"]}/{name}.txt'


def prepare_programs(course):
    for lesson in course['lessons']:
        for topic in lesson['topics']:
            path = ROOT.parent / sample_path(course, lesson, topic).lstrip('/')
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(topic['code'].rstrip() + '\n')


def cover(course):
    labels = {
        'c': ('int n = 4;', 'int *p = &n;', '*p = 7;'),
        'cpp': ('auto a = std::make_unique<int>(4);', 'auto b = std::move(a);', '*b = 7;'),
        'go': ('ch := make(chan int, 1)', 'ch <- 4', 'n := <-ch'),
    }
    values = {'c': ('n = 4', 'p → n', 'n = 7'), 'cpp': ('a → 4', 'b → 4', 'b → 7'), 'go': ('[  ]', '[ 4 ]', 'n = 4')}
    rows = ''.join(f'<li><code>{escape(line)}</code><b>{escape(value)}</b></li>'
                   for line, value in zip(labels[course['id']], values[course['id']]))
    return f'<div class="program-cover" dir="ltr"><p>{escape(course["standard"])}</p><ol>{rows}</ol></div>'


def cell_value(raw):
    value = str(raw)
    if value.startswith('→ '):
        return '<span class="trace-pointer">→ <b>' + escape(value[2:]) + '</b></span>'
    if value.startswith('[') and value.endswith(']') and '[' not in value[1:]:
        items = [item for item in re.split(r'[,\s]+', value[1:-1].strip()) if item]
        if items:
            return '<span class="trace-array">' + ''.join(f'<b>{escape(item)}</b>' for item in items) + '</span>'
    return escape(value)


def state_board(topic, text):
    states = topic['states']
    tabs, panels = [], []
    previous = {}
    for number, state in enumerate(states, 1):
        focus = state['at']
        instruction = escape(focus)
        pos = topic['code'].index(focus)
        start = topic['code'].rfind('\n', 0, pos) + 1
        stop = topic['code'].find('\n', pos + len(focus))
        line = escape(topic['code'][start:pos].lstrip()) + '<mark>' + instruction + '</mark>'
        line += escape(topic['code'][pos + len(focus):stop if stop >= 0 else None].rstrip())
        tabs.append(f'<button type="button" aria-pressed="false"><span>{number:02}</span>'
                    f'<code dir="ltr" translate="no">{line}</code></button>')
        cells = []
        for label, value in state['cells']:
            before = previous.get(label)
            changed = before is not None and before != value
            css = ' class="trace-change"' if changed else ''
            delta = ''
            if changed and len(str(before)) <= 20:
                delta = f'<small>{escape(str(before))} → </small>'
            cells.append(f'<div{css}><dt>{escape(str(label))}</dt><dd>{delta}{cell_value(value)}</dd></div>')
        previous = dict(state['cells'])
        panels.append(f'<div class="trace-frame"><small>{escape(text["step"])} {number} / {len(states)}</small>'
                      f'<code class="trace-instruction" dir="ltr" translate="no">{line}</code>'
                      f'<dl class="trace-cells" dir="ltr" translate="no">{"".join(cells)}</dl></div>')
    return (f'<div class="trace-board"><div class="trace-steps" hidden>{"".join(tabs)}</div>'
            f'<div class="trace-display"><div aria-live="polite">{"".join(panels)}</div>'
            f'<div class="trace-controls" hidden><button type="button" data-back aria-label="{escape(text["backStep"])}">‹</button>'
            f'<button type="button" data-forward aria-label="{escape(text["nextStep"])}">›</button></div></div></div>')


def lesson_body(course, lesson, text):
    key = lesson['id']
    cards = []
    copy_language = ' lang="en" dir="auto"' if text.get('_english') else ''
    for topic in lesson['topics']:
        anchor = topic['id']
        prefix = key + '.' + anchor
        title, note = escape(text[prefix]), escape(text[prefix + '.note'])
        code = escape(topic['code'].rstrip())
        filename = 'main.' + SUFFIXES[course['id']]
        url = sample_path(course, lesson, topic)
        stdin = ''
        if 'stdin' in topic:
            stdin = f'<div class="trace-input"><b>stdin</b><pre dir="ltr" translate="no">{escape(topic["stdin"].rstrip())}</pre></div>'
        cards.append(f'<section class="topic-card trace-card" id="{anchor}"><h2{copy_language}>{title}</h2><p{copy_language}>{note}</p>{stdin}'
                     + state_board(topic, text)
                     + f'<details class="trace-output"><summary>{escape(text["predict"])}</summary>'
                       f'<pre dir="ltr" translate="no">{escape(topic["output"].rstrip())}</pre></details>'
                       f'<details class="trace-source"><summary>{escape(text["fullSource"])}</summary>'
                       f'<div><a href="{url}" download="{filename}">↓ {filename}</a>'
                       f'<pre dir="ltr" translate="no"><code>{code}</code></pre>'
                       f'<b>{escape(text["localRun"])}</b><pre dir="ltr" translate="no"><code>{escape(course["run"])}</code></pre></div></details></section>')
    return f'<header class="lesson-head"><h1{copy_language}>{escape(text[key])}</h1></header>' + ''.join(cards)
