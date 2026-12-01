(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  function renderTransfersView(container, monthData, summary, uiState, handlers) {
    const F = AF.Format;
    const esc = F.escapeHtml;
    const isClosed = !!monthData.closed;
    const v = summary.verdict;

    const editing = uiState.editingTransferId
      ? monthData.transfers.find(function (t) { return t.id === uiState.editingTransferId; })
      : null;

    const prefill = !editing ? uiState.prefillTransfer : null;

    const formDate = editing ? editing.date : F.defaultDateForMonth(monthData.key);
    const defaultDir = editing
      ? editing.direction
      : (prefill ? prefill.direction : (v.status === 'mauricio_pays_artmuna' ? 'mauricio_to_artmuna' : 'artmuna_to_mauricio'));
    const defaultAmount = editing
      ? String(editing.amount)
      : (prefill && prefill.amount ? String(prefill.amount) : '');
    const defaultConcept = editing
      ? editing.concept
      : (prefill && prefill.concept ? prefill.concept : 'Liquidación mensual Artformas');

    const totalArtToMau = summary.transfers
      .filter(function (t) { return t.direction === 'artmuna_to_mauricio'; })
      .reduce(function (a, t) { return a + t.amount; }, 0);
    const totalMauToArt = summary.transfers
      .filter(function (t) { return t.direction === 'mauricio_to_artmuna'; })
      .reduce(function (a, t) { return a + t.amount; }, 0);

    let html = '<div class="view-layout">';

    // ANTI-DUPLICATION WARNING BANNER
    html += '<section class="warning-banner" role="note">' +
      '<div class="warning-icon">⚠️</div>' +
      '<div>' +
        '<strong>Atención para no duplicar pagos:</strong> ' +
        'Usa esta vista <strong>únicamente</strong> para transferencias de cierre o abonos al cuadre entre Mauricio y ArtMuna. ' +
        'Si ArtMuna encargó un trabajo y ya se lo pagó directamente a Mauricio (<em>Modalidad B</em>), ese pago va en <strong>Proyectos → Abonado</strong> y <strong>NO</strong> debe registrarse aquí de nuevo.' +
      '</div>' +
    '</section>';

    // LIVE SETTLEMENT STATUS BAR
    html += '<section class="settlement-status-strip ' + (v.status === 'settled' ? 'strip-settled' : 'strip-pending') + '">' +
      '<div>' +
        '<span class="strip-label">Estado actual del cuadre de ' + esc(F.formatMonthLabel(monthData.key)) + '</span>' +
        '<strong class="strip-headline">' + (v.status === 'settled' ? '✔ ' : '') + esc(v.headline) + '</strong>' +
      '</div>' +
      (!isClosed && v.status !== 'settled'
        ? '<button type="button" class="btn btn-primary" data-action="fill-exact-settlement">Prellenar liquidación exacta (' + esc(F.formatMoney(v.amount)) + ')</button>'
        : '') +
    '</section>';

    // TRANSFER FORM CARD
    html += '<section class="panel-card form-panel ' + (isClosed ? 'is-locked' : '') + '">' +
      '<div class="panel-header">' +
        '<div>' +
          '<h2>' + (editing ? 'Editar transferencia' : 'Registrar transferencia entre socios') + '</h2>' +
          '<p class="panel-subtitle">Cada pago registrado aquí ajusta los bolsillos hasta dejar el cuadre en $0.</p>' +
        '</div>' +
        (editing ? '<button type="button" class="btn btn-sm btn-ghost" data-action="cancel-edit-transfer">Cancelar edición</button>' : '') +
      '</div>' +
      (isClosed
        ? '<div class="lock-inline-notice">🔒 Este mes está cerrado. Reábrelo para registrar o editar transferencias.</div>'
        : '') +
      '<form id="transfer-form" class="app-form" autocomplete="off">' +
        '<fieldset ' + (isClosed ? 'disabled' : '') + '>' +
          '<div class="field">' +
            '<label>¿Quién transfiere a quién?</label>' +
            '<div class="radio-cards radio-cards-2">' +
              '<label class="radio-card ' + (defaultDir === 'artmuna_to_mauricio' ? 'selected' : '') + '">' +
                '<input type="radio" name="direction" value="artmuna_to_mauricio" ' + (defaultDir === 'artmuna_to_mauricio' ? 'checked' : '') + '>' +
                '<strong>ArtMuna → Mauricio</strong>' +
                '<span>ArtMuna le pasa dinero a Mauricio</span>' +
              '</label>' +
              '<label class="radio-card ' + (defaultDir === 'mauricio_to_artmuna' ? 'selected' : '') + '">' +
                '<input type="radio" name="direction" value="mauricio_to_artmuna" ' + (defaultDir === 'mauricio_to_artmuna' ? 'checked' : '') + '>' +
                '<strong>Mauricio → ArtMuna</strong>' +
                '<span>Mauricio le pasa dinero a ArtMuna</span>' +
              '</label>' +
            '</div>' +
          '</div>' +

          '<div class="form-row-3">' +
            '<div class="field">' +
              '<label for="tr-date">Fecha</label>' +
              '<input id="tr-date" name="date" type="date" required value="' + esc(formDate) + '">' +
            '</div>' +
            '<div class="field">' +
              '<label for="tr-amount">Monto transferido ($)</label>' +
              '<input id="tr-amount" name="amount" type="text" inputmode="decimal" required placeholder="Ej. 680.000" value="' + esc(defaultAmount) + '">' +
            '</div>' +
            '<div class="field">' +
              '<label for="tr-concept">Concepto</label>' +
              '<input id="tr-concept" name="concept" type="text" required placeholder="Ej. Liquidación final mes" value="' + esc(defaultConcept) + '">' +
            '</div>' +
          '</div>' +

          '<div class="field">' +
            '<label for="tr-notes">Notas / comprobante (opcional)</label>' +
            '<input id="tr-notes" name="notes" type="text" placeholder="Ej. Transferencia Nequi / Bancolombia #..." value="' + esc(editing ? editing.notes : '') + '">' +
          '</div>' +

          '<div id="tr-live-preview" class="live-preview-bar"></div>' +

          '<div class="form-actions">' +
            '<button type="submit" class="btn btn-primary">' + (editing ? 'Guardar cambios' : '+ Registrar transferencia') + '</button>' +
            (editing ? '<button type="button" class="btn btn-secondary" data-action="cancel-edit-transfer">Cancelar</button>' : '') +
          '</div>' +
        '</fieldset>' +
      '</form>' +
    '</section>';

    // HISTORY TABLE
    html += '<section class="panel-card">' +
      '<div class="panel-header">' +
        '<div>' +
          '<h2>Historial de transferencias (' + summary.transfers.length + ')</h2>' +
          '<p class="panel-subtitle">ArtMuna → Mauricio: <strong class="num">' + esc(F.formatMoney(totalArtToMau)) + '</strong> · Mauricio → ArtMuna: <strong class="num">' + esc(F.formatMoney(totalMauToArt)) + '</strong></p>' +
        '</div>' +
      '</div>';

    if (summary.transfers.length === 0) {
      html += '<div class="empty-table-state"><p>Todavía no se han registrado transferencias de cierre en ' + esc(F.formatMonthLabel(monthData.key)) + '.</p></div>';
    } else {
      html += '<div class="table-wrap"><table class="data-table">' +
        '<thead><tr>' +
          '<th>Fecha</th>' +
          '<th>Dirección</th>' +
          '<th>Concepto y Notas</th>' +
          '<th class="num-col">Monto</th>' +
          '<th class="actions-col">Acciones</th>' +
        '</tr></thead><tbody>';

      summary.transfers.forEach(function (t) {
        const dirClass = t.direction === 'artmuna_to_mauricio' ? 'tag-mauricio' : 'tag-artmuna';
        html += '<tr>' +
          '<td class="cell-date">' + esc(F.formatDateShort(t.date)) + '</td>' +
          '<td><span class="tag ' + dirClass + '">' + esc(F.labelTransferDirection(t.direction)) + '</span></td>' +
          '<td><div class="cell-title">' + esc(t.concept) + '</div>' +
            (t.notes ? '<div class="cell-note">' + esc(t.notes) + '</div>' : '') +
          '</td>' +
          '<td class="num-col num"><strong>' + esc(F.formatMoney(t.amount)) + '</strong></td>' +
          '<td class="actions-col">' +
            '<div class="row-actions">' +
              (!isClosed ? '<button type="button" class="btn-icon" data-action="edit-transfer" data-id="' + esc(t.id) + '">Editar</button>' : '') +
              (!isClosed ? '<button type="button" class="btn-icon btn-icon-danger" data-action="delete-transfer" data-id="' + esc(t.id) + '">Borrar</button>' : '') +
            '</div>' +
          '</td>' +
        '</tr>';
      });

      html += '</tbody></table></div>';
    }

    html += '</section></div>';
    container.innerHTML = html;

    bindTransferForm(container, editing, summary, handlers);

    container.querySelectorAll('[data-action="fill-exact-settlement"]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const dir = v.status === 'mauricio_pays_artmuna' ? 'mauricio_to_artmuna' : 'artmuna_to_mauricio';
        const form = container.querySelector('#transfer-form');
        if (!form) return;
        form.querySelectorAll('input[name="direction"]').forEach(function (inp) {
          inp.checked = (inp.value === dir);
          const card = inp.closest('.radio-card');
          if (card) card.classList.toggle('selected', inp.checked);
        });
        const amt = form.querySelector('#tr-amount');
        const concept = form.querySelector('#tr-concept');
        amt.value = String(v.amount);
        concept.value = 'Liquidación final ' + F.formatMonthLabel(monthData.key);
        amt.dispatchEvent(new Event('input'));
        amt.focus();
      });
    });

    container.querySelectorAll('[data-action="cancel-edit-transfer"]').forEach(function (b) {
      b.addEventListener('click', handlers.onCancelEditTransfer);
    });
    container.querySelectorAll('[data-action="edit-transfer"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onEditTransfer(b.getAttribute('data-id')); });
    });
    container.querySelectorAll('[data-action="delete-transfer"]').forEach(function (b) {
      b.addEventListener('click', function () { handlers.onDeleteTransfer(b.getAttribute('data-id')); });
    });
  }

  function bindTransferForm(container, editing, summary, handlers) {
    const F = AF.Format;
    const form = container.querySelector('#transfer-form');
    if (!form) return;

    const amountInput = form.querySelector('#tr-amount');
    const previewEl = form.querySelector('#tr-live-preview');

    function getDir() {
      const el = form.querySelector('input[name="direction"]:checked');
      return el ? el.value : 'artmuna_to_mauricio';
    }

    function updatePreview() {
      const amount = F.parseMoneyInput(amountInput.value);
      const dir = getDir();
      if (amount <= 0) {
        previewEl.className = 'live-preview-bar';
        previewEl.innerHTML = '💡 Ingresa el monto para previsualizar cómo quedará el cuadre después de esta transferencia.';
        return;
      }

      // Compute resulting balance after applying this transfer (removing old editing amount if editing)
      let currentMauBal = summary.mauricio.balanceCuadre;
      if (editing) {
        const oldImpact = editing.direction === 'artmuna_to_mauricio' ? -editing.amount : editing.amount;
        currentMauBal -= oldImpact;
      }
      const newImpact = dir === 'artmuna_to_mauricio' ? -amount : amount;
      const resultingMauBal = Math.round((currentMauBal + newImpact) * 100) / 100;

      if (Math.abs(resultingMauBal) < 0.001) {
        previewEl.className = 'live-preview-bar preview-ok';
        previewEl.innerHTML = '✔ Con esta transferencia el cuadre del mes quedará en <strong>$0 (Cuentas cuadradas)</strong>.';
      } else if (resultingMauBal > 0) {
        previewEl.className = 'live-preview-bar preview-info';
        previewEl.innerHTML = 'Después de esta transferencia, todavía quedará pendiente: <strong>ArtMuna debe pasar a Mauricio ' + F.formatMoney(resultingMauBal) + '</strong>.';
      } else {
        previewEl.className = 'live-preview-bar preview-info';
        previewEl.innerHTML = 'Después de esta transferencia, el saldo quedará: <strong>Mauricio debe pasar a ArtMuna ' + F.formatMoney(-resultingMauBal) + '</strong>.';
      }
    }

    form.querySelectorAll('input[name="direction"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        form.querySelectorAll('input[name="direction"]').forEach(function (other) {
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
      const date = form.querySelector('#tr-date').value;
      const direction = getDir();
      const amount = F.parseMoneyInput(amountInput.value);
      const concept = form.querySelector('#tr-concept').value.trim() || 'Transferencia entre socios';
      const notes = form.querySelector('#tr-notes').value.trim();

      if (amount <= 0) {
        handlers.onNotify('El monto de la transferencia debe ser mayor a $0.', 'error');
        return;
      }

      handlers.onSaveTransfer({
        id: editing ? editing.id : null,
        date: date,
        direction: direction,
        amount: amount,
        concept: concept,
        notes: notes
      });
    });
  }

  AF.UITransfers = {
    render: renderTransfersView
  };
})(window);
