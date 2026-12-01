(function (global) {
  'use strict';

  const AF = (global.Artformas = global.Artformas || {});

  /**
   * Exact integer arithmetic in "units" where 1 peso = 200 units (1 cent = 2 units).
   * Because the only fractional split is 50/50 (/2), every single split of any
   * 2-decimal-place peso amount is 100% exact with zero floating-point error.
   */
  const UNIT_SCALE = 200;

  function toUnits(amount) {
    const n = Number(amount);
    if (!Number.isFinite(n)) return 0;
    const cents = Math.round(n * 100);
    return cents * 2;
  }

  function fromUnits(units) {
    return units / UNIT_SCALE;
  }

  /**
   * Splits an integer unit amount according to allocation code:
   * - 'mauricio' -> { mauricio: amount, artmuna: 0 }
   * - 'artmuna'  -> { mauricio: 0, artmuna: amount }
   * - 'split'    -> { mauricio: amount/2, artmuna: amount/2 } (exact integer!)
   */
  function splitUnits(units, code) {
    if (code === 'mauricio') {
      return { mauricio: units, artmuna: 0 };
    }
    if (code === 'artmuna') {
      return { mauricio: 0, artmuna: units };
    }
    // Exact half: if units happens to be odd (never for 2-decimal inputs), preserve sum exactly
    const halfM = Math.trunc(units / 2);
    const halfA = units - halfM;
    return { mauricio: halfM, artmuna: halfA };
  }

  function moneyStr(units, signed) {
    const fmt = AF.Format && AF.Format.formatMoney;
    if (fmt) return fmt(fromUnits(units), { signed: !!signed });
    return '$' + fromUnits(units);
  }

  function labelSplit(code) {
    if (code === 'mauricio') return '100% Mauricio';
    if (code === 'artmuna') return '100% ArtMuna';
    return '50/50';
  }

  function labelAssumed(code) {
    if (code === 'mauricio') return 'Solo Mauricio';
    if (code === 'artmuna') return 'Solo ArtMuna';
    return '50/50';
  }

  function labelPocketShort(code) {
    if (code === 'mauricio') return 'Mauricio';
    if (code === 'artmuna') return 'ArtMuna';
    return '50/50';
  }

  /**
   * Computes the complete financial state of a month, including:
   * - Per-project economics (Por Cobrar, Gastos, Ganancia Líquida proyectada y cobrada, repartos)
   * - Per-expense pocket crossing adjustments
   * - Account 1: Cuenta Caja (Negocio general)
   * - Account 2: Cuenta Mauricio
   * - Account 3: Cuenta ArtMuna
   * - Final Verdict (exact settlement between partners)
   * - Plain-Spanish step-by-step explanation whose impacts sum strictly to the final verdict
   * - Mathematical Zero-Sum Verification checks
   */
  function calculateMonthSummary(monthData) {
    const rawProjects = (monthData && Array.isArray(monthData.projects)) ? monthData.projects : [];
    const rawExpenses = (monthData && Array.isArray(monthData.expenses)) ? monthData.expenses : [];
    const rawTransfers = (monthData && Array.isArray(monthData.transfers)) ? monthData.transfers : [];

    // Group expenses by projectId (ignoring orphan references safely by treating them as general)
    const projectIdSet = new Set(rawProjects.map(function (p) { return p.id; }));
    const expensesByProject = {};
    const generalExpensesRaw = [];

    rawExpenses.forEach(function (exp) {
      if (exp.projectId && projectIdSet.has(exp.projectId)) {
        if (!expensesByProject[exp.projectId]) expensesByProject[exp.projectId] = [];
        expensesByProject[exp.projectId].push(exp);
      } else {
        generalExpensesRaw.push(exp);
      }
    });

    // Accumulators in exact units
    let cashReceivedU = 0;
    let cashExpensesU = 0;
    let externalReceivableU = 0;
    let artmunaPendingWorkTotalU = 0;

    let deservedM_U = 0;
    let deservedA_U = 0;

    let deservedFromProjectsM_U = 0;
    let deservedFromProjectsA_U = 0;
    let deservedFromArtmunaJobsM_U = 0;
    let deservedFromArtmunaJobsA_U = 0;
    let generalExpensesAssumedM_U = 0;
    let generalExpensesAssumedA_U = 0;

    let cashInM_U = 0;
    let cashInA_U = 0;
    let cashOutM_U = 0;
    let cashOutA_U = 0;
    let transfersNetM_U = 0;
    let transfersNetA_U = 0;

    // Receivable / pending breakdown indicators for cards
    let mauricioPendingFromArtmunaJobsU = 0;
    let mauricioPendingFromExternalU = 0;
    let artmunaPendingFromExternalU = 0;
    let artmunaOwedFromExpensesPaidByMauricioU = 0;
    let mauricioOwedFromExpensesPaidByArtmunaU = 0;

    const projectDetails = [];
    const expenseDetails = [];
    const transferDetails = [];
    const explanationSteps = [];

    // ---------------------------------------------------------
    // 1. PROCESS PROJECTS & THEIR LINKED EXPENSES
    // ---------------------------------------------------------
    rawProjects.forEach(function (proj) {
      const quotedU = Math.max(0, toUnits(proj.quoted));
      const paidU = Math.max(0, toUnits(proj.paid));
      const receivableU = Math.max(0, quotedU - paidU);
      const isArtmunaClient = proj.clientType === 'artmuna';
      const splitCode = proj.profitSplit || 'split';
      const receivedPocket = proj.receivedIn || 'mauricio';

      const linked = expensesByProject[proj.id] || [];
      let projExpTotalU = 0;
      let projExpPaidM_U = 0;
      let projExpPaidA_U = 0;
      let projExpAssumedM_U = 0;
      let projExpAssumedA_U = 0;

      linked.forEach(function (exp) {
        const amtU = Math.max(0, toUnits(exp.amount));
        const paidSplit = splitUnits(amtU, exp.paidBy || 'mauricio');
        const assumedSplit = splitUnits(amtU, exp.assumedBy || splitCode);

        projExpTotalU += amtU;
        projExpPaidM_U += paidSplit.mauricio;
        projExpPaidA_U += paidSplit.artmuna;
        projExpAssumedM_U += assumedSplit.mauricio;
        projExpAssumedA_U += assumedSplit.artmuna;

        // Track direct pocket-crossing amount for card detail
        const crossMtoA = paidSplit.mauricio - assumedSplit.mauricio;
        if (crossMtoA > 0) {
          artmunaOwedFromExpensesPaidByMauricioU += crossMtoA;
        } else if (crossMtoA < 0) {
          mauricioOwedFromExpensesPaidByArtmunaU += (-crossMtoA);
        }

        expenseDetails.push({
          id: exp.id,
          date: exp.date,
          projectId: proj.id,
          projectName: proj.name,
          projectProfitSplit: splitCode,
          concept: exp.concept,
          notes: exp.notes || '',
          amount: fromUnits(amtU),
          paidBy: exp.paidBy || 'mauricio',
          assumedBy: exp.assumedBy || splitCode,
          isProjectExpense: true,
          differsFromProjectSplit: (exp.assumedBy || splitCode) !== splitCode,
          crossingToMauricio: fromUnits(crossMtoA),
          crossingLabel: buildExpenseCrossingText(amtU, exp.paidBy || 'mauricio', exp.assumedBy || splitCode)
        });
      });

      // Cash totals
      cashReceivedU += paidU;
      cashExpensesU += projExpTotalU;
      cashOutM_U += projExpPaidM_U;
      cashOutA_U += projExpPaidA_U;

      // Pocket where paid cash landed
      const paidPocketSplit = splitUnits(paidU, receivedPocket);
      cashInM_U += paidPocketSplit.mauricio;
      cashInA_U += paidPocketSplit.artmuna;

      // Realized base for this month's settlement:
      // - External client: only actually collected cash (paidU) enters cash settlement;
      //   unpaid receivableU stays in external Por Cobrar until client pays.
      // - ArtMuna (socio as client): full quotedU enters settlement because receivableU
      //   is retained by ArtMuna (Modalidad A). When paidU === quotedU to Mauricio (Modalidad B),
      //   receivableU === 0 and it settles immediately with $0 transfer.
      const realizedBaseU = isArtmunaClient ? quotedU : paidU;

      const projectedNetProfitU = quotedU - projExpTotalU;
      const realizedNetProfitU = realizedBaseU - projExpTotalU;

      // Project net profit share (before any expense assumption override)
      const projectedShare = splitUnits(projectedNetProfitU, splitCode);
      const realizedNetShare = splitUnits(realizedNetProfitU, splitCode);

      // Algebraic identity:
      // revenueShare - assumedExpenseShare === realizedNetShare + (expectedExpShare - assumedExpShare)
      const realizedRevShare = splitUnits(realizedBaseU, splitCode);
      const projDeservedM_U = realizedRevShare.mauricio - projExpAssumedM_U;
      const projDeservedA_U = realizedRevShare.artmuna - projExpAssumedA_U;

      const expOverrideM_U = projDeservedM_U - realizedNetShare.mauricio;
      const expOverrideA_U = projDeservedA_U - realizedNetShare.artmuna;

      deservedM_U += projDeservedM_U;
      deservedA_U += projDeservedA_U;

      if (isArtmunaClient) {
        artmunaPendingWorkTotalU += receivableU;
        deservedFromArtmunaJobsM_U += projDeservedM_U;
        deservedFromArtmunaJobsA_U += projDeservedA_U;
        const recShare = splitUnits(receivableU, splitCode);
        mauricioPendingFromArtmunaJobsU += recShare.mauricio;
      } else {
        externalReceivableU += receivableU;
        deservedFromProjectsM_U += projDeservedM_U;
        deservedFromProjectsA_U += projDeservedA_U;
        const recShare = splitUnits(receivableU, splitCode);
        mauricioPendingFromExternalU += recShare.mauricio;
        artmunaPendingFromExternalU += recShare.artmuna;
      }

      // Exact net contribution of this project (including its linked expenses) to Mauricio's settlement balance:
      // impactM = projDeservedM - (cashInM - projExpPaidM)
      const netImpactM_U = projDeservedM_U - paidPocketSplit.mauricio + projExpPaidM_U;

      // Determine ArtMuna modality for display clarity
      let artmunaMode = null;
      if (isArtmunaClient) {
        if (receivableU === 0 && paidU > 0) {
          artmunaMode = 'direct'; // Modalidad B: pago directo
        } else if (paidU === 0) {
          artmunaMode = 'offset'; // Modalidad A: cruce total en el cuadre
        } else {
          artmunaMode = 'partial_offset'; // Modalidad A parcial: abono + cruce del saldo
        }
      }

      projectDetails.push({
        id: proj.id,
        date: proj.date,
        name: proj.name,
        clientType: isArtmunaClient ? 'artmuna' : 'external',
        clientName: isArtmunaClient ? 'ArtMuna (Socio)' : (proj.clientName || 'Cliente Externo'),
        quoted: fromUnits(quotedU),
        paid: fromUnits(paidU),
        receivable: fromUnits(receivableU),
        receivedIn: receivedPocket,
        profitSplit: splitCode,
        notes: proj.notes || '',
        artmunaMode: artmunaMode,
        expensesCount: linked.length,
        expensesTotal: fromUnits(projExpTotalU),
        expensesPaidByMauricio: fromUnits(projExpPaidM_U),
        expensesPaidByArtmuna: fromUnits(projExpPaidA_U),
        projectedNetProfit: fromUnits(projectedNetProfitU),
        realizedNetProfit: fromUnits(realizedNetProfitU),
        mauricioProjectedShare: fromUnits(projectedShare.mauricio),
        artmunaProjectedShare: fromUnits(projectedShare.artmuna),
        mauricioRealizedDeserved: fromUnits(projDeservedM_U),
        artmunaRealizedDeserved: fromUnits(projDeservedA_U),
        hasExpenseOverride: expOverrideM_U !== 0,
        expenseOverrideMauricio: fromUnits(expOverrideM_U),
        expenseOverrideArtmuna: fromUnits(expOverrideA_U),
        netImpactToMauricio: fromUnits(netImpactM_U),
        linkedExpenses: linked.map(function (e) {
          return {
            id: e.id,
            concept: e.concept,
            amount: fromUnits(toUnits(e.amount)),
            paidBy: e.paidBy,
            assumedBy: e.assumedBy
          };
        })
      });

      // Build plain-Spanish explanation step for this project
      explanationSteps.push(buildProjectExplanationStep({
        proj: proj,
        isArtmunaClient: isArtmunaClient,
        artmunaMode: artmunaMode,
        quotedU: quotedU,
        paidU: paidU,
        receivableU: receivableU,
        receivedPocket: receivedPocket,
        splitCode: splitCode,
        projExpTotalU: projExpTotalU,
        projExpPaidM_U: projExpPaidM_U,
        projExpPaidA_U: projExpPaidA_U,
        realizedNetProfitU: realizedNetProfitU,
        projDeservedM_U: projDeservedM_U,
        projDeservedA_U: projDeservedA_U,
        paidPocketM_U: paidPocketSplit.mauricio,
        paidPocketA_U: paidPocketSplit.artmuna,
        expOverrideM_U: expOverrideM_U,
        netImpactM_U: netImpactM_U
      }));
    });

    // ---------------------------------------------------------
    // 2. PROCESS GENERAL EXPENSES & PARTNER LOANS
    // ---------------------------------------------------------
    generalExpensesRaw.forEach(function (exp) {
      const amtU = Math.max(0, toUnits(exp.amount));
      const paidBy = exp.paidBy || 'mauricio';
      const assumedBy = exp.assumedBy || 'split';
      const paidSplit = splitUnits(amtU, paidBy);
      const assumedSplit = splitUnits(amtU, assumedBy);

      cashExpensesU += amtU;
      cashOutM_U += paidSplit.mauricio;
      cashOutA_U += paidSplit.artmuna;

      deservedM_U -= assumedSplit.mauricio;
      deservedA_U -= assumedSplit.artmuna;
      generalExpensesAssumedM_U += assumedSplit.mauricio;
      generalExpensesAssumedA_U += assumedSplit.artmuna;

      // Net impact on Mauricio's balance:
      // deservedM changes by -assumedM, heldM changes by -paidM
      // => balanceM = deservedM - heldM changes by (paidM - assumedM)
      const crossMtoA = paidSplit.mauricio - assumedSplit.mauricio;
      if (crossMtoA > 0) {
        artmunaOwedFromExpensesPaidByMauricioU += crossMtoA;
      } else if (crossMtoA < 0) {
        mauricioOwedFromExpensesPaidByArtmunaU += (-crossMtoA);
      }

      expenseDetails.push({
        id: exp.id,
        date: exp.date,
        projectId: null,
        projectName: 'General / Taller / Préstamo',
        projectProfitSplit: null,
        concept: exp.concept,
        notes: exp.notes || '',
        amount: fromUnits(amtU),
        paidBy: paidBy,
        assumedBy: assumedBy,
        isProjectExpense: false,
        differsFromProjectSplit: false,
        crossingToMauricio: fromUnits(crossMtoA),
        crossingLabel: buildExpenseCrossingText(amtU, paidBy, assumedBy)
      });

      explanationSteps.push(buildGeneralExpenseExplanationStep({
        exp: exp,
        amtU: amtU,
        paidBy: paidBy,
        assumedBy: assumedBy,
        crossMtoA: crossMtoA
      }));
    });

    // ---------------------------------------------------------
    // 3. PROCESS INTER-PARTNER SETTLEMENT TRANSFERS
    // ---------------------------------------------------------
    rawTransfers.forEach(function (tr) {
      const amtU = Math.max(0, toUnits(tr.amount));
      const dir = tr.direction || 'artmuna_to_mauricio';
      let impactM_U = 0;

      if (dir === 'artmuna_to_mauricio') {
        // ArtMuna paid Mauricio -> Mauricio holds +amt, ArtMuna holds -amt -> Mauricio's owed balance drops by amt
        transfersNetM_U += amtU;
        transfersNetA_U -= amtU;
        impactM_U = -amtU;
      } else {
        // Mauricio paid ArtMuna -> Mauricio holds -amt, ArtMuna holds +amt -> Mauricio's owed balance rises by amt
        transfersNetM_U -= amtU;
        transfersNetA_U += amtU;
        impactM_U = amtU;
      }

      transferDetails.push({
        id: tr.id,
        date: tr.date,
        direction: dir,
        amount: fromUnits(amtU),
        concept: tr.concept || 'Liquidación mensual',
        notes: tr.notes || '',
        impactToMauricio: fromUnits(impactM_U)
      });

      explanationSteps.push({
        category: 'transfer',
        date: tr.date || '',
        title: tr.concept || 'Transferencia entre socios',
        badge: dir === 'artmuna_to_mauricio' ? 'ArtMuna → Mauricio' : 'Mauricio → ArtMuna',
        impactMauricioU: impactM_U,
        impactMauricio: fromUnits(impactM_U),
        impactArtmuna: fromUnits(-impactM_U),
        textForMauricio: dir === 'artmuna_to_mauricio'
          ? 'ArtMuna ya te transfirió ' + moneyStr(amtU) + ' ("' + (tr.concept || 'Liquidación') + '"), así que se descuenta de lo que te debía.'
          : 'Ya le transferiste ' + moneyStr(amtU) + ' a ArtMuna ("' + (tr.concept || 'Liquidación') + '"), así que se descuenta de lo que le debías.',
        textForArtmuna: dir === 'artmuna_to_mauricio'
          ? 'Ya le transferiste ' + moneyStr(amtU) + ' a Mauricio ("' + (tr.concept || 'Liquidación') + '"), reduciendo el saldo a pagar.'
          : 'Mauricio ya te transfirió ' + moneyStr(amtU) + ' ("' + (tr.concept || 'Liquidación') + '"), reduciendo lo que te debía.',
        detailLine: dir === 'artmuna_to_mauricio'
          ? 'Pago de cierre ya entregado por ArtMuna a Mauricio: ' + moneyStr(amtU)
          : 'Pago de cierre ya entregado por Mauricio a ArtMuna: ' + moneyStr(amtU)
      });
    });

    // ---------------------------------------------------------
    // 4. ASSEMBLE THE 3 ACCOUNTS & FINAL VERDICT
    // ---------------------------------------------------------
    const cajaNetU = cashReceivedU - cashExpensesU;

    const heldM_U = cashInM_U - cashOutM_U + transfersNetM_U;
    const heldA_U = cashInA_U + artmunaPendingWorkTotalU - cashOutA_U + transfersNetA_U;

    const balanceM_U = deservedM_U - heldM_U;
    const balanceA_U = deservedA_U - heldA_U;

    // Pre-transfer settlement (useful to show "Antes de transferencias" vs "Saldo final actual")
    const balanceBeforeTransfersM_U = balanceM_U + transfersNetM_U;

    // Mathematical verification checks
    const zeroSumCheckU = balanceM_U + balanceA_U;
    const totalDeservedU = deservedM_U + deservedA_U;
    const totalHeldU = heldM_U + heldA_U;
    const expectedPoolU = cajaNetU + artmunaPendingWorkTotalU;
    const stepsSumM_U = explanationSteps.reduce(function (acc, s) { return acc + s.impactMauricioU; }, 0);

    const isVerified =
      zeroSumCheckU === 0 &&
      totalDeservedU === expectedPoolU &&
      totalHeldU === expectedPoolU &&
      stepsSumM_U === balanceM_U;

    let verdictStatus = 'settled'; // 'artmuna_pays_mauricio' | 'mauricio_pays_artmuna' | 'settled'
    let verdictAmountU = 0;
    let verdictHeadline = 'Cuentas cuadradas ($0)';
    let verdictSubtext = 'Mauricio y ArtMuna están completamente al día en este mes.';

    if (balanceM_U > 0) {
      verdictStatus = 'artmuna_pays_mauricio';
      verdictAmountU = balanceM_U;
      verdictHeadline = 'ArtMuna debe pasar a Mauricio: ' + moneyStr(balanceM_U);
      verdictSubtext = 'Con esa transferencia, ambos quedan exactamente con la ganancia líquida que les corresponde.';
    } else if (balanceM_U < 0) {
      verdictStatus = 'mauricio_pays_artmuna';
      verdictAmountU = -balanceM_U;
      verdictHeadline = 'Mauricio debe pasar a ArtMuna: ' + moneyStr(-balanceM_U);
      verdictSubtext = 'Con esa transferencia, ambos quedan exactamente con la ganancia líquida que les corresponde.';
    }

    return {
      caja: {
        recibido: fromUnits(cashReceivedU),
        gastosPagados: fromUnits(cashExpensesU),
        saldoNeto: fromUnits(cajaNetU),
        porCobrarExterno: fromUnits(externalReceivableU),
        trabajosArtmunaPendientes: fromUnits(artmunaPendingWorkTotalU)
      },
      mauricio: {
        correspondeNeto: fromUnits(deservedM_U),
        correspondeProyectosExternos: fromUnits(deservedFromProjectsM_U),
        correspondeTrabajosArtmuna: fromUnits(deservedFromArtmunaJobsM_U),
        gastosGeneralesAsumidos: fromUnits(generalExpensesAssumedM_U),
        cobrosRecibidos: fromUnits(cashInM_U),
        gastosPagadosBolsillo: fromUnits(cashOutM_U),
        transferenciasNetas: fromUnits(transfersNetM_U),
        tieneEnBolsillo: fromUnits(heldM_U),
        balanceCuadre: fromUnits(balanceM_U),
        porCobrarTrabajosArtmuna: fromUnits(mauricioPendingFromArtmunaJobsU),
        porCobrarExterno: fromUnits(mauricioPendingFromExternalU),
        porCobrarTotal: fromUnits(mauricioPendingFromArtmunaJobsU + mauricioPendingFromExternalU),
        gastosQueLeDebeArtmuna: fromUnits(artmunaOwedFromExpensesPaidByMauricioU)
      },
      artmuna: {
        correspondeNeto: fromUnits(deservedA_U),
        correspondeProyectosExternos: fromUnits(deservedFromProjectsA_U),
        correspondeTrabajosArtmuna: fromUnits(deservedFromArtmunaJobsA_U),
        gastosGeneralesAsumidos: fromUnits(generalExpensesAssumedA_U),
        cobrosRecibidos: fromUnits(cashInA_U),
        trabajosPendientesEncargados: fromUnits(artmunaPendingWorkTotalU),
        gastosPagadosBolsillo: fromUnits(cashOutA_U),
        transferenciasNetas: fromUnits(transfersNetA_U),
        retieneEnBolsillo: fromUnits(heldA_U),
        balanceCuadre: fromUnits(balanceA_U),
        pendienteTrabajosEncargados: fromUnits(artmunaPendingWorkTotalU),
        pendienteGastosAsumidosPorMauricio: fromUnits(artmunaOwedFromExpensesPaidByMauricioU),
        pendienteTotalDetalle: fromUnits(artmunaPendingWorkTotalU + artmunaOwedFromExpensesPaidByMauricioU),
        porCobrarExterno: fromUnits(artmunaPendingFromExternalU),
        gastosQueLeDebeMauricio: fromUnits(mauricioOwedFromExpensesPaidByArtmunaU)
      },
      verdict: {
        status: verdictStatus,
        amount: fromUnits(verdictAmountU),
        headline: verdictHeadline,
        subtext: verdictSubtext,
        balanceBeforeTransfersMauricio: fromUnits(balanceBeforeTransfersM_U),
        totalTransfersAbs: fromUnits(
          rawTransfers.reduce(function (a, t) { return a + Math.max(0, toUnits(t.amount)); }, 0)
        )
      },
      verification: {
        isValid: isVerified,
        zeroSumDifference: fromUnits(zeroSumCheckU),
        totalDeserved: fromUnits(totalDeservedU),
        totalHeld: fromUnits(totalHeldU),
        expectedPool: fromUnits(expectedPoolU),
        stepsSumMauricio: fromUnits(stepsSumM_U),
        balanceMauricio: fromUnits(balanceM_U),
        balanceArtmuna: fromUnits(balanceA_U)
      },
      projects: projectDetails,
      expenses: expenseDetails,
      transfers: transferDetails,
      explanationSteps: explanationSteps
    };
  }

  function describeExpensePayers(totalU, paidM_U, paidA_U) {
    if (totalU <= 0) return 'sin gastos';
    if (paidM_U > 0 && paidA_U > 0) {
      return 'pagó Mauricio ' + moneyStr(paidM_U) + ' y ArtMuna ' + moneyStr(paidA_U);
    }
    if (paidM_U > 0) {
      return 'los pagó Mauricio de su bolsillo';
    }
    if (paidA_U > 0) {
      return 'los pagó ArtMuna de su bolsillo';
    }
    return 'sin pago registrado';
  }

  function buildExpenseCrossingText(amtU, paidBy, assumedBy) {
    const paidSplit = splitUnits(amtU, paidBy);
    const assumedSplit = splitUnits(amtU, assumedBy);
    const diff = paidSplit.mauricio - assumedSplit.mauricio;

    if (diff > 0) {
      return 'ArtMuna le debe ' + moneyStr(diff) + ' a Mauricio';
    }
    if (diff < 0) {
      return 'Mauricio le debe ' + moneyStr(-diff) + ' a ArtMuna';
    }
    return 'Sin cruce ($0)';
  }

  function buildProjectExplanationStep(ctx) {
    const name = ctx.proj.name || 'Proyecto sin nombre';
    const impactM = ctx.netImpactM_U;
    let textM = '';
    let textA = '';
    let detailLine = '';
    let badge = labelSplit(ctx.splitCode);

    if (ctx.isArtmunaClient) {
      if (ctx.artmunaMode === 'direct') {
        badge = 'ArtMuna · Pago directo';
        textM = 'Encargo de ArtMuna "' + name + '" (' + moneyStr(ctx.quotedU) + ', ' + labelSplit(ctx.splitCode) + '): ArtMuna lo pagó directo';
        if (ctx.receivedPocket === 'mauricio' && impactM === 0) {
          textM += ' a tu bolsillo, así que quedó saldado en el acto ($0).';
          textA = 'Encargo "' + name + '" (' + moneyStr(ctx.quotedU) + '): lo pagaste directo a Mauricio, así que quedó saldado en el acto ($0).';
        } else {
          textM += ' (entró a ' + labelPocketShort(ctx.receivedPocket) + '). Ajuste neto en el cuadre: ' + moneyStr(impactM, true) + '.';
          textA = 'Encargo "' + name + '" (' + moneyStr(ctx.quotedU) + '): pago registrado en ' + labelPocketShort(ctx.receivedPocket) + '. Ajuste neto: ' + moneyStr(-impactM, true) + '.';
        }
      } else {
        badge = 'ArtMuna · Cruce en cuadre';
        const paidNote = ctx.paidU > 0 ? ' (ya abonó ' + moneyStr(ctx.paidU) + ', queda pendiente ' + moneyStr(ctx.receivableU) + ')' : ' (sin abono previo, entra completo al cuadre)';
        const expNote = ctx.projExpTotalU > 0 ? ' · gastos del proyecto ' + moneyStr(ctx.projExpTotalU) : '';
        textM = 'Encargo de ArtMuna "' + name + '" por ' + moneyStr(ctx.quotedU) + ' (' + labelSplit(ctx.splitCode) + ')' + paidNote + expNote + '. ';
        textA = 'Trabajo encargado a Mauricio "' + name + '" por ' + moneyStr(ctx.quotedU) + ' (' + labelSplit(ctx.splitCode) + ')' + paidNote + expNote + '. ';

        if (impactM > 0) {
          textM += 'ArtMuna suma ' + moneyStr(impactM) + ' a tu favor en el cuadre.';
          textA += 'Se descuenta ' + moneyStr(impactM) + ' de tu parte (o se suma a lo que debes pasar a Mauricio).';
        } else if (impactM < 0) {
          textM += 'Ajuste neto a favor de ArtMuna: ' + moneyStr(-impactM) + '.';
          textA += 'Ajuste neto a tu favor: ' + moneyStr(-impactM) + '.';
        } else {
          textM += 'Quedó compensado en $0.';
          textA += 'Quedó compensado en $0.';
        }
      }
      detailLine = 'Cotizado: ' + moneyStr(ctx.quotedU) +
        ' · Abonado: ' + moneyStr(ctx.paidU) +
        ' · Gastos: ' + moneyStr(ctx.projExpTotalU) +
        ' · Ganancia líquida: ' + moneyStr(ctx.realizedNetProfitU);
    } else {
      // External client
      const clientStr = ctx.proj.clientName ? ' (' + ctx.proj.clientName + ')' : '';
      const partialNote = ctx.receivableU > 0
        ? ' (cobrado hoy ' + moneyStr(ctx.paidU) + '; faltan ' + moneyStr(ctx.receivableU) + ' por cobrar al cliente)'
        : ' (cobrado completo ' + moneyStr(ctx.paidU) + ')';

      const expPayerText = describeExpensePayers(ctx.projExpTotalU, ctx.projExpPaidM_U, ctx.projExpPaidA_U);
      const collectorText = ctx.paidU > 0 ? 'entró a ' + labelPocketShort(ctx.receivedPocket) : 'sin abono aún';

      // Explicit breakdown of transfer components (reimbursement + profit share) when one partner collected
      let transferReasonM = '';
      let transferReasonA = '';
      if (impactM < 0 && ctx.paidPocketA_U === 0 && ctx.projExpPaidA_U > 0) {
        transferReasonM = ' (' + moneyStr(ctx.projExpPaidA_U) + ' que ArtMuna puso de gastos + ' + moneyStr(ctx.projDeservedA_U) + ' de su ganancia)';
        transferReasonA = ' (' + moneyStr(ctx.projExpPaidA_U) + ' que pusiste de gastos + ' + moneyStr(ctx.projDeservedA_U) + ' de tu ganancia)';
      } else if (impactM > 0 && ctx.paidPocketM_U === 0 && ctx.projExpPaidM_U > 0) {
        transferReasonM = ' (' + moneyStr(ctx.projExpPaidM_U) + ' que pusiste de gastos + ' + moneyStr(ctx.projDeservedM_U) + ' de tu ganancia)';
        transferReasonA = ' (' + moneyStr(ctx.projExpPaidM_U) + ' que Mauricio puso de gastos + ' + moneyStr(ctx.projDeservedM_U) + ' de su ganancia)';
      }

      const endResultNote = ' Así ambos quedan con su ganancia líquida exacta: Mauricio ' +
        moneyStr(ctx.projDeservedM_U, true) + ' y ArtMuna ' + moneyStr(ctx.projDeservedA_U, true) + '.';

      const partsM = [];
      partsM.push('Por "' + name + '"' + clientStr + partialNote);
      if (ctx.projExpTotalU > 0) {
        partsM.push('gastos de ' + moneyStr(ctx.projExpTotalU) + ' (' + expPayerText + '), dejando ganancia líquida de ' + moneyStr(ctx.realizedNetProfitU));
      } else {
        partsM.push('ganancia líquida de ' + moneyStr(ctx.realizedNetProfitU));
      }
      partsM.push('a ti te correspondían ' + moneyStr(ctx.projDeservedM_U) + ' (' + labelSplit(ctx.splitCode) + ')');
      if (ctx.paidPocketM_U > 0) {
        partsM.push('recibiste ' + moneyStr(ctx.paidPocketM_U) + ' en tu bolsillo');
      } else if (ctx.paidPocketA_U > 0) {
        partsM.push('el cobro entró a ArtMuna');
      }
      if (ctx.expOverrideM_U !== 0) {
        partsM.push('con ajuste de gasto asignado (' + moneyStr(ctx.expOverrideM_U, true) + ')');
      }

      let conclusionM = '→ queda en $0.';
      if (impactM > 0) conclusionM = '→ ArtMuna te debe ' + moneyStr(impactM) + transferReasonM + '.' + endResultNote;
      if (impactM < 0) conclusionM = '→ le debes pasar ' + moneyStr(-impactM) + ' a ArtMuna' + transferReasonM + '.' + endResultNote;
      textM = partsM.join(', ') + ' ' + conclusionM;

      const partsA = [];
      partsA.push('Por "' + name + '"' + clientStr + partialNote);
      if (ctx.projExpTotalU > 0) {
        partsA.push('gastos de ' + moneyStr(ctx.projExpTotalU) + ' (' + expPayerText + '), dejando ganancia líquida de ' + moneyStr(ctx.realizedNetProfitU));
      } else {
        partsA.push('ganancia líquida de ' + moneyStr(ctx.realizedNetProfitU));
      }
      partsA.push('a ArtMuna le correspondían ' + moneyStr(ctx.projDeservedA_U) + ' (' + labelSplit(ctx.splitCode) + ')');
      if (ctx.paidPocketA_U > 0) {
        partsA.push('recibió ' + moneyStr(ctx.paidPocketA_U) + ' en su bolsillo');
      } else if (ctx.paidPocketM_U > 0) {
        partsA.push('el cobro entró a Mauricio');
      }
      let conclusionA = '→ queda en $0.';
      if (-impactM > 0) conclusionA = '→ Mauricio le debe pasar ' + moneyStr(-impactM) + transferReasonA + '.' + endResultNote;
      if (-impactM < 0) conclusionA = '→ ArtMuna debe pasar ' + moneyStr(impactM) + ' a Mauricio' + transferReasonA + '.' + endResultNote;
      textA = partsA.join(', ') + ' ' + conclusionA;

      detailLine = 'Cobrado: ' + moneyStr(ctx.paidU) + ' (' + collectorText + ')' +
        ' · Gastos: ' + moneyStr(ctx.projExpTotalU) + (ctx.projExpTotalU > 0 ? ' (' + expPayerText + ')' : '') +
        ' · Ganancia líquida: ' + moneyStr(ctx.realizedNetProfitU) +
        (ctx.receivableU > 0 ? ' · Por cobrar externo: ' + moneyStr(ctx.receivableU) : '');
    }

    return {
      category: ctx.isArtmunaClient ? 'artmuna_job' : 'project',
      date: ctx.proj.date || '',
      title: name,
      badge: badge,
      impactMauricioU: impactM,
      impactMauricio: fromUnits(impactM),
      impactArtmuna: fromUnits(-impactM),
      textForMauricio: textM,
      textForArtmuna: textA,
      detailLine: detailLine
    };
  }

  function buildGeneralExpenseExplanationStep(ctx) {
    const concept = ctx.exp.concept || 'Gasto general';
    const amtStr = moneyStr(ctx.amtU);
    const cross = ctx.crossMtoA;
    const paidLabel = labelPocketShort(ctx.paidBy);
    const assumedLabel = labelAssumed(ctx.assumedBy);

    let textM = '';
    let textA = '';

    if (cross > 0) {
      textM = 'Pagaste ' + amtStr + ' de "' + concept + '" (salió de ' + paidLabel + ', correspondía ' + assumedLabel + ') → ArtMuna te debe ' + moneyStr(cross) + '.';
      textA = 'Mauricio pagó ' + amtStr + ' de "' + concept + '" (correspondía ' + assumedLabel + ') → le debes ' + moneyStr(cross) + ' a Mauricio.';
    } else if (cross < 0) {
      textM = 'ArtMuna pagó ' + amtStr + ' de "' + concept + '" (correspondía ' + assumedLabel + ') → le debes ' + moneyStr(-cross) + ' a ArtMuna.';
      textA = 'Pagaste ' + amtStr + ' de "' + concept + '" (salió de ' + paidLabel + ', correspondía ' + assumedLabel + ') → Mauricio te debe ' + moneyStr(-cross) + '.';
    } else {
      textM = 'Gasto "' + concept + '" por ' + amtStr + ' (salió de ' + paidLabel + ', correspondía ' + assumedLabel + ') → sin cruce entre socios ($0).';
      textA = textM;
    }

    return {
      category: 'expense',
      date: ctx.exp.date || '',
      title: concept,
      badge: 'Gasto general · ' + assumedLabel,
      impactMauricioU: cross,
      impactMauricio: fromUnits(cross),
      impactArtmuna: fromUnits(-cross),
      textForMauricio: textM,
      textForArtmuna: textA,
      detailLine: 'Monto: ' + amtStr + ' · Pagó: ' + paidLabel + ' · Corresponde: ' + assumedLabel
    };
  }

  /**
   * Live helper for the Expense form preview before saving.
   */
  function previewExpenseCrossing(amount, paidBy, assumedBy) {
    const amtU = Math.max(0, toUnits(amount));
    const paidSplit = splitUnits(amtU, paidBy || 'mauricio');
    const assumedSplit = splitUnits(amtU, assumedBy || 'split');
    const diffM = paidSplit.mauricio - assumedSplit.mauricio;

    if (amtU === 0) {
      return {
        amount: 0,
        direction: 'none',
        text: 'Ingresa el monto para ver si genera cruce automático entre bolsillos.'
      };
    }
    if (diffM > 0) {
      return {
        amount: fromUnits(diffM),
        direction: 'artmuna_to_mauricio',
        text: 'Cruce automático: ArtMuna le deberá ' + moneyStr(diffM) + ' a Mauricio en el cuadre.'
      };
    }
    if (diffM < 0) {
      return {
        amount: fromUnits(-diffM),
        direction: 'mauricio_to_artmuna',
        text: 'Cruce automático: Mauricio le deberá ' + moneyStr(-diffM) + ' a ArtMuna en el cuadre.'
      };
    }
    return {
      amount: 0,
      direction: 'none',
      text: 'Sin cruce entre socios: cada bolsillo pagó exactamente lo que le correspondía ($0).'
    };
  }

  AF.Engine = {
    UNIT_SCALE: UNIT_SCALE,
    toUnits: toUnits,
    fromUnits: fromUnits,
    splitUnits: splitUnits,
    calculateMonthSummary: calculateMonthSummary,
    previewExpenseCrossing: previewExpenseCrossing
  };
})(window);
