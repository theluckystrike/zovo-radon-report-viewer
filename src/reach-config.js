'use strict';
module.exports = {
  prefix: 'zovoRadon',
  sku: 'zovo-pro',
  triesKey: 'zovoRadon.proTrial',
  slot: '#protools',
  tools: [
    { id: 'auditRadon', title: 'Audit Radon complexity report', command: 'zovoRadon.auditRadon' },
    { id: 'diffRadon', title: 'Compare two Radon reports', command: 'zovoRadon.diffRadon' },
    { id: 'exportRadonInventory', title: 'Export Radon complexity inventory', command: 'zovoRadon.exportRadonInventory' },
  ],
};
