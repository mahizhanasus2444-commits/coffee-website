import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { MenuItem } from './menu'

// A simple order bag for the menu (front-end only, nothing is sent anywhere).
export interface Line { item: MenuItem; qty: number }
interface Cart {
  lines: Line[]
  count: number
  total: number
  add: (item: MenuItem, qty?: number) => void
  setQty: (id: string, qty: number) => void
  clear: () => void
}

const Ctx = createContext<Cart | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([])
  const add = useCallback((item: MenuItem, qty = 1) => setLines((ls) => {
    const found = ls.find((l) => l.item.id === item.id)
    return found ? ls.map((l) => (l.item.id === item.id ? { ...l, qty: l.qty + qty } : l)) : [...ls, { item, qty }]
  }), [])
  const setQty = useCallback((id: string, qty: number) => setLines((ls) => (qty <= 0 ? ls.filter((l) => l.item.id !== id) : ls.map((l) => (l.item.id === id ? { ...l, qty } : l)))), [])
  const clear = useCallback(() => setLines([]), [])
  const value = useMemo(() => ({
    lines, add, setQty, clear,
    count: lines.reduce((s, l) => s + l.qty, 0),
    total: lines.reduce((s, l) => s + l.qty * l.item.price, 0)
  }), [lines, add, setQty, clear])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCart() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useCart must be used inside <CartProvider>')
  return c
}
