"""Fountain tokenizer. Comments preserve line numbers but are not printable."""
import re

SLUG = re.compile(r'^(?:INT\.?/EXT|EXT\.?/INT|INT|EXT|EST|I/E)(?:\.|\s|$)', re.I)
TITLE = re.compile(r'^(title|credit|author[s]?|source|draft date|contact|copyright|notes|watermark|revision)\s*:\s*(.*)$', re.I)
HIDDEN = re.compile(r'/\*[\s\S]*?\*/|\[\[[\s\S]*?\]\]')


def _forced(s):
    return s.startswith('.') and not s.startswith('..')


def _heading(s):
    return _forced(s) or SLUG.match(s)


def parse_fountain(source, locations=False):
    raw = source.replace('\r\n', '\n').replace('\r', '\n')
    notes = {}
    cursor = note_line = 0

    def hide(match):
        nonlocal cursor, note_line
        block = match.group()
        if block.startswith('['):
            note_line += raw.count('\n', cursor, match.start())
            cursor = match.start()
            notes.setdefault(note_line, []).append(block[2:-2].strip())
        return '\n' * block.count('\n')

    lines = HIDDEN.sub(hide, raw).split('\n')
    ast = []
    title = bool(TITLE.match(lines[0].strip()))
    speech = paired = False
    cue = -1

    def append(kind, text, line, extra=None):
        token = {'type': kind}
        if text is not None:
            token['text'] = text
        if extra:
            token.update(extra)
        if locations:
            token['line'] = line
        ast.append(token)

    def end_pair(line):
        nonlocal paired
        if paired:
            append('dual_dialogue_end', None, line)
        paired = False

    for i, line in enumerate(lines):
        s = line.strip()
        for note in notes.get(i, []):
            append('note', note, i)
        if title:
            match = TITLE.match(s)
            if match:
                append('title_page', match[2], i, {'key': match[1].lower()})
                continue
            if s and line[0].isspace():
                ast[-1]['text'] += ('\n' if ast[-1]['text'] else '') + s
                continue
            title = False
        if not s:
            if speech and line == '  ':
                append('dialogue', '', i)
            else:
                end_pair(i)
                speech = False
            continue
        text, attrs = s, None
        if re.fullmatch('={3,}', s):
            kind = 'page_break'
        elif s.startswith('#'):
            kind, text = 'section', s.lstrip('#').lstrip()
        elif s.startswith('='):
            kind, text = 'synopsis', s[1:].strip()
        elif s.startswith('!'):
            kind, text = 'action', s[1:]
        elif s.startswith('~'):
            kind, text = 'lyrics', s[1:].strip()
        elif s.startswith('>') and s.endswith('<'):
            kind, text = 'centered', s[1:-1].strip()
        elif s.startswith('>') or (s.isupper() and s.endswith('TO:')):
            kind, text = 'transition', re.sub(r'^>\s*', '', s)
        elif _heading(s):
            kind = 'scene_heading'
            if _forced(s):
                text = text[1:]
            number = re.search(r'\s+#([^#]+)#$' , text)
            if number:
                attrs = {'number': number[1]}
                text = text[:number.start()]
        elif speech and s.startswith('(') and s.endswith(')'):
            append('parenthetical', text, i)
            continue
        else:
            right = s.endswith('^')
            name = re.sub(r'\s*\^$', '', s.removeprefix('@')).strip()
            head = re.sub(r'(?:\s*\([^()]*\))+$', '', name)
            nxt = lines[i + 1].strip() if i + 1 < len(lines) else ''
            upper = (head.isupper() and not head.endswith(('.', '!', '?', ':'))
                     and nxt and not _heading(nxt) and not nxt.startswith('>'))
            if s.startswith('@') or (upper and (not speech or right or nxt.startswith('('))):
                end_pair(i)
                if right and cue >= 0 and not ast[cue].get('dual'):
                    first = ast[cue]
                    first['dual'] = 'left'
                    marker = {'type': 'dual_dialogue_begin'}
                    if locations:
                        marker['line'] = first['line']
                    ast.insert(cue, marker)
                    paired = True
                speech = True
                cue = len(ast)
                append('character', name, i, {'dual': 'right'} if paired else None)
                continue
            if speech:
                append('dialogue', text, i)
                continue
            kind = 'action'
        end_pair(i)
        speech, cue = False, -1
        append(kind, text, i, attrs)
    end_pair(len(lines))
    return ast
