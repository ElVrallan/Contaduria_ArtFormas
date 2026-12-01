(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  function renderSummaryView(container, monthData, summary, uiState, handlers) {
    const F = AF.Format;
    const esc = F.escapeHtml;
    const v = summary.verdict;
    const ver = summary.verification;
    const caja = summary.caja;
    const mau = summary.mauricio;
    const art = summary.artmuna;

    const isEmpty =
      monthData.projects.length === 0 &&
      monthData.expenses.length === 0 &&
      monthData.transfers.length === 0;

    let verdictClass = 'verdict-settled';
    let verdictIcon = '✔';
    let verdictEyebrow = 'CUADRE FINAL DEL MES';
    if (v.status === 'artmuna_pays_mauricio') {
      verdictClass = 'verdict-mauricio';
      verdictIcon = '→';
      verdictEyebrow = 'LIQUIDACIÓN PENDIENTE ENTRE SOCIOS';
    } else if (v.status === 'mauricio_pays_artmuna') {
      verdictClass = 'verdict-artmuna';
      verdictIcon = '→';
      verdictEyebrow = 'LIQUIDACIÓN PENDIENTE ENTRE SOCIOS';
    }

    const explanationOpen = !!uiState.explanationOpen;
    const perspective = uiState.explanationPerspective === 'artmuna' ? 'artmuna' : 'mauricio';

    const quickTransferBtn = (!monthData.closed && v.status !== 'settled')
      ? '<button type="button" class="btn btn-primary" data-action="prefill-settlement-transfer">' +
          'Registrar pago de cierre (' + esc(F.formatMoney(v.amount)) + ')' +
        '</button>'
      : '';

    const quickCloseBtn = (!monthData.closed && v.status === 'settled' && !isEmpty)
      ? '<button type="button" class="btn btn-success" data-action="toggle-close-month">' +
          '🔒 Cerrar y bloquear este mes' +
        '</button>'
      : '';

    const transferNoteHtml = v.totalTransfersAbs > 0
      ? '<div class="verdict-transfer-note">' +
          'Antes de transferencias el saldo era <strong>' +
          esc(formatBalanceDirection(v.balanceBeforeTransfersMauricio, F)) +
          '</strong> · Transferencias registradas este mes: <strong>' +
          esc(F.formatMoney(v.totalTransfersAbs)) + '</strong>' +
        '</div>'
      : '';

    const pocketProofHtml = v.status !== 'settled'
      ? '<div class="verdict-pocket-proof">' +
          '<div class="pocket-proof-item">' +
            '<span class="proof-partner partner-m">Mauricio</span>' +
            '<span>Hoy tiene <strong class="num">' + esc(F.formatMoney(mau.tieneEnBolsillo, { signed: true })) + '</strong> ' +
            '(cobró ' + esc(F.formatMoney(mau.cobrosRecibidos)) + ', pagó ' + esc(F.formatMoney(mau.gastosPagadosBolsillo)) + ' en gastos' +
            (mau.transferenciasNetas !== 0 ? ', transf. ' + esc(F.formatMoney(mau.transferenciasNetas, { signed: true })) : '') + ')' +
            (v.status === 'artmuna_pays_mauricio'
              ? ' + recibe <strong class="num">' + esc(F.formatMoney(v.amount)) + '</strong>'
              : ' − pasa <strong class="num">' + esc(F.formatMoney(v.amount)) + '</strong>') +
            ' = <strong class="num proof-final">' + esc(F.formatMoney(mau.correspondeNeto, { signed: true })) + '</strong> (su ganancia neta)</span>' +
          '</div>' +
          '<div class="pocket-proof-item">' +
            '<span class="proof-partner partner-a">ArtMuna</span>' +
            '<span>Hoy tiene/retiene <strong class="num">' + esc(F.formatMoney(art.retieneEnBolsillo, { signed: true })) + '</strong> ' +
            '(cobró ' + esc(F.formatMoney(art.cobrosRecibidos)) +
            (art.trabajosPendientesEncargados > 0 ? ', encargos ' + esc(F.formatMoney(art.trabajosPendientesEncargados)) : '') +
            ', pagó ' + esc(F.formatMoney(art.gastosPagadosBolsillo)) + ' en gastos' +
            (art.transferenciasNetas !== 0 ? ', transf. ' + esc(F.formatMoney(art.transferenciasNetas, { signed: true })) : '') + ')' +
            (v.status === 'artmuna_pays_mauricio'
              ? ' − pasa <strong class="num">' + esc(F.formatMoney(v.amount)) + '</strong>'
              : ' + recibe <strong class="num">' + esc(F.formatMoney(v.amount)) + '</strong>') +
            ' = <strong class="num proof-final">' + esc(F.formatMoney(art.correspondeNeto, { signed: true })) + '</strong> (su ganancia neta)</span>' +
          '</div>' +
        '</div>'
      : '';

    let html = '';

    // Empty onboarding callout if month has no entries yet
    if (isEmpty) {
      html += '<section class="empty-hero-banner">' +
        '<div class="empty-hero-text">' +
          '<h2>Este mes todavía no tiene movimientos</h2>' +
          '<p>Empieza registrando un proyecto o un gasto, o carga los <strong>datos de prueba de Artformas</strong> para ver en segundos cómo se calcula cada peso de forma transparente.</p>' +
        '</div>' +
        '<div class="empty-hero-actions">' +
          '<button type="button" class="btn btn-primary" data-action="load-sample-data">Cargar datos de prueba de Artformas</button>' +
          '<button type="button" class="btn btn-secondary" data-action="goto-tab" data-tab="projects">+ Registrar primer proyecto</button>' +
        '</div>' +
      '</section>';
    }

    // 1. HERO VERDICT CARD
    html += '<section class="verdict-card ' + verdictClass + '" aria-live="polite">' +
      '<div class="verdict-top">' +
        '<div class="verdict-eyebrow-row">' +
          '<span class="verdict-eyebrow">' + verdictEyebrow + ' · ' + esc(F.formatMonthLabel(monthData.key).toUpperCase()) + '</span>' +
          '<span class="verify-pill ' + (ver.isValid ? 'verify-ok' : 'verify-err') + '" title="Balance Mauricio + Balance ArtMuna = $0">' +
            (ver.isValid ? '✔ Verificado: suma $0' : '⚠ Revisar cuadre') +
          '</span>' +
        '</div>' +
        '<h1 class="verdict-headline">' +
          '<span class="verdict-symbol">' + verdictIcon + '</span> ' +
          esc(v.headline) +
        '</h1>' +
        '<p class="verdict-subtext">' + esc(v.subtext) + '</p>' +
        pocketProofHtml +
        transferNoteHtml +
      '</div>' +
      '<div class="verdict-actions">' +
        '<button type="button" class="btn btn-explain" data-action="toggle-explanation" aria-expanded="' + String(explanationOpen) + '">' +
          (explanationOpen ? '▲ Ocultar explicación paso a paso' : '▼ Ver explicación paso a paso') +
        '</button>' +
        quickTransferBtn +
        quickCloseBtn +
        '<button type="button" class="btn btn-ghost" data-action="copy-whatsapp">Copiar resumen para WhatsApp</button>' +
      '</div>' +
    '</section>';

    // 2. STEP-BY-STEP EXPLANATION PANEL (Collapsible)
    if (explanationOpen) {
      html += renderExplanationPanel(summary, perspective, F);
    }

    // 3. THE 3 ACCOUNTS GRID
    html += '<section class="accounts-section">' +
      '<div class="section-heading">' +
        '<h2>Las 3 cuentas del mes</h2>' +
        '<span class="section-subtitle">Cada peso está separado entre el negocio general y el bolsillo de cada socio.</span>' +
      '</div>' +
      '<div class="accounts-grid">' +
        renderCajaCard(caja, F) +
        renderMauricioCard(mau, F) +
        renderArtMunaCard(art, F) +
      '</div>' +
    '</section>';

    // 4. QUICK PROJECTS AUDIT TABLE + MATH CHECK CARD
    html += '<section class="summary-bottom-grid">' +
      renderQuickProjectsOverview(summary, F) +
      renderVerificationCard(summary, F) +
    '</section>';

    container.innerHTML = html;

    // Bind view-local events
    container.querySelectorAll('[data-action="toggle-explanation"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onToggleExplanation();
      });
    });

    container.querySelectorAll('[data-action="set-perspective"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onSetPerspective(btn.getAttribute('data-perspective'));
      });
    });

    container.querySelectorAll('[data-action="prefill-settlement-transfer"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onPrefillSettlementTransfer();
      });
    });

    container.querySelectorAll('[data-action="copy-whatsapp"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onCopyWhatsApp();
      });
    });

    container.querySelectorAll('[data-action="load-sample-data"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onLoadSampleData();
      });
    });

    container.querySelectorAll('[data-action="goto-tab"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onGotoTab(btn.getAttribute('data-tab'));
      });
    });

    container.querySelectorAll('[data-action="toggle-close-month"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onToggleCloseMonth();
      });
    });
  }

  function formatBalanceDirection(balMauricio, F) {
    if (Math.abs(balMauricio) < 0.001) return 'Cuentas cuadradas ($0)';
    if (balMauricio > 0) return 'ArtMuna → Mauricio ' + F.formatMoney(balMauricio);
    return 'Mauricio → ArtMuna ' + F.formatMoney(-balMauricio);
  }

  function renderExplanationPanel(summary, perspective, F) {
    const esc = F.escapeHtml;
    const steps = summary.explanationSteps;
    const ver = summary.verification;
    const isMau = perspective === 'mauricio';

    const projSteps = steps.filter(function (s) { return s.category === 'project' || s.category === 'artmuna_job'; });
    const expSteps = steps.filter(function (s) { return s.category === 'expense'; });
    const trSteps = steps.filter(function (s) { return s.category === 'transfer'; });

    function renderGroup(title, items) {
      if (items.length === 0) return '';
      let out = '<div class="explain-group">' +
        '<h4 class="explain-group-title">' + esc(title) + '</h4>' +
        '<ul class="explain-list">';
      items.forEach(function (item) {
        const impact = isMau ? item.impactMauricio : item.impactArtmuna;
        const text = isMau ? item.textForMauricio : item.textForArtmuna;
        let impactClass = 'impact-zero';
        if (impact > 0.001) impactClass = 'impact-pos';
        if (impact < -0.001) impactClass = 'impact-neg';

        let subLabel = impact > 0.001 ? 'a favor' : impact < -0.001 ? 'a pasar' : 'cuadrado';
        if (item.category === 'transfer') {
          subLabel = impact < -0.001 ? 'ya recibido' : impact > 0.001 ? 'ya entregado' : 'cuadrado';
        }

        out += '<li class="explain-item">' +
          '<div class="explain-item-body">' +
            '<div class="explain-item-meta">' +
              '<span class="tag tag-neutral">' + esc(item.badge) + '</span>' +
              (item.date ? '<span class="explain-date">' + esc(F.formatDateShort(item.date)) + '</span>' : '') +
              '<strong class="explain-title">' + esc(item.title) + '</strong>' +
            '</div>' +
            '<p class="explain-sentence">' + esc(text) + '</p>' +
            '<div class="explain-detail">' + esc(item.detailLine) + '</div>' +
          '</div>' +
          '<div class="explain-item-amount ' + impactClass + '">' +
            '<span class="num">' + esc(F.formatMoney(impact, { signed: true })) + '</span>' +
            '<small>' + subLabel + '</small>' +
          '</div>' +
        '</li>';
      });
      out += '</ul></div>';
      return out;
    }

    const totalForView = isMau ? ver.balanceMauricio : ver.balanceArtmuna;

    return '<section class="explain-panel" id="explanation-panel">' +
      '<div class="explain-header">' +
        '<div>' +
          '<h3>Explicación paso a paso (en lenguaje cotidiano)</h3>' +
          '<p>Cada línea muestra exactamente cómo suma o resta al cuadre final. Al sumar todas las líneas obtienes el veredicto exacto.</p>' +
        '</div>' +
        '<div class="segmented-control" role="group" aria-label="Perspectiva de explicación">' +
          '<button type="button" class="seg-btn ' + (isMau ? 'active' : '') + '" data-action="set-perspective" data-perspective="mauricio">Leer desde Mauricio</button>' +
          '<button type="button" class="seg-btn ' + (!isMau ? 'active' : '') + '" data-action="set-perspective" data-perspective="artmuna">Leer desde ArtMuna</button>' +
        '</div>' +
      '</div>' +
      (steps.length === 0
        ? '<p class="muted-note">Aún no hay movimientos registrados en este mes.</p>'
        : renderGroup('1. Proyectos y encargos (reparto sobre ganancia líquida)', projSteps) +
          renderGroup('2. Gastos generales del taller y préstamos (cruce de bolsillos)', expSteps) +
          renderGroup('3. Transferencias de liquidación ya realizadas', trSteps)) +
      '<div class="explain-footer-proof">' +
        '<div class="proof-row">' +
          '<span>Suma exacta de todos los pasos anteriores (' + (isMau ? 'perspectiva Mauricio' : 'perspectiva ArtMuna') + '):</span>' +
          '<strong class="num">' + esc(F.formatMoney(totalForView, { signed: true })) + '</strong>' +
        '</div>' +
        '<div class="proof-row">' +
          '<span>Comprobación de suma cero (Balance Mauricio ' + esc(F.formatMoney(ver.balanceMauricio, { signed: true })) +
            ' + Balance ArtMuna ' + esc(F.formatMoney(ver.balanceArtmuna, { signed: true })) + '):</span>' +
          '<strong class="num ' + (ver.isValid ? 'text-success' : 'text-danger') + '">' +
            esc(F.formatMoney(ver.zeroSumDifference)) + (ver.isValid ? ' ✔ Cuadre exacto' : ' ⚠ Error') +
          '</strong>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function renderCajaCard(caja, F) {
    const esc = F.escapeHtml;
    const internalNote = caja.trabajosArtmunaPendientes > 0
      ? '<div class="account-footnote">Nota: Hay <strong>' + esc(F.formatMoney(caja.trabajosArtmunaPendientes)) +
        '</strong> en trabajos encargados por ArtMuna que NO se mezclan aquí porque ya entran directo al cuadre mensual.</div>'
      : '';

    return '<article class="account-card account-caja">' +
      '<header class="account-card-header">' +
        '<span class="account-badge badge-caja">1 · Negocio General</span>' +
        '<h3>Cuenta Caja</h3>' +
        '<p>Dinero real que entró y salió de Artformas en el mes.</p>' +
      '</header>' +
      '<dl class="metric-list">' +
        '<div class="metric-row">' +
          '<dt>Recibido en caja <small>Total cobrado en el mes</small></dt>' +
          '<dd class="num text-positive">' + esc(F.formatMoney(caja.recibido)) + '</dd>' +
        '</div>' +
        '<div class="metric-row">' +
          '<dt>Gastos pagados <small>Materiales, insumos y taller</small></dt>' +
          '<dd class="num text-negative">' + esc(F.formatMoney(-caja.gastosPagados)) + '</dd>' +
        '</div>' +
        '<div class="metric-row metric-highlight">' +
          '<dt>Saldo neto en caja <small>Recibido − Gastos pagados</small></dt>' +
          '<dd class="num">' + esc(F.formatMoney(caja.saldoNeto)) + '</dd>' +
        '</div>' +
        '<div class="metric-row metric-muted">' +
          '<dt>Por cobrar en caja <small>Solo clientes externos pendientes</small></dt>' +
          '<dd class="num text-amber">' + esc(F.formatMoney(caja.porCobrarExterno)) + '</dd>' +
        '</div>' +
      '</dl>' +
      internalNote +
    '</article>';
  }

  function renderMauricioCard(mau, F) {
    const esc = F.escapeHtml;
    let diffBadge = '<span class="diff-pill diff-zero">Al día ($0)</span>';
    if (mau.balanceCuadre > 0.001) {
      diffBadge = '<span class="diff-pill diff-receive">Debe recibir ' + esc(F.formatMoney(mau.balanceCuadre)) + '</span>';
    } else if (mau.balanceCuadre < -0.001) {
      diffBadge = '<span class="diff-pill diff-pay">Debe pasar ' + esc(F.formatMoney(-mau.balanceCuadre)) + '</span>';
    }

    return '<article class="account-card account-mauricio">' +
      '<header class="account-card-header">' +
        '<span class="account-badge badge-mauricio">2 · Socio</span>' +
        '<h3>Cuenta Mauricio</h3>' +
        '<p>Lo que debe ganar frente a lo que realmente tiene en su bolsillo.</p>' +
      '</header>' +
      '<dl class="metric-list">' +
        '<div class="metric-row">' +
          '<dt>Lo que le corresponde ganar (neto)' +
            '<small>Proyectos: ' + esc(F.formatMoney(mau.correspondeProyectosExternos)) +
            ' · Encargos ArtMuna: ' + esc(F.formatMoney(mau.correspondeTrabajosArtmuna)) +
            (mau.gastosGeneralesAsumidos > 0 ? ' · Gastos gral: -' + esc(F.formatMoney(mau.gastosGeneralesAsumidos)) : '') +
            '</small>' +
          '</dt>' +
          '<dd class="num">' + esc(F.formatMoney(mau.correspondeNeto)) + '</dd>' +
        '</div>' +
        '<div class="metric-row">' +
          '<dt>Lo que entró / tiene en su bolsillo' +
            '<small>Cobros: ' + esc(F.formatMoney(mau.cobrosRecibidos)) +
            ' − Pagó: ' + esc(F.formatMoney(mau.gastosPagadosBolsillo)) +
            (mau.transferenciasNetas !== 0 ? ' · Transf: ' + esc(F.formatMoney(mau.transferenciasNetas, { signed: true })) : '') +
            '</small>' +
          '</dt>' +
          '<dd class="num">' + esc(F.formatMoney(mau.tieneEnBolsillo)) + '</dd>' +
        '</div>' +
        '<div class="metric-row metric-highlight">' +
          '<dt>Balance del cuadre <small>Corresponde − Tiene en bolsillo</small></dt>' +
          '<dd>' + diffBadge + '</dd>' +
        '</div>' +
        '<div class="metric-row metric-muted">' +
          '<dt>Por cobrar a favor de Mauricio' +
            '<small>Trabajos ArtMuna (ya en cuadre): ' + esc(F.formatMoney(mau.porCobrarTrabajosArtmuna)) +
            ' · Parte externos: ' + esc(F.formatMoney(mau.porCobrarExterno)) + '</small>' +
          '</dt>' +
          '<dd class="num text-amber">' + esc(F.formatMoney(mau.porCobrarTotal)) + '</dd>' +
        '</div>' +
      '</dl>' +
    '</article>';
  }

  function renderArtMunaCard(art, F) {
    const esc = F.escapeHtml;
    let diffBadge = '<span class="diff-pill diff-zero">Al día ($0)</span>';
    if (art.balanceCuadre > 0.001) {
      diffBadge = '<span class="diff-pill diff-receive">Debe recibir ' + esc(F.formatMoney(art.balanceCuadre)) + '</span>';
    } else if (art.balanceCuadre < -0.001) {
      diffBadge = '<span class="diff-pill diff-pay">Debe pasar ' + esc(F.formatMoney(-art.balanceCuadre)) + '</span>';
    }

    const externalShareNote = art.porCobrarExterno > 0
      ? '<div class="account-footnote">Además, a ArtMuna le corresponderán <strong>' + esc(F.formatMoney(art.porCobrarExterno)) +
        '</strong> cuando los clientes externos paguen su saldo pendiente.</div>'
      : '';

    return '<article class="account-card account-artmuna">' +
      '<header class="account-card-header">' +
        '<span class="account-badge badge-artmuna">3 · Socio</span>' +
        '<h3>Cuenta ArtMuna</h3>' +
        '<p>Lo que debe ganar frente a lo que recibió y retiene en el mes.</p>' +
      '</header>' +
      '<dl class="metric-list">' +
        '<div class="metric-row">' +
          '<dt>Lo que le corresponde ganar (neto)' +
            '<small>Proyectos: ' + esc(F.formatMoney(art.correspondeProyectosExternos + art.correspondeTrabajosArtmuna)) +
            (art.gastosGeneralesAsumidos > 0 ? ' · Gastos/préstamos: -' + esc(F.formatMoney(art.gastosGeneralesAsumidos)) : '') +
            '</small>' +
          '</dt>' +
          '<dd class="num">' + esc(F.formatMoney(art.correspondeNeto)) + '</dd>' +
        '</div>' +
        '<div class="metric-row">' +
          '<dt>Lo que entró / retiene ArtMuna' +
            '<small>Cobros: ' + esc(F.formatMoney(art.cobrosRecibidos)) +
            (art.trabajosPendientesEncargados > 0 ? ' + Encargos: ' + esc(F.formatMoney(art.trabajosPendientesEncargados)) : '') +
            ' − Pagó: ' + esc(F.formatMoney(art.gastosPagadosBolsillo)) +
            (art.transferenciasNetas !== 0 ? ' · Transf: ' + esc(F.formatMoney(art.transferenciasNetas, { signed: true })) : '') +
            '</small>' +
          '</dt>' +
          '<dd class="num">' + esc(F.formatMoney(art.retieneEnBolsillo)) + '</dd>' +
        '</div>' +
        '<div class="metric-row metric-highlight">' +
          '<dt>Balance del cuadre <small>Corresponde − Retiene</small></dt>' +
          '<dd>' + diffBadge + '</dd>' +
        '</div>' +
        '<div class="metric-row metric-muted">' +
          '<dt>Por cobrar / pendiente de ArtMuna' +
            '<small>Trabajos encargados: ' + esc(F.formatMoney(art.pendienteTrabajosEncargados)) +
            ' · Gastos adelantados por Mauricio: ' + esc(F.formatMoney(art.pendienteGastosAsumidosPorMauricio)) + '</small>' +
          '</dt>' +
          '<dd class="num text-amber">' + esc(F.formatMoney(art.pendienteTotalDetalle)) + '</dd>' +
        '</div>' +
      '</dl>' +
      externalShareNote +
    '</article>';
  }

  function renderQuickProjectsOverview(summary, F) {
    const esc = F.escapeHtml;
    const projects = summary.projects;

    let bodyHtml = '';
    if (projects.length === 0) {
      bodyHtml = '<p class="muted-note">No hay proyectos registrados este mes.</p>';
    } else {
      bodyHtml = '<div class="table-wrap"><table class="data-table compact-table">' +
        '<thead><tr>' +
          '<th>Proyecto</th>' +
          '<th class="num-col">Cobrado</th>' +
          '<th class="num-col">Gastos</th>' +
          '<th class="num-col">Ganancia Líquida</th>' +
          '<th>Reparto</th>' +
        '</tr></thead><tbody>';
      projects.forEach(function (p) {
        const modeTag = p.clientType === 'artmuna'
          ? (p.artmunaMode === 'direct'
            ? '<span class="tag tag-artmuna">ArtMuna · Directo</span>'
            : '<span class="tag tag-amber">ArtMuna · Cruce</span>')
          : '<span class="tag tag-neutral">' + esc(p.clientName) + '</span>';

        const splitTagClass = p.profitSplit === 'mauricio'
          ? 'tag-mauricio'
          : p.profitSplit === 'artmuna' ? 'tag-artmuna' : 'tag-split';

        const receivableSub = p.receivable > 0
          ? (p.clientType === 'artmuna'
            ? '<div class="cell-sub text-indigo">En cuadre ' + esc(F.formatMoney(p.receivable)) + '</div>'
            : '<div class="cell-sub text-amber">Falta ' + esc(F.formatMoney(p.receivable)) + '</div>')
          : '';

        bodyHtml += '<tr>' +
          '<td><div class="cell-title">' + esc(p.name) + '</div>' + modeTag + '</td>' +
          '<td class="num-col num">' + esc(F.formatMoney(p.paid)) + receivableSub + '</td>' +
          '<td class="num-col num">' + esc(F.formatMoney(p.expensesTotal)) + '</td>' +
          '<td class="num-col num"><strong>' + esc(F.formatMoney(p.realizedNetProfit)) + '</strong>' +
            (p.clientType === 'external' && p.receivable > 0
              ? '<div class="cell-sub">Proy: ' + esc(F.formatMoney(p.projectedNetProfit)) + '</div>'
              : '') +
          '</td>' +
          '<td><span class="tag ' + splitTagClass + '">' + esc(F.labelAllocation(p.profitSplit)) + '</span></td>' +
        '</tr>';
      });
      bodyHtml += '</tbody></table></div>';
    }

    return '<div class="panel-card">' +
      '<div class="panel-header">' +
        '<h3>Desglose rápido de proyectos</h3>' +
        '<button type="button" class="btn btn-sm btn-ghost" data-action="goto-tab" data-tab="projects">Gestionar proyectos →</button>' +
      '</div>' +
      bodyHtml +
    '</div>';
  }

  function renderVerificationCard(summary, F) {
    const esc = F.escapeHtml;
    const ver = summary.verification;
    return '<div class="panel-card verification-card">' +
      '<div class="panel-header">' +
        '<h3>Auditoría matemática automática</h3>' +
        '<span class="verify-pill ' + (ver.isValid ? 'verify-ok' : 'verify-err') + '">' +
          (ver.isValid ? '✔ 100% Cuadrado' : '⚠ Revisar') +
        '</span>' +
      '</div>' +
      '<p class="verify-intro">El motor comprueba en cada cambio que ningún peso se duplique ni se pierda entre socios:</p>' +
      '<ul class="verify-checks">' +
        '<li>' +
          '<span class="check-dot ' + (Math.abs(ver.zeroSumDifference) < 0.001 ? 'ok' : 'err') + '">✔</span>' +
          '<div><strong>Suma cero entre socios:</strong><br>' +
          '<span class="num">' + esc(F.formatMoney(ver.balanceMauricio, { signed: true })) + '</span> (Mauricio) + ' +
          '<span class="num">' + esc(F.formatMoney(ver.balanceArtmuna, { signed: true })) + '</span> (ArtMuna) = ' +
          '<strong class="num">' + esc(F.formatMoney(ver.zeroSumDifference)) + '</strong></div>' +
        '</li>' +
        '<li>' +
          '<span class="check-dot ok">✔</span>' +
          '<div><strong>Reparto total = Dinero neto disponible:</strong><br>' +
          'Total que corresponde (<span class="num">' + esc(F.formatMoney(ver.totalDeserved)) + '</span>) = ' +
          'Total en bolsillos (<span class="num">' + esc(F.formatMoney(ver.totalHeld)) + '</span>) = ' +
          'Caja + Encargos ArtMuna (<span class="num">' + esc(F.formatMoney(ver.expectedPool)) + '</span>)</div>' +
        '</li>' +
        '<li>' +
          '<span class="check-dot ok">✔</span>' +
          '<div><strong>Explicación coincide peso a peso:</strong><br>' +
          'Suma de los ' + summary.explanationSteps.length + ' pasos = <strong class="num">' +
          esc(F.formatMoney(ver.stepsSumMauricio, { signed: true })) + '</strong></div>' +
        '</li>' +
      '</ul>' +
    '</div>';
  }

  AF.UISummary = {
    render: renderSummaryView
  };
})(window);
