"""Root-mean-square deviation in percentage points from beat targets."""
from math import sqrt

BEATS = {
    'Opening Image': (1, 1), 'Theme Stated': (5, 5), 'Set-Up': (1, 10),
    'Catalyst': (10, 10), 'Debate': (10, 20), 'Break into Two': (20, 20),
    'B Story': (22, 22), 'Fun and Games': (20, 50), 'Midpoint': (50, 50),
    'Bad Guys Close In': (50, 75), 'All Is Lost': (75, 75),
    'Dark Night of the Soul': (75, 80), 'Break into Three': (80, 80),
    'Finale': (80, 99), 'Final Image': (100, 100)
}


def analyze_beats(tags, total_pages):
    squares = 0
    points = []
    for tag in tags:
        beat, page = tag.get('beat'), tag.get('page')
        if beat not in BEATS or not page:
            continue
        low, high = BEATS[beat]
        actual = page * 100 / max(1, total_pages)
        target = min(high, max(low, actual))
        delta = actual - target
        squares += delta * delta
        points.append(dict(beat=beat, page=page, actual=actual, target=target, delta=delta))
    sigma = sqrt(squares / max(1, len(points)))
    rating = ('No beats tagged' if not points else
              'EXCELLENT (Tight Structure)' if sigma <= 3 else
              'GOOD (On Track)' if sigma <= 7 else 'REVIEW (Check Placement)')
    return dict(points=points, sum=squares, sigma=sigma, rating=rating)
