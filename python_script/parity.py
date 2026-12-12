import json
import platform
from pathlib import Path
from time import perf_counter_ns

from .fountain import parse_fountain
from .paginate import paginate
from .prompter import align_speech, spring_step
from .beats import analyze_beats

VECTORS = json.loads((Path(__file__).parent / 'tests' / 'golden_vectors.json').read_text(encoding='utf-8'))


def _page(v):
    dialogue = [dict(type='dialogue', text=f'Line {i+1}.') for i in range(v['monologue'])]
    return paginate(v['tokens'] + dialogue)


def _scroll(v):
    lock = align_speech(v['script'].split(), v['positions'], v['recognized'])
    position = velocity = 0
    for _ in range(600):
        sample = spring_step(position, velocity, lock['target'], 1/60)
        position, velocity = sample['position'], sample['velocity']
    return dict(**lock, position=position, velocity=velocity)


def run():
    values, micros = {}, {}
    for name, function in (
        ('fountain', lambda v: parse_fountain(v['input'])),
        ('pagination', _page), ('prompter', _scroll),
        ('beats', lambda v: analyze_beats(v['tags'], v['pages']))
    ):
        start = perf_counter_ns()
        values[name] = function(VECTORS[name])
        micros[name] = (perf_counter_ns() - start) / 1000
    return dict(values=values, micros=micros, version=platform.python_version())


if __name__ == '__main__':
    print(json.dumps(run(), ensure_ascii=False))
