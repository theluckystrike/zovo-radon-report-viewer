# Radon Report Viewer

Inspect `radon cc -j` and `radon mi -j` Python complexity reports locally with zero network calls. Works 100% offline in Cursor, Windsurf, VSCodium, Trae, and VS Code.

Running `radon cc -j` across a Python service produces a dense JSON map of functions, methods, classes, line spans, and nested closures. Reading raw JSON slows down refactoring reviews. This viewer parses Radon JSON in pure JavaScript and ranks Grade D, E, and F complexity hotspots right in your editor. Your source paths and metrics never leave your machine.

![Radon Report Viewer showing cyclomatic complexity grades, hotspots, module totals, and maintainability findings](https://github.com/theluckystrike/zovo-radon-report-viewer/raw/HEAD/images/screenshot.png)

## What it opens

- Radon JSON reports saved as `radon.json`, `radon-report.json`, `*.radon.json`, or `*.radon-cc.json`.
- Any Radon `.json` output via right-click Open in Radon Report Viewer.

## The free part

- Summary bar shows total code blocks, critical E/F grades, high D grades, average complexity, scanned Python modules, and nested closure counts.
- Blocks table ranks every function, method, and class with severity badges (`CRIT`, `HIGH`, `WARN`, `INFO`), Radon grade (`A` through `F`), cyclomatic score, line span, and module path.
- Hotspots view isolates Grade D, E, and F blocks so refactoring targets sit at the top.
- Modules view groups blocks by Python file with max complexity, hotspot count, and average score.
- Findings view flags critical complexity blocks, high-complexity hotspots, dense modules, nested closures, and low maintainability scores.

## The Pro tools, with 1 free try

Pro adds audit, diff, and export actions inside the viewer toolbar and Command Palette. Generate a Markdown complexity audit for one report or a whole folder, compare two Radon builds in Markdown to spot new regressions and refactored blocks, or export Markdown and CSV inventories locally. Your first try of each Pro tool is free. One Zovo Pro key covers all 400+ offline extensions, $19 Personal or $59 Team of 5 (11.80 per seat) with a PDF receipt for company expense budgets (`https://license.zovo.one/buy`).

Open VSX / PayPal & Cards (29 USD one-time via GitHub Sponsors): https://github.com/sponsors/theluckystrike?frequency=one-time&amount=29

## Why not open radon.json as raw text

A Radon JSON file nests dozens of class methods and closures inside long file-path keys without sorting by risk. Opening it here puts Grade F and E functions, hotspot modules, and refactoring priorities in front of you right away.

## More tools by Zovo

See full docs and install options at [vscode.zovo.one/extensions/zovo-radon-report-viewer/](https://vscode.zovo.one/extensions/zovo-radon-report-viewer/), browse Open VSX builds at [vscode.zovo.one/open-vsx/](https://vscode.zovo.one/open-vsx/), check team licensing at [vscode.zovo.one/enterprise/](https://vscode.zovo.one/enterprise/), or view [Zovo Pro](https://vscode.zovo.one/pro/).

## Related Offline Zovo Tools

- [Pylint Report Viewer](https://open-vsx.org/extension/zovo/zovo-pylint-report-viewer)
- [Flake8 Report Viewer](https://open-vsx.org/extension/zovo/zovo-flake8-report-viewer)
- [Ruff & Bandit Auditor](https://open-vsx.org/extension/zovo/zovo-ruff-bandit-auditor)
