import os
import sys
import socket
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
import uvicorn
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

from . import api
from .mcp_tasks import settings


class MCPTaskTests(unittest.IsolatedAsyncioTestCase):
    def test_disabled_default_and_pilot(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(RuntimeError):
                settings()
        with patch.dict(os.environ, {'PHONE_MODE':'pilot','PHONE_MCP_LOCAL':'enabled',
                        'PHONE_TASK_DRAFTS':'enabled','PHONE_TASK_TOKEN':'a'*32}, clear=True):
            with self.assertRaises(RuntimeError):
                settings()

    async def test_real_stdio_protocol_and_private_api(self):
        with tempfile.TemporaryDirectory() as tmp:
            sock = socket.socket()
            sock.bind(('127.0.0.1', 0))
            port = sock.getsockname()[1]
            env = {'PHONE_MODE':'simulation','PHONE_TASK_DRAFTS':'enabled','PHONE_MCP_LOCAL':'enabled',
                   'PHONE_TASK_REVIEW':'enabled','PHONE_TASK_TOKEN':'a'*32,'PHONE_API_TOKEN':'b'*32,'PHONE_MCP_API_PORT':str(port),
                   'PHONE_DEMO':'','PYTHONPATH':str(Path(__file__).resolve().parents[1])}
            with patch.dict(os.environ, env), patch.object(api,'base',Path(tmp)), \
                    patch.object(api,'mode','simulation'), patch.object(api,'demo',False):
                server = uvicorn.Server(uvicorn.Config(api.app, log_level='critical', access_log=False))
                thread = threading.Thread(target=server.run, kwargs={'sockets':[sock]}, daemon=True)
                thread.start()
                try:
                    for _ in range(100):
                        if server.started:
                            break
                        time.sleep(.025)
                    self.assertTrue(server.started)
                    proc = StdioServerParameters(command=sys.executable,args=['-m','phone.mcp_tasks'],env=env)
                    async with stdio_client(proc) as (read, write):
                        async with ClientSession(read,write) as session:
                            await session.initialize()
                            tools = {t.name:t for t in (await session.list_tools()).tools}
                            self.assertEqual(set(tools),{'create_milena_test_draft','get_milena_test_draft'})
                            self.assertTrue(tools['get_milena_test_draft'].annotations.readOnlyHint)
                            self.assertFalse(tools['create_milena_test_draft'].annotations.readOnlyHint)
                            data = dict(order_ref='TEST-5557',purpose='shipping_update',request_id='req_test_5557_00001')
                            created = await session.call_tool('create_milena_test_draft',data)
                            self.assertFalse(created.isError,created)
                            result = created.structuredContent
                            self.assertFalse(result['dialed'])
                            self.assertTrue(result['requires_review'])
                            self.assertEqual((await session.call_tool('create_milena_test_draft',data)).structuredContent,result)
                            self.assertEqual((await session.call_tool('get_milena_test_draft',{'task_id':result['id']})).structuredContent,result)
                            for bad in [dict(data,order_ref='#5557'),dict(data,purpose='dial_now'),dict(data,purpose='callback')]:
                                self.assertTrue((await session.call_tool('create_milena_test_draft',bad)).isError)
                            self.assertTrue((await session.call_tool('get_milena_test_draft',{'task_id':'not-an-id'})).isError)
                            async with httpx.AsyncClient(base_url=f'http://127.0.0.1:{port}',trust_env=False) as http:
                                review=await http.post('/api/phone',headers={'Authorization':'Bearer '+'b'*32,
                                    'x-phone-role':'operator','x-phone-actor':'abcd0123456789ef'},
                                    json={'cmd':'task_review','id':result['id'],'value':'reviewed','confirm':True})
                                self.assertEqual(review.status_code,200)
                            updated=await session.call_tool('get_milena_test_draft',{'task_id':result['id']})
                            self.assertFalse(updated.isError)
                            self.assertEqual(updated.structuredContent['status'],'reviewed')
                            self.assertFalse(updated.structuredContent['requires_review'])
                            self.assertFalse(updated.structuredContent['dialed'])
                            self.assertEqual(api.service.report('admin')['jobs'],[])
                finally:
                    server.should_exit = True
                    thread.join(10)
                    sock.close()
                    self.assertFalse(thread.is_alive())
