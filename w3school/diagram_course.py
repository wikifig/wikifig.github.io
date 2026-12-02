"""Render step-by-step resource diagrams, including a readable script-free view."""
from html import escape


def flow(columns, focus):
    lanes = []
    for i, column in enumerate(columns):
        nodes = ''.join(f'<span>{escape(name.strip())}</span>' for name in column)
        selected = ' class="flow-focus"' if i == focus else ''
        lanes.append(f'<li{selected}>{nodes}</li>')
    return f'<ol class="resource-flow" dir="ltr" translate="no">{"".join(lanes)}</ol>'


def example_code(example):
    lines = []
    for line in example.splitlines():
        if line.startswith('kubectl '):
            lines.append('<b>kubectl</b> ' + escape(line[8:]))
        else:
            key, separator, value = line.partition(':')
            if separator:
                lines.append(f'<b>{escape(key)}</b>:{escape(value)}')
            else:
                lines.append(escape(line))
    return '\n'.join(lines)


def replica_demo(text):
    return (f'<div class="replica-demo" hidden>'
            '<label><code>spec.replicas</code> <select dir="ltr">'
            '<option>1</option><option selected>2</option><option>3</option><option>4</option></select></label>'
            f'<button type="button">{escape(text["nextStep"])}</button>'
            '<output dir="ltr" aria-live="polite"></output></div>')


def lesson_body(course, lesson, text):
    key = lesson['id']
    lang = ' lang="en" dir="auto"' if text.get('_english') else ''
    tabs, panels = [], []
    for number, topic in enumerate(lesson['topics'], 1):
        anchor = topic['id']
        heading = escape(text[key + '.' + anchor])
        note = escape(text[key + '.' + anchor + '.note'])
        tabs.append(f'<a href="#{anchor}"><small>{number:02}</small> <span{lang}>{heading}</span></a>')
        lab = replica_demo(text) if topic.get('replicaDemo') else ''
        resources = ''
        if 'download' in topic:
            file = escape(topic['download'])
            tools = ' · '.join(f'<a href="{escape(url)}">{escape(label)}</a>' for label, url in topic.get('tools', {}).items())
            resources = (f'<div class="lab-resources"><a class="cta" download href="/w3school/courses/{course["id"]}/{file}">↓ {file}</a>'
                         f'<span>{tools}</span></div>')
        panels.append(f'<section id="{anchor}" class="diagram-stage"><h2{lang}>{heading}</h2>'
                      + flow(topic['columns'], topic['focus'])
                      + f'<p{lang}>{note}</p>{lab}{resources}<pre dir="ltr" translate="no"><code>{example_code(topic["example"])}</code></pre></section>')
    practice = ''
    if 'practice' in lesson:
        slug = lesson['practice']
        practice = f'<p class="reference"><a href="../{escape(slug)}/"{lang}>{escape(text[slug])} →</a></p>'
    return (f'<header class="lesson-head"><h1{lang}>{escape(text[key])}</h1></header>'
            f'<nav class="diagram-steps" aria-label="{escape(text["step"])}">{"".join(tabs)}</nav>'
            + ''.join(panels) + practice +
            f'<p class="reference">{escape(text["source"])} · <a href="{escape(lesson["reference"])}">{escape(course["referenceLabel"])}</a></p>')
