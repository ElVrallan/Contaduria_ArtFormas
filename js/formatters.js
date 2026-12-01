(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  const MONTH_NAMES_ES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
  ];

  const intFormatter = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });

  const decFormatter = new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  /**
   * Formats a numeric peso amount cleanly:
   * - Exact integers -> "$1.250.000"
   * - Values with cents -> "$1.250,50"
   * - Optional explicit plus sign for signed impacts.
   */
  function formatMoney(value, options) {
    const opts = options || {};
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    const isZero = abs < 0.0001;
    const safeAbs = isZero ? 0 : Math.round(abs * 100) / 100;
    const isWhole = Math.abs(safeAbs - Math.round(safeAbs)) < 0.001;
    const formatted = isWhole
      ? intFormatter.format(Math.round(safeAbs))
      : decFormatter.format(safeAbs);

    if (isZero) {
      return '$0';
    }
    if (num < 0) {
      return '-$' + formatted;
    }
    if (opts.signed && num > 0) {
      return '+$' + formatted;
    }
    return '$' + formatted;
  }

  /**
   * Parses user-typed currency input cleanly, accepting "$1.200.000", "1200000", "1200.50", "1.200,50".
   */
  function parseMoneyInput(raw) {
    if (typeof raw === 'number') {
      return Number.isFinite(raw) ? Math.round(raw * 100) / 100 : 0;
    }
    let s = String(raw || '').trim().replace(/[^\d.,-]/g, '');
    if (!s) return 0;

    const hasComma = s.includes(',');
    const hasDot = s.includes('.');

    if (hasComma && hasDot) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        // Format: 1.250.000,50
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        // Format: 1,250,000.50
        s = s.replace(/,/g, '');
      }
    } else if (hasComma) {
      const parts = s.split(',');
      if (parts.length === 2 && parts[1].length <= 2) {
        s = parts[0] + '.' + parts[1];
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (hasDot) {
      const parts = s.split('.');
      // Treat single dot followed by 3 digits (e.g. "1.200" or "500.000") as thousands separator
      if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
        s = s.replace(/\./g, '');
      }
    }

    const parsed = Number(s);
    if (!Number.isFinite(parsed)) return 0;
    return Math.round(parsed * 100) / 100;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMonthLabel(monthKey) {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return String(monthKey || '');
    const parts = monthKey.split('-');
    const year = Number(parts[0]);
    const monthIdx = Number(parts[1]) - 1;
    if (monthIdx < 0 || monthIdx > 11) return monthKey;
    return MONTH_NAMES_ES[monthIdx] + ' ' + year;
  }

  function formatDateShort(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return String(isoDate || '—');
    const parts = isoDate.split('-');
    const day = parts[2];
    const mIdx = Number(parts[1]) - 1;
    const shortM = (MONTH_NAMES_ES[mIdx] || '').slice(0, 3).toLowerCase();
    return day + ' ' + shortM;
  }

  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function getCurrentMonthKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return y + '-' + m;
  }

  function defaultDateForMonth(monthKey) {
    const today = getTodayISO();
    if (today.startsWith(monthKey + '-')) return today;
    return monthKey + '-01';
  }

  function getNextMonthKey(monthKey) {
    const parts = String(monthKey || getCurrentMonthKey()).split('-');
    let y = Number(parts[0]);
    let m = Number(parts[1]) + 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    return y + '-' + String(m).padStart(2, '0');
  }

  function labelAllocation(code) {
    switch (code) {
      case 'mauricio': return '100% Mauricio';
      case 'artmuna': return '100% ArtMuna';
      case 'split': return '50/50';
      default: return String(code || '');
    }
  }

  function labelAssumedBy(code) {
    switch (code) {
      case 'mauricio': return 'Solo Mauricio';
      case 'artmuna': return 'Solo ArtMuna';
      case 'split': return '50/50 (ambos)';
      default: return String(code || '');
    }
  }

  function labelPocket(code) {
    switch (code) {
      case 'mauricio': return 'Bolsillo Mauricio';
      case 'artmuna': return 'Bolsillo ArtMuna';
      case 'split': return '50/50 (ambos)';
      default: return 'Sin pago aún';
    }
  }

  function labelTransferDirection(dir) {
    if (dir === 'artmuna_to_mauricio') return 'ArtMuna → Mauricio';
    if (dir === 'mauricio_to_artmuna') return 'Mauricio → ArtMuna';
    return String(dir || '');
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 8);
    const ts = Date.now().toString(36);
    return (prefix || 'id') + '_' + ts + '_' + rand;
  }

  AF.Format = {
    formatMoney: formatMoney,
    parseMoneyInput: parseMoneyInput,
    escapeHtml: escapeHtml,
    formatMonthLabel: formatMonthLabel,
    formatDateShort: formatDateShort,
    getTodayISO: getTodayISO,
    getCurrentMonthKey: getCurrentMonthKey,
    defaultDateForMonth: defaultDateForMonth,
    getNextMonthKey: getNextMonthKey,
    labelAllocation: labelAllocation,
    labelAssumedBy: labelAssumedBy,
    labelPocket: labelPocket,
    labelTransferDirection: labelTransferDirection,
    generateId: generateId
  };
})(window);
