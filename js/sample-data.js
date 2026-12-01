(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  function createEmptyMonth(monthKey) {
    return {
      key: monthKey,
      closed: false,
      closedAt: null,
      notes: '',
      projects: [],
      expenses: [],
      transfers: []
    };
  }

  /**
   * Builds the official Artformas validation dataset for a chosen month (default 2026-11).
   * Covers EVERY single business rule:
   * 1. External project 50/50 paid into ArtMuna's pocket with materials paid by both partners
   * 2. External project 50/50 with partial payment (Por Cobrar externo = $500.000)
   * 3. External project 100% Mauricio
   * 4. External project 100% ArtMuna with material paid by Mauricio (pocket crossing)
   * 5. ArtMuna as client — Modalidad A (cruce en cuadre, Abonado $0)
   * 6. ArtMuna as client — Modalidad B (pago directo a Mauricio, saldado en el acto)
   * 7. General workshop expenses (50/50) + personal loan paid by Mauricio for ArtMuna
   * 8. Partial settlement transfer ArtMuna -> Mauricio
   *
   * Verified math:
   * - Recibido en caja: $4.270.000 | Gastos: $1.620.000 | Saldo neto: $2.650.000 | Por cobrar externo: $500.000
   * - Mauricio: Corresponde $1.710.000 | Tiene $1.030.000 | Balance: +$680.000
   * - ArtMuna:  Corresponde $1.280.000 | Retiene $1.960.000 | Balance: -$680.000
   * - Veredicto: ArtMuna debe pasar a Mauricio: $680.000 (Balance M + A = $0)
   */
  function buildArtformasSampleMonth(monthKey) {
    const mk = monthKey || '2026-11';
    const d = function (day) { return mk + '-' + String(day).padStart(2, '0'); };

    const p1 = 'proj_esqueletos';
    const p2 = 'proj_cafe_montana';
    const p3 = 'proj_maqueta_norte';
    const p4 = 'proj_exhibidores';
    const p5 = 'proj_artmuna_mod_a';
    const p6 = 'proj_artmuna_mod_b';

    return {
      key: mk,
      closed: false,
      closedAt: null,
      notes: 'Datos de prueba Artformas para validar todas las reglas del motor financiero.',
      projects: [
        {
          id: p1,
          date: d(3),
          name: 'Esqueletos en MDF (Escenografía)',
          clientType: 'external',
          clientName: 'Teatro Nacional',
          quoted: 1800000,
          paid: 1800000,
          receivedIn: 'artmuna',
          profitSplit: 'split',
          notes: 'Proyecto conjunto 50/50. Cliente pagó completo a la cuenta de ArtMuna.'
        },
        {
          id: p2,
          date: d(8),
          name: 'Letrero corporativo acrílico + LED',
          clientType: 'external',
          clientName: 'Café Montaña',
          quoted: 1200000,
          paid: 700000,
          receivedIn: 'mauricio',
          profitSplit: 'split',
          notes: 'Abono inicial recibido por Mauricio. Faltan $500.000 por cobrar al entregar.'
        },
        {
          id: p3,
          date: d(12),
          name: 'Maqueta arquitectónica Torre Norte',
          clientType: 'external',
          clientName: 'Arq. Juliana Vélez',
          quoted: 650000,
          paid: 650000,
          receivedIn: 'mauricio',
          profitSplit: 'mauricio',
          notes: 'Proyecto 100% de Mauricio.'
        },
        {
          id: p4,
          date: d(15),
          name: 'Exhibidores de joyería línea propia',
          clientType: 'external',
          clientName: 'Tienda Nube',
          quoted: 900000,
          paid: 900000,
          receivedIn: 'artmuna',
          profitSplit: 'artmuna',
          notes: 'Proyecto 100% ArtMuna. Mauricio adelantó compra de terciopelo y herrajes.'
        },
        {
          id: p5,
          date: d(18),
          name: 'Corte CNC estructura exposición',
          clientType: 'artmuna',
          clientName: 'ArtMuna (Socio)',
          quoted: 340000,
          paid: 0,
          receivedIn: 'mauricio',
          profitSplit: 'mauricio',
          notes: 'Modalidad A: encargo de ArtMuna sin abono previo; entra directo al cuadre mensual.'
        },
        {
          id: p6,
          date: d(21),
          name: 'Grabado láser trofeos evento',
          clientType: 'artmuna',
          clientName: 'ArtMuna (Socio)',
          quoted: 220000,
          paid: 220000,
          receivedIn: 'mauricio',
          profitSplit: 'mauricio',
          notes: 'Modalidad B: ArtMuna aportó el material y pagó mano de obra directo a Mauricio.'
        }
      ],
      expenses: [
        {
          id: 'exp_mdf_esqueletos',
          date: d(3),
          projectId: p1,
          concept: 'Láminas MDF 9mm y sellador',
          amount: 420000,
          paidBy: 'artmuna',
          assumedBy: 'split',
          notes: 'Material principal para Esqueletos.'
        },
        {
          id: 'exp_transporte_esqueletos',
          date: d(6),
          projectId: p1,
          concept: 'Transporte y embalaje Esqueletos',
          amount: 120000,
          paidBy: 'mauricio',
          assumedBy: 'split',
          notes: 'Flete de entrega pagado por Mauricio.'
        },
        {
          id: 'exp_acrilico_cafe',
          date: d(9),
          projectId: p2,
          concept: 'Acrílico negro 5mm + módulo LED',
          amount: 260000,
          paidBy: 'mauricio',
          assumedBy: 'split',
          notes: 'Insumos para Café Montaña.'
        },
        {
          id: 'exp_balso_maqueta',
          date: d(12),
          projectId: p3,
          concept: 'Balso, acetato y pegante',
          amount: 150000,
          paidBy: 'mauricio',
          assumedBy: 'mauricio',
          notes: 'Insumos del proyecto 100% Mauricio.'
        },
        {
          id: 'exp_herrajes_exhibidores',
          date: d(16),
          projectId: p4,
          concept: 'Terciopelo y herrajes exhibidores',
          amount: 180000,
          paidBy: 'mauricio',
          assumedBy: 'artmuna',
          notes: 'Mauricio lo compró en el centro para el proyecto 100% ArtMuna.'
        },
        {
          id: 'exp_energia_taller',
          date: d(19),
          projectId: null,
          concept: 'Energía y servicios del taller',
          amount: 240000,
          paidBy: 'mauricio',
          assumedBy: 'split',
          notes: 'Factura mensual del taller compartida 50/50.'
        },
        {
          id: 'exp_fresas_cnc',
          date: d(20),
          projectId: null,
          concept: 'Juego de fresas CNC 6mm',
          amount: 160000,
          paidBy: 'artmuna',
          assumedBy: 'split',
          notes: 'Herramienta compartida del taller.'
        },
        {
          id: 'exp_prestamo_artmuna',
          date: d(22),
          projectId: null,
          concept: 'Préstamo / pago mensajería personal ArtMuna',
          amount: 90000,
          paidBy: 'mauricio',
          assumedBy: 'artmuna',
          notes: 'Gasto personal de ArtMuna cubierto por Mauricio.'
        }
      ],
      transfers: [
        {
          id: 'tr_abono_quincena',
          date: d(24),
          direction: 'artmuna_to_mauricio',
          amount: 500000,
          concept: 'Abono parcial al cuadre de noviembre',
          notes: 'Transferencia Bancolombia a cuenta de Mauricio.'
        }
      ]
    };
  }

  /**
   * Duplicates structure from a source month into a new month key:
   * - Optionally carries over unpaid external projects (only remaining balance as new project)
   * - Optionally copies recurring general workshop expenses (with amount kept or zeroed)
   */
  function duplicateMonthStructure(sourceMonth, targetMonthKey, options) {
    const opts = options || {};
    const newMonth = createEmptyMonth(targetMonthKey);
    const defaultDate = targetMonthKey + '-01';
    const genId = AF.Format.generateId;

    if (!sourceMonth) return newMonth;

    if (opts.carryUnpaidExternal) {
      (sourceMonth.projects || []).forEach(function (p) {
        const remaining = Math.max(0, (Number(p.quoted) || 0) - (Number(p.paid) || 0));
        if (p.clientType === 'external' && remaining > 0) {
          newMonth.projects.push({
            id: genId('proj'),
            date: defaultDate,
            name: p.name + ' (Saldo ' + sourceMonth.key + ')',
            clientType: 'external',
            clientName: p.clientName || 'Cliente Externo',
            quoted: remaining,
            paid: 0,
            receivedIn: p.receivedIn || 'mauricio',
            profitSplit: p.profitSplit || 'split',
            notes: 'Saldo pendiente traído desde ' + sourceMonth.key + '.'
          });
        }
      });
    }

    if (opts.copyRecurringExpenses) {
      (sourceMonth.expenses || []).forEach(function (e) {
        // Only copy general workshop shared expenses (not one-off project expenses or personal loans)
        if (!e.projectId && e.assumedBy === 'split') {
          newMonth.expenses.push({
            id: genId('exp'),
            date: defaultDate,
            projectId: null,
            concept: e.concept,
            amount: opts.keepExpenseAmounts ? (Number(e.amount) || 0) : 0,
            paidBy: e.paidBy || 'mauricio',
            assumedBy: e.assumedBy || 'split',
            notes: 'Estructura duplicada desde ' + sourceMonth.key + '.'
          });
        }
      });
    }

    return newMonth;
  }

  AF.SampleData = {
    createEmptyMonth: createEmptyMonth,
    buildArtformasSampleMonth: buildArtformasSampleMonth,
    duplicateMonthStructure: duplicateMonthStructure
  };
})(window);
