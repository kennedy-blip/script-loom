"""Physical, one-based 55-line shooting-script page plans."""
import re

MAX_LINES = 55
METRICS = {'character': (37, 37), 'dialogue': (25, 35), 'parenthetical': (31, 19)}
SKIP = {'note', 'synopsis', 'section', 'title_page', 'boneyard', 'dual_dialogue_begin', 'dual_dialogue_end'}


def _plain(s):
    s = re.sub(r'(?<!\\)(\*{1,3}|_)(?=\S)(.+?)(?<!\s)\1', r'\2', s)
    return re.sub(r'\\([*_])', r'\1', s)


def _wrap(text, width):
    offset = 0
    for part in text.split('\n'):
        start = 0
        while True:
            end = min(start + width, len(part))
            if end < len(part) and part[end] != ' ':
                space = part.rfind(' ', start, end)
                if space > start:
                    end = space
            yield part[start:end], offset + start
            start = end
            while start < len(part) and part[start] == ' ':
                start += 1
            if start >= len(part):
                break
        offset += len(part) + 1


def _lines(token, index, side=None):
    kind = token['type']
    col, width = METRICS.get(kind, (15, 60))
    if side:
        col = (15 if side == 'left' else 46) + (5 if kind == 'parenthetical' else 0)
        width = min(29, width)
    result = []
    for text, offset in _wrap(_plain(token.get('text', '')), width):
        x = col
        if kind == 'transition':
            x = 75 - len(text)
        if kind == 'centered' or (side and kind == 'character'):
            x += (width - len(text)) // 2
        line = dict(type=kind, text=text, index=index, offset=offset, col=x)
        if side:
            line['dual'] = side
        result.append(line)
    return result


def _blocks(tokens):
    blocks = []
    i = 0
    while i < len(tokens):
        t = tokens[i]
        i += 1
        if t['type'] in SKIP:
            continue
        block = dict(type=t['type'], line=t.get('line'))
        if t['type'] == 'character':
            side = dict(name=t['text'], index=i-1, dual=t.get('dual'), lines=_lines(t, i-1, t.get('dual')))
            while i < len(tokens) and tokens[i]['type'] in ('dialogue', 'parenthetical', 'note'):
                if tokens[i]['type'] != 'note':
                    side['lines'].extend(_lines(tokens[i], i, t.get('dual')))
                i += 1
            if (t.get('dual') == 'right' and blocks and 'sides' in blocks[-1]
                    and blocks[-1]['sides'][0]['dual'] == 'left'):
                blocks[-1]['sides'].append(side)
                continue
            block['sides'] = [side]
        else:
            block['lines'] = _lines(t, i-1)
        blocks.append(block)
    return blocks


def _min_height(side):
    lines = side['lines']
    minimum = next((j+1 for j, l in enumerate(lines) if l['type'] == 'dialogue'), len(lines))
    return max(3, min(len(lines), minimum + 3))


def _split(side, capacity):
    lines, dual, name, index = (side[k] for k in ('lines', 'dual', 'name', 'index'))
    if len(lines) <= capacity:
        side['lines'] = []
        return lines
    n = min(capacity - 3, len(lines) - 2)
    while n > 2 and lines[n-1]['type'] == 'parenthetical':
        n -= 1
    n = max(1, n)
    chunk = lines[:n]
    del lines[:n]
    col = (26 if dual == 'left' else 57) if dual else 37
    more = dict(type='more', text='(MORE)', col=col, index=index, offset=0)
    if dual:
        more['dual'] = dual
    chunk.extend((None, more))
    continued = _lines(dict(type='character', text=name + " (CONT'D)"), index, dual)
    cue = continued[0]
    if len(continued) > 1:
        cue['text'] = name[:20 if dual else 28] + " (CONT'D)"
    cue['type'] = 'continued'
    lines.insert(0, cue)
    return chunk


def paginate(tokens):
    pages = []

    def new_page():
        pages.append(dict(number=len(pages) + 1, used=0, lines=[]))

    def place(line, row):
        if line:
            pages[-1]['lines'].append(dict(**line, row=row))
            pages[-1]['used'] = max(pages[-1]['used'], row)

    new_page()
    blocks = _blocks(tokens)
    for i, block in enumerate(blocks):
        if block['type'] == 'page_break':
            new_page()
            continue
        prev = blocks[i-1] if i else {}
        flush = (block['type'] == 'action' and prev.get('type') == 'action' and
                 prev['line'] is not None and block['line'] == prev['line'] + 1)
        used = pages[-1]['used']
        start = used + (2 if used > 0 and not flush else 1)
        keep = 1
        if block['type'] == 'scene_heading':
            after = blocks[i+1] if i+1 < len(blocks) else {}
            needed = max(4, *map(_min_height, after['sides'])) if 'sides' in after else 2
            keep = len(block['lines']) + 1 + needed
            if len(after.get('lines', [])) == 1 and i+2 < len(blocks) and 'sides' in blocks[i+2]:
                keep += 1 + max(map(_min_height, blocks[i+2]['sides']))
        elif 'sides' in block:
            keep = max(map(_min_height, block['sides']))
        if used and start + keep - 1 > MAX_LINES:
            new_page()
            start = 1
        if 'sides' in block:
            while True:
                for side in block['sides']:
                    for j, line in enumerate(_split(side, MAX_LINES + 1 - start)):
                        place(line, start + j)
                if not any(s['lines'] for s in block['sides']):
                    break
                new_page()
                start = 1
        else:
            for line in block['lines']:
                if start > MAX_LINES:
                    new_page()
                    start = 1
                place(line, start)
                start += 1
    return pages
