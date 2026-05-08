import { useMemo, useState } from 'react'
import './App.css'
import {
  clampMoney,
  type CreditCard,
  type InstallmentPlan,
  optimizeRefinance,
} from './optimizer'

const demoCards: CreditCard[] = [
  {
    id: 'card-a',
    name: '招商 Bank A',
    totalLimit: 120000,
    usedLimit: 104000,
    refinanceRateMonthly: 0.005,
    refinanceTermMonths: 24,
    transferFeeRate: 0.01,
    enabledForRefinance: true,
  },
  {
    id: 'card-b',
    name: '中信 Bank B',
    totalLimit: 90000,
    usedLimit: 54000,
    refinanceRateMonthly: 0.0042,
    refinanceTermMonths: 18,
    transferFeeRate: 0.008,
    enabledForRefinance: true,
  },
  {
    id: 'card-c',
    name: '平安 Bank C',
    totalLimit: 70000,
    usedLimit: 64000,
    refinanceRateMonthly: 0.0075,
    refinanceTermMonths: 24,
    transferFeeRate: 0.012,
    enabledForRefinance: true,
  },
  {
    id: 'card-d',
    name: '建行 Bank D',
    totalLimit: 110000,
    usedLimit: 98000,
    refinanceRateMonthly: 0.0038,
    refinanceTermMonths: 12,
    transferFeeRate: 0,
    enabledForRefinance: true,
  },
]

const demoPlans: InstallmentPlan[] = [
  {
    id: 'plan-1',
    cardId: 'card-c',
    name: '笔记本分期',
    principalRemaining: 18000,
    rateMonthly: 0.011,
    monthsRemaining: 15,
  },
  {
    id: 'plan-2',
    cardId: 'card-a',
    name: '家电分期',
    principalRemaining: 26000,
    rateMonthly: 0.009,
    monthsRemaining: 22,
  },
  {
    id: 'plan-3',
    cardId: 'card-b',
    name: '旅游分期',
    principalRemaining: 12000,
    rateMonthly: 0.0105,
    monthsRemaining: 10,
  },
  {
    id: 'plan-4',
    cardId: 'card-c',
    name: '教育分期',
    principalRemaining: 30000,
    rateMonthly: 0.012,
    monthsRemaining: 20,
  },
]

function toCurrency(value: number): string {
  return value.toLocaleString('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    maximumFractionDigits: 2,
  })
}

function toPercent(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`
}

function App() {
  const [cards, setCards] = useState<CreditCard[]>(demoCards)
  const [plans, setPlans] = useState<InstallmentPlan[]>(demoPlans)
  const [monthlyBudget, setMonthlyBudget] = useState(18000)
  const [lastRunAt, setLastRunAt] = useState(0)

  const result = useMemo(() => {
    if (lastRunAt === 0) {
      return null
    }

    return optimizeRefinance(cards, plans)
  }, [cards, plans, lastRunAt])

  const cardNameById = useMemo(() => {
    const map = new Map<string, string>()
    cards.forEach((card) => map.set(card.id, card.name))
    return map
  }, [cards])

  const runOptimization = () => {
    setLastRunAt(Date.now())
  }

  const updateCard = <K extends keyof CreditCard>(cardId: string, key: K, value: CreditCard[K]) => {
    setCards((prev) =>
      prev.map((card) => {
        if (card.id !== cardId) {
          return card
        }

        return { ...card, [key]: value }
      }),
    )
  }

  const updatePlan = <K extends keyof InstallmentPlan>(
    planId: string,
    key: K,
    value: InstallmentPlan[K],
  ) => {
    setPlans((prev) =>
      prev.map((plan) => {
        if (plan.id !== planId) {
          return plan
        }

        return { ...plan, [key]: value }
      }),
    )
  }

  const addCard = () => {
    const sequence = cards.length + 1
    setCards((prev) => [
      ...prev,
      {
        id: `card-${Date.now()}`,
        name: `新卡 ${sequence}`,
        totalLimit: 60000,
        usedLimit: 20000,
        refinanceRateMonthly: 0.005,
        refinanceTermMonths: 12,
        transferFeeRate: 0,
        enabledForRefinance: true,
      },
    ])
  }

  const addPlan = () => {
    if (cards.length === 0) {
      return
    }

    setPlans((prev) => [
      ...prev,
      {
        id: `plan-${Date.now()}`,
        cardId: cards[0].id,
        name: `新分期 ${prev.length + 1}`,
        principalRemaining: 10000,
        rateMonthly: 0.009,
        monthsRemaining: 12,
      },
    ])
  }

  const removeCard = (cardId: string) => {
    setCards((prev) => prev.filter((card) => card.id !== cardId))
    setPlans((prev) => prev.filter((plan) => plan.cardId !== cardId))
  }

  const removePlan = (planId: string) => {
    setPlans((prev) => prev.filter((plan) => plan.id !== planId))
  }

  const sumAvailableLimit = cards.reduce(
    (sum, card) => sum + clampMoney(Math.max(0, card.totalLimit - card.usedLimit)),
    0,
  )

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <p className="kicker">Credit Rebalance Lab</p>
        <h1>信用卡还款优化器</h1>
        <p className="subtitle">
          记录每张卡的额度与分期计划，自动计算是否值得用低利率额度置换高利率分期，输出总节省利息与每月现金流变化。
        </p>
        <div className="stats-grid">
          <article>
            <h2>卡片数量</h2>
            <strong>{cards.length}</strong>
          </article>
          <article>
            <h2>分期笔数</h2>
            <strong>{plans.length}</strong>
          </article>
          <article>
            <h2>可用额度总计</h2>
            <strong>{toCurrency(sumAvailableLimit)}</strong>
          </article>
        </div>
      </section>

      <section className="content-panel">
        <header className="panel-header">
          <h2>信用卡列表</h2>
          <button type="button" onClick={addCard}>
            新增信用卡
          </button>
        </header>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>名称</th>
                <th>总额度</th>
                <th>已用额度</th>
                <th>置换月利率</th>
                <th>置换期数</th>
                <th>手续费率</th>
                <th>可置换</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {cards.map((card) => (
                <tr key={card.id}>
                  <td>
                    <input
                      value={card.name}
                      onChange={(event) => updateCard(card.id, 'name', event.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={card.totalLimit}
                      onChange={(event) => updateCard(card.id, 'totalLimit', Number(event.target.value) || 0)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={card.usedLimit}
                      onChange={(event) => updateCard(card.id, 'usedLimit', Number(event.target.value) || 0)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.0001"
                      value={card.refinanceRateMonthly}
                      onChange={(event) =>
                        updateCard(card.id, 'refinanceRateMonthly', Number(event.target.value) || 0)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={card.refinanceTermMonths}
                      onChange={(event) =>
                        updateCard(card.id, 'refinanceTermMonths', Math.max(1, Number(event.target.value) || 1))
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.0001"
                      value={card.transferFeeRate}
                      onChange={(event) => updateCard(card.id, 'transferFeeRate', Number(event.target.value) || 0)}
                    />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={card.enabledForRefinance}
                      onChange={(event) =>
                        updateCard(card.id, 'enabledForRefinance', event.target.checked)
                      }
                    />
                  </td>
                  <td>
                    <button type="button" className="danger" onClick={() => removeCard(card.id)}>
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="content-panel">
        <header className="panel-header">
          <h2>分期计划列表</h2>
          <button type="button" onClick={addPlan}>
            新增分期
          </button>
        </header>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>名称</th>
                <th>所属卡</th>
                <th>剩余本金</th>
                <th>月利率</th>
                <th>剩余期数</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.id}>
                  <td>
                    <input
                      value={plan.name}
                      onChange={(event) => updatePlan(plan.id, 'name', event.target.value)}
                    />
                  </td>
                  <td>
                    <select
                      value={plan.cardId}
                      onChange={(event) => updatePlan(plan.id, 'cardId', event.target.value)}
                    >
                      {cards.map((card) => (
                        <option key={card.id} value={card.id}>
                          {card.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input
                      type="number"
                      value={plan.principalRemaining}
                      onChange={(event) =>
                        updatePlan(plan.id, 'principalRemaining', Number(event.target.value) || 0)
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      step="0.0001"
                      value={plan.rateMonthly}
                      onChange={(event) => updatePlan(plan.id, 'rateMonthly', Number(event.target.value) || 0)}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      value={plan.monthsRemaining}
                      onChange={(event) =>
                        updatePlan(plan.id, 'monthsRemaining', Math.max(1, Number(event.target.value) || 1))
                      }
                    />
                  </td>
                  <td>
                    <button type="button" className="danger" onClick={() => removePlan(plan.id)}>
                      删除
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="cta-panel">
        <div className="budget-input">
          <label htmlFor="budget">每月可承担还款预算</label>
          <input
            id="budget"
            type="number"
            value={monthlyBudget}
            onChange={(event) => setMonthlyBudget(Number(event.target.value) || 0)}
          />
        </div>
        <button type="button" className="primary" onClick={runOptimization}>
          计算最优置换
        </button>
      </section>

      {result ? (
        <section className="result-panel">
          <header>
            <h2>优化结果</h2>
            <p>若净节省大于 0，说明当前置换策略在总成本上更优。</p>
          </header>

          <div className="result-metrics">
            <article>
              <h3>置换本金总额</h3>
              <strong>{toCurrency(result.totalAmountMoved)}</strong>
            </article>
            <article>
              <h3>预计总节省</h3>
              <strong>{toCurrency(result.totalNetSaving)}</strong>
            </article>
            <article>
              <h3>手续费总计</h3>
              <strong>{toCurrency(result.totalTransferFee)}</strong>
            </article>
            <article>
              <h3>月供变化</h3>
              <strong>{toCurrency(result.monthlyPaymentAfter - result.monthlyPaymentBefore)}</strong>
            </article>
          </div>

          <div className="budget-check">
            <p>
              置换前每月还款: <b>{toCurrency(result.monthlyPaymentBefore)}</b>
            </p>
            <p>
              置换后每月还款: <b>{toCurrency(result.monthlyPaymentAfter)}</b>
            </p>
            <p className={result.monthlyPaymentAfter <= monthlyBudget ? 'ok' : 'warn'}>
              预算校验: {result.monthlyPaymentAfter <= monthlyBudget ? '可承受' : '超出预算，请调整'}
            </p>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>分期</th>
                  <th>从</th>
                  <th>到</th>
                  <th>置换金额</th>
                  <th>原利息</th>
                  <th>新利息</th>
                  <th>手续费</th>
                  <th>净节省</th>
                  <th>新卡利率</th>
                </tr>
              </thead>
              <tbody>
                {result.moves.map((move) => {
                  const toCard = cards.find((card) => card.id === move.toCardId)
                  return (
                    <tr key={`${move.planId}-${move.toCardId}-${move.amount}`}>
                      <td>{move.planName}</td>
                      <td>{cardNameById.get(move.fromCardId) ?? move.fromCardId}</td>
                      <td>{cardNameById.get(move.toCardId) ?? move.toCardId}</td>
                      <td>{toCurrency(move.amount)}</td>
                      <td>{toCurrency(move.oldInterest)}</td>
                      <td>{toCurrency(move.newInterest)}</td>
                      <td>{toCurrency(move.transferFee)}</td>
                      <td>{toCurrency(move.netSaving)}</td>
                      <td>{toCard ? toPercent(toCard.refinanceRateMonthly) : '-'}</td>
                    </tr>
                  )
                })}
                {result.moves.length === 0 ? (
                  <tr>
                    <td colSpan={9}>当前数据下无可获利置换，建议等待更低利率活动或增加可用额度。</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </main>
  )
}

export default App
