"""Bounded word-alignment and semi-implicit Euler scroll dynamics."""

def clean(word):
    return ''.join(ch for ch in word.lower() if ch.isalnum())


def distance(a, b):
    x, y = clean(a), clean(b)
    if not x and not y:
        return 0
    previous = list(range(len(y) + 1))
    for i, ch in enumerate(x):
        row = [i + 1]
        for j, other in enumerate(y):
            row.append(min(row[j] + 1, previous[j + 1] + 1,
                           previous[j] + (ch != other)))
        previous = row
    return previous[-1] / max(len(x), len(y))


def align_speech(script, positions, recognized, last=0, eyeline=0):
    window = recognized[-8:]
    k = max(0, min(last, len(script) - 1))
    cost = len(window)
    for i in range(max(len(window) - 1, last - 2, 0), min(last + 13, len(script))):
        score = 0
        for j, token in enumerate(window):
            score += distance(script[i - len(window) + 1 + j], token)
            if score > cost:
                break
        if score < cost or (score == cost and abs(last - i) < abs(last - k)):
            k, cost = i, score
    return {'k': k, 'cost': cost, 'target': (positions[k] if k < len(positions) else 0) - eyeline}


def spring_step(position, velocity, target, dt):
    velocity += (-4.5 * (position - target) - 3.8 * velocity) * dt
    return {'position': position + velocity * dt, 'velocity': velocity}
