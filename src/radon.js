'use strict';
// Pure JS parser and report builder for Python Radon JSON reports (`radon cc -j`, `radon mi -j`).

const RANK_ORDER = { F: 6, E: 5, D: 4, C: 3, B: 2, A: 1 };

function csvEscape(v) {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function normPath(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\.\//, '');
}

function gradeFromComplexity(cc) {
  if (cc >= 41) return 'F';
  if (cc >= 31) return 'E';
  if (cc >= 21) return 'D';
  if (cc >= 11) return 'C';
  if (cc >= 6) return 'B';
  return 'A';
}

function severityForRank(rank, isMi = false) {
  const r = String(rank || 'A').trim().toUpperCase();
  if (isMi) {
    if (r === 'C') return { severity: 'critical', badge: 'CRIT' };
    if (r === 'B') return { severity: 'moderate', badge: 'WARN' };
    return { severity: 'info', badge: 'INFO' };
  }
  if (r === 'F' || r === 'E') return { severity: 'critical', badge: 'CRIT' };
  if (r === 'D') return { severity: 'high', badge: 'HIGH' };
  if (r === 'C') return { severity: 'moderate', badge: 'WARN' };
  return { severity: 'info', badge: 'INFO' };
}

function parseRadon(input, fileName = 'radon.json') {
  const raw = Buffer.isBuffer(input) ? input.toString('utf8') : String(input == null ? '' : input);
  if (!raw.trim()) throw new Error(`File "${fileName}" is empty.`);
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new Error(`Invalid JSON in "${fileName}": ${e.message}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Unrecognized Radon JSON format in "${fileName}": expected top-level object keyed by Python file path.`);
  }

  let ccMap = null;
  let miMap = {};
  if (data.cc && typeof data.cc === 'object' && !Array.isArray(data.cc)) {
    ccMap = data.cc;
    if (data.mi && typeof data.mi === 'object' && !Array.isArray(data.mi)) miMap = data.mi;
  } else if (data.files && typeof data.files === 'object' && !Array.isArray(data.files)) {
    ccMap = data.files;
  } else {
    ccMap = data;
  }

  const keys = Object.keys(ccMap);
  if (!keys.length) {
    throw new Error(`Unrecognized Radon JSON format in "${fileName}": no file entries found.`);
  }

  const validEntry = keys.some((k) => {
    const v = ccMap[k];
    if (Array.isArray(v)) return v.length === 0 || (v[0] && typeof v[0] === 'object' && ('complexity' in v[0] || 'rank' in v[0] || 'name' in v[0]));
    if (v && typeof v === 'object' && ('mi' in v || 'loc' in v || 'error' in v)) return true;
    return false;
  });
  if (!validEntry) {
    throw new Error(`Unrecognized Radon JSON format in "${fileName}": entries do not match Radon cc/mi structure.`);
  }

  const totalLines = raw.split(/\r?\n/).length;
  const rows = [];
  const modules = new Map();
  let criticalCount = 0;
  let highCount = 0;
  let moderateCount = 0;
  let lowCount = 0;
  let totalComplexity = 0;
  let maxComplexity = 0;
  let closureCount = 0;
  let lowMiCount = 0;

  function ensureModule(filePath) {
    if (!modules.has(filePath)) {
      modules.set(filePath, { name: filePath, count: 0, critical: 0, high: 0, maxCc: 0, sumCc: 0, mi: null });
    }
    return modules.get(filePath);
  }

  function addBlock(filePath, block, parentName = '') {
    if (!block || typeof block !== 'object') return;
    const cc = Number(block.complexity) || 0;
    const rank = String(block.rank || gradeFromComplexity(cc)).trim().toUpperCase();
    const { severity, badge } = severityForRank(rank, false);
    const kindType = String(block.type || 'function').toLowerCase();
    const clsName = String(block.classname || parentName || '');
    const rawName = String(block.name || 'anonymous');
    const symbol = clsName ? `${clsName}.${rawName}` : rawName;
    const lineno = Number(block.lineno) || 0;
    const endline = Number(block.endline) || lineno;
    const span = endline >= lineno && lineno > 0 ? endline - lineno + 1 : 0;
    const closures = Array.isArray(block.closures) ? block.closures : [];

    if (severity === 'critical') criticalCount += 1;
    else if (severity === 'high') highCount += 1;
    else if (severity === 'moderate') moderateCount += 1;
    else lowCount += 1;

    totalComplexity += cc;
    if (cc > maxComplexity) maxComplexity = cc;
    closureCount += closures.length;

    const mod = ensureModule(filePath);
    mod.count += 1;
    mod.sumCc += cc;
    if (cc > mod.maxCc) mod.maxCc = cc;
    if (severity === 'critical') mod.critical += 1;
    if (severity === 'high') mod.high += 1;

    const miInfo = miMap[filePath];
    const miVal = miInfo && typeof miInfo.mi === 'number' ? Number(miInfo.mi.toFixed(1)) : null;
    if (miVal !== null) mod.mi = miVal;

    rows.push({
      index: 0,
      kind: severity === 'critical' || severity === 'high' ? 'hotspot' : 'standard',
      severity,
      badge,
      rank,
      complexity: cc,
      blockType: kindType,
      name: symbol,
      rawName,
      classname: clsName,
      path: filePath,
      lineno,
      endline,
      span,
      colOffset: Number(block.col_offset) || 0,
      closuresCount: closures.length,
      mi: miVal,
      key: `${filePath}::${symbol}`,
      summary: `${kindType} in ${filePath}:${lineno} (CC ${cc}, rank ${rank}, ${span} lines${closures.length ? `, ${closures.length} closures` : ''})`,
      details: `Symbol: ${symbol}\nType: ${kindType}\nFile: ${filePath}\nLines: ${lineno}-${endline} (${span} lines)\nCyclomatic Complexity: ${cc} (Rank ${rank})\nNested Closures: ${closures.length}${miVal !== null ? `\nModule Maintainability Index: ${miVal}` : ''}`,
    });

    for (const c of closures) {
      addBlock(filePath, c, symbol);
    }
  }

  for (const rawKey of keys) {
    const filePath = normPath(rawKey);
    const val = ccMap[rawKey];
    if (Array.isArray(val)) {
      ensureModule(filePath);
      for (const b of val) addBlock(filePath, b);
    } else if (val && typeof val === 'object' && typeof val.mi === 'number') {
      const miVal = Number(val.mi.toFixed(1));
      const rank = String(val.rank || (miVal < 10 ? 'C' : miVal < 20 ? 'B' : 'A')).trim().toUpperCase();
      const { severity, badge } = severityForRank(rank, true);
      if (miVal < 20) lowMiCount += 1;
      if (severity === 'critical') criticalCount += 1;
      else if (severity === 'moderate') moderateCount += 1;
      else lowCount += 1;
      const mod = ensureModule(filePath);
      mod.count += 1;
      mod.mi = miVal;
      if (severity === 'critical') mod.critical += 1;
      rows.push({
        index: 0,
        kind: severity === 'critical' ? 'hotspot' : 'standard',
        severity,
        badge,
        rank,
        complexity: Math.round(100 - miVal),
        blockType: 'module-mi',
        name: pathBase(filePath),
        rawName: pathBase(filePath),
        classname: '',
        path: filePath,
        lineno: 1,
        endline: 1,
        span: 0,
        colOffset: 0,
        closuresCount: 0,
        mi: miVal,
        key: `${filePath}::MI`,
        summary: `Maintainability Index ${miVal} (rank ${rank}) in ${filePath}`,
        details: `File: ${filePath}\nMaintainability Index: ${miVal} (Rank ${rank})`,
      });
    }
  }

  for (const [k, v] of Object.entries(miMap)) {
    const fp = normPath(k);
    if (v && typeof v.mi === 'number' && v.mi < 20) lowMiCount += 1;
    if (modules.has(fp) && v && typeof v.mi === 'number') modules.get(fp).mi = Number(v.mi.toFixed(1));
  }

  rows.sort((a, b) => (
    (b.complexity - a.complexity)
    || ((RANK_ORDER[b.rank] || 0) - (RANK_ORDER[a.rank] || 0))
    || a.path.localeCompare(b.path)
    || (a.lineno - b.lineno)
  ));
  rows.forEach((r, idx) => { r.index = idx + 1; });

  const hotspots = rows.filter((r) => r.kind === 'hotspot');
  const categories = Array.from(modules.values())
    .map((m) => ({
      name: m.name,
      count: m.count,
      critical: m.critical + m.high,
      maxCc: m.maxCc,
      avgCc: m.count ? Number((m.sumCc / m.count).toFixed(1)) : 0,
      mi: m.mi,
    }))
    .sort((a, b) => b.maxCc - a.maxCc || b.critical - a.critical || a.name.localeCompare(b.name));

  const findings = [];
  if (criticalCount > 0) {
    findings.push({
      severity: 'error',
      code: 'CRITICAL_COMPLEXITY_BLOCKS',
      message: `${criticalCount} Grade E/F block(s) exceed cyclomatic complexity 30 and should be split immediately.`,
    });
  }
  if (highCount > 0) {
    findings.push({
      severity: 'warn',
      code: 'HIGH_COMPLEXITY_HOTSPOTS',
      message: `${highCount} Grade D block(s) sit between complexity 21 and 30.`,
    });
  }
  const denseModules = categories.filter((c) => c.maxCc >= 21 || c.avgCc >= 12);
  if (denseModules.length > 0) {
    findings.push({
      severity: 'warn',
      code: 'HIGH_COMPLEXITY_MODULES',
      message: `${denseModules.length} Python module(s) carry high complexity concentration (top: ${denseModules[0].name}, max CC ${denseModules[0].maxCc}).`,
    });
  }
  if (closureCount > 0) {
    findings.push({
      severity: 'info',
      code: 'NESTED_CLOSURES_DETECTED',
      message: `${closureCount} nested closure(s) detected inside analyzed Python functions.`,
    });
  }
  if (lowMiCount > 0) {
    findings.push({
      severity: 'error',
      code: 'LOW_MAINTAINABILITY_FILES',
      message: `${lowMiCount} module(s) scored below Maintainability Index 20.`,
    });
  }

  const avgComplexity = rows.length ? Number((totalComplexity / rows.length).toFixed(1)) : 0;

  return {
    meta: {
      blockCount: rows.length,
      criticalCount,
      highCount,
      moderateCount,
      lowCount,
      avgComplexity,
      maxComplexity,
      moduleCount: categories.length,
      closureCount,
    },
    stats: {
      rowCount: rows.length,
      hotspotCount: hotspots.length,
      categoryCount: categories.length,
      findingErrors: findings.filter((f) => f.severity === 'error').length,
      findingWarnings: findings.filter((f) => f.severity === 'warn').length,
    },
    totalLines,
    rows,
    hotspots,
    categories,
    findings,
  };
}

function pathBase(p) {
  const parts = String(p || '').split('/');
  return parts[parts.length - 1] || p;
}

function buildAuditMarkdown(entries) {
  const lines = ['# Radon Python Complexity Audit', ''];
  for (const { fileName, parsed } of entries) {
    const m = parsed.meta;
    lines.push(`## ${fileName}`, '');
    lines.push(`- Blocks analyzed: ${m.blockCount}`);
    lines.push(`- Critical (Grade E/F): ${m.criticalCount}`);
    lines.push(`- High (Grade D): ${m.highCount}`);
    lines.push(`- Moderate (Grade C): ${m.moderateCount}`);
    lines.push(`- Average / Max Complexity: ${m.avgComplexity} / ${m.maxComplexity}`);
    lines.push(`- Modules scanned: ${m.moduleCount}`, '');
    if (parsed.findings.length) {
      lines.push('### Key Findings', '');
      for (const f of parsed.findings) {
        lines.push(`- [${f.severity.toUpperCase()}] ${f.code}: ${f.message}`);
      }
      lines.push('');
    }
    if (parsed.hotspots.length) {
      lines.push('### Top Complexity Hotspots', '');
      lines.push('| Rank | CC | Symbol | Type | File | Lines |');
      lines.push('| --- | ---: | --- | --- | --- | --- |');
      for (const r of parsed.hotspots.slice(0, 25)) {
        lines.push(`| ${r.rank} | ${r.complexity} | ${r.name} | ${r.blockType} | ${r.path} | ${r.lineno}-${r.endline} |`);
      }
      lines.push('');
    }
  }
  return `${lines.join('\n').trim()}\n`;
}

function buildDiffMarkdown(leftName, leftParsed, rightName, rightParsed) {
  const leftMap = new Map(leftParsed.rows.map((r) => [r.key, r]));
  const rightMap = new Map(rightParsed.rows.map((r) => [r.key, r]));
  const added = [];
  const removed = [];
  const regressed = [];
  const improved = [];

  for (const [k, r] of rightMap.entries()) {
    const prev = leftMap.get(k);
    if (!prev) added.push(r);
    else if (r.complexity > prev.complexity) regressed.push({ prev, next: r, delta: r.complexity - prev.complexity });
    else if (r.complexity < prev.complexity) improved.push({ prev, next: r, delta: r.complexity - prev.complexity });
  }
  for (const [k, r] of leftMap.entries()) {
    if (!rightMap.has(k)) removed.push(r);
  }

  const lines = [
    '# Radon Complexity Report Diff',
    '',
    `- Baseline: ${leftName} (${leftParsed.meta.blockCount} blocks, avg CC ${leftParsed.meta.avgComplexity}, max CC ${leftParsed.meta.maxComplexity})`,
    `- Comparison: ${rightName} (${rightParsed.meta.blockCount} blocks, avg CC ${rightParsed.meta.avgComplexity}, max CC ${rightParsed.meta.maxComplexity})`,
    `- Regressed blocks: ${regressed.length}`,
    `- Improved blocks: ${improved.length}`,
    `- Added blocks: ${added.length}`,
    `- Removed blocks: ${removed.length}`,
    '',
  ];

  if (regressed.length) {
    lines.push('## Complexity Regressions', '');
    lines.push('| Symbol | File | Baseline CC | New CC | Delta |');
    lines.push('| --- | --- | ---: | ---: | ---: |');
    for (const x of regressed) {
      lines.push(`| ${x.next.name} | ${x.next.path} | ${x.prev.complexity} (${x.prev.rank}) | ${x.next.complexity} (${x.next.rank}) | +${x.delta} |`);
    }
    lines.push('');
  }
  if (added.length) {
    lines.push('## Newly Added Blocks', '');
    for (const r of added) {
      lines.push(`- ${r.name} in ${r.path}:${r.lineno} (CC ${r.complexity}, Rank ${r.rank})`);
    }
    lines.push('');
  }
  if (improved.length) {
    lines.push('## Refactored / Improved Blocks', '');
    for (const x of improved) {
      lines.push(`- ${x.next.name} in ${x.next.path}: CC ${x.prev.complexity} -> ${x.next.complexity} (${x.delta})`);
    }
    lines.push('');
  }
  if (removed.length) {
    lines.push('## Removed Blocks', '');
    for (const r of removed) {
      lines.push(`- ${r.name} in ${r.path} (was CC ${r.complexity}, Rank ${r.rank})`);
    }
    lines.push('');
  }
  return `${lines.join('\n').trim()}\n`;
}

function buildInventoryMarkdown(parsed, fileName) {
  const lines = [
    `# Radon Complexity Inventory (${fileName})`,
    '',
    '| Badge | Rank | CC | Type | Symbol | File | Lines | Closures |',
    '| --- | --- | ---: | --- | --- | --- | --- | ---: |',
  ];
  for (const r of parsed.rows) {
    lines.push(`| ${r.badge} | ${r.rank} | ${r.complexity} | ${r.blockType} | ${r.name} | ${r.path} | ${r.lineno}-${r.endline} | ${r.closuresCount} |`);
  }
  lines.push('');
  return lines.join('\n');
}

function buildInventoryCsv(parsed) {
  const header = 'badge,severity,rank,complexity,block_type,symbol,file,lineno,endline,span,closures';
  const body = parsed.rows.map((r) => [
    r.badge,
    r.severity,
    r.rank,
    r.complexity,
    r.blockType,
    r.name,
    r.path,
    r.lineno,
    r.endline,
    r.span,
    r.closuresCount,
  ].map(csvEscape).join(','));
  return `${[header, ...body].join('\n')}\n`;
}

module.exports = {
  parseRadon,
  buildAuditMarkdown,
  buildDiffMarkdown,
  buildInventoryMarkdown,
  buildInventoryCsv,
};
