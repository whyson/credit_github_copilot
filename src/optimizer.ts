export type CreditCard = {
  id: string
  name: string
  totalLimit: number
  usedLimit: number
  refinanceRateMonthly: number
  refinanceTermMonths: number
  transferFeeRate: number
  enabledForRefinance: boolean
}

export type InstallmentPlan = {
  id: string
  cardId: string
  name: string
  principalRemaining: number
  rateMonthly: number
  monthsRemaining: number
}

export type RefinanceMove = {
  planId: string
  planName: string
  fromCardId: string
  toCardId: string
  amount: number
  oldInterest: number
  newInterest: number
  transferFee: number
  netSaving: number
  oldMonthlyPayment: number
  newMonthlyPayment: number
}

export type OptimizationResult = {
  moves: RefinanceMove[]
  totalAmountMoved: number
  totalNetSaving: number
  totalOldInterest: number
  totalNewInterest: number
  totalTransferFee: number
  monthlyPaymentBefore: number
  monthlyPaymentAfter: number
}

const EPSILON = 1e-6

export function clampMoney(value: number): number {
  if (!Number.isFinite(value)) {
    return 0
  }

  return Math.max(0, Math.round(value * 100) / 100)
}

export function monthlyPayment(principal: number, rateMonthly: number, months: number): number {
  if (principal <= 0 || months <= 0) {
    return 0
  }

  if (rateMonthly <= EPSILON) {
    return principal / months
  }

  const factor = Math.pow(1 + rateMonthly, months)
  return (principal * rateMonthly * factor) / (factor - 1)
}

export function totalInterest(principal: number, rateMonthly: number, months: number): number {
  if (principal <= 0 || months <= 0) {
    return 0
  }

  return monthlyPayment(principal, rateMonthly, months) * months - principal
}

type Candidate = {
  planIdx: number
  toCardIdx: number
  savingPerYuan: number
}

export function optimizeRefinance(cards: CreditCard[], plans: InstallmentPlan[]): OptimizationResult {
  const safeCards = cards.map((card) => ({
    ...card,
    totalLimit: clampMoney(card.totalLimit),
    usedLimit: clampMoney(card.usedLimit),
    refinanceRateMonthly: Math.max(0, card.refinanceRateMonthly),
    refinanceTermMonths: Math.max(1, Math.floor(card.refinanceTermMonths)),
    transferFeeRate: Math.max(0, card.transferFeeRate),
  }))

  const safePlans = plans
    .filter((plan) => plan.principalRemaining > EPSILON && plan.monthsRemaining > 0)
    .map((plan) => ({
      ...plan,
      principalRemaining: clampMoney(plan.principalRemaining),
      rateMonthly: Math.max(0, plan.rateMonthly),
      monthsRemaining: Math.max(1, Math.floor(plan.monthsRemaining)),
    }))

  const availableByCard = new Map<string, number>()
  safeCards.forEach((card) => {
    availableByCard.set(card.id, Math.max(0, card.totalLimit - card.usedLimit))
  })

  const remainingByPlan = new Map<string, number>()
  safePlans.forEach((plan) => remainingByPlan.set(plan.id, plan.principalRemaining))

  const cardIndexById = new Map(safeCards.map((card, idx) => [card.id, idx]))
  const moves: RefinanceMove[] = []

  let iteration = 0
  while (iteration < 1000) {
    iteration += 1

    const candidates: Candidate[] = []

    for (let planIdx = 0; planIdx < safePlans.length; planIdx += 1) {
      const plan = safePlans[planIdx]
      const remaining = remainingByPlan.get(plan.id) ?? 0
      if (remaining <= EPSILON) {
        continue
      }

      const fromCardIdx = cardIndexById.get(plan.cardId)
      if (fromCardIdx === undefined) {
        continue
      }

      const oldInterestPerYuan = totalInterest(1, plan.rateMonthly, plan.monthsRemaining)

      for (let toCardIdx = 0; toCardIdx < safeCards.length; toCardIdx += 1) {
        const toCard = safeCards[toCardIdx]
        if (!toCard.enabledForRefinance) {
          continue
        }

        if (toCard.id === plan.cardId) {
          continue
        }

        const available = availableByCard.get(toCard.id) ?? 0
        if (available <= EPSILON) {
          continue
        }

        const newInterestPerYuan = totalInterest(1, toCard.refinanceRateMonthly, toCard.refinanceTermMonths)
        const transferFeePerYuan = toCard.transferFeeRate
        const savingPerYuan = oldInterestPerYuan - newInterestPerYuan - transferFeePerYuan

        if (savingPerYuan > EPSILON) {
          candidates.push({
            planIdx,
            toCardIdx,
            savingPerYuan,
          })
        }
      }
    }

    if (candidates.length === 0) {
      break
    }

    candidates.sort((a, b) => b.savingPerYuan - a.savingPerYuan)
    const best = candidates[0]
    const plan = safePlans[best.planIdx]
    const toCard = safeCards[best.toCardIdx]
    const fromCard = safeCards[cardIndexById.get(plan.cardId)!]

    const planRemaining = remainingByPlan.get(plan.id) ?? 0
    const toCardAvailable = availableByCard.get(toCard.id) ?? 0
    const amount = clampMoney(Math.min(planRemaining, toCardAvailable))

    if (amount <= EPSILON) {
      break
    }

    const oldInterest = totalInterest(amount, plan.rateMonthly, plan.monthsRemaining)
    const newInterest = totalInterest(amount, toCard.refinanceRateMonthly, toCard.refinanceTermMonths)
    const transferFee = amount * toCard.transferFeeRate
    const netSaving = oldInterest - newInterest - transferFee

    if (netSaving <= EPSILON) {
      break
    }

    const oldMonthlyPayment = monthlyPayment(amount, plan.rateMonthly, plan.monthsRemaining)
    const newMonthlyPayment = monthlyPayment(amount, toCard.refinanceRateMonthly, toCard.refinanceTermMonths)

    moves.push({
      planId: plan.id,
      planName: plan.name,
      fromCardId: fromCard.id,
      toCardId: toCard.id,
      amount: clampMoney(amount),
      oldInterest: clampMoney(oldInterest),
      newInterest: clampMoney(newInterest),
      transferFee: clampMoney(transferFee),
      netSaving: clampMoney(netSaving),
      oldMonthlyPayment: clampMoney(oldMonthlyPayment),
      newMonthlyPayment: clampMoney(newMonthlyPayment),
    })

    remainingByPlan.set(plan.id, clampMoney(planRemaining - amount))
    availableByCard.set(toCard.id, clampMoney(toCardAvailable - amount))

    const fromCardAvailable = availableByCard.get(fromCard.id) ?? 0
    availableByCard.set(fromCard.id, clampMoney(fromCardAvailable + amount))
  }

  const monthlyPaymentBefore = safePlans.reduce(
    (sum, plan) => sum + monthlyPayment(plan.principalRemaining, plan.rateMonthly, plan.monthsRemaining),
    0,
  )

  const movedByPlan = new Map<string, number>()
  for (const move of moves) {
    movedByPlan.set(move.planId, (movedByPlan.get(move.planId) ?? 0) + move.amount)
  }

  const monthlyPaymentAfterUnmoved = safePlans.reduce((sum, plan) => {
    const moved = movedByPlan.get(plan.id) ?? 0
    const unmoved = clampMoney(Math.max(0, plan.principalRemaining - moved))
    return sum + monthlyPayment(unmoved, plan.rateMonthly, plan.monthsRemaining)
  }, 0)

  const monthlyPaymentAfterMoved = moves.reduce((sum, move) => sum + move.newMonthlyPayment, 0)
  const monthlyPaymentAfter = monthlyPaymentAfterUnmoved + monthlyPaymentAfterMoved

  return {
    moves,
    totalAmountMoved: clampMoney(moves.reduce((sum, move) => sum + move.amount, 0)),
    totalNetSaving: clampMoney(moves.reduce((sum, move) => sum + move.netSaving, 0)),
    totalOldInterest: clampMoney(moves.reduce((sum, move) => sum + move.oldInterest, 0)),
    totalNewInterest: clampMoney(moves.reduce((sum, move) => sum + move.newInterest, 0)),
    totalTransferFee: clampMoney(moves.reduce((sum, move) => sum + move.transferFee, 0)),
    monthlyPaymentBefore: clampMoney(monthlyPaymentBefore),
    monthlyPaymentAfter: clampMoney(monthlyPaymentAfter),
  }
}