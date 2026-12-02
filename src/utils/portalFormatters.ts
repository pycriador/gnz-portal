import type {
  PortalOrderStatus,
  PortalProduct,
  PortalStoreThemeConfig,
  PortalStoreWeightConfig,
  PortalStoredOrderHistoryItem,
  PortalWeightDisplayMode,
} from '../types/portal.types'

let activePortalWeightConfig: PortalStoreWeightConfig = {
  catalogWeightDisplayMode: 'KG_ONLY',
  posWeightDisplayMode: 'KG_ONLY',
  minWeightKg: 0.01,
  weightStepKg: 0.05,
  unitEquivalenceScope: 'BOTH',
}

export function resolvePortalStoreWeightConfig(
  themeConfig?: PortalStoreThemeConfig | null
): PortalStoreWeightConfig {
  const raw = themeConfig?.weightConfig || {}
  const catalogWeightDisplayMode: PortalWeightDisplayMode =
    raw.catalogWeightDisplayMode === 'GRAMS_AND_KG' ? 'GRAMS_AND_KG' : 'KG_ONLY'
  const posWeightDisplayMode: PortalWeightDisplayMode =
    raw.posWeightDisplayMode === 'GRAMS_AND_KG' ? 'GRAMS_AND_KG' : 'KG_ONLY'
  const minWeightKg =
    typeof raw.minWeightKg === 'number' && raw.minWeightKg >= 0.001
      ? Number(raw.minWeightKg.toFixed(3))
      : 0.01
  const weightStepKg =
    typeof raw.weightStepKg === 'number' && raw.weightStepKg >= 0.001
      ? Number(raw.weightStepKg.toFixed(3))
      : 0.05
  const unitEquivalenceScope =
    raw.unitEquivalenceScope === 'DISABLED' ||
    raw.unitEquivalenceScope === 'POS_ONLY' ||
    raw.unitEquivalenceScope === 'CATALOG_ONLY' ||
    raw.unitEquivalenceScope === 'BOTH'
      ? raw.unitEquivalenceScope
      : 'BOTH'

  return {
    catalogWeightDisplayMode,
    posWeightDisplayMode,
    minWeightKg,
    weightStepKg,
    unitEquivalenceScope,
  }
}

export function setActivePortalStoreWeightConfig(
  themeConfig?: PortalStoreThemeConfig | null
): PortalStoreWeightConfig {
  activePortalWeightConfig = resolvePortalStoreWeightConfig(themeConfig)
  return activePortalWeightConfig
}

export function getActivePortalStoreWeightConfig(): PortalStoreWeightConfig {
  return activePortalWeightConfig
}

export function formatKgDecimalPtBr(qtyInKg: number): string {
  const numeric = Number.isFinite(qtyInKg) ? Math.max(0, qtyInKg) : 0
  return numeric.toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  })
}

export function canPortalProductSellByUnit(
  product?: Pick<PortalProduct, 'unit' | 'weight_kg' | 'allows_unit_equivalence'> | null,
  themeConfig?: PortalStoreThemeConfig | null
): { enabled: boolean; avgUnitWeightKg: number } {
  if (!product || (product.unit || '').trim().toUpperCase() !== 'KG') {
    return { enabled: false, avgUnitWeightKg: 0 }
  }
  const cfg = themeConfig
    ? resolvePortalStoreWeightConfig(themeConfig)
    : activePortalWeightConfig
  if (cfg.unitEquivalenceScope !== 'BOTH' && cfg.unitEquivalenceScope !== 'CATALOG_ONLY') {
    return { enabled: false, avgUnitWeightKg: 0 }
  }
  const avgKg = Number(product.weight_kg || 0)
  if (!Number.isFinite(avgKg) || avgKg <= 0 || product.allows_unit_equivalence === false) {
    return { enabled: false, avgUnitWeightKg: 0 }
  }
  return { enabled: true, avgUnitWeightKg: Number(avgKg.toFixed(3)) }
}

export const DEFAULT_PORTAL_STATUS_LABELS: Record<PortalOrderStatus, string> = {
  DRAFT: 'Rascunho',
  PENDING: 'Pedido Recebido',
  CONFIRMED: 'Confirmado',
  PROCESSING: 'Em Separação',
  READY: 'Pronto para Entrega / Retirada',
  SHIPPED: 'Saiu para Entrega',
  DELIVERED: 'Entregue',
  COMPLETED: 'Finalizado',
  CANCELLED: 'Cancelado',
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  PIX: 'PIX',
  CREDIT_CARD: 'Cartão de Crédito',
  DEBIT_CARD: 'Cartão de Débito',
  CASH: 'Dinheiro',
}

export const DEFAULT_PORTAL_WHATSAPP_TEMPLATE = `*NOVO PEDIDO ONLINE #{{numero_pedido}}*
*Loja:* {{nome_loja}}
*Data/Hora:* {{data_hora}}

*Cliente:* {{nome_cliente}}
*WhatsApp:* {{telefone_cliente}}
*Endereço:* {{endereco_cliente}}
*Pagamento:* {{forma_pagamento}}
*Observações:* {{observacoes}}

*Itens do Pedido ({{quantidade_itens}}):*
{{produtos}}

*Resumo de Preços:*
{{precos}}

*TOTAL DO PEDIDO: {{total}}*

🔗 *Acompanhar status em tempo real:*
{{link_rastreio}}`

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value || 0))
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function formatPromoShortDate(iso?: string | null): string {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function resolveEffectiveProductPrice(product: {
  selling_price: number
  is_on_promotion?: boolean | null
  promotional_price?: number | null
  promo_discount_percent?: number | null
  promo_has_expiration?: boolean | null
  promo_starts_at?: string | null
  promo_ends_at?: string | null
  promo_label?: string | null
}) {
  const basePrice = Number(product.selling_price || 0)
  const promoPrice = Number(product.promotional_price || 0)
  const now = Date.now()
  const startsOk =
    !product.promo_starts_at || new Date(product.promo_starts_at).getTime() <= now
  const endsOk =
    !product.promo_has_expiration ||
    !product.promo_ends_at ||
    new Date(product.promo_ends_at).getTime() >= now
  const isPromoActive =
    Boolean(product.is_on_promotion) &&
    promoPrice > 0 &&
    promoPrice < basePrice &&
    startsOk &&
    endsOk
  const effectivePrice = isPromoActive ? promoPrice : basePrice
  const discountPercent = isPromoActive
    ? Number(
        product.promo_discount_percent && product.promo_discount_percent > 0
          ? product.promo_discount_percent
          : Math.round(((basePrice - promoPrice) / basePrice) * 100)
      )
    : 0
  return {
    effectivePrice,
    originalPrice: basePrice,
    isPromoActive,
    discountPercent,
    promoEndsAt: isPromoActive && product.promo_has_expiration ? product.promo_ends_at : null,
    promoLabel: isPromoActive ? product.promo_label || 'OFERTA' : null,
  }
}

export function isWeighedProduct(product: Pick<PortalProduct, 'unit'>): boolean {
  return (product.unit || '').trim().toUpperCase() === 'KG'
}

export function formatProductWeight(
  qtyInKg: number,
  options?: { mode?: PortalWeightDisplayMode; selectedUnits?: number | null }
): string {
  const numeric = Number(qtyInKg || 0)
  const effectiveMode = options?.mode || activePortalWeightConfig.catalogWeightDisplayMode
  let base: string

  if (effectiveMode === 'KG_ONLY') {
    base = `${formatKgDecimalPtBr(numeric)} kg`
  } else if (numeric < 1) {
    const grams = Math.round(numeric * 1000)
    base = `${grams}g`
  } else {
    base = `${formatKgDecimalPtBr(numeric)} kg`
  }

  if (options?.selectedUnits && options.selectedUnits > 0) {
    return `${base} (${options.selectedUnits} un)`
  }

  return base
}

export function normalizeWhatsAppPhone(phone?: string | null): string {
  const digits = (phone || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('55') && digits.length >= 12) return digits
  return `55${digits}`
}

export function getPortalStatusLabels(
  themeConfig?: PortalStoreThemeConfig | null
): Record<PortalOrderStatus, string> {
  const resolved: Record<PortalOrderStatus, string> = {
    ...DEFAULT_PORTAL_STATUS_LABELS,
  }
  const aliases = themeConfig?.orderStatusAliases
  if (aliases && typeof aliases === 'object') {
    ;(Object.keys(DEFAULT_PORTAL_STATUS_LABELS) as PortalOrderStatus[]).forEach((key) => {
      const custom = aliases[key]?.trim()
      if (custom) {
        resolved[key] = custom
      }
    })
  }
  return resolved
}

export function getResolvedWhatsAppTemplate(
  themeConfig?: PortalStoreThemeConfig | null
): string {
  if (themeConfig?.whatsappOrderTemplates && Array.isArray(themeConfig.whatsappOrderTemplates)) {
    const list = themeConfig.whatsappOrderTemplates
    const pinned =
      list.find((t) => t.id === themeConfig.pinnedWhatsappTemplateId) ||
      list.find((t) => t.isPinned) ||
      list[0]
    if (pinned?.content?.trim()) {
      return pinned.content
    }
  }
  if (themeConfig?.whatsappOrderMessage?.trim()) {
    return themeConfig.whatsappOrderMessage
  }
  return DEFAULT_PORTAL_WHATSAPP_TEMPLATE
}

export function buildPortalOrderTrackingUrl(orderId: string): string {
  if (typeof window === 'undefined') return `#/order/${orderId}`
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}#/order/${orderId}`
}

export function formatPortalWhatsAppOrderMessage(params: {
  template?: string
  orderNumber: string
  storeName: string
  customerName: string
  customerPhone: string
  customerAddress?: string
  paymentMethod: string
  notes?: string
  trackingUrl: string
  totalAmount: number
  subtotalAmount?: number
  couponCode?: string | null
  couponDiscountAmount?: number
  createdAt?: string
  items: Array<{
    name: string
    quantity: number
    unitPrice: number
    isWeighed: boolean
    weightLabel?: string
  }>
}): string {
  const template = params.template?.trim() || DEFAULT_PORTAL_WHATSAPP_TEMPLATE

  const produtos = params.items
    .map((item) => {
      const lineTotal = item.quantity * item.unitPrice
      if (item.isWeighed) {
        const w = item.weightLabel || formatProductWeight(item.quantity)
        return `• ${item.name} (${w}) - ${formatCurrency(lineTotal)} (${formatCurrency(
          item.unitPrice
        )}/kg)`
      }
      return `• ${item.quantity}x ${item.name} - ${formatCurrency(lineTotal)}`
    })
    .join('\n')

  const precosLines = params.items.map((item) => {
    const lineTotal = item.quantity * item.unitPrice
    if (item.isWeighed) {
      const w = item.weightLabel || formatProductWeight(item.quantity)
      return `• ${item.name}: ${w} × ${formatCurrency(item.unitPrice)}/kg = ${formatCurrency(
        lineTotal
      )}`
    }
    return `• ${item.name}: ${item.quantity} un × ${formatCurrency(
      item.unitPrice
    )} = ${formatCurrency(lineTotal)}`
  })

  if (params.couponCode && params.couponDiscountAmount && params.couponDiscountAmount > 0) {
    precosLines.push(
      `• Desconto Cupom (${params.couponCode.toUpperCase()}): -${formatCurrency(
        params.couponDiscountAmount
      )}`
    )
  }

  const precos = precosLines.join('\n')

  const produtosSimples = params.items
    .map((item) => {
      if (item.isWeighed) {
        const w = item.weightLabel || formatProductWeight(item.quantity)
        return `• ${item.name} (${w})`
      }
      return `• ${item.quantity}x ${item.name}`
    })
    .join('\n')

  const totalFormatted = formatCurrency(params.totalAmount)
  const subtotalFormatted = formatCurrency(params.subtotalAmount ?? params.totalAmount)
  const dateFormatted = formatDateTime(params.createdAt || new Date().toISOString())
  const paymentLabel = PAYMENT_METHOD_LABELS[params.paymentMethod] || params.paymentMethod

  const replacements: Record<string, string> = {
    '{{produtos}}': produtos,
    '{{precos}}': precos,
    '{{produtos_simples}}': produtosSimples,
    '{{total}}': totalFormatted,
    '{{subtotal}}': subtotalFormatted,
    '{{cupom}}': params.couponCode || 'Nenhum',
    '{{desconto}}': formatCurrency(params.couponDiscountAmount || 0),
    '{{quantidade_itens}}': `${params.items.length} ${
      params.items.length === 1 ? 'item' : 'itens'
    }`,
    '{{observacoes}}': params.notes?.trim() || 'Nenhuma observação',
    '{{nome_cliente}}': params.customerName.trim(),
    '{{telefone_cliente}}': params.customerPhone.trim(),
    '{{endereco_cliente}}': params.customerAddress?.trim() || 'Retirada na loja / A combinar',
    '{{forma_pagamento}}': paymentLabel,
    '{{numero_pedido}}': params.orderNumber,
    '{{link_rastreio}}': params.trackingUrl,
    '{{nome_loja}}': params.storeName,
    '{{data_hora}}': dateFormatted,
  }

  let output = template
  Object.entries(replacements).forEach(([tag, val]) => {
    output = output.split(tag).join(val)
  })
  return output
}

const HISTORY_KEY_PREFIX = 'olivelas_spa_portal_orders_'

export function savePortalOrderHistory(entry: PortalStoredOrderHistoryItem): void {
  if (typeof window === 'undefined' || !entry.storeId) return
  try {
    const key = `${HISTORY_KEY_PREFIX}${entry.storeId}`
    const raw = window.localStorage.getItem(key)
    const list: PortalStoredOrderHistoryItem[] = raw ? JSON.parse(raw) : []
    const next = [entry, ...list.filter((i) => i.id !== entry.id)].slice(0, 10)
    window.localStorage.setItem(key, JSON.stringify(next))
  } catch {
    // ignore storage errors
  }
}

export function getPortalOrderHistory(storeId: string): PortalStoredOrderHistoryItem[] {
  if (typeof window === 'undefined' || !storeId) return []
  try {
    const key = `${HISTORY_KEY_PREFIX}${storeId}`
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
