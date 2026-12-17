#!/usr/bin/env bash
# Rehydrate the versioned source snapshot and apply current worker changes.
set -euo pipefail
bundle=$(mktemp)
trap 'rm -f "$bundle"' EXIT
cat source-bundle/part-*.txt | base64 -d > "$bundle"
tar -xzf "$bundle"
test -f worker/app.py
cp -r patches/worker/. worker/
python -m compileall -q worker
python -m pip install -r worker/requirements.txt
PYTHONPATH=worker python -c 'from app import app; from image_jobs import IMAGE_JOBS; assert callable(IMAGE_JOBS.vendors)'

# One-time, read-only validation of the delivery report on the Hub worker.
DRY_RUN=true PYTHONPATH=worker/easyrea:worker python -u - --dry-run <<'PY'
import os, contextlib, tempfile, io, collections, csv, json, traceback
print("HS_CHECK_START")
with tempfile.TemporaryDirectory() as tmp:
    os.environ["HUB_REPORT_DIR"] = tmp
    try:
        with contextlib.redirect_stdout(io.StringIO()) as buf:
            import sync
            if not sync.DRY_RUN:
                raise RuntimeError("dry mode required")
            def forbidden(*args, **kwargs):
                raise RuntimeError("write blocked")
            sync.Shopify.mutation = forbidden
            sync.main()
        with open(sync.REPORT_FILE,encoding="utf-8-sig") as f:
            rows=list(csv.DictReader(f))
        if not rows or any(r["applied"]!="dry-run" for r in rows):
            raise ValueError("unexpected report")
        for line in buf.getvalue().splitlines():
            if line.startswith(("[easyrea] Готово","[план]","[продукти]","[shopify] заредени","[диагностика]","ТЕСТ:")):
                print("HS_CHECK",line)
        for k in ["target_delivery_status","expected_button_state","target_product_status"]:
            print("HS_CHECK",k,dict(collections.Counter(r[k] for r in rows)))
        print("HS_CHECK",len(rows),"changed",sum(r["current_delivery_status"]!=r["target_delivery_status"] for r in rows),"mismatch",sum((r["target_delivery_status"]=="PREORDER")!=bool(r["target_variant_date"]) for r in rows))
        for r in rows:
            if r["sku"] in ["156173D","154222","140363","184902"]:
                print("HS_CHECK",r["sku"],r["target_delivery_status"],r["target_variant_date"],r["quantity_preserved"])
        print("HS_CHECK_DONE")
    except Exception as exc:
        print("HS_CHECK_FAILED",type(exc).__name__,[(os.path.basename(t.filename),t.lineno) for t in traceback.extract_tb(exc.__traceback__)][-6:])
        raise SystemExit(1)
PY
