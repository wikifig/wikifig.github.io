"""Compile each trace lesson in isolation and compare its stdout with the published example."""
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from trace_course import SUFFIXES

COURSES = Path(__file__).resolve().parent / 'courses'
GO_ENV = dict(os.environ, GOWORK='off')


def check():
    with TemporaryDirectory(prefix='wikifig-programs-') as folder:
        workspace = Path(folder)
        jobs = []
        for slug in SUFFIXES:
            course = json.loads((COURSES / slug / 'course.json').read_text())
            for lesson in course['lessons']:
                for topic in lesson['topics']:
                    key = f'{slug}/{lesson["id"]}/{topic["id"]}'
                    directory = workspace / key
                    directory.mkdir(parents=True)
                    source = directory / ('main.' + SUFFIXES[slug])
                    source.write_text(topic['code'].rstrip() + '\n')
                    if any(not state['at'] or state['at'] not in topic['code'] for state in topic['states']):
                        raise ValueError(f'{key}: trace refers to missing source text')
                    jobs.append((slug, key, directory, source.name, topic))

        go = workspace / 'go'
        subprocess.run(['go', 'mod', 'init', 'example.org/wikifig'], cwd=go, env=GO_ENV, check=True)
        subprocess.run(['go', 'mod', 'tidy'], cwd=go, env=GO_ENV, check=True)
        for slug, key, directory, filename, topic in jobs:
            if slug == 'go':
                compile_cmd = ['go', 'build', '-mod=readonly', '-o', 'example', filename]
            elif slug == 'rust':
                compile_cmd = ['rustc', '--edition=2024', '-Dwarnings', filename, '-o', 'example']
            else:
                compiler, standard = ('cc', 'c17') if slug == 'c' else ('c++', 'c++17')
                compile_cmd = [compiler, '-std=' + standard, '-Wall', '-Wextra', '-Werror', '-pedantic',
                               filename, '-o', 'example']
            try:
                subprocess.run(compile_cmd, cwd=directory, env=GO_ENV, check=True, timeout=120)
                result = subprocess.run([directory / 'example'], cwd=directory, check=True, text=True,
                                        input=topic.get('stdin', ''), capture_output=True, timeout=10)
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
                raise RuntimeError(f'{key}: {error}') from error
            if result.stdout.rstrip('\n') != topic['output'].rstrip('\n'):
                raise ValueError(f'{key}: expected {topic["output"]!r}, got {result.stdout!r}')
        print(f'{len(jobs)} programs passed.')


if __name__ == '__main__':
    check()
