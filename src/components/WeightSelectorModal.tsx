import * as React from 'react'
import { Scale, Hash, X, Check, Tag } from 'lucide-react'
import type { PortalProduct, PortalStoreThemeConfig } from '../types/portal.types'
import {
  canPortalProductSellByUnit,
  formatCurrency,
  formatKgDecimalPtBr,
  formatProductWeight,
  resolveEffectiveProductPrice,
  resolvePortalStoreWeightConfig,
} from '../utils/portalFormatters'

interface WeightSelectorModalProps {
  product: PortalProduct | null
  initialWeightKg?: number
  initialSelectedUnits?: number | null
  themeConfig?: PortalStoreThemeConfig | null
  onClose: () => void
  onConfirm: (weightInKg: number, meta?: { selectedUnits?: number | null }) => void
}

const PRESET_GRAMS = [100, 150, 200, 250, 300, 500, 750, 1000, 1500, 2000]
const PRESET_KG_ONLY = [0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1, 1.5, 2]
const PRESET_UNITS = [1, 2, 3, 5, 6, 10]

function parseDecimalPtBr(raw: string): number {
  if (!raw) return NaN
  const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.')
  if (!cleaned) return NaN
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : NaN
}

export function WeightSelectorModal({
  product,
  initialWeightKg = 0.25,
  initialSelectedUnits = null,
  themeConfig,
  onClose,
  onConfirm,
}: WeightSelectorModalProps) {
  const weightCfg = React.useMemo(
    () => resolvePortalStoreWeightConfig(themeConfig),
    [themeConfig]
  )
  const displayMode = weightCfg.catalogWeightDisplayMode
  const isKgOnly = displayMode === 'KG_ONLY'
  const minWeightKg = weightCfg.minWeightKg

  const unitEquiv = React.useMemo(
    () => canPortalProductSellByUnit(product, themeConfig),
    [product, themeConfig]
  )

  const [activeTab, setActiveTab] = React.useState<'weight' | 'units'>('weight')
  const [kgText, setKgText] = React.useState<string>('0,25')
  const [gramsText, setGramsText] = React.useState<string>('250')
  const [unitsText, setUnitsText] = React.useState<string>('1')
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (product) {
      setErrorMsg(null)
      if (unitEquiv.enabled && initialSelectedUnits && initialSelectedUnits > 0) {
        const startUnits = Math.max(1, Math.round(initialSelectedUnits))
        const calcKg = Number((startUnits * unitEquiv.avgUnitWeightKg).toFixed(3))
        setActiveTab('units')
        setUnitsText(String(startUnits))
        setKgText(formatKgDecimalPtBr(calcKg))
        setGramsText(String(Math.round(calcKg * 1000)))
      } else {
        const startKg = Math.max(
          minWeightKg,
          Number((initialWeightKg || (isKgOnly ? 0.2 : 0.25)).toFixed(3))
        )
        setActiveTab('weight')
        setKgText(formatKgDecimalPtBr(startKg))
        setGramsText(String(Math.round(startKg * 1000)))
        if (unitEquiv.enabled && unitEquiv.avgUnitWeightKg > 0) {
          setUnitsText(String(Math.max(1, Math.round(startKg / unitEquiv.avgUnitWeightKg))))
        }
      }
    }
  }, [product, initialWeightKg, initialSelectedUnits, minWeightKg, isKgOnly, unitEquiv])

  if (!product) return null

  const { effectivePrice, originalPrice, isPromoActive, discountPercent } =
    resolveEffectiveProductPrice(product)

  const parsedUnits = Math.max(0, Math.round(parseDecimalPtBr(unitsText) || 0))
  const parsedKg = parseDecimalPtBr(kgText)
  const parsedGrams = parseDecimalPtBr(gramsText)

  const rawWeightKg =
    activeTab === 'units' && unitEquiv.enabled
      ? Number((parsedUnits * unitEquiv.avgUnitWeightKg).toFixed(3))
      : isKgOnly
      ? Number.isFinite(parsedKg) && parsedKg >= 0
        ? Number(parsedKg.toFixed(3))
        : 0
      : Number.isFinite(parsedGrams) && parsedGrams >= 0
      ? Number((parsedGrams / 1000).toFixed(3))
      : 0

  const estimatedPrice = Number((rawWeightKg * effectivePrice).toFixed(2))
  const oneUnitPrice = unitEquiv.enabled
    ? Number((unitEquiv.avgUnitWeightKg * effectivePrice).toFixed(2))
    : 0

  const handleSelectKgPreset = (kgVal: number) => {
    setErrorMsg(null)
    setActiveTab('weight')
    setKgText(formatKgDecimalPtBr(kgVal))
    setGramsText(String(Math.round(kgVal * 1000)))
  }

  const handleSelectUnitPreset = (uVal: number) => {
    setErrorMsg(null)
    setActiveTab('units')
    setUnitsText(String(uVal))
    if (unitEquiv.enabled) {
      const calcKg = Number((uVal * unitEquiv.avgUnitWeightKg).toFixed(3))
      setKgText(formatKgDecimalPtBr(calcKg))
      setGramsText(String(Math.round(calcKg * 1000)))
    }
  }

  const handleConfirmClick = () => {
    if (!Number.isFinite(rawWeightKg) || rawWeightKg <= 0) {
      setErrorMsg(
        isKgOnly
          ? 'Informe um peso válido em KG (ex.: 0,3 ou 0,03).'
          : 'Informe uma quantidade válida maior que zero.'
      )
      return
    }
    if (rawWeightKg < minWeightKg) {
      setErrorMsg(
        `A quantidade mínima nesta loja é ${formatProductWeight(minWeightKg, {
          mode: displayMode,
        })}.`
      )
      return
    }
    if (
      typeof product.available_quantity === 'number' &&
      product.available_quantity >= 0 &&
      rawWeightKg > product.available_quantity
    ) {
      setErrorMsg(
        product.available_quantity <= 0
          ? 'Este produto está sem estoque no momento.'
          : `Quantidade acima do estoque disponível (${formatProductWeight(
              product.available_quantity,
              { mode: displayMode }
            )}).`
      )
      return
    }
    onConfirm(rawWeightKg, {
      selectedUnits: activeTab === 'units' && unitEquiv.enabled ? parsedUnits : null,
    })
  }

  const weightLabelPreview = formatProductWeight(rawWeightKg, {
    mode: displayMode,
    selectedUnits: activeTab === 'units' && unitEquiv.enabled ? parsedUnits : null,
  })

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 pt-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-brand-charcoal border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-brand-craft/15 text-brand-craft flex items-center justify-center">
              {activeTab === 'units' ? (
                <Hash className="h-5 w-5" />
              ) : (
                <Scale className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm font-bold text-brand-charcoal dark:text-white">
                  {product.name}
                </h3>
                {isPromoActive && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black bg-red-600 text-white">
                    <Tag className="h-2.5 w-2.5" />
                    -{discountPercent}% OFF
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preço:{' '}
                {isPromoActive ? (
                  <>
                    <span className="line-through text-slate-400 mr-1">
                      De {formatCurrency(originalPrice)}
                    </span>
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      Por {formatCurrency(effectivePrice)}/kg
                    </strong>
                  </>
                ) : (
                  <strong className="text-brand-primary dark:text-brand-light">
                    {formatCurrency(effectivePrice)}/kg
                  </strong>
                )}
                {unitEquiv.enabled && (
                  <span className="ml-1.5 text-[11px] font-semibold">
                    • 1 un ≈{' '}
                    {formatProductWeight(unitEquiv.avgUnitWeightKg, { mode: displayMode })} (
                    {formatCurrency(oneUnitPrice)})
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-semibold text-red-600 dark:text-red-400">
              {errorMsg}
            </div>
          )}

          {unitEquiv.enabled && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveTab('weight')}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition ${
                  activeTab === 'weight'
                    ? 'bg-white dark:bg-slate-900 text-brand-charcoal dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Por Peso (KG)
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('units')
                  const u = Math.max(1, parsedUnits || 1)
                  handleSelectUnitPreset(u)
                }}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition ${
                  activeTab === 'units'
                    ? 'bg-white dark:bg-slate-900 text-brand-primary dark:text-brand-light shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Por Unidade (UN)
              </button>
            </div>
          )}

          {activeTab === 'units' && unitEquiv.enabled ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Escolha rápida de unidades:
                </label>
                <div className="grid grid-cols-6 gap-1.5">
                  {PRESET_UNITS.map((u) => {
                    const active = parsedUnits === u
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => handleSelectUnitPreset(u)}
                        className={`py-2 px-1 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'bg-brand-primary text-white border-brand-primary shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-primary/50'
                        }`}
                      >
                        {u} un
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Ou digite quantas unidades deseja:
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={unitsText}
                  onChange={(e) => {
                    setErrorMsg(null)
                    setUnitsText(e.target.value)
                  }}
                  placeholder="Ex: 3"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
            </>
          ) : isKgOnly ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Escolha rápida de peso (KG):
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {PRESET_KG_ONLY.filter((k) => k >= minWeightKg).map((presetKg) => {
                    const active = Math.abs(rawWeightKg - presetKg) < 0.0005
                    return (
                      <button
                        key={presetKg}
                        type="button"
                        onClick={() => handleSelectKgPreset(presetKg)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'bg-brand-primary text-white border-brand-primary shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-primary/50'
                        }`}
                      >
                        {formatKgDecimalPtBr(presetKg)} kg
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Digite a quantidade em quilogramas (kg):
                  </label>
                  <span className="text-[11px] font-mono text-slate-500">
                    Ex: 0,3 • 0,03 • 1,25
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  value={kgText}
                  onChange={(e) => {
                    setErrorMsg(null)
                    setKgText(e.target.value)
                  }}
                  placeholder="Ex: 0,3 ou 0,03"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Escolha rápida de peso:
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {PRESET_GRAMS.filter((g) => g / 1000 >= minWeightKg).map((preset) => {
                    const active = Math.abs(rawWeightKg * 1000 - preset) < 1
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleSelectKgPreset(preset / 1000)}
                        className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'bg-brand-primary text-white border-brand-primary shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-brand-primary/50'
                        }`}
                      >
                        {preset >= 1000 ? `${preset / 1000}kg` : `${preset}g`}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Ou digite a quantidade em gramas (g):
                </label>
                <input
                  type="number"
                  min={Math.round(minWeightKg * 1000)}
                  step={10}
                  value={gramsText}
                  onChange={(e) => {
                    setErrorMsg(null)
                    setGramsText(e.target.value)
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
            </>
          )}

          <div className="rounded-xl bg-brand-primary/10 border border-brand-primary/25 p-3.5 flex items-center justify-between">
            <div>
              <span className="block text-[11px] uppercase tracking-wider font-semibold text-brand-primary dark:text-brand-light">
                Selecionado: {weightLabelPreview}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Valor proporcional calculado pelo KG
              </span>
            </div>
            <span className="text-lg font-extrabold text-brand-primary dark:text-brand-light">
              {formatCurrency(estimatedPrice)}
            </span>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-primary hover:opacity-95 text-white shadow-xs transition"
          >
            <Check className="h-4 w-4" />
            Confirmar ({weightLabelPreview})
          </button>
        </div>
      </div>
    </div>
  )
}
