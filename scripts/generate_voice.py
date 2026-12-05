"""Generate dialogue audio. Install edge-tts and run python scripts/generate_voice.py."""
import argparse
import asyncio
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / ".local-tts"))
import edge_tts

async def generate(line, voice, force, gate):
    target = ROOT / "apps" / "web" / "public" / line["audioPath"]
    if target.exists() and target.stat().st_size and not force:
        return True
    target.parent.mkdir(parents=True, exist_ok=True)
    async with gate:
        for attempt in range(3):
            try:
                temporary = target.with_suffix(".tmp")
                await edge_tts.Communicate(line["text"], voice, rate="-5%").save(str(temporary))
                temporary.replace(target)
                print("Generated", line["id"], flush=True)
                return True
            except Exception as error:
                print("Failed", line["id"], str(error), flush=True)
                await asyncio.sleep(2 * (attempt + 1))
        return False

async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice", default="en-IN-PrabhatNeural")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()
    lines = json.loads((ROOT / "dialogues.json").read_text(encoding="utf-8"))["dialogues"]
    gate = asyncio.Semaphore(3)
    results = await asyncio.gather(*(generate(line, args.voice, args.force, gate) for line in lines))
    print(f"{sum(results)} of {len(results)} clips generated.")
    if not all(results):
        raise SystemExit(1)

if __name__ == "__main__":
    asyncio.run(main())
