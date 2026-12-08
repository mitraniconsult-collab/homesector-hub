#!/usr/bin/env python3
"""Read Easyrea's catalogue packaging field. This task never accesses Shopify."""
import csv
from collections import Counter, defaultdict
from datetime import datetime
import os
from pathlib import Path
import re

FIELDS = ('sku', 'brand', 'title', 'units_per_carton', 'carton_5_plus', 'status', 'source_field')


def carton_quantity(value):
    """No truncation, default, pallet conversion, or inference from availability."""
    if type(value) is int:
        return value if value > 0 else None
    if isinstance(value, str) and re.fullmatch(r'[0-9]{1,9}', value.strip()):
        return int(value) or None
    return None


def safe_cell(value):
    text = str(value if value is not None else '').strip()
    return "'" + text if text.startswith(('=', '+', '-', '@')) else text


def collect_packaging(record, quantities, invalid):
    code = str(record.get('codeArticle') or '').strip().upper()
    if not code:
        return
    raw = record.get('conditionnement')
    units = carton_quantity(raw)
    if units is not None:
        quantities[code].add(units)
    elif raw is not None and not (isinstance(raw, str) and not raw.strip()):
        invalid.add(code)


def report_rows(catalog, barcode_conflicts, quantities, invalid):
    for code, product in sorted(catalog.items()):
        values = quantities.get(code, set())
        if len(values) > 1 or code in barcode_conflicts:
            status = 'REVIEW_CONFLICT'
        elif code in invalid:
            status = 'REVIEW_INVALID'
        elif not values:
            status = 'REVIEW_MISSING'
        else:
            status = 'CONFIRMED'
        units = next(iter(values)) if status == 'CONFIRMED' else None
        yield {
            'sku': safe_cell(code),
            'brand': safe_cell(product.get('marque')),
            'title': safe_cell(product.get('libelle')),
            'units_per_carton': units if units is not None else '',
            'carton_5_plus': ('YES' if units >= 5 else 'NO') if units is not None else '',
            'status': status,
            'source_field': 'conditionnement' if status == 'CONFIRMED' else '',
        }


def export(path, fetch):
    quantities = defaultdict(set)
    invalid = set()

    def observe(record):
        collect_packaging(record, quantities, invalid)

    catalog, conflicts, warning = fetch(observe_row=observe)
    counts = Counter()
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('w', newline='', encoding='utf-8-sig') as file:
        writer = csv.DictWriter(file, fieldnames=FIELDS)
        writer.writeheader()
        for row in report_rows(catalog, conflicts, quantities, invalid):
            writer.writerow(row)
            counts[row['status']] += 1
    print(f'[отчет] {sum(counts.values())} SKU; {counts["CONFIRMED"]} с бройки в кашон; '
          f'{sum(counts.values()) - counts["CONFIRMED"]} за проверка.', flush=True)
    if warning:
        print('[отчет] Каталогът е непълен. CSV съдържа само върнатите SKU.', flush=True)
    if not counts['CONFIRMED']:
        print('[отчет] Няма потвърдени стойности от Easyrea. CSV е само за проверка.', flush=True)
    return 1 if warning or not counts['CONFIRMED'] else 0


def main():
    import runtime
    from import_legacy import easyrea_login
    from import_products import fetch_catalog

    runtime.require_env('EASYREA_LOGIN', 'EASYREA_PASSWORD')
    session, xsrf = easyrea_login()
    filename = f'easyrea_carton_quantities_{datetime.now():%Y%m%d_%H%M%S}.csv'
    path = Path(os.environ.get('HUB_REPORT_DIR', '.')) / filename
    return export(path, lambda **kwargs: fetch_catalog(session, xsrf, **kwargs))


if __name__ == '__main__':
    raise SystemExit(main())
