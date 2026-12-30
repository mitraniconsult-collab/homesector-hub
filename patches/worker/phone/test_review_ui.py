"""Optional Chromium E2E for the local Hub component, backed by the real synthetic worker."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from . import api

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sync_playwright = None


CHROMIUM = os.getenv('PHONE_CHROMIUM_EXECUTABLE')


@unittest.skipUnless(sync_playwright and CHROMIUM and Path(CHROMIUM).is_file(), 'Set PHONE_CHROMIUM_EXECUTABLE to a working Chromium binary')
class ReviewUITest(unittest.TestCase):
    def test_operator_review_and_viewer_visibility(self):
        assets = Path(__file__).resolve().parents[3] / 'public' / 'phone'
        with tempfile.TemporaryDirectory() as tmp, patch.object(api,'base',Path(tmp)), \
                patch.object(api,'mode','simulation'), patch.object(api,'demo',False), \
                patch.dict(os.environ,{'PHONE_TASK_DRAFTS':'enabled','PHONE_TASK_REVIEW':'enabled',
                    'PHONE_TASK_TOKEN':'a'*32,'PHONE_API_TOKEN':'b'*32}):
            with TestClient(api.app) as c:
                draft=c.post('/api/phone/tasks/drafts',headers={'Authorization':'Bearer '+'a'*32},
                    json={'order_ref':'TEST-5557','purpose':'shipping_update','request_id':'request_browser_001'})
                self.assertEqual(draft.status_code,200)
                with sync_playwright() as pw:
                    browser=pw.chromium.launch(executable_path=CHROMIUM,args=['--no-sandbox'])
                    try:
                        for role in ('operator','viewer'):
                            page=browser.new_page(viewport={'width':390 if role=='operator' else 1280,'height':844})
                            errors=[]
                            page.on('pageerror',lambda error: errors.append(str(error)))
                            def serve(route):
                                path=route.request.url.split('localhost',1)[-1]
                                if path=='/':
                                    return route.fulfill(content_type='text/html',body='<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/phone/ui.css"><hs-phone></hs-phone><script type="module" src="/phone/ui.js"></script>')
                                if path in ('/phone/ui.js','/phone/ui.css'):
                                    return route.fulfill(content_type='text/javascript' if path.endswith('.js') else 'text/css',
                                        body=(assets/Path(path).name).read_text())
                                if path=='/api/phone':
                                    headers={'Authorization':'Bearer '+'b'*32,'x-phone-role':role,
                                        'x-phone-actor':'abcd0123456789ef','content-type':'application/json'}
                                    r=c.request(route.request.method,path,headers=headers,content=route.request.post_data)
                                    return route.fulfill(status=r.status_code,content_type='application/json',body=r.text)
                                return route.fulfill(status=404,body='')
                            page.route('http://localhost/**',serve)
                            page.goto('http://localhost/')
                            page.get_by_role('heading',name='AI телефонен асистент').wait_for()
                            if role=='operator':
                                page.get_by_role('button',name='Задачи от ChatGPT').click()
                                page.get_by_text('TEST-5557',exact=True).wait_for()
                                page.on('dialog',lambda dialog: dialog.accept())
                                page.get_by_role('button',name='Отбележи прегледана').click()
                                page.get_by_text('Прегледана',exact=True).wait_for()
                                self.assertEqual(page.get_by_role('button',name='Отбележи прегледана').count(),0)
                                self.assertTrue(page.get_by_text('Без обаждане',exact=False).count())
                                self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'),390)
                                if os.getenv('PHONE_UI_SCREENSHOT'):
                                    page.screenshot(path=os.environ['PHONE_UI_SCREENSHOT'])
                            else:
                                self.assertEqual(page.get_by_role('button',name='Задачи от ChatGPT').count(),0)
                            self.assertEqual(errors,[])
                            page.close()
                    finally:
                        browser.close()
                self.assertEqual(api.service.report('admin')['jobs'],[])
