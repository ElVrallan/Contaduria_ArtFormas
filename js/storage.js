(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});
  const STORAGE_KEY = 'artformas_finanzas_v1';
  const SCHEMA_VERSION = 1;

  function createInitialState() {
    const currentMonth = AF.Format.getCurrentMonthKey();
    const state = {
      schemaVersion: SCHEMA_VERSION,
      activeMonth: currentMonth,
      updatedAt: new Date().toISOString(),
      months: {}
    };
    state.months[currentMonth] = AF.SampleData.createEmptyMonth(currentMonth);
    return state;
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object' || !raw.months || typeof raw.months !== 'object') {
      return createInitialState();
    }

    const cleanMonths = {};
    const keys = Object.keys(raw.months).filter(function (k) {
      return /^\d{4}-\d{2}$/.test(k);
    });

    if (keys.length === 0) {
      return createInitialState();
    }

    keys.forEach(function (k) {
      const m = raw.months[k] || {};
      cleanMonths[k] = {
        key: k,
        closed: !!m.closed,
        closedAt: m.closedAt || null,
        notes: typeof m.notes === 'string' ? m.notes : '',
        projects: Array.isArray(m.projects) ? m.projects.map(sanitizeProject) : [],
        expenses: Array.isArray(m.expenses) ? m.expenses.map(sanitizeExpense) : [],
        transfers: Array.isArray(m.transfers) ? m.transfers.map(sanitizeTransfer) : []
      };
    });

    const sortedKeys = Object.keys(cleanMonths).sort();
    const activeMonth = cleanMonths[raw.activeMonth]
      ? raw.activeMonth
      : sortedKeys[sortedKeys.length - 1];

    return {
      schemaVersion: SCHEMA_VERSION,
      activeMonth: activeMonth,
      updatedAt: raw.updatedAt || new Date().toISOString(),
      months: cleanMonths
    };
  }

  function sanitizeProject(p) {
    const genId = AF.Format.generateId;
    const clientType = p.clientType === 'artmuna' ? 'artmuna' : 'external';
    const quoted = Math.max(0, Number(p.quoted) || 0);
    const paid = Math.max(0, Number(p.paid) || 0);
    return {
      id: p.id || genId('proj'),
      date: typeof p.date === 'string' ? p.date : AF.Format.getTodayISO(),
      name: String(p.name || 'Proyecto').trim(),
      clientType: clientType,
      clientName: clientType === 'artmuna' ? 'ArtMuna (Socio)' : String(p.clientName || 'Cliente Externo').trim(),
      quoted: Math.round(quoted * 100) / 100,
      paid: Math.round(paid * 100) / 100,
      receivedIn: ['mauricio', 'artmuna', 'split'].includes(p.receivedIn) ? p.receivedIn : 'mauricio',
      profitSplit: ['split', 'mauricio', 'artmuna'].includes(p.profitSplit) ? p.profitSplit : 'split',
      notes: typeof p.notes === 'string' ? p.notes : ''
    };
  }

  function sanitizeExpense(e) {
    const genId = AF.Format.generateId;
    const amount = Math.max(0, Number(e.amount) || 0);
    return {
      id: e.id || genId('exp'),
      date: typeof e.date === 'string' ? e.date : AF.Format.getTodayISO(),
      projectId: e.projectId ? String(e.projectId) : null,
      concept: String(e.concept || 'Gasto').trim(),
      amount: Math.round(amount * 100) / 100,
      paidBy: ['mauricio', 'artmuna', 'split'].includes(e.paidBy) ? e.paidBy : 'mauricio',
      assumedBy: ['split', 'mauricio', 'artmuna'].includes(e.assumedBy) ? e.assumedBy : 'split',
      notes: typeof e.notes === 'string' ? e.notes : ''
    };
  }

  function sanitizeTransfer(t) {
    const genId = AF.Format.generateId;
    const amount = Math.max(0, Number(t.amount) || 0);
    return {
      id: t.id || genId('tr'),
      date: typeof t.date === 'string' ? t.date : AF.Format.getTodayISO(),
      direction: t.direction === 'mauricio_to_artmuna' ? 'mauricio_to_artmuna' : 'artmuna_to_mauricio',
      amount: Math.round(amount * 100) / 100,
      concept: String(t.concept || 'Transferencia de cierre').trim(),
      notes: typeof t.notes === 'string' ? t.notes : ''
    };
  }

  function loadState() {
    try {
      const rawText = global.localStorage.getItem(STORAGE_KEY);
      if (!rawText) return createInitialState();
      const parsed = JSON.parse(rawText);
      return sanitizeState(parsed);
    } catch (err) {
      console.warn('Error cargando estado local, inicializando nuevo:', err);
      return createInitialState();
    }
  }

  function saveState(state) {
    try {
      state.updatedAt = new Date().toISOString();
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('No se pudo guardar en localStorage:', err);
      return false;
    }
  }

  function exportBackupJSON(state) {
    const payload = {
      app: 'Artformas Control Financiero',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: state
    };
    return JSON.stringify(payload, null, 2);
  }

  function parseBackupJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    const candidate = parsed && parsed.data && parsed.data.months ? parsed.data : parsed;
    if (!candidate || typeof candidate !== 'object' || !candidate.months || typeof candidate.months !== 'object') {
      throw new Error('El archivo no tiene el formato de respaldo de Artformas.');
    }
    const keys = Object.keys(candidate.months).filter(function (k) { return /^\d{4}-\d{2}$/.test(k); });
    if (keys.length === 0) {
      throw new Error('El respaldo no contiene meses válidos.');
    }
    return sanitizeState(candidate);
  }

  AF.Storage = {
    STORAGE_KEY: STORAGE_KEY,
    loadState: loadState,
    saveState: saveState,
    exportBackupJSON: exportBackupJSON,
    parseBackupJSON: parseBackupJSON,
    sanitizeState: sanitizeState
  };
})(window);
