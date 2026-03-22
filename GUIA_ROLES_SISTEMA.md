# ══════════════════════════════════════════════════════════════
# RESTAURANT OS — SISTEMA DE ROLES
# Aplica DESPUÉS de completar GUIA_COMPLETA_EN_ORDEN.md
# ══════════════════════════════════════════════════════════════
#
# Resultado final:
#   /          → Pantalla de selección de rol (nueva)
#   /owner     → Owner dashboard completo (no se toca)
#   /waiter    → Vista mesero: órdenes + cobro (nueva)
#   /kitchen   → KDS cocina: órdenes activas + marcar listo (nueva)
#
# Total: 1 SQL + 3 prompts Readdy + 1 edición config.ts
# ══════════════════════════════════════════════════════════════


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 1 — SUPABASE SQL                                  │
# │  Abre Supabase → SQL Editor → pega esto → Run           │
# └─────────────────────────────────────────────────────────┘

-- Columna role para filtrar órdenes por estación del mesero
DO $$ BEGIN
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS employee_role TEXT DEFAULT 'waiter';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Índice para queries rápidas por mesero
CREATE INDEX IF NOT EXISTS idx_orders_employee_name ON orders(employee_name);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 2 — READDY                                        │
# │  Actualizar lib/config.ts con roles y PINs              │
# │  Chars: ~400                                            │
# └─────────────────────────────────────────────────────────┘

En el archivo lib/config.ts busca esta línea:

```
  barCategories: ['drinks', 'Bebidas', 'childrenDrinks', 'Children Drinks', 'المشروبات', 'مشروبات الأطفال'],
```

Agrega esto JUSTO DESPUÉS (antes del cierre `};`):

```
  roles: {
    owner:   { pin: '022606', label: 'Owner',   icon: '👤' },
    waiter:  { pin: '1234',   label: 'Waiter',  icon: '🍽️' },
    kitchen: { pin: '5678',   label: 'Kitchen', icon: '🍳' },
  },
```


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 3 — READDY                                        │
# │  Reemplazar app/page.tsx — Selector de rol              │
# │  Chars: ~3200                                           │
# └─────────────────────────────────────────────────────────┘

Reemplaza TODO el contenido del archivo app/page.tsx por esto:

```
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { RESTAURANT_CONFIG } from '@/lib/config';

type Role = 'owner' | 'waiter' | 'kitchen';

export default function RoleSelector() {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const roles: { key: Role; label: string; icon: string; desc: string }[] = [
    { key: 'owner',   label: RESTAURANT_CONFIG.roles.owner.label,   icon: RESTAURANT_CONFIG.roles.owner.icon,   desc: 'Full dashboard access' },
    { key: 'waiter',  label: RESTAURANT_CONFIG.roles.waiter.label,  icon: RESTAURANT_CONFIG.roles.waiter.icon,  desc: 'Orders & payments' },
    { key: 'kitchen', label: RESTAURANT_CONFIG.roles.kitchen.label, icon: RESTAURANT_CONFIG.roles.kitchen.icon, desc: 'Kitchen display' },
  ];

  function handleRoleSelect(role: Role) {
    setSelectedRole(role);
    setPin('');
    setError('');
  }

  function handlePinDigit(digit: string) {
    if (pin.length >= 6) return;
    const newPin = pin + digit;
    setPin(newPin);
    if (newPin.length >= 4) validatePin(newPin);
  }

  function handlePinDelete() {
    setPin(p => p.slice(0, -1));
    setError('');
  }

  function validatePin(value: string) {
    if (!selectedRole) return;
    const correct = RESTAURANT_CONFIG.roles[selectedRole].pin;
    if (value === correct) {
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('activeRole', selectedRole);
        sessionStorage.setItem('roleName', RESTAURANT_CONFIG.roles[selectedRole].label);
      }
      if (selectedRole === 'owner')   router.push('/owner');
      if (selectedRole === 'waiter')  router.push('/waiter');
      if (selectedRole === 'kitchen') router.push('/kitchen');
    } else if (value.length >= correct.length) {
      setError('Incorrect PIN');
      setPin('');
    }
  }

  const pinDigits = [1,2,3,4,5,6,7,8,9,'⌫',0,'OK'];

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center p-4">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-white tracking-tight">{RESTAURANT_CONFIG.name}</h1>
        <p className="text-gray-400 mt-1 text-sm">Select your role to continue</p>
      </div>

      {!selectedRole ? (
        <div className="flex flex-col gap-4 w-full max-w-xs">
          {roles.map(r => (
            <button
              key={r.key}
              onClick={() => handleRoleSelect(r.key)}
              className="flex items-center gap-4 bg-gray-900 border border-gray-800 hover:border-red-600 rounded-2xl p-5 transition-all duration-200 text-left group"
            >
              <span className="text-3xl">{r.icon}</span>
              <div>
                <div className="text-white font-semibold text-lg group-hover:text-red-400 transition-colors">{r.label}</div>
                <div className="text-gray-500 text-sm">{r.desc}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-6 w-full max-w-xs">
          <button onClick={() => setSelectedRole(null)} className="text-gray-500 hover:text-gray-300 text-sm flex items-center gap-1 transition-colors">
            ← Back
          </button>

          <div className="text-center">
            <div className="text-4xl mb-2">{RESTAURANT_CONFIG.roles[selectedRole].icon}</div>
            <div className="text-white font-semibold text-xl">{RESTAURANT_CONFIG.roles[selectedRole].label}</div>
            <div className="text-gray-400 text-sm mt-1">Enter your PIN</div>
          </div>

          <div className="flex gap-3">
            {Array.from({ length: RESTAURANT_CONFIG.roles[selectedRole].pin.length }).map((_, i) => (
              <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all ${i < pin.length ? 'bg-red-500 border-red-500' : 'border-gray-600'}`} />
            ))}
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <div className="grid grid-cols-3 gap-3 w-full">
            {pinDigits.map((d, i) => (
              <button
                key={i}
                onClick={() => {
                  if (d === '⌫') handlePinDelete();
                  else if (d === 'OK') validatePin(pin);
                  else handlePinDigit(String(d));
                }}
                className={`h-14 rounded-xl font-semibold text-lg transition-all duration-150 active:scale-95
                  ${d === '⌫' ? 'bg-gray-800 text-gray-400 hover:bg-gray-700' :
                    d === 'OK' ? 'bg-red-600 text-white hover:bg-red-700' :
                    'bg-gray-900 text-white border border-gray-800 hover:border-gray-600'}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 4 — READDY                                        │
# │  Crear app/waiter/page.tsx                              │
# │  Chars: ~4800                                           │
# └─────────────────────────────────────────────────────────┘

Crea un archivo NUEVO llamado app/waiter/page.tsx con este contenido:

```
'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from '@/lib/config';

const supabase = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);

type Order = {
  id: string;
  table_number: number;
  status: string;
  service_type: string;
  total_amount_aed: number;
  employee_name: string;
  created_at: string;
  items?: OrderItem[];
};

type OrderItem = {
  id: string;
  nombre_es: string;
  qty: number;
  price_aed: number;
  notes?: string;
  station?: string;
};

export default function WaiterView() {
  const router = useRouter();
  const [waiterName, setWaiterName] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [tab, setTab] = useState<'active' | 'pay'>('active');

  useEffect(() => {
    const role = typeof window !== 'undefined' ? sessionStorage.getItem('activeRole') : null;
    if (role !== 'waiter') { router.push('/'); return; }
    const name = sessionStorage.getItem('waiterName') || 'Waiter';
    setWaiterName(name);
    loadOrders(name);
    const channel = supabase.channel('waiter-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadOrders(name)).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const loadOrders = useCallback(async (name: string) => {
    const { data } = await supabase.from('orders').select('*, order_items(*)').in('status', ['pending', 'preparing', 'ready']).eq('employee_name', name).order('created_at', { ascending: false });
    if (data) {
      setOrders(data.map(o => ({ ...o, items: o.order_items || [] })));
    }
    setLoading(false);
  }, []);

  async function markPaid(order: Order) {
    await supabase.from('orders').update({ status: 'completed', closed_at: new Date().toISOString() }).eq('id', order.id);
    setOrders(prev => prev.filter(o => o.id !== order.id));
    setSelectedOrder(null);
  }

  const statusColor: Record<string, string> = {
    pending: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
    preparing: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
    ready: 'bg-green-500/20 text-green-400 border border-green-500/30',
  };

  const statusLabel: Record<string, string> = { pending: 'Pending', preparing: 'Preparing', ready: '✅ Ready' };

  if (loading) return <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="font-bold text-lg">{RESTAURANT_CONFIG.name}</h1>
          <p className="text-gray-400 text-xs">{waiterName} · Waiter</p>
        </div>
        <button onClick={() => { sessionStorage.clear(); router.push('/'); }} className="text-gray-500 hover:text-gray-300 text-sm">Exit</button>
      </header>

      <div className="flex border-b border-gray-800 bg-gray-900 sticky top-[60px] z-10">
        {(['active', 'pay'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 py-3 text-sm font-medium transition-colors ${tab === t ? 'text-red-400 border-b-2 border-red-500' : 'text-gray-500'}`}>
            {t === 'active' ? `Active Orders (${orders.length})` : 'Collect Payment'}
          </button>
        ))}
      </div>

      <main className="flex-1 p-4 max-w-xl mx-auto w-full">
        {tab === 'active' && (
          <div className="flex flex-col gap-3">
            {orders.length === 0 && <div className="text-center text-gray-600 mt-16 text-sm">No active orders</div>}
            {orders.map(order => (
              <div key={order.id} onClick={() => setSelectedOrder(order)} className="bg-gray-900 border border-gray-800 rounded-2xl p-4 cursor-pointer hover:border-gray-600 transition-all">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-white font-semibold">Table {order.table_number}</span>
                    <span className="text-gray-500 text-sm ml-2">#{order.id.slice(-4)}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor[order.status] || 'text-gray-400'}`}>{statusLabel[order.status] || order.status}</span>
                </div>
                <div className="mt-2 text-gray-400 text-sm">{order.items?.length || 0} items · {RESTAURANT_CONFIG.currencySymbol}{(order.total_amount_aed || 0).toFixed(2)}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'pay' && (
          <div className="flex flex-col gap-3">
            {orders.filter(o => o.status === 'ready').length === 0 && <div className="text-center text-gray-600 mt-16 text-sm">No orders ready for payment</div>}
            {orders.filter(o => o.status === 'ready').map(order => (
              <div key={order.id} className="bg-gray-900 border border-green-800/40 rounded-2xl p-4">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="text-white font-semibold">Table {order.table_number}</div>
                    <div className="text-gray-400 text-sm mt-1">{order.items?.length || 0} items</div>
                    {order.items?.map(item => (
                      <div key={item.id} className="text-gray-500 text-xs">{item.qty}x {item.nombre_es}</div>
                    ))}
                  </div>
                  <div className="text-right">
                    <div className="text-green-400 font-bold text-xl">{RESTAURANT_CONFIG.currencySymbol}{(order.total_amount_aed || 0).toFixed(2)}</div>
                    <button onClick={() => markPaid(order)} className="mt-2 bg-green-600 hover:bg-green-700 text-white text-sm px-4 py-2 rounded-xl transition-colors">Mark Paid</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {selectedOrder && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-end justify-center p-4" onClick={() => setSelectedOrder(null)}>
          <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-sm p-5" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-white text-lg">Table {selectedOrder.table_number}</h3>
              <span className={`px-2 py-0.5 rounded-full text-xs ${statusColor[selectedOrder.status] || ''}`}>{statusLabel[selectedOrder.status]}</span>
            </div>
            {selectedOrder.items?.map(item => (
              <div key={item.id} className="flex justify-between text-sm py-1.5 border-b border-gray-800">
                <span className="text-gray-300">{item.qty}x {item.nombre_es}</span>
                <span className="text-gray-400">{RESTAURANT_CONFIG.currencySymbol}{(item.qty * item.price_aed).toFixed(2)}</span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-white mt-3 pt-2">
              <span>Total</span>
              <span>{RESTAURANT_CONFIG.currencySymbol}{(selectedOrder.total_amount_aed || 0).toFixed(2)}</span>
            </div>
            <button onClick={() => setSelectedOrder(null)} className="mt-4 w-full py-3 bg-gray-800 rounded-xl text-gray-400 hover:bg-gray-700 transition-colors text-sm">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
```


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 5 — READDY                                        │
# │  Crear app/kitchen/page.tsx — KDS                       │
# │  Chars: ~4200                                           │
# └─────────────────────────────────────────────────────────┘

Crea un archivo NUEVO llamado app/kitchen/page.tsx con este contenido:

```
'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from '@/lib/config';

const supabase = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);

type Order = {
  id: string;
  table_number: number;
  status: string;
  created_at: string;
  items: OrderItem[];
};

type OrderItem = {
  id: string;
  nombre_es: string;
  qty: number;
  notes?: string;
  station?: string;
};

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  return now;
}

function elapsed(created_at: string, now: number): string {
  const mins = Math.floor((now - new Date(created_at).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export default function KitchenDisplay() {
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const now = useNow();

  useEffect(() => {
    const role = typeof window !== 'undefined' ? sessionStorage.getItem('activeRole') : null;
    if (role !== 'kitchen') { router.push('/'); return; }
    loadOrders();
    const channel = supabase.channel('kitchen-orders').on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, loadOrders).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const loadOrders = useCallback(async () => {
    const { data } = await supabase.from('orders').select('*, order_items(*)').in('status', ['pending', 'preparing']).order('created_at', { ascending: true });
    if (data) {
      setOrders(data.map(o => ({
        ...o,
        items: (o.order_items || []).filter((i: OrderItem) => !RESTAURANT_CONFIG.barCategories.some(cat => i.station === cat || i.station === 'bar')),
      })).filter(o => o.items.length > 0));
    }
    setLoading(false);
  }, []);

  async function markReady(orderId: string) {
    await supabase.from('orders').update({ status: 'ready' }).eq('id', orderId);
    setOrders(prev => prev.filter(o => o.id !== orderId));
  }

  async function markPreparing(orderId: string) {
    await supabase.from('orders').update({ status: 'preparing' }).eq('id', orderId);
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'preparing' } : o));
  }

  if (loading) return <div className="min-h-screen bg-gray-950 flex items-center justify-center text-white">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <header className="bg-gray-900 border-b border-gray-800 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🍳</span>
          <div>
            <h1 className="font-bold text-lg">Kitchen Display</h1>
            <p className="text-gray-400 text-xs">{orders.length} order{orders.length !== 1 ? 's' : ''} pending</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full ${orders.length > 0 ? 'bg-green-400 animate-pulse' : 'bg-gray-600'}`} />
          <button onClick={() => { sessionStorage.clear(); router.push('/'); }} className="text-gray-500 hover:text-gray-300 text-sm">Exit</button>
        </div>
      </header>

      {orders.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-600">
          <div className="text-5xl mb-3">✅</div>
          <p className="text-lg font-medium">All clear</p>
          <p className="text-sm mt-1">No pending orders</p>
        </div>
      ) : (
        <main className="p-4 grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {orders.map(order => {
            const mins = Math.floor((now - new Date(order.created_at).getTime()) / 60000);
            const isUrgent = mins >= 15;
            const isWarning = mins >= 8 && mins < 15;
            return (
              <div key={order.id} className={`rounded-2xl border p-4 flex flex-col gap-3 transition-all ${isUrgent ? 'bg-red-950/40 border-red-700' : isWarning ? 'bg-yellow-950/30 border-yellow-700' : 'bg-gray-900 border-gray-800'}`}>
                <div className="flex justify-between items-center">
                  <div>
                    <span className="font-bold text-white text-xl">Table {order.table_number}</span>
                    <span className="text-gray-500 text-xs ml-2">#{order.id.slice(-4)}</span>
                  </div>
                  <span className={`text-sm font-mono font-bold ${isUrgent ? 'text-red-400' : isWarning ? 'text-yellow-400' : 'text-gray-500'}`}>
                    {elapsed(order.created_at, now)}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  {order.items.map(item => (
                    <div key={item.id} className="flex items-start gap-2">
                      <span className="bg-gray-800 text-white text-xs font-bold px-2 py-0.5 rounded-lg min-w-[28px] text-center">{item.qty}</span>
                      <div>
                        <div className="text-white text-sm font-medium">{item.nombre_es}</div>
                        {item.notes && <div className="text-yellow-400 text-xs mt-0.5">⚠ {item.notes}</div>}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-1">
                  {order.status === 'pending' && (
                    <button onClick={() => markPreparing(order.id)} className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-xl text-sm font-medium transition-colors">
                      Start Cooking
                    </button>
                  )}
                  <button onClick={() => markReady(order.id)} className={`py-2.5 rounded-xl text-sm font-medium transition-colors ${order.status === 'pending' ? 'px-3 bg-gray-800 hover:bg-gray-700 text-gray-300' : 'flex-1 bg-green-600 hover:bg-green-700 text-white'}`}>
                    {order.status === 'pending' ? '✓' : '✅ Ready'}
                  </button>
                </div>
              </div>
            );
          })}
        </main>
      )}
    </div>
  );
}
```


# ══════════════════════════════════════════════════════════════
# CHECKLIST FINAL — ROLES
# ══════════════════════════════════════════════════════════════
#
# ☐ PASO 1 — SUPABASE: Ejecutar SQL (2 índices)
# ☐ PASO 2 — READDY: Agregar roles a lib/config.ts (~400 chars ✅)
# ☐ PASO 3 — READDY: Reemplazar app/page.tsx — Selector de rol (~3200 chars ✅)
# ☐ PASO 4 — READDY: Crear app/waiter/page.tsx (~4800 chars ✅)
# ☐ PASO 5 — READDY: Crear app/kitchen/page.tsx (~4200 chars ✅)
#
# PINs por defecto (cambiar en lib/config.ts antes de deploy):
#   Owner:   022606
#   Waiter:  1234
#   Kitchen: 5678
#
# FLUJO:
#   / → selecciona rol → ingresa PIN → redirige a su vista
#   Owner PIN correcto   → /owner   (dashboard completo)
#   Waiter PIN correcto  → /waiter  (órdenes activas + cobro)
#   Kitchen PIN correcto → /kitchen (KDS tiempo real)
#
# NOTAS:
#   - /owner NO se modifica — sigue igual
#   - Kitchen filtra automáticamente ítems de bar via barCategories
#   - Realtime activo en ambas vistas nuevas
#   - Timer en cocina: amarillo ≥8min, rojo ≥15min
# ══════════════════════════════════════════════════════════════
