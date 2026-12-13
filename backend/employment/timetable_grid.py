import re
from statistics import median

from rest_framework.exceptions import ValidationError


TIME = re.compile(r'^\d{1,2}:\d{2}$')
WEEKDAYS = ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday')


def _lines(items):
    lines = []
    for x, y, text in sorted(items, key=lambda item: (-item[1], item[0])):
        if not lines or abs(lines[-1][0] - y) > 1.5:
            lines.append([y, []])
        lines[-1][1].append((x, text))
    return [(y, sorted(parts)) for y, parts in lines]


def extract_grid(pdf):
    """Extract the supported five-day, five-slot text grid as review candidates."""
    rows = []
    for page_number, page in enumerate(pdf.pages, 1):
        pieces = []

        def collect(text, cm, tm, _font, _size):
            if text.strip():
                if cm != [1, 0, 0, 1, 0, 0]:
                    raise ValidationError({'file': 'This grid uses unsupported transformed text.'})
                if tm[4] == 0 or tm[5] == 0:
                    raise ValidationError({'file': 'This grid contains text whose position cannot be determined.'})
                pieces.append((float(tm[4]), float(tm[5]), text.strip()))

        page.extract_text(visitor_text=collect)
        lines = _lines(pieces)
        day_lines = [
            (y, [text for _, text in parts])
            for y, parts in lines
            if [text for _, text in parts if text in WEEKDAYS] == list(WEEKDAYS)
        ]
        if len(day_lines) != 1:
            raise ValidationError({'file': f'Page {page_number}: the five-day grid header was not recognized.'})
        day_y = day_lines[0][0]
        header_candidates = []
        for y, parts in lines:
            if not day_y - 50 < y < day_y:
                continue
            tokens = [(x, text) for x, text in parts if TIME.fullmatch(text) or text == '-']
            if len(tokens) == 75 and all(
                TIME.fullmatch(tokens[i][1]) and tokens[i + 1][1] == '-' and TIME.fullmatch(tokens[i + 2][1])
                for i in range(0, 75, 3)
            ):
                header_candidates.append((y, tokens))
        if len(header_candidates) != 1:
            raise ValidationError({'file': f'Page {page_number}: expected 25 readable time slots.'})
        header_y, tokens = header_candidates[0]
        slots = [(tokens[i][0], tokens[i][1], tokens[i + 2][1]) for i in range(0, 75, 3)]
        pitch = median(slots[i + 1][0] - slots[i][0] for i in range(24))
        if pitch <= 0 or any(not 0.8 * pitch < slots[i + 1][0] - slots[i][0] < 1.2 * pitch for i in range(24)):
            raise ValidationError({'file': f'Page {page_number}: irregular time columns need manual transcription.'})
        left = slots[0][0] - pitch * 0.15
        boundaries = [slot[0] - pitch * 0.15 for slot in slots] + [slots[-1][0] + pitch * 0.85]
        label_lines = _lines([
            (x, y, text) for x, y, text in pieces
            if x < left and 20 < y < header_y - 10
        ])
        if not label_lines:
            raise ValidationError({'file': f'Page {page_number}: no class rows were found.'})
        centers = [line[0] for line in label_lines]
        if len(centers) < 2:
            raise ValidationError({'file': f'Page {page_number}: class row spacing could not be verified.'})
        height = median(centers[i] - centers[i + 1] for i in range(len(centers) - 1))
        if height <= 0 or any(not 0.8 * height < centers[i] - centers[i + 1] < 1.2 * height for i in range(len(centers) - 1)):
            raise ValidationError({'file': f'Page {page_number}: irregular or wrapped class labels need manual transcription.'})
        if any(
            20 < y < header_y - 10
            and (x >= boundaries[-1] or not any(center - height / 2 <= y < center + height / 2 for center in centers))
            for x, y, _ in pieces
        ):
            raise ValidationError({'file': f'Page {page_number}: some grid text could not be located in a class row.'})
        for row_number, (center, label_parts) in enumerate(label_lines, 1):
            label = ''.join(text for _, text in label_parts)
            for index, (_, start, end) in enumerate(slots):
                cell = [
                    (x, y, text) for x, y, text in pieces
                    if boundaries[index] <= x < boundaries[index + 1]
                    and center - height / 2 <= y < center + height / 2
                ]
                if not cell:
                    continue
                source = '\n'.join(' '.join(text for _, text in parts) for _, parts in _lines(cell))
                rows.append({
                    'values': {
                        'day': WEEKDAYS[index // 5],
                        'start': start.zfill(5),
                        'end': end.zfill(5),
                        'class_code': label,
                        'unit_code': '',
                        'trainer_email': '',
                        'venue': '',
                    },
                    'source': {'page': page_number, 'row': row_number, 'class_label': label, 'text': source},
                })
    if not rows or len(rows) > 500:
        raise ValidationError({'file': 'The grid must contain between 1 and 500 non-empty cells.'})
    return rows
