"""Optional, stateless resolver for the same portable codes the client opens locally."""
import base64
import json
import re
import sys
import zlib

MAX_REQUEST = 4_000_000
MAX_EXPANDED = 16_000_000


def resolve(body):
    """Decode a single complete zlib stream. Bound memory before parsing JSON."""
    try:
        if not 0 < len(body) <= MAX_REQUEST:
            raise ValueError()
        code = json.loads(body)['code']
        match = re.fullmatch(r'SCRIPT-LOOM://v1:([A-Za-z0-9_-]+)', code)
        if not match or len(code) > 3_999_900:
            raise ValueError()
        encoded = match[1]
        stream = base64.urlsafe_b64decode(encoded + '=' * (-len(encoded) % 4))
        decoder = zlib.decompressobj()
        data = decoder.decompress(stream, MAX_EXPANDED)
        if not decoder.eof or decoder.unused_data:
            raise ValueError()
        script = json.loads(data)
        if not isinstance(script['raw'], str) or not all(
            isinstance(script[field], list) for field in ('scenes', 'characters', 'revisions')
        ):
            raise ValueError()
        return script
    except (ValueError, TypeError, zlib.error, KeyError, RecursionError):
        raise ValueError('Invalid ScriptLoom code') from None


if __name__ == '__main__':
    try:
        packet = resolve(sys.stdin.buffer.read(MAX_REQUEST + 1))
        print(json.dumps(packet, ensure_ascii=False, separators=(',', ':')))
    except ValueError:
        sys.exit(2)
