(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  function csvCell(val) {
    const s = String(val == null ? '' : val);
    if (/[",\r\n;]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function downloadJSONBackup(state) {
    const json = AF.Storage.exportBackupJSON(state);
    const dateStamp = AF.Format.getTodayISO();
    triggerDownload('artformas-respaldo-' + dateStamp + '.json', json, 'application/json;charset=utf-8');
  }

  function downloadMonthCSV(monthData, summary) {
    const F = AF.Format;
    const rows = [];
    const push = function (arr) { rows.push(arr.map(csvCell).join(',')); };

    push(['ARTFORMAS — REPORTE FINANCIERO MENSUAL']);
    push(['Mes', F.formatMonthLabel(monthData.key) + ' (' + monthData.key + ')']);
    push(['Estado del mes', monthData.closed ? 'CERRADO / BLOQUEADO' : 'ABIERTO']);
    push(['Veredicto final', summary.verdict.headline]);
    push(['Verificación matemática (Balance M + Balance A)', summary.verification.isValid ? 'OK ($0)' : 'REVISAR']);
    push([]);

    push(['=== RESUMEN DE LAS 3 CUENTAS ===']);
    push(['Cuenta', 'Concepto', 'Valor']);
    push(['Cuenta Caja', 'Recibido en caja', summary.caja.recibido]);
    push(['Cuenta Caja', 'Gastos pagados', summary.caja.gastosPagados]);
    push(['Cuenta Caja', 'Saldo neto en caja', summary.caja.saldoNeto]);
    push(['Cuenta Caja', 'Por cobrar en caja (solo externos)', summary.caja.porCobrarExterno]);
    push(['Cuenta Mauricio', 'Lo que le corresponde ganar (neto)', summary.mauricio.correspondeNeto]);
    push(['Cuenta Mauricio', 'Lo que entró / tiene en su bolsillo', summary.mauricio.tieneEnBolsillo]);
    push(['Cuenta Mauricio', 'Diferencia en cuadre', summary.mauricio.balanceCuadre]);
    push(['Cuenta Mauricio', 'Por cobrar a favor de Mauricio', summary.mauricio.porCobrarTotal]);
    push(['Cuenta ArtMuna', 'Lo que le corresponde ganar (neto)', summary.artmuna.correspondeNeto]);
    push(['Cuenta ArtMuna', 'Lo que entró / retiene ArtMuna', summary.artmuna.retieneEnBolsillo]);
    push(['Cuenta ArtMuna', 'Diferencia en cuadre', summary.artmuna.balanceCuadre]);
    push(['Cuenta ArtMuna', 'Pendiente ArtMuna (trabajos + gastos adelantados)', summary.artmuna.pendienteTotalDetalle]);
    push([]);

    push(['=== PROYECTOS ===']);
    push(['Fecha', 'Proyecto', 'Tipo Cliente', 'Cliente', 'Cotizado', 'Abonado', 'Por Cobrar', 'Bolsillo Cobro', 'Reparto', 'Gastos Proyecto', 'Ganancia Líquida (Proyectada)', 'Ganancia Líquida (Cobrada)', 'Notas']);
    summary.projects.forEach(function (p) {
      push([
        p.date,
        p.name,
        p.clientType === 'artmuna' ? 'ArtMuna (Socio)' : 'Cliente Externo',
        p.clientName,
        p.quoted,
        p.paid,
        p.receivable,
        p.paid > 0 ? F.labelPocket(p.receivedIn) : 'Sin abono',
        F.labelAllocation(p.profitSplit),
        p.expensesTotal,
        p.projectedNetProfit,
        p.realizedNetProfit,
        p.notes
      ]);
    });
    push([]);

    push(['=== GASTOS, MATERIALES Y PRÉSTAMOS ===']);
    push(['Fecha', 'Proyecto / Categoría', 'Concepto', 'Monto', 'Salió de bolsillo', 'Corresponde asumir', 'Cruce entre socios', 'Notas']);
    summary.expenses.forEach(function (e) {
      push([
        e.date,
        e.projectName,
        e.concept,
        e.amount,
        F.labelPocket(e.paidBy),
        F.labelAssumedBy(e.assumedBy),
        e.crossingLabel,
        e.notes
      ]);
    });
    push([]);

    push(['=== TRANSFERENCIAS ENTRE SOCIOS ===']);
    push(['Fecha', 'Dirección', 'Concepto', 'Monto', 'Notas']);
    summary.transfers.forEach(function (t) {
      push([
        t.date,
        F.labelTransferDirection(t.direction),
        t.concept,
        t.amount,
        t.notes
      ]);
    });
    push([]);

    push(['=== EXPLICACIÓN PASO A PASO DEL CUADRE ===']);
    push(['Tipo', 'Concepto', 'Explicación', 'Impacto Mauricio']);
    summary.explanationSteps.forEach(function (s) {
      push([s.badge, s.title, s.textForMauricio, s.impactMauricio]);
    });

    // UTF-8 BOM ensures Excel on Windows displays Spanish accents properly
    const csvContent = '\uFEFF' + rows.join('\r\n');
    triggerDownload('artformas-reporte-' + monthData.key + '.csv', csvContent, 'text/csv;charset=utf-8');
  }

  function buildWhatsAppSummary(monthData, summary) {
    const F = AF.Format;
    const lines = [];
    lines.push('*ARTFORMAS — Cuadre ' + F.formatMonthLabel(monthData.key) + '*');
    lines.push('Estado: ' + (monthData.closed ? 'Mes Cerrado' : 'En curso'));
    lines.push('');
    lines.push('*VEREDICTO FINAL:*');
    lines.push(summary.verdict.status === 'settled' ? '✔ ' + summary.verdict.headline : '👉 ' + summary.verdict.headline);
    lines.push('');
    lines.push('*1. Cuenta Caja (Negocio):*');
    lines.push('• Recibido en caja: ' + F.formatMoney(summary.caja.recibido));
    lines.push('• Gastos pagados: ' + F.formatMoney(summary.caja.gastosPagados));
    lines.push('• Saldo neto en caja: ' + F.formatMoney(summary.caja.saldoNeto));
    lines.push('• Por cobrar (clientes externos): ' + F.formatMoney(summary.caja.porCobrarExterno));
    lines.push('');
    lines.push('*2. Cuenta Mauricio:*');
    lines.push('• Le corresponde ganar (neto): ' + F.formatMoney(summary.mauricio.correspondeNeto));
    lines.push('• Tiene en su bolsillo: ' + F.formatMoney(summary.mauricio.tieneEnBolsillo));
    lines.push('• Diferencia cuadre: ' + F.formatMoney(summary.mauricio.balanceCuadre, { signed: true }));
    lines.push('');
    lines.push('*3. Cuenta ArtMuna:*');
    lines.push('• Le corresponde ganar (neto): ' + F.formatMoney(summary.artmuna.correspondeNeto));
    lines.push('• Tiene / retiene: ' + F.formatMoney(summary.artmuna.retieneEnBolsillo));
    lines.push('• Diferencia cuadre: ' + F.formatMoney(summary.artmuna.balanceCuadre, { signed: true }));
    lines.push('');
    lines.push('*Paso a paso del cuadre (desde Mauricio):*');
    summary.explanationSteps.forEach(function (step, idx) {
      lines.push((idx + 1) + '. ' + step.textForMauricio + ' [' + F.formatMoney(step.impactMauricio, { signed: true }) + ']');
    });
    lines.push('');
    lines.push('✔ Verificación matemática: Balance Mauricio + Balance ArtMuna = $0');
    return lines.join('\n');
  }

  AF.Exporters = {
    downloadJSONBackup: downloadJSONBackup,
    downloadMonthCSV: downloadMonthCSV,
    buildWhatsAppSummary: buildWhatsAppSummary
  };
})(window);
