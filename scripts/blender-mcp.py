# /// script
# requires-python = ">=3.11"
# dependencies = ["mcp>=1.28,<2"]
# ///
"""Use the official Blender MCP server when native tool discovery is unavailable.

uv run scripts/blender-mcp.py --inspect
uv run scripts/blender-mcp.py --code scripts/build-spa-blender.py
"""
import argparse
import asyncio
import json
import os
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


async def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--inspect", action="store_true")
    mode.add_argument("--code", type=Path)
    args = parser.parse_args()
    server = StdioServerParameters(command="/opt/homebrew/bin/uvx", args=["--from",
        "git+https://projects.blender.org/lab/blender_mcp.git#subdirectory=mcp", "blender-mcp"],
        env={**os.environ, "BLENDER_MCP_HOST": "localhost", "BLENDER_MCP_PORT": "9876"})
    async with stdio_client(server) as (reader, writer):
        async with ClientSession(reader, writer) as session:
            await session.initialize()
            if args.inspect:
                calls = [("get_blendfile_summary_path_info", {}), ("get_objects_summary", {})]
            else:
                path = args.code.resolve()
                code = f"__file__ = {str(path)!r}\n" + path.read_text()
                calls = [("execute_blender_code", {"code": code})]
            for name, arguments in calls:
                response = await session.call_tool(name, arguments)
                payload = response.model_dump(by_alias=True)
                data = payload.get("structuredContent", payload.get("structured_content"))
                if data is None:
                    data = [c.text for c in response.content if c.type == "text"]
                print(json.dumps({"tool": name, "response": data}, ensure_ascii=False, indent=2))
                if payload.get("isError", payload.get("is_error", False)) or (isinstance(data, dict) and data.get("status") == "error"):
                    raise RuntimeError(f"Blender tool failed: {name}")


if __name__ == "__main__":
    asyncio.run(main())
