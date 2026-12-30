"""Local-only MCP bridge to the private synthetic task API. No dialing tools."""
import os
import re
from typing import Annotated, Literal

import httpx
from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .task_drafts import Purpose, TaskDraft


class DraftResult(BaseModel):
    model_config = ConfigDict(extra='forbid', strict=True)
    id: str = Field(pattern=r'^[0-9a-f]{32}$')
    order_ref: str = Field(pattern=r'^TEST-[A-Z0-9]{1,24}$')
    purpose: Purpose
    status: Literal['draft','reviewed','dismissed']
    expires_at: int
    dialed: Literal[False]
    requires_review: bool
    environment: Literal['simulation']


def settings():
    if (os.getenv('PHONE_MODE') != 'simulation' or os.getenv('PHONE_DEMO') or
            os.getenv('PHONE_TASK_DRAFTS') != 'enabled' or
            os.getenv('PHONE_MCP_LOCAL') != 'enabled'):
        raise RuntimeError('Local synthetic MCP disabled')
    token = os.getenv('PHONE_TASK_TOKEN', '')
    if len(token) < 32 or token == os.getenv('PHONE_API_TOKEN'):
        raise RuntimeError('Separate draft token required')
    port = os.getenv('PHONE_MCP_API_PORT', '8721')
    if not port.isascii() or not port.isdecimal() or not 1 <= int(port) <= 65535:
        raise RuntimeError('Invalid local API port')
    return token, int(port)


def build_server():
    token, port = settings()
    mcp = FastMCP('Homesector Milena TEST', instructions=(
        'Synthetic orders only. Create a draft for human review, never a phone call. '
        'Do not send real order references, personal data or phone numbers. '
        'A draft does not mean the order was shipped, confirmed or contacted.'))

    async def request(method, suffix='', payload=None):
        # Only the local, separately authenticated API; no redirects or environment proxy.
        try:
            if settings() != (token, port):
                raise RuntimeError('MCP configuration changed; restart required')
            async with httpx.AsyncClient(base_url=f'http://127.0.0.1:{port}',
                    headers={'Authorization': 'Bearer '+token}, timeout=5,
                    follow_redirects=False, trust_env=False) as client:
                response = await client.request(method, '/api/phone/tasks/drafts'+suffix, json=payload)
                if response.status_code == 409:
                    raise RuntimeError('Request ID already used with different arguments')
                if response.status_code == 404:
                    raise RuntimeError('Draft unavailable or synthetic API disabled')
                if response.status_code != 200:
                    raise RuntimeError('Synthetic draft API rejected the request')
                data = response.json()
        except (httpx.HTTPError, ValueError):
            raise RuntimeError('Synthetic draft API unavailable; call not placed') from None
        try:
            if data.get('dialed') is not False or data.get('requires_review') is not (data.get('status') == 'draft'):
                raise ValueError('Invalid draft flags')
            return DraftResult.model_validate(data)
        except (ValidationError, ValueError, AttributeError):
            raise RuntimeError('Unexpected synthetic API response') from None

    @mcp.tool(annotations=ToolAnnotations(readOnlyHint=False, destructiveHint=False,
                                          idempotentHint=True, openWorldHint=False))
    async def create_milena_test_draft(
        order_ref: Annotated[str, Field(pattern=r'^TEST-[A-Z0-9]{1,24}$')],
        purpose: Purpose,
        request_id: Annotated[str, Field(pattern=r'^[A-Za-z0-9_-]{16,80}$')],
    ) -> DraftResult:
        """Prepare a synthetic call task for review, not a call. Reuse request_id for retries only."""
        draft = TaskDraft.model_validate(dict(order_ref=order_ref, purpose=purpose, request_id=request_id))
        return await request('POST', payload=draft.model_dump())

    @mcp.tool(annotations=ToolAnnotations(readOnlyHint=True, destructiveHint=False,
                                          idempotentHint=True, openWorldHint=False))
    async def get_milena_test_draft(
        task_id: Annotated[str, Field(pattern=r'^[0-9a-f]{32}$')],
    ) -> DraftResult:
        """Read an existing synthetic draft by its returned ID. Never checks Shopify or calls anyone."""
        if not re.fullmatch(r'[0-9a-f]{32}', task_id):
            raise RuntimeError('Invalid synthetic draft ID')
        return await request('GET', '/'+task_id)

    return mcp


if __name__ == '__main__':
    # No HTTP listener or public transport in this increment.
    build_server().run(transport='stdio')
