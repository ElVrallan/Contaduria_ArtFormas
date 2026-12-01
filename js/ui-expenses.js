(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  function renderExpensesView(container, monthData, summary, uiState, handlers) {
    const F = AF.Format;
    const esc = F.escapeHtml;
    const isClosed = !!monthData.closed;

    const editing = uiState.editingExpenseId
      ? monthData.expenses.find(function (e) { return e.id === uiState.editingExpenseId; })
      : null;

    const prelinkedProjectId = !editing ? (uiState.prelinkProjectId || '') : (editing.projectId || '');
    const prelinkedProject = prelinkedProjectId
      ? monthData.projects.find(function (p) { return p.id === prelinkedProjectId; })
      : null;

    const formDate = editing ? editing.date : F.defaultDateForMonth(monthData.key);
    const formPaidBy = editing ? editing.paidBy : 'mauricio';
    const formAssumedBy = editing
      ? editing.assumedBy
      : (prelinkedProject ? prelinkedProject.profitSplit : 'split');

    const filter = uiState.expenseFilter || 'all';
    const filtered = summary.expenses.filter(function (e) {
      if (filter === 'project' && !e.isProjectExpense) return false;
      if (filter === 'general' && e.isProjectExpense) return false;
      if (filter === 'crossing' && Math.abs(e.crossingToMauricio) < 0.001) return false;
      return true;
    });

    const totalFiltered = filtered.reduce(function (acc, e) { return acc + e.amount; }, 0);

    let projectOptionsHtml = '<option value="">General / Gasto del taller / Préstamo entre socios</option>';
    monthData.projects.forEach(function (p) {
      const sel = (prelinkedProjectId === p.id) ? ' selected' : '';
      projectOptionsHtml += '<option value="' + esc(p.id) + '" data-split="' + esc(p.profitSplit) + '"' + sel + '>' +
        'Proyecto: ' + esc(p.name) + ' (' + esc(F.labelAllocation(p.profitSplit)) + ')' +
      '</option>';
    });

    let html = '<div class="view-layout">';

    // FORM CARD
    html += '<section class="panel-card form-panel ' + (isClosed ? 'is-locked' : '') + '">' +
      '<div class="panel-header">' +
        '<div>' +
          '<h2>' + (editing ? 'Editar gasto o material' : 'Registrar gasto, material o préstamo') + '</h2>' +
          '<p class="panel-subtitle">Siempre separa dos preguntas independientes: <strong>de qué bolsillo salió</strong> y <strong>a quién le corresponde asumirlo</strong>.</p>' +
        '</div>' +
        (editing ? '<button type="button" class="btn btn-sm btn-ghost" data-action="cancel-edit-expense">Cancelar edición</button>' : '') +
      '</div>' +
      (isClosed
        ? '<div class="lock-inline-notice">🔒 Este mes está cerrado. Reábrelo desde la barra superior para editar gastos.</div>'
        : '') +
      '<form id="expense-form" class="app-form" autocomplete="off">' +
        '<fieldset ' + (isClosed ? 'disabled' : '') + '>' +
          '<div class="form-row-2">' +
            '<div class="field">' +
              '<label for="exp-date">Fecha</label>' +
              '<input id="exp-date" name="date" type="date" required value="' + esc(formDate) + '">' +
            '</div>' +
            '<div class="field">' +
              '<label for="exp-project">Proyecto asociado (o General / Préstamo)</label>' +
              '<select id="exp-project" name="projectId">' + projectOptionsHtml + '</select>' +
            '</div>' +
          '</div>' +

          '<div class="form-row-2">' +
            '<div class="field">' +
              '<label for="exp-concept">Concepto</label>' +
              '<input id="exp-concept" name="concept" type="text" required placeholder="Ej. Láminas MDF 9mm, Transporte, Energía taller, Préstamo..." value="' + esc(editing ? editing.concept : '') + '">' +
            '</div>' +
            '<div class="field">' +
              '<label for="exp-amount">Monto ($)</label>' +
              '<input id="exp-amount" name="amount" type="text" inputmode="decimal" required placeholder="Ej. 180.000" value="' + esc(editing ? String(editing.amount) : '') + '">' +
            '</div>' +
          '</div>' +

          '<div class="dimensions-grid">' +
            '<div class="dimension-box">' +
              '<label class="dimension-label">1. ¿De qué bolsillo salió el dinero?</label>' +
              '<div class="radio-cards radio-cards-3">' +
                renderRadio('paidBy', 'mauricio', 'Mauricio', 'Pagó Mauricio', formPaidBy) +
                renderRadio('paidBy', 'artmuna', 'ArtMuna', 'Pagó ArtMuna', formPaidBy) +
                renderRadio('paidBy', 'split', '50/50', 'Mitad cada uno', formPaidBy) +
              '</div>' +
            '</div>' +
            '<div class="dimension-box">' +
              '<label class="dimension-label">2. ¿A quién le corresponde asumir ese gasto?</label>' +
              '<div class="radio-cards radio-cards-3">' +
                renderRadio('assumedBy', 'split', '50/50', 'Ambos socios', formAssumedBy) +
                renderRadio('assumedBy', 'mauricio', 'Solo Mauricio', 'Asume Mauricio', formAssumedBy) +
                renderRadio('assumedBy', 'artmuna', 'Solo ArtMuna', 'Asume ArtMuna', formAssumedBy) +
              '</div>' +
              '<div id="exp-split-sync-hint" class="field-hint"></div>' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label for="exp-notes">Notas (opcional)</label>' +
            '<input id="exp-notes" name="notes" type="text" placeholder="Factura, proveedor o detalle..." value="' + esc(editing ? editing.notes : '') + '">' +
          '</div>' +

          '<div id="exp-crossing-preview" class="live-preview-bar"></div>' +

          '<div class="form-actions">' +
            '<button type="submit" class="btn btn-primary">' + (editing ? 'Guardar cambios del gasto' : '+ Guardar gasto') + '</button>' +
            (editing ? '<button type="button" class="btn btn-secondary" data-action="cancel-edit-expense">Cancelar</button>' : '') +
          '</div>' +
        '</fieldset>' +
      '</form>' +
    '</section>';

    // EXPENSES TABLE CARD
    html += '<section class="panel-card">' +
      '<div class="panel-header list-header">' +
        '<div>' +
          '<h2>Gastos, materiales y préstamos (' + summary.expenses.length + ')</h2>' +
          '<p class="panel-subtitle">Si un bolsillo paga lo que correspondía al otro o a 50/50, el cruce aparece automáticamente.</p>' +
        '</div>' +
        '<div class="filter-pills">' +
          renderFilterPill('all', 'Todos', filter) +
          renderFilterPill('project', 'De proyectos', filter) +
          renderFilterPill('general', 'Generales / Préstamos', filter) +
          renderFilterPill('crossing', 'Con cruce de bolsillo', filter) +
        '</div>' +
      '</div>';

    if (filtered.length === 0) {
      html += '<div class="empty-table-state"><p>' +
        (summary.expenses.length === 0
          ? 'No hay gastos registrados en ' + esc(F.formatMonthLabel(monthData.key)) + '.'
          : 'Ningún gasto coincide con este filtro.') +
      '</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr>' +
          '<th>Fecha y Concepto</th>' +
          '<th>Proyecto / Tipo</th>' +
          '<th class="num-col">Monto</th>' +
          '<th>Salió de bolsillo</th>' +
          '<th>Corresponde a</th>' +
          '<th>Cruce automático</th>' +
          '<th class="actions-col">Acciones</th>' +
        '</tr></thead><tbody>';

      filtered.forEach(function (e) {
        const paidClass = e.paidBy === 'mauricio' ? 'tag-mauricio'
          : e.paidBy === 'artmuna' ? 'tag-artmuna' : 'tag-split';
        const assumedClass = e.assumedBy === 'mauricio' ? 'tag-mauricio'
          : e.assumedBy === 'artmuna' ? 'tag-artmuna' : 'tag-split';

        let crossHtml = '<span class="tag tag-neutral">Sin cruce ($0)</span>';
        if (e.crossingToMauricio > 0.001) {
          crossHtml = '<span class="tag tag-mauricio">ArtMuna → M: ' + esc(F.formatMoney(e.crossingToMauricio)) + '</span>';
        } else if (e.crossingToMauricio < -0.001) {
          crossHtml = '<span class="tag tag-artmuna">M → ArtMuna: ' + esc(F.formatMoney(-e.crossingToMauricio)) + '</span>';
        }

        html += '<tr>' +
          '<td>' +
            '<div class="cell-date">' + esc(F.formatDateShort(e.date)) + '</div>' +
            '<div class="cell-title">' + esc(e.concept) + '</div>' +
            (e.notes ? '<div class="cell-note">' + esc(e.notes) + '</div>' : '') +
          '</td>' +
          '<td>' +
            (e.isProjectExpense
              ? '<span class="tag tag-project">' + esc(e.projectName) + '</span>' +
                (e.differsFromProjectSplit ? '<div class="cell-sub text-amber">Asignación distinta al proyecto</div>' : '')
              : '<span class="tag tag-neutral">General / Préstamo</span>') +
          '</td>' +
          '<td class="num-col num"><strong>' + esc(F.formatMoney(e.amount)) + '</strong></td>' +
          '<td><span class="tag ' + paidClass + '">' + esc(F.labelPocket(e.paidBy)) + '</span></td>' +
          '<td><span class="tag ' + assumedClass + '">' + esc(F.labelAssumedBy(e.assumedBy)) + '</span></td>' +
          '<td>' + crossHtml + '</td>' +
          '<td class="actions-col">' +
            '<div class="row-actions">' +
              (!isClosed ? '<button type="button" class="btn-icon" data-action="edit-expense" data-id="' + esc(e.id) + '">Editar</button>' : '') +
              (!isClosed ? '<button type="button" class="btn-icon btn-icon-danger" data-action="delete-expense" data-id="' + esc(e.id) + '">Borrar</button>' : '') +
            '</div>' +
          '</td>' +
        '</tr>';
      });

      html += '</tbody><tfoot><tr class="totals-row">' +
        '<td colspan="2"><strong>Total mostrado (' + filtered.length + ' gastos)</strong></td>' +
        '<td class="num-col num"><strong>' + esc(F.formatMoney(totalFiltered)) + '</strong></td>' +
        '<td colspan="4"></td>' +
      '</tr></tfoot></table></div>';
    }

    html += '</section></div>';
    container.innerHTML = html;

    bindExpenseForm(container, editing, handlers);

    container.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onChangeExpenseFilter(btn.getAttribute('data-filter'));
      });
    });
    container.querySelectorAll('[data-action="cancel-edit-expense"]').forEach(function (b) {
      b.addEventListener('click', handlers.onCancelEditExpense);
    });
    container.querySelectorAll('[data-action="edit-expense"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onEditExpense(b.getAttribute('data-id')); });
    });
    container.querySelectorAll('[data-action="delete-expense"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onDeleteExpense(b.getAttribute('data-id')); });
    });
  }

  function renderRadio(name, value, title, sub, current) {
    return '<label class="radio-card radio-card-compact ' + (current === value ? 'selected' : '') + '">' +
      '<input type="radio" name="' + name + '" value="' + value + '" ' + (current === value ? 'checked' : '') + '>' +
      '<strong>' + title + '</strong>' +
      '<span>' + sub + '</span>' +
    '</label>';
  }

  function renderFilterPill(value, label, current) {
    return '<button type="button" class="filter-pill ' + (value === current ? 'active' : '') + '" data-filter="' + value + '">' + label + '</button>';
  }

  function bindExpenseForm(container, editing, handlers) {
    const F = AF.Format;
    const form = container.querySelector('#expense-form');
    if (!form) return;

    const projectSelect = form.querySelector('#exp-project');
    const amountInput = form.querySelector('#exp-amount');
    const previewEl = form.querySelector('#exp-crossing-preview');
    const syncHintEl = form.querySelector('#exp-split-sync-hint');

    function getChecked(name, fallback) {
      const el = form.querySelector('input[name="' + name + '"]:checked');
      return el ? el.value : fallback;
    }

    function setChecked(name, val) {
      form.querySelectorAll('input[name="' + name + '"]').forEach(function (inp) {
        inp.checked = (inp.value === val);
        const card = inp.closest('.radio-card');
        if (card) card.classList.toggle('selected', inp.checked);
      });
    }

    function updatePreview() {
      const amount = F.parseMoneyInput(amountInput.value);
      const paidBy = getChecked('paidBy', 'mauricio');
      const assumedBy = getChecked('assumedBy', 'split');
      const selectedOpt = projectSelect.options[projectSelect.selectedIndex];
      const projSplit = selectedOpt ? selectedOpt.getAttribute('data-split') : null;

      if (projSplit) {
        if (projSplit === assumedBy) {
          syncHintEl.textContent = '✔ Coincide con el reparto del proyecto (' + F.labelAllocation(projSplit) + '). Se descuenta de su ganancia líquida.';
        } else {
          syncHintEl.textContent = 'ℹ️ Atención: el proyecto es ' + F.labelAllocation(projSplit) + ', pero este gasto se asignó a ' + F.labelAssumedBy(assumedBy) + '. El motor aplicará el ajuste exacto.';
        }
      } else {
        syncHintEl.textContent = 'Gasto general del taller o préstamo entre socios.';
      }

      const crossing = AF.Engine.previewExpenseCrossing(amount, paidBy, assumedBy);
      if (crossing.direction === 'none') {
        previewEl.className = 'live-preview-bar ' + (amount > 0 ? 'preview-ok' : '');
        previewEl.innerHTML = (amount > 0 ? '✔ ' : '💡 ') + F.escapeHtml(crossing.text);
      } else {
        previewEl.className = 'live-preview-bar preview-info';
        previewEl.innerHTML = '⚡ <strong>' + F.escapeHtml(crossing.text) + '</strong>';
      }
    }

    // Auto-sync assumedBy when user selects a project
    projectSelect.addEventListener('change', function () {
      const selectedOpt = projectSelect.options[projectSelect.selectedIndex];
      const projSplit = selectedOpt ? selectedOpt.getAttribute('data-split') : null;
      if (projSplit) {
        setChecked('assumedBy', projSplit);
      }
      updatePreview();
    });

    form.querySelectorAll('input[type="radio"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        form.querySelectorAll('input[name="' + inp.name + '"]').forEach(function (other) {
          const card = other.closest('.radio-card');
          if (card) card.classList.toggle('selected', other.checked);
        });
        updatePreview();
      });
    });

    amountInput.addEventListener('input', updatePreview);
    updatePreview();

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const date = form.querySelector('#exp-date').value;
      const projectId = projectSelect.value || null;
      const concept = form.querySelector('#exp-concept').value.trim();
      const amount = F.parseMoneyInput(amountInput.value);
      const paidBy = getChecked('paidBy', 'mauricio');
      const assumedBy = getChecked('assumedBy', 'split');
      const notes = form.querySelector('#exp-notes').value.trim();

      if (!concept) {
        handlers.onNotify('Escribe el concepto del gasto o material.', 'error');
        return;
      }
      if (amount <= 0) {
        handlers.onNotify('El monto del gasto debe ser mayor a $0.', 'error');
        return;
      }

      handlers.onSaveExpense({
        id: editing ? editing.id : null,
        date: date,
        projectId: projectId,
        concept: concept,
        amount: amount,
        paidBy: paidBy,
        assumedBy: assumedBy,
        notes: notes
      });
    });
  }

  AF.UIExpenses = {
    render: renderExpensesView
  };
})(window);
