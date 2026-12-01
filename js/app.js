(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  const uiState = {
    activeTab: 'summary', // 'summary' | 'projects' | 'expenses' | 'transfers'
    explanationOpen: false,
    explanationPerspective: 'mauricio',
    editingProjectId: null,
    editingExpenseId: null,
    editingTransferId: null,
    prelinkProjectId: '',
    prefillTransfer: null,
    projectFilter: 'all',
    projectSearch: '',
    expenseFilter: 'all'
  };

  let appState = null;

  function getActiveMonth() {
    if (!appState.months[appState.activeMonth]) {
      const keys = Object.keys(appState.months).sort();
      appState.activeMonth = keys[keys.length - 1] || AF.Format.getCurrentMonthKey();
      if (!appState.months[appState.activeMonth]) {
        appState.months[appState.activeMonth] = AF.SampleData.createEmptyMonth(appState.activeMonth);
      }
    }
    return appState.months[appState.activeMonth];
  }

  function persistAndRender() {
    AF.Storage.saveState(appState);
    renderApp();
  }

  function showToast(message, type) {
    const host = document.getElementById('toast-host');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    el.textContent = message;
    host.appendChild(el);
    setTimeout(function () {
      el.classList.add('toast-out');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 250);
    }, 3400);
  }

  function resetEditModes() {
    uiState.editingProjectId = null;
    uiState.editingExpenseId = null;
    uiState.editingTransferId = null;
    uiState.prelinkProjectId = '';
    uiState.prefillTransfer = null;
  }

  function renderHeader(monthData, summary) {
    const F = AF.Format;
    const monthSelect = document.getElementById('month-select');
    const closeBtn = document.getElementById('btn-toggle-close-month');
    const lockedBanner = document.getElementById('locked-month-banner');

    // Populate sorted month options
    const keys = Object.keys(appState.months).sort().reverse();
    monthSelect.innerHTML = keys.map(function (k) {
      const m = appState.months[k];
      const lockIcon = m.closed ? '🔒 ' : '';
      return '<option value="' + F.escapeHtml(k) + '"' + (k === monthData.key ? ' selected' : '') + '>' +
        lockIcon + F.escapeHtml(F.formatMonthLabel(k)) + ' (' + F.escapeHtml(k) + ')' +
      '</option>';
    }).join('');

    if (monthData.closed) {
      closeBtn.textContent = '🔓 Reabrir mes';
      closeBtn.className = 'btn btn-sm btn-warning-outline';
      lockedBanner.hidden = false;
      const closedDateEl = document.getElementById('locked-month-date');
      if (closedDateEl) {
        closedDateEl.textContent = monthData.closedAt
          ? 'Cerrado el ' + new Date(monthData.closedAt).toLocaleDateString('es-CO')
          : 'Mes protegido contra cambios accidentales';
      }
    } else {
      closeBtn.textContent = '🔒 Cerrar mes';
      closeBtn.className = 'btn btn-sm btn-secondary';
      lockedBanner.hidden = true;
    }

    // Update tab active states & counts
    document.querySelectorAll('.nav-tab').forEach(function (tabBtn) {
      const tab = tabBtn.getAttribute('data-tab');
      tabBtn.classList.toggle('active', tab === uiState.activeTab);
      tabBtn.setAttribute('aria-selected', String(tab === uiState.activeTab));
    });

    const cProj = document.getElementById('count-projects');
    const cExp = document.getElementById('count-expenses');
    const cTr = document.getElementById('count-transfers');
    if (cProj) cProj.textContent = String(monthData.projects.length);
    if (cExp) cExp.textContent = String(monthData.expenses.length);
    if (cTr) cTr.textContent = String(monthData.transfers.length);

    // Update compact verdict pill in header for orientation when in other tabs
    const miniVerdict = document.getElementById('header-mini-verdict');
    if (miniVerdict) {
      if (summary.verdict.status === 'settled') {
        miniVerdict.className = 'mini-verdict mini-settled';
        miniVerdict.textContent = '✔ Cuadrado ($0)';
      } else if (summary.verdict.status === 'artmuna_pays_mauricio') {
        miniVerdict.className = 'mini-verdict mini-mauricio';
        miniVerdict.textContent = 'ArtMuna → Mauricio: ' + F.formatMoney(summary.verdict.amount);
      } else {
        miniVerdict.className = 'mini-verdict mini-artmuna';
        miniVerdict.textContent = 'Mauricio → ArtMuna: ' + F.formatMoney(summary.verdict.amount);
      }
    }
  }

  function renderPrintReport(monthData, summary) {
    const printEl = document.getElementById('print-report');
    if (!printEl) return;
    const F = AF.Format;
    const esc = F.escapeHtml;
    const v = summary.verdict;
    const ver = summary.verification;

    const stepsHtml = summary.explanationSteps.map(function (s, idx) {
      return '<tr>' +
        '<td>' + (idx + 1) + '</td>' +
        '<td><strong>' + esc(s.title) + '</strong><br><small>' + esc(s.badge) + '</small></td>' +
        '<td>' + esc(s.textForMauricio) + '</td>' +
        '<td class="num-col num">' + esc(F.formatMoney(s.impactMauricio, { signed: true })) + '</td>' +
      '</tr>';
    }).join('');

    const projectsHtml = summary.projects.map(function (p) {
      return '<tr>' +
        '<td>' + esc(p.date) + '</td>' +
        '<td>' + esc(p.name) + ' (' + esc(p.clientName) + ')</td>' +
        '<td class="num-col num">' + esc(F.formatMoney(p.quoted)) + '</td>' +
        '<td class="num-col num">' + esc(F.formatMoney(p.paid)) + '</td>' +
        '<td class="num-col num">' + esc(F.formatMoney(p.receivable)) + '</td>' +
        '<td class="num-col num">' + esc(F.formatMoney(p.expensesTotal)) + '</td>' +
        '<td class="num-col num"><strong>' + esc(F.formatMoney(p.realizedNetProfit)) + '</strong></td>' +
        '<td>' + esc(F.labelAllocation(p.profitSplit)) + '</td>' +
      '</tr>';
    }).join('');

    const expensesHtml = summary.expenses.map(function (e) {
      return '<tr>' +
        '<td>' + esc(e.date) + '</td>' +
        '<td>' + esc(e.concept) + '</td>' +
        '<td>' + esc(e.projectName) + '</td>' +
        '<td class="num-col num">' + esc(F.formatMoney(e.amount)) + '</td>' +
        '<td>' + esc(F.labelPocket(e.paidBy)) + '</td>' +
        '<td>' + esc(F.labelAssumedBy(e.assumedBy)) + '</td>' +
        '<td>' + esc(e.crossingLabel) + '</td>' +
      '</tr>';
    }).join('');

    const transfersHtml = summary.transfers.map(function (t) {
      return '<tr>' +
        '<td>' + esc(t.date) + '</td>' +
        '<td>' + esc(F.labelTransferDirection(t.direction)) + '</td>' +
        '<td>' + esc(t.concept) + '</td>' +
        '<td class="num-col num">' + esc(F.formatMoney(t.amount)) + '</td>' +
      '</tr>';
    }).join('');

    printEl.innerHTML =
      '<div class="print-header">' +
        '<div>' +
          '<h1>Artformas — Reporte Financiero Mensual</h1>' +
          '<p>Socios: Mauricio y ArtMuna · Periodo: <strong>' + esc(F.formatMonthLabel(monthData.key)) + ' (' + esc(monthData.key) + ')</strong> · Estado: ' + (monthData.closed ? 'CERRADO' : 'ABIERTO') + '</p>' +
        '</div>' +
        '<div class="print-meta">Generado: ' + esc(new Date().toLocaleDateString('es-CO')) + '</div>' +
      '</div>' +
      '<div class="print-verdict">' +
        '<strong>VEREDICTO FINAL: ' + esc(v.headline) + '</strong>' +
        '<span>Verificación matemática (Balance Mauricio + ArtMuna): ' + esc(F.formatMoney(ver.zeroSumDifference)) + (ver.isValid ? ' ✔' : '') + '</span>' +
      '</div>' +
      '<div class="print-accounts-grid">' +
        '<div class="print-box"><h3>1. Cuenta Caja</h3>' +
          '<div>Recibido: <strong>' + esc(F.formatMoney(summary.caja.recibido)) + '</strong></div>' +
          '<div>Gastos pagados: <strong>' + esc(F.formatMoney(summary.caja.gastosPagados)) + '</strong></div>' +
          '<div>Saldo neto: <strong>' + esc(F.formatMoney(summary.caja.saldoNeto)) + '</strong></div>' +
          '<div>Por cobrar externo: <strong>' + esc(F.formatMoney(summary.caja.porCobrarExterno)) + '</strong></div>' +
        '</div>' +
        '<div class="print-box"><h3>2. Cuenta Mauricio</h3>' +
          '<div>Corresponde (neto): <strong>' + esc(F.formatMoney(summary.mauricio.correspondeNeto)) + '</strong></div>' +
          '<div>Tiene en bolsillo: <strong>' + esc(F.formatMoney(summary.mauricio.tieneEnBolsillo)) + '</strong></div>' +
          '<div>Balance cuadre: <strong>' + esc(F.formatMoney(summary.mauricio.balanceCuadre, { signed: true })) + '</strong></div>' +
          '<div>Por cobrar a favor: <strong>' + esc(F.formatMoney(summary.mauricio.porCobrarTotal)) + '</strong></div>' +
        '</div>' +
        '<div class="print-box"><h3>3. Cuenta ArtMuna</h3>' +
          '<div>Corresponde (neto): <strong>' + esc(F.formatMoney(summary.artmuna.correspondeNeto)) + '</strong></div>' +
          '<div>Entró / retiene: <strong>' + esc(F.formatMoney(summary.artmuna.retieneEnBolsillo)) + '</strong></div>' +
          '<div>Balance cuadre: <strong>' + esc(F.formatMoney(summary.artmuna.balanceCuadre, { signed: true })) + '</strong></div>' +
          '<div>Pendiente detalle: <strong>' + esc(F.formatMoney(summary.artmuna.pendienteTotalDetalle)) + '</strong></div>' +
        '</div>' +
      '</div>' +
      '<h3>Explicación paso a paso del cuadre (perspectiva Mauricio)</h3>' +
      '<table class="print-table"><thead><tr><th>#</th><th>Concepto</th><th>Explicación</th><th class="num-col">Impacto</th></tr></thead><tbody>' +
        (stepsHtml || '<tr><td colspan="4">Sin movimientos.</td></tr>') +
      '</tbody></table>' +
      '<h3>Proyectos (' + summary.projects.length + ')</h3>' +
      '<table class="print-table"><thead><tr><th>Fecha</th><th>Proyecto</th><th class="num-col">Cotizado</th><th class="num-col">Abonado</th><th class="num-col">Por Cobrar</th><th class="num-col">Gastos</th><th class="num-col">Ganancia Líq.</th><th>Reparto</th></tr></thead><tbody>' +
        (projectsHtml || '<tr><td colspan="8">Sin proyectos.</td></tr>') +
      '</tbody></table>' +
      '<h3>Gastos, Materiales y Préstamos (' + summary.expenses.length + ')</h3>' +
      '<table class="print-table"><thead><tr><th>Fecha</th><th>Concepto</th><th>Proyecto / Tipo</th><th class="num-col">Monto</th><th>Salió de</th><th>Corresponde</th><th>Cruce</th></tr></thead><tbody>' +
        (expensesHtml || '<tr><td colspan="7">Sin gastos.</td></tr>') +
      '</tbody></table>' +
      '<h3>Transferencias entre Socios (' + summary.transfers.length + ')</h3>' +
      '<table class="print-table"><thead><tr><th>Fecha</th><th>Dirección</th><th>Concepto</th><th class="num-col">Monto</th></tr></thead><tbody>' +
        (transfersHtml || '<tr><td colspan="4">Sin transferencias.</td></tr>') +
      '</tbody></table>' +
      '<div class="print-signatures">' +
        '<div class="sig-line"><span>Mauricio — Firma de conformidad</span></div>' +
        '<div class="sig-line"><span>ArtMuna — Firma de conformidad</span></div>' +
      '</div>';
  }

  function renderApp() {
    const monthData = getActiveMonth();
    const summary = AF.Engine.calculateMonthSummary(monthData);

    renderHeader(monthData, summary);
    renderPrintReport(monthData, summary);

    const viewRoot = document.getElementById('view-root');
    if (!viewRoot) return;

    if (uiState.activeTab === 'summary') {
      AF.UISummary.render(viewRoot, monthData, summary, uiState, {
        onToggleExplanation: function () {
          uiState.explanationOpen = !uiState.explanationOpen;
          renderApp();
        },
        onSetPerspective: function (p) {
          uiState.explanationPerspective = p;
          renderApp();
        },
        onPrefillSettlementTransfer: function () {
          const v = summary.verdict;
          uiState.activeTab = 'transfers';
          uiState.editingTransferId = null;
          uiState.prefillTransfer = {
            direction: v.status === 'mauricio_pays_artmuna' ? 'mauricio_to_artmuna' : 'artmuna_to_mauricio',
            amount: v.amount,
            concept: 'Liquidación final ' + AF.Format.formatMonthLabel(monthData.key)
          };
          renderApp();
        },
        onCopyWhatsApp: function () {
          const text = AF.Exporters.buildWhatsAppSummary(monthData, summary);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
              showToast('Resumen copiado. Pégalo directo en WhatsApp.', 'success');
            }).catch(function () {
              fallbackCopy(text);
            });
          } else {
            fallbackCopy(text);
          }
        },
        onLoadSampleData: handleLoadSampleData,
        onGotoTab: function (tab) {
          uiState.activeTab = tab;
          renderApp();
        },
        onToggleCloseMonth: handleToggleCloseMonth
      });
    } else if (uiState.activeTab === 'projects') {
      AF.UIProjects.render(viewRoot, monthData, summary, uiState, {
        onNotify: showToast,
        onSaveProject: function (payload) {
          if (monthData.closed) return;
          if (payload.id) {
            const idx = monthData.projects.findIndex(function (p) { return p.id === payload.id; });
            if (idx >= 0) monthData.projects[idx] = payload;
            showToast('Proyecto actualizado correctamente.', 'success');
          } else {
            payload.id = AF.Format.generateId('proj');
            monthData.projects.unshift(payload);
            showToast('Proyecto "' + payload.name + '" registrado.', 'success');
          }
          uiState.editingProjectId = null;
          persistAndRender();
        },
        onEditProject: function (id) {
          uiState.editingProjectId = id;
          renderApp();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        onCancelEditProject: function () {
          uiState.editingProjectId = null;
          renderApp();
        },
        onDeleteProject: function (id) {
          if (monthData.closed) return;
          const proj = monthData.projects.find(function (p) { return p.id === id; });
          if (!proj) return;
          const linkedCount = monthData.expenses.filter(function (e) { return e.projectId === id; }).length;
          const msg = linkedCount > 0
            ? '¿Eliminar "' + proj.name + '"? Tiene ' + linkedCount + ' gasto(s) vinculado(s) que pasarán a Gastos Generales si lo borras.'
            : '¿Seguro que quieres eliminar el proyecto "' + proj.name + '"?';
          if (!window.confirm(msg)) return;
          monthData.projects = monthData.projects.filter(function (p) { return p.id !== id; });
          monthData.expenses.forEach(function (e) {
            if (e.projectId === id) e.projectId = null;
          });
          if (uiState.editingProjectId === id) uiState.editingProjectId = null;
          showToast('Proyecto eliminado.', 'info');
          persistAndRender();
        },
        onAddExpenseToProject: function (id) {
          uiState.activeTab = 'expenses';
          uiState.editingExpenseId = null;
          uiState.prelinkProjectId = id;
          renderApp();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        onQuickPayProject: function (id) {
          openQuickPaymentModal(id);
        },
        onChangeProjectFilter: function (f) {
          uiState.projectFilter = f;
          renderApp();
        },
        onChangeProjectSearch: function (q) {
          uiState.projectSearch = q;
          renderApp();
          const inp = document.getElementById('proj-search-input');
          if (inp) {
            inp.focus();
            inp.setSelectionRange(inp.value.length, inp.value.length);
          }
        }
      });
    } else if (uiState.activeTab === 'expenses') {
      AF.UIExpenses.render(viewRoot, monthData, summary, uiState, {
        onNotify: showToast,
        onSaveExpense: function (payload) {
          if (monthData.closed) return;
          if (payload.id) {
            const idx = monthData.expenses.findIndex(function (e) { return e.id === payload.id; });
            if (idx >= 0) monthData.expenses[idx] = payload;
            showToast('Gasto actualizado correctamente.', 'success');
          } else {
            payload.id = AF.Format.generateId('exp');
            monthData.expenses.unshift(payload);
            showToast('Gasto "' + payload.concept + '" registrado.', 'success');
          }
          uiState.editingExpenseId = null;
          uiState.prelinkProjectId = '';
          persistAndRender();
        },
        onEditExpense: function (id) {
          uiState.editingExpenseId = id;
          renderApp();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        onCancelEditExpense: function () {
          uiState.editingExpenseId = null;
          renderApp();
        },
        onDeleteExpense: function (id) {
          if (monthData.closed) return;
          const exp = monthData.expenses.find(function (e) { return e.id === id; });
          if (!exp) return;
          if (!window.confirm('¿Eliminar el gasto "' + exp.concept + '"?')) return;
          monthData.expenses = monthData.expenses.filter(function (e) { return e.id !== id; });
          if (uiState.editingExpenseId === id) uiState.editingExpenseId = null;
          showToast('Gasto eliminado.', 'info');
          persistAndRender();
        },
        onChangeExpenseFilter: function (f) {
          uiState.expenseFilter = f;
          renderApp();
        }
      });
    } else if (uiState.activeTab === 'transfers') {
      AF.UITransfers.render(viewRoot, monthData, summary, uiState, {
        onNotify: showToast,
        onSaveTransfer: function (payload) {
          if (monthData.closed) return;
          if (payload.id) {
            const idx = monthData.transfers.findIndex(function (t) { return t.id === payload.id; });
            if (idx >= 0) monthData.transfers[idx] = payload;
            showToast('Transferencia actualizada.', 'success');
          } else {
            payload.id = AF.Format.generateId('tr');
            monthData.transfers.unshift(payload);
            showToast('Transferencia registrada. El cuadre se actualizó.', 'success');
          }
          uiState.editingTransferId = null;
          uiState.prefillTransfer = null;
          persistAndRender();
        },
        onEditTransfer: function (id) {
          uiState.editingTransferId = id;
          renderApp();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        onCancelEditTransfer: function () {
          uiState.editingTransferId = null;
          renderApp();
        },
        onDeleteTransfer: function (id) {
          if (monthData.closed) return;
          const tr = monthData.transfers.find(function (t) { return t.id === id; });
          if (!tr) return;
          if (!window.confirm('¿Eliminar la transferencia "' + tr.concept + '"?')) return;
          monthData.transfers = monthData.transfers.filter(function (t) { return t.id !== id; });
          if (uiState.editingTransferId === id) uiState.editingTransferId = null;
          showToast('Transferencia eliminada.', 'info');
          persistAndRender();
        }
      });
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Resumen copiado al portapapeles.', 'success');
    } catch (e) {
      showToast('No se pudo copiar automáticamente.', 'error');
    }
    document.body.removeChild(ta);
  }

  function handleToggleCloseMonth() {
    const monthData = getActiveMonth();
    const summary = AF.Engine.calculateMonthSummary(monthData);

    if (monthData.closed) {
      if (!window.confirm('¿Deseas reabrir ' + AF.Format.formatMonthLabel(monthData.key) + ' para hacer correcciones?')) return;
      monthData.closed = false;
      monthData.closedAt = null;
      showToast('Mes reabierto para edición.', 'info');
      persistAndRender();
      return;
    }

    const extraWarning = summary.verdict.status !== 'settled'
      ? '\n\nAviso: todavía hay un saldo pendiente (' + summary.verdict.headline + '). Puedes cerrarlo igual o registrar primero la transferencia de cierre.'
      : '\n\n¡Excelente! Las cuentas están cuadradas en $0.';

    if (!window.confirm('¿Cerrar y bloquear ' + AF.Format.formatMonthLabel(monthData.key) + '? Ningún cambio futuro podrá alterar este mes.' + extraWarning)) {
      return;
    }
    monthData.closed = true;
    monthData.closedAt = new Date().toISOString();
    resetEditModes();
    showToast('Mes cerrado y bloqueado correctamente.', 'success');
    persistAndRender();
  }

  function handleLoadSampleData() {
    const activeKey = appState.activeMonth || AF.Format.getCurrentMonthKey();
    const current = getActiveMonth();
    const hasData = current.projects.length > 0 || current.expenses.length > 0 || current.transfers.length > 0;

    if (current.closed) {
      showToast('Este mes está cerrado. Crea un nuevo mes o reábrelo antes de cargar datos de prueba.', 'error');
      return;
    }

    if (hasData) {
      if (!window.confirm('¿Reemplazar los datos del mes ' + AF.Format.formatMonthLabel(activeKey) + ' con los datos de prueba de Artformas?')) {
        return;
      }
    }

    appState.months[activeKey] = AF.SampleData.buildArtformasSampleMonth(activeKey);
    resetEditModes();
    uiState.activeTab = 'summary';
    uiState.explanationOpen = true;
    showToast('Datos de prueba de Artformas cargados. Revisa el cuadre paso a paso.', 'success');
    persistAndRender();
  }

  // ---------------------------------------------------------
  // MODALS: NEW MONTH & QUICK PAYMENT
  // ---------------------------------------------------------
  function openNewMonthModal() {
    const modal = document.getElementById('modal-new-month');
    const keyInput = document.getElementById('new-month-key');
    const sourceLabel = document.getElementById('new-month-source-label');
    const activeMonth = getActiveMonth();

    // Suggest next available month
    let suggested = AF.Format.getNextMonthKey(activeMonth.key);
    while (appState.months[suggested]) {
      suggested = AF.Format.getNextMonthKey(suggested);
    }
    keyInput.value = suggested;
    sourceLabel.textContent = AF.Format.formatMonthLabel(activeMonth.key) + ' (' + activeMonth.key + ')';
    modal.hidden = false;
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  }

  function openQuickPaymentModal(projectId) {
    const monthData = getActiveMonth();
    const proj = monthData.projects.find(function (p) { return p.id === projectId; });
    if (!proj || monthData.closed) return;
    const remaining = Math.max(0, Math.round((proj.quoted - proj.paid) * 100) / 100);

    const modal = document.getElementById('modal-quick-pay');
    document.getElementById('qp-project-id').value = proj.id;
    document.getElementById('qp-project-title').textContent = proj.name + ' · Por cobrar: ' + AF.Format.formatMoney(remaining);
    document.getElementById('qp-amount').value = String(remaining);
    document.getElementById('qp-pocket').value = proj.clientType === 'artmuna' ? 'mauricio' : (proj.receivedIn || 'mauricio');
    modal.hidden = false;
  }

  function bindGlobalEvents() {
    // Tabs
    document.querySelectorAll('.nav-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        uiState.activeTab = btn.getAttribute('data-tab');
        if (uiState.activeTab !== 'expenses') uiState.prelinkProjectId = '';
        renderApp();
      });
    });

    // Month selector
    document.getElementById('month-select').addEventListener('change', function (ev) {
      appState.activeMonth = ev.target.value;
      resetEditModes();
      persistAndRender();
    });

    // Close/Lock month
    document.getElementById('btn-toggle-close-month').addEventListener('click', handleToggleCloseMonth);

    // New month modal
    document.getElementById('btn-new-month').addEventListener('click', openNewMonthModal);
    document.getElementById('form-new-month').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const targetKey = document.getElementById('new-month-key').value.trim();
      if (!/^\d{4}-\d{2}$/.test(targetKey)) {
        showToast('Selecciona un mes válido (AAAA-MM).', 'error');
        return;
      }
      if (appState.months[targetKey]) {
        appState.activeMonth = targetKey;
        closeModal('modal-new-month');
        resetEditModes();
        showToast('Cambiado al mes existente ' + AF.Format.formatMonthLabel(targetKey) + '.', 'info');
        persistAndRender();
        return;
      }

      const carryUnpaid = document.getElementById('opt-carry-unpaid').checked;
      const copyExpenses = document.getElementById('opt-copy-expenses').checked;
      const keepAmounts = document.getElementById('opt-keep-amounts').checked;
      const sourceMonth = getActiveMonth();

      appState.months[targetKey] = AF.SampleData.duplicateMonthStructure(sourceMonth, targetKey, {
        carryUnpaidExternal: carryUnpaid,
        copyRecurringExpenses: copyExpenses,
        keepExpenseAmounts: keepAmounts
      });
      appState.activeMonth = targetKey;
      resetEditModes();
      uiState.activeTab = 'summary';
      closeModal('modal-new-month');
      showToast('Mes ' + AF.Format.formatMonthLabel(targetKey) + ' creado correctamente.', 'success');
      persistAndRender();
    });

    // Quick payment modal
    document.getElementById('form-quick-pay').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const monthData = getActiveMonth();
      if (monthData.closed) return;
      const projId = document.getElementById('qp-project-id').value;
      const addAmount = AF.Format.parseMoneyInput(document.getElementById('qp-amount').value);
      const pocket = document.getElementById('qp-pocket').value;
      const proj = monthData.projects.find(function (p) { return p.id === projId; });
      if (!proj) return;

      const remaining = Math.max(0, Math.round((proj.quoted - proj.paid) * 100) / 100);
      if (addAmount <= 0 || addAmount > remaining + 0.001) {
        showToast('Ingresa un abono entre $1 y ' + AF.Format.formatMoney(remaining) + '.', 'error');
        return;
      }

      proj.paid = Math.round((proj.paid + addAmount) * 100) / 100;
      proj.receivedIn = pocket;
      closeModal('modal-quick-pay');
      showToast('Abono de ' + AF.Format.formatMoney(addAmount) + ' registrado en "' + proj.name + '".', 'success');
      persistAndRender();
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal(btn.getAttribute('data-close-modal'));
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (ev) {
        if (ev.target === backdrop) backdrop.hidden = true;
      });
    });

    // Sample data button
    document.getElementById('btn-load-sample').addEventListener('click', handleLoadSampleData);

    // Export CSV
    document.getElementById('btn-export-csv').addEventListener('click', function () {
      const m = getActiveMonth();
      const s = AF.Engine.calculateMonthSummary(m);
      AF.Exporters.downloadMonthCSV(m, s);
      showToast('Reporte CSV descargado (listo para Excel).', 'success');
    });

    // Print / PDF
    document.getElementById('btn-print-report').addEventListener('click', function () {
      window.print();
    });

    // Backup JSON export
    document.getElementById('btn-backup-json').addEventListener('click', function () {
      AF.Exporters.downloadJSONBackup(appState);
      showToast('Respaldo JSON completo descargado.', 'success');
    });

    // Restore JSON import
    const fileInput = document.getElementById('input-restore-json');
    document.getElementById('btn-restore-json').addEventListener('click', function () {
      fileInput.value = '';
      fileInput.click();
    });
    fileInput.addEventListener('change', function () {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const restored = AF.Storage.parseBackupJSON(String(reader.result || ''));
          const count = Object.keys(restored.months).length;
          if (!window.confirm('¿Restaurar el respaldo JSON con ' + count + ' mes(es)? Esto reemplazará los datos locales actuales.')) {
            return;
          }
          appState = restored;
          resetEditModes();
          uiState.activeTab = 'summary';
          showToast('Respaldo restaurado correctamente (' + count + ' mes(es)).', 'success');
          persistAndRender();
        } catch (err) {
          showToast(err.message || 'El archivo JSON no es válido.', 'error');
        }
      };
      reader.readAsText(file, 'utf-8');
    });

    // Header mini-verdict clicks back to summary
    document.getElementById('header-mini-verdict').addEventListener('click', function () {
      uiState.activeTab = 'summary';
      renderApp();
    });

    // Sync keep-amounts checkbox visibility
    const copyExpChk = document.getElementById('opt-copy-expenses');
    const keepAmtWrap = document.getElementById('opt-keep-amounts-wrap');
    if (copyExpChk && keepAmtWrap) {
      copyExpChk.addEventListener('change', function () {
        keepAmtWrap.hidden = !copyExpChk.checked;
      });
    }

    // Auto-close export/backup dropdown on item click or outside click
    const dropdown = document.querySelector('.dropdown-menu');
    if (dropdown) {
      dropdown.querySelectorAll('.dropdown-item').forEach(function (item) {
        item.addEventListener('click', function () {
          dropdown.open = false;
        });
      });
      document.addEventListener('click', function (ev) {
        if (dropdown.open && !dropdown.contains(ev.target)) {
          dropdown.open = false;
        }
      });
    }
  }

  function init() {
    appState = AF.Storage.loadState();
    bindGlobalEvents();
    renderApp();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
