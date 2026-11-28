'use strict';
// View model for Radon Report Viewer.
class RadonViewModel {
  constructor(parsed, name, fileSize) {
    this.parsed = parsed;
    this.name = name;
    this.fileSize = fileSize;
    this.filter = { text: '', kind: '' };
    this.filtered = parsed.rows.slice();
  }

  summary() {
    const p = this.parsed;
    const s = p.stats;
    return {
      name: this.name,
      fileSize: this.fileSize,
      meta: p.meta,
      totalLines: p.totalLines,
      rowCount: s.rowCount,
      hotspotCount: s.hotspotCount,
      categoryCount: s.categoryCount,
      findingErrors: s.findingErrors,
      findingWarnings: s.findingWarnings,
      hotspots: p.hotspots,
      categories: p.categories,
      findings: p.findings,
    };
  }

  totalCount() { return this.parsed.rows.length; }
  count() { return this.filtered.length; }

  setFilter(f) {
    const text = f && typeof f.text === 'string' ? f.text.trim().toLowerCase() : '';
    const kind = f && typeof f.kind === 'string' ? f.kind.trim().toLowerCase() : '';
    this.filter = { text, kind };
    this.filtered = this.parsed.rows.filter((r) => {
      if (kind === 'hotspot' && r.kind !== 'hotspot') return false;
      if (kind === 'critical' && r.severity !== 'critical') return false;
      if (kind === 'high' && r.severity !== 'high') return false;
      if (kind === 'moderate' && r.severity !== 'moderate') return false;
      if (kind === 'closures' && r.closuresCount <= 0) return false;
      if (kind && !['hotspot', 'critical', 'high', 'moderate', 'closures'].includes(kind) && r.rank.toLowerCase() !== kind) return false;
      if (text) {
        const hay = `${r.name} ${r.path} ${r.rank} ${r.blockType} ${r.badge} ${r.severity} ${r.summary}`.toLowerCase();
        if (!hay.includes(text)) return false;
      }
      return true;
    });
    return this.filtered.length;
  }

  rows(from, limit) {
    const start = Math.max(0, Number(from) || 0);
    const n = Math.max(1, Math.min(500, Number(limit) || 100));
    return this.filtered.slice(start, start + n);
  }

  detail(index) {
    const i = Number(index);
    return this.parsed.rows.find((r) => r.index === i) || null;
  }
}

module.exports = { RadonViewModel };
