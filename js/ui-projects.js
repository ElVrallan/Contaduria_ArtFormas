(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  function renderProjectsView(container, monthData, summary, uiState, handlers) {
    const F = AF.Format;
    const esc = F.escapeHtml;
    const isClosed = !!monthData.closed;
    const editing = uiState.editingProjectId
      ? monthData.projects.find(function (p) { return p.id === uiState.editingProjectId; })
      : null;

    const filter = uiState.projectFilter || 'all';
    const search = (uiState.projectSearch || '').trim().toLowerCase();

    const filtered = summary.projects.filter(function (p) {
      if (filter === 'receivable' && p.receivable <= 0) return false;
      if (filter === 'external' && p.clientType !== 'external') return false;
      if (filter === 'artmuna' && p.clientType !== 'artmuna') return false;
      if (search) {
        const hay = (p.name + ' ' + p.clientName + ' ' + p.notes).toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const totalQuoted = filtered.reduce(function (a, p) { return a + p.quoted; }, 0);
    const totalPaid = filtered.reduce(function (a, p) { return a + p.paid; }, 0);
    const totalReceivable = filtered.reduce(function (a, p) { return a + p.receivable; }, 0);
    const totalExpenses = filtered.reduce(function (a, p) { return a + p.expensesTotal; }, 0);
    const totalRealizedNet = filtered.reduce(function (a, p) { return a + p.realizedNetProfit; }, 0);

    const formClientType = editing ? editing.clientType : 'external';
    const formProfitSplit = editing ? editing.profitSplit : 'split';
    const formReceivedIn = editing ? editing.receivedIn : 'mauricio';
    const formDate = editing ? editing.date : F.defaultDateForMonth(monthData.key);

    let html = '<div class="view-layout">';

    // FORM CARD
    html += '<section class="panel-card form-panel ' + (isClosed ? 'is-locked' : '') + '">' +
      '<div class="panel-header">' +
        '<div>' +
          '<h2>' + (editing ? 'Editar proyecto' : 'Registrar nuevo proyecto') + '</h2>' +
          '<p class="panel-subtitle">La ganancia líquida siempre se calcula descontando los gastos del proyecto antes de repartir.</p>' +
        '</div>' +
        (editing ? '<button type="button" class="btn btn-sm btn-ghost" data-action="cancel-edit-project">Cancelar edición</button>' : '') +
      '</div>' +
      (isClosed
        ? '<div class="lock-inline-notice">🔒 Este mes está cerrado. Reábrelo desde la barra superior si necesitas agregar o editar proyectos.</div>'
        : '') +
      '<form id="project-form" class="app-form" autocomplete="off">' +
        '<fieldset ' + (isClosed ? 'disabled' : '') + '>' +
          '<div class="form-row-2">' +
            '<div class="field">' +
              '<label for="proj-date">Fecha</label>' +
              '<input id="proj-date" name="date" type="date" required value="' + esc(formDate) + '">' +
            '</div>' +
            '<div class="field">' +
              '<label for="proj-name">Nombre del proyecto</label>' +
              '<input id="proj-name" name="name" type="text" required placeholder="Ej. Esqueletos en MDF, Letrero acrílico..." value="' + esc(editing ? editing.name : '') + '">' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label>Tipo de cliente</label>' +
            '<div class="radio-cards radio-cards-2" id="proj-client-type-group">' +
              '<label class="radio-card ' + (formClientType === 'external' ? 'selected' : '') + '">' +
                '<input type="radio" name="clientType" value="external" ' + (formClientType === 'external' ? 'checked' : '') + '>' +
                '<strong>Cliente Externo</strong>' +
                '<span>Cliente normal de Artformas</span>' +
              '</label>' +
              '<label class="radio-card ' + (formClientType === 'artmuna' ? 'selected' : '') + '">' +
                '<input type="radio" name="clientType" value="artmuna" ' + (formClientType === 'artmuna' ? 'checked' : '') + '>' +
                '<strong>ArtMuna (Socio)</strong>' +
                '<span>Trabajo que ArtMuna encarga a Mauricio</span>' +
              '</label>' +
            '</div>' +
          '</div>' +

          '<div class="field" id="proj-client-name-wrap" ' + (formClientType === 'artmuna' ? 'hidden' : '') + '>' +
            '<label for="proj-client-name">Nombre del cliente externo</label>' +
            '<input id="proj-client-name" name="clientName" type="text" placeholder="Ej. Teatro Nacional, Café Montaña..." value="' + esc(editing && editing.clientType === 'external' ? editing.clientName : '') + '">' +
          '</div>' +

          '<div class="artmuna-mode-box" id="proj-artmuna-modes" ' + (formClientType === 'artmuna' ? '' : 'hidden') + '>' +
            '<div class="artmuna-mode-title">Elige la modalidad del encargo de ArtMuna:</div>' +
            '<div class="artmuna-mode-buttons">' +
              '<button type="button" class="mode-preset-btn" data-mode="offset">' +
                '<strong>Modalidad A — Cruce en el cuadre</strong>' +
                '<span>Abonado = $0, reparto 100% Mauricio. Se descuenta automáticamente en el cuadre mensual sin mezclarse con clientes externos.</span>' +
              '</button>' +
              '<button type="button" class="mode-preset-btn" data-mode="direct">' +
                '<strong>Modalidad B — Pago directo a Mauricio</strong>' +
                '<span>ArtMuna aporta material y paga el 100% de la mano de obra directo al bolsillo de Mauricio. Queda saldado al instante.</span>' +
              '</button>' +
            '</div>' +
          '</div>' +

          '<div class="form-row-3">' +
            '<div class="field">' +
              '<label for="proj-quoted">Total Cotizado ($)</label>' +
              '<input id="proj-quoted" name="quoted" type="text" inputmode="decimal" required placeholder="Ej. 1.200.000" value="' + esc(editing ? String(editing.quoted) : '') + '">' +
            '</div>' +
            '<div class="field">' +
              '<label for="proj-paid">Abonado ($) ' +
                '<span class="inline-quick-links">' +
                  '<button type="button" class="link-btn" data-quick-paid="zero">$0</button> · ' +
                  '<button type="button" class="link-btn" data-quick-paid="full">Todo pagado</button>' +
                '</span>' +
              '</label>' +
              '<input id="proj-paid" name="paid" type="text" inputmode="decimal" placeholder="0" value="' + esc(editing ? String(editing.paid) : '0') + '">' +
            '</div>' +
            '<div class="field" id="proj-pocket-wrap">' +
              '<label for="proj-received-in">¿A qué bolsillo entró el abono?</label>' +
              '<select id="proj-received-in" name="receivedIn">' +
                '<option value="mauricio" ' + (formReceivedIn === 'mauricio' ? 'selected' : '') + '>Bolsillo de Mauricio</option>' +
                '<option value="artmuna" ' + (formReceivedIn === 'artmuna' ? 'selected' : '') + '>Bolsillo de ArtMuna</option>' +
                '<option value="split" ' + (formReceivedIn === 'split' ? 'selected' : '') + '>50/50 (mitad a cada uno)</option>' +
              '</select>' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label>¿De quién es la ganancia líquida?</label>' +
            '<div class="radio-cards radio-cards-3" id="proj-split-group">' +
              '<label class="radio-card ' + (formProfitSplit === 'split' ? 'selected' : '') + '">' +
                '<input type="radio" name="profitSplit" value="split" ' + (formProfitSplit === 'split' ? 'checked' : '') + '>' +
                '<strong>50/50</strong>' +
                '<span>Mitad Mauricio, mitad ArtMuna</span>' +
              '</label>' +
              '<label class="radio-card ' + (formProfitSplit === 'mauricio' ? 'selected' : '') + '">' +
                '<input type="radio" name="profitSplit" value="mauricio" ' + (formProfitSplit === 'mauricio' ? 'checked' : '') + '>' +
                '<strong>100% Mauricio</strong>' +
                '<span>Ganancia líquida para Mauricio</span>' +
              '</label>' +
              '<label class="radio-card ' + (formProfitSplit === 'artmuna' ? 'selected' : '') + '">' +
                '<input type="radio" name="profitSplit" value="artmuna" ' + (formProfitSplit === 'artmuna' ? 'checked' : '') + '>' +
                '<strong>100% ArtMuna</strong>' +
                '<span>Ganancia líquida para ArtMuna</span>' +
              '</label>' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label for="proj-notes">Notas (opcional)</label>' +
            '<input id="proj-notes" name="notes" type="text" placeholder="Detalles del acuerdo, entrega o materiales..." value="' + esc(editing ? editing.notes : '') + '">' +
          '</div>' +

          '<div id="proj-live-preview" class="live-preview-bar"></div>' +

          '<div class="form-actions">' +
            '<button type="submit" class="btn btn-primary">' + (editing ? 'Guardar cambios del proyecto' : '+ Guardar proyecto') + '</button>' +
            (editing ? '<button type="button" class="btn btn-secondary" data-action="cancel-edit-project">Cancelar</button>' : '') +
          '</div>' +
        '</fieldset>' +
      '</form>' +
    '</section>';

    // PROJECTS LIST CARD
    html += '<section class="panel-card">' +
      '<div class="panel-header list-header">' +
        '<div>' +
          '<h2>Proyectos del mes (' + summary.projects.length + ')</h2>' +
          '<p class="panel-subtitle">Muestra automáticamente Por Cobrar, Gastos asociados y Ganancia Líquida.</p>' +
        '</div>' +
        '<div class="list-controls">' +
          '<div class="filter-pills">' +
            renderFilterPill('all', 'Todos', filter) +
            renderFilterPill('receivable', 'Por cobrar', filter) +
            renderFilterPill('external', 'Externos', filter) +
            renderFilterPill('artmuna', 'ArtMuna (Socio)', filter) +
          '</div>' +
          '<input type="search" id="proj-search-input" class="search-input" placeholder="Buscar proyecto o cliente..." value="' + esc(uiState.projectSearch || '') + '">' +
        '</div>' +
      '</div>';

    if (filtered.length === 0) {
      html += '<div class="empty-table-state">' +
        '<p>' + (summary.projects.length === 0
          ? 'Aún no has registrado proyectos en ' + esc(F.formatMonthLabel(monthData.key)) + '.'
          : 'Ningún proyecto coincide con este filtro.') + '</p>' +
      '</div>';
    } else {
      html += '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr>' +
          '<th>Fecha y Proyecto</th>' +
          '<th class="num-col">Cotizado</th>' +
          '<th class="num-col">Abonado</th>' +
          '<th class="num-col">Por Cobrar</th>' +
          '<th class="num-col">Gastos Proy.</th>' +
          '<th class="num-col">Ganancia Líquida</th>' +
          '<th>Reparto / Bolsillo</th>' +
          '<th class="actions-col">Acciones</th>' +
        '</tr></thead><tbody>';

      filtered.forEach(function (p) {
        const splitClass = p.profitSplit === 'mauricio' ? 'tag-mauricio'
          : p.profitSplit === 'artmuna' ? 'tag-artmuna' : 'tag-split';
        const clientBadge = p.clientType === 'artmuna'
          ? (p.artmunaMode === 'direct'
            ? '<span class="tag tag-artmuna">ArtMuna · Mod. B (Directo)</span>'
            : '<span class="tag tag-amber">ArtMuna · Mod. A (Cruce)</span>')
          : '<span class="tag tag-neutral">' + esc(p.clientName) + '</span>';

        const receivableCell = p.receivable > 0
          ? (p.clientType === 'artmuna'
            ? '<strong class="num text-indigo">' + esc(F.formatMoney(p.receivable)) + '</strong><div class="cell-sub">En cuadre ArtMuna</div>'
            : '<strong class="num text-amber">' + esc(F.formatMoney(p.receivable)) + '</strong><div class="cell-sub">Externo</div>')
          : '<span class="num text-success">$0</span>';

        const profitCell = '<strong class="num">' + esc(F.formatMoney(p.realizedNetProfit)) + '</strong>' +
          (p.clientType === 'external' && p.receivable > 0
            ? '<div class="cell-sub">Total proy: ' + esc(F.formatMoney(p.projectedNetProfit)) + '</div>'
            : '');

        html += '<tr>' +
          '<td>' +
            '<div class="cell-date">' + esc(F.formatDateShort(p.date)) + '</div>' +
            '<div class="cell-title">' + esc(p.name) + '</div>' +
            clientBadge +
            (p.notes ? '<div class="cell-note">' + esc(p.notes) + '</div>' : '') +
          '</td>' +
          '<td class="num-col num">' + esc(F.formatMoney(p.quoted)) + '</td>' +
          '<td class="num-col num">' + esc(F.formatMoney(p.paid)) +
            (p.paid > 0 ? '<div class="cell-sub">' + esc(F.labelPocket(p.receivedIn)) + '</div>' : '') +
          '</td>' +
          '<td class="num-col">' + receivableCell + '</td>' +
          '<td class="num-col num">' + esc(F.formatMoney(p.expensesTotal)) +
            '<div class="cell-sub">' + p.expensesCount + (p.expensesCount === 1 ? ' gasto' : ' gastos') + '</div>' +
          '</td>' +
          '<td class="num-col">' + profitCell + '</td>' +
          '<td>' +
            '<span class="tag ' + splitClass + '">' + esc(F.labelAllocation(p.profitSplit)) + '</span>' +
            '<div class="cell-sub">M: ' + esc(F.formatMoney(p.mauricioRealizedDeserved)) + ' · A: ' + esc(F.formatMoney(p.artmunaRealizedDeserved)) + '</div>' +
          '</td>' +
          '<td class="actions-col">' +
            '<div class="row-actions">' +
              (!isClosed ? '<button type="button" class="btn-icon" title="Agregar gasto a este proyecto" data-action="add-expense-to-project" data-id="' + esc(p.id) + '">+ Gasto</button>' : '') +
              (!isClosed && p.receivable > 0 ? '<button type="button" class="btn-icon btn-icon-accent" title="Registrar abono adicional" data-action="quick-pay-project" data-id="' + esc(p.id) + '">Abonar</button>' : '') +
              (!isClosed ? '<button type="button" class="btn-icon" title="Editar proyecto" data-action="edit-project" data-id="' + esc(p.id) + '">Editar</button>' : '') +
              (!isClosed ? '<button type="button" class="btn-icon btn-icon-danger" title="Eliminar proyecto" data-action="delete-project" data-id="' + esc(p.id) + '">Borrar</button>' : '') +
            '</div>' +
          '</td>' +
        '</tr>';
      });

      html += '</tbody><tfoot><tr class="totals-row">' +
        '<td><strong>Totales mostrados (' + filtered.length + ')</strong></td>' +
        '<td class="num-col num"><strong>' + esc(F.formatMoney(totalQuoted)) + '</strong></td>' +
        '<td class="num-col num"><strong>' + esc(F.formatMoney(totalPaid)) + '</strong></td>' +
        '<td class="num-col num"><strong>' + esc(F.formatMoney(totalReceivable)) + '</strong></td>' +
        '<td class="num-col num"><strong>' + esc(F.formatMoney(totalExpenses)) + '</strong></td>' +
        '<td class="num-col num"><strong>' + esc(F.formatMoney(totalRealizedNet)) + '</strong></td>' +
        '<td colspan="2"></td>' +
      '</tr></tfoot></table></div>';
    }

    html += '</section></div>';
    container.innerHTML = html;

    // Bind form logic & live preview
    bindProjectForm(container, editing, handlers);

    // Filter & search
    container.querySelectorAll('[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        handlers.onChangeProjectFilter(btn.getAttribute('data-filter'));
      });
    });

    const searchInput = container.querySelector('#proj-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        handlers.onChangeProjectSearch(searchInput.value);
      });
    }

    // Row actions
    container.querySelectorAll('[data-action="cancel-edit-project"]').forEach(function (b) {
      b.addEventListener('click', handlers.onCancelEditProject);
    });
    container.querySelectorAll('[data-action="edit-project"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onEditProject(b.getAttribute('data-id')); });
    });
    container.querySelectorAll('[data-action="delete-project"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onDeleteProject(b.getAttribute('data-id')); });
    });
    container.querySelectorAll('[data-action="add-expense-to-project"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onAddExpenseToProject(b.getAttribute('data-id')); });
    });
    container.querySelectorAll('[data-action="quick-pay-project"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onQuickPayProject(b.getAttribute('data-id')); });
    });
  }

  function renderFilterPill(value, label, current) {
    return '<button type="button" class="filter-pill ' + (value === current ? 'active' : '') + '" data-filter="' + value + '">' + label + '</button>';
  }

  function bindProjectForm(container, editing, handlers) {
    const F = AF.Format;
    const form = container.querySelector('#project-form');
    if (!form) return;

    const clientNameWrap = container.querySelector('#proj-client-name-wrap');
    const artmunaModes = container.querySelector('#proj-artmuna-modes');
    const quotedInput = container.querySelector('#proj-quoted');
    const paidInput = container.querySelector('#proj-paid');
    const pocketSelect = container.querySelector('#proj-received-in');
    const previewEl = container.querySelector('#proj-live-preview');

    function getCheckedValue(name, fallback) {
      const el = form.querySelector('input[name="' + name + '"]:checked');
      return el ? el.value : fallback;
    }

    function setCheckedValue(name, val) {
      form.querySelectorAll('input[name="' + name + '"]').forEach(function (inp) {
        inp.checked = (inp.value === val);
        const card = inp.closest('.radio-card');
        if (card) card.classList.toggle('selected', inp.checked);
      });
    }

    function updatePreview() {
      const clientType = getCheckedValue('clientType', 'external');
      const profitSplit = getCheckedValue('profitSplit', 'split');
      const quoted = Math.max(0, F.parseMoneyInput(quotedInput.value));
      const paid = Math.max(0, F.parseMoneyInput(paidInput.value));
      const pocket = pocketSelect.value;
      const receivable = Math.max(0, quoted - paid);

      clientNameWrap.hidden = (clientType === 'artmuna');
      artmunaModes.hidden = (clientType !== 'artmuna');
      pocketSelect.disabled = form.querySelector('fieldset').disabled || paid <= 0;

      if (paid > quoted && quoted > 0) {
        previewEl.className = 'live-preview-bar preview-warn';
        previewEl.innerHTML = '⚠️ El <strong>Abonado (' + F.formatMoney(paid) + ')</strong> es mayor que el <strong>Total Cotizado (' + F.formatMoney(quoted) + ')</strong>. Corrige el valor antes de guardar.';
        return;
      }

      if (quoted === 0) {
        previewEl.className = 'live-preview-bar';
        previewEl.innerHTML = '💡 Ingresa el <strong>Total Cotizado</strong> y el <strong>Abonado</strong> para ver el efecto inmediato en caja y en el cuadre.';
        return;
      }

      if (clientType === 'artmuna') {
        if (receivable === 0 && pocket === 'mauricio') {
          previewEl.className = 'live-preview-bar preview-ok';
          previewEl.innerHTML = '✔ <strong>Modalidad B (Pago directo):</strong> ArtMuna paga ' + F.formatMoney(paid) + ' directo al bolsillo de Mauricio. Queda saldado al instante sin entrar en deuda.';
        } else if (paid > 0 && pocket === 'artmuna') {
          previewEl.className = 'live-preview-bar preview-warn';
          previewEl.innerHTML = '⚠️ Si ArtMuna te pagó este encargo, cambia <strong>¿A qué bolsillo entró?</strong> a <strong>Bolsillo de Mauricio</strong>. Si aún no te lo paga, deja Abonado en $0.';
        } else {
          previewEl.className = 'live-preview-bar preview-info';
          previewEl.innerHTML = '🔄 <strong>Modalidad A (Cruce en cuadre):</strong> Saldo pendiente de <strong>' + F.formatMoney(receivable) + '</strong> NO se mezcla con clientes externos; entra directo al cuadre mensual (' + F.labelAllocation(profitSplit) + ').';
        }
      } else {
        previewEl.className = 'live-preview-bar preview-info';
        previewEl.innerHTML = '📊 <strong>Por Cobrar externo: ' + F.formatMoney(receivable) + '</strong> · ' +
          (paid > 0
            ? 'Entran <strong>' + F.formatMoney(paid) + '</strong> a ' + F.labelPocket(pocket) + ' (reparto sobre ganancia líquida: <strong>' + F.labelAllocation(profitSplit) + '</strong>).'
            : 'Sin abono todavía: aún no mueve dinero en el cuadre hasta que el cliente abone.');
      }
    }

    // Radio card visual toggles
    form.querySelectorAll('input[type="radio"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        const name = inp.name;
        form.querySelectorAll('input[name="' + name + '"]').forEach(function (other) {
          const card = other.closest('.radio-card');
          if (card) card.classList.toggle('selected', other.checked);
        });
        if (name === 'clientType' && inp.value === 'artmuna' && !editing) {
          setCheckedValue('profitSplit', 'mauricio');
          pocketSelect.value = 'mauricio';
        }
        updatePreview();
      });
    });

    // ArtMuna Modalidad A / B preset buttons
    form.querySelectorAll('.mode-preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const mode = btn.getAttribute('data-mode');
        setCheckedValue('profitSplit', 'mauricio');
        pocketSelect.value = 'mauricio';
        if (mode === 'offset') {
          paidInput.value = '0';
        } else {
          const q = F.parseMoneyInput(quotedInput.value);
          paidInput.value = q > 0 ? String(q) : '';
        }
        updatePreview();
      });
    });

    // Quick paid links ($0 / Todo pagado)
    form.querySelectorAll('[data-quick-paid]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.getAttribute('data-quick-paid') === 'zero') {
          paidInput.value = '0';
        } else {
          const q = F.parseMoneyInput(quotedInput.value);
          paidInput.value = String(q);
        }
        updatePreview();
      });
    });

    [quotedInput, paidInput, pocketSelect].forEach(function (el) {
      el.addEventListener('input', updatePreview);
      el.addEventListener('change', updatePreview);
    });

    updatePreview();

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const clientType = getCheckedValue('clientType', 'external');
      const profitSplit = getCheckedValue('profitSplit', 'split');
      const quoted = F.parseMoneyInput(quotedInput.value);
      const paid = F.parseMoneyInput(paidInput.value);
      const name = form.querySelector('#proj-name').value.trim();
      const date = form.querySelector('#proj-date').value;
      const clientName = clientType === 'artmuna'
        ? 'ArtMuna (Socio)'
        : (form.querySelector('#proj-client-name').value.trim() || 'Cliente Externo');
      const notes = form.querySelector('#proj-notes').value.trim();

      if (!name) {
        handlers.onNotify('Escribe el nombre del proyecto.', 'error');
        return;
      }
      if (quoted <= 0) {
        handlers.onNotify('El Total Cotizado debe ser mayor a $0.', 'error');
        return;
      }
      if (paid < 0) {
        handlers.onNotify('El monto Abonado no puede ser negativo.', 'error');
        return;
      }
      if (paid > quoted) {
        handlers.onNotify('El monto Abonado no puede superar el Total Cotizado.', 'error');
        return;
      }

      handlers.onSaveProject({
        id: editing ? editing.id : null,
        date: date,
        name: name,
        clientType: clientType,
        clientName: clientName,
        quoted: quoted,
        paid: paid,
        receivedIn: pocketSelect.value,
        profitSplit: profitSplit,
        notes: notes
      });
    });
  }

  AF.UIProjects = {
    render: renderProjectsView
  };
})(window);
