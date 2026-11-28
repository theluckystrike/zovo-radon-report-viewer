'use strict';
// Zovo Pro config for Radon Report Viewer.
module.exports = {
  "gumroad_pro": "",
  "gumroad_pro_url": "",
  "gumroad_team": "",
  "pro_extensions": 22,
  "card_buy_url": "https://license.zovo.one/buy/zovo-pro",
  "listing": "radon",
  "pro_info": {
    "triesKey": "zovoRadon.proTrial",
    "tools": [
      {
        "id": "auditRadon",
        "title": "Audit Radon complexity report",
        "line": "Generates a Markdown complexity audit covering Grade E/F critical blocks, Grade D hotspots, dense Python modules, and refactoring priorities for one report or a folder."
      },
      {
        "id": "diffRadon",
        "title": "Compare two Radon reports",
        "line": "Compares two Radon JSON reports in Markdown to isolate complexity regressions, newly added hotspots, and refactored functions."
      },
      {
        "id": "exportRadonInventory",
        "title": "Export Radon complexity inventory",
        "line": "Writes Markdown and CSV inventories of Radon blocks, grades, cyclomatic complexity scores, line spans, and module paths locally."
      }
    ]
  }
};
