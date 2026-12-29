# AccordPay demo video

Use the [final English video](final/accordpay-demo-en-final.mp4), [matching subtitles](final/accordpay-demo-en-final.srt) and [final production notes](final/README.md). The video is 1920 × 1080 at 30 fps, runs 4 minutes 30 seconds, and includes narration, burned-in captions and a selectable English subtitle track.

The [receipt table](evidence-en.md) and [recorded evidence](../../docs/demo-video/recorded-evidence.json) document a separate real two-milestone Testnet order with seven successful transactions and a 20 DemoUSD withdrawal. These reports retain their original observation times; packaging cleanup does not re-query RPC or replay transactions. The [Chinese walkthrough](../../docs/demo-video/README.md) explains how to create a new order with independent wallets.

The superseded MP4 and standalone WAV/MP3 narration exports were removed. The final MP4 contains the narration. Parent-directory subtitles, timeline, narration text, poster and export-check metadata are retained historical first-edit materials; the files in `final/` describe the submission revision. The raw-recording notes also describe their earlier capture stage, before editing was completed.

Original recordings and editing intermediates remain under ignored `work/demo-video/`. The [recording toolchain](../../demo-video/README.md) is separate from application dependencies. Its older `build-edit.py` and `finalize-edit.py` scripts can regenerate first-edit outputs, while revised rendering uses the scripts documented by the final production notes. Ordinary installation, startup and frontend build do not run these editing scripts.

Sound provided the original English narration; no music was added. Automated production checks and their limits are recorded in [quality-checks.json](final/quality-checks.json). They do not certify human perception of speaker identity or pronunciation.
