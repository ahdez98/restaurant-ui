# ══════════════════════════════════════════════════════════════
# RESTAURANT OS — GUÍA COMPLETA EN ORDEN
# Sigue cada paso en orden. No te saltes ninguno.
# ══════════════════════════════════════════════════════════════


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 1 — SUPABASE SQL                                 │
# │  Abre Supabase → SQL Editor → pega TODO esto → Run     │
# └─────────────────────────────────────────────────────────┘

-- Tabla: inventory_items
CREATE TABLE IF NOT EXISTS inventory_items (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  unit TEXT NOT NULL DEFAULT 'kg',
  current_stock NUMERIC(10,2) NOT NULL DEFAULT 0,
  min_stock NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_stock NUMERIC(10,2) NOT NULL DEFAULT 0,
  unit_cost NUMERIC(10,2) NOT NULL DEFAULT 0,
  supplier TEXT,
  last_restocked DATE,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "inventory_items_public" ON inventory_items FOR ALL USING (true) WITH CHECK (true);

-- Tabla: recipes (BOM)
CREATE TABLE IF NOT EXISTS recipes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  menu_sku TEXT NOT NULL,
  ingredient_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  quantity_required NUMERIC(10,3) NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'kg',
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "recipes_public" ON recipes FOR ALL USING (true) WITH CHECK (true);
CREATE INDEX idx_recipes_menu_sku ON recipes(menu_sku);
CREATE INDEX idx_recipes_ingredient ON recipes(ingredient_id);

-- Tabla: staff
CREATE TABLE IF NOT EXISTS staff (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'waiter',
  phone TEXT,
  email TEXT,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff_public" ON staff FOR ALL USING (true) WITH CHECK (true);

-- Tabla: daily_closings
CREATE TABLE IF NOT EXISTS daily_closings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  closing_date DATE NOT NULL UNIQUE,
  opening_cash NUMERIC(10,2) NOT NULL DEFAULT 0,
  cash_sales NUMERIC(10,2) NOT NULL DEFAULT 0,
  card_sales NUMERIC(10,2) NOT NULL DEFAULT 0,
  third_party_sales NUMERIC(10,2) NOT NULL DEFAULT 0,
  other_sales NUMERIC(10,2) NOT NULL DEFAULT 0,
  expected_cash NUMERIC(10,2) NOT NULL DEFAULT 0,
  actual_cash NUMERIC(10,2) NOT NULL DEFAULT 0,
  difference NUMERIC(10,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE daily_closings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily_closings_public" ON daily_closings FOR ALL USING (true) WITH CHECK (true);

-- Tabla: cash_withdrawals
CREATE TABLE IF NOT EXISTS cash_withdrawals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  withdrawal_date DATE NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  description TEXT NOT NULL,
  recipient TEXT,
  payment_method TEXT DEFAULT 'cash',
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE cash_withdrawals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cash_withdrawals_public" ON cash_withdrawals FOR ALL USING (true) WITH CHECK (true);
CREATE INDEX idx_cash_withdrawals_date ON cash_withdrawals(withdrawal_date);

-- Tabla: forecast_daily
CREATE TABLE IF NOT EXISTS forecast_daily (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date DATE NOT NULL,
  baseline_orders NUMERIC(10,2) NOT NULL DEFAULT 0,
  adjusted_expected_orders NUMERIC(10,2) NOT NULL DEFAULT 0,
  baseline_revenue NUMERIC(10,2) NOT NULL DEFAULT 0,
  adjusted_expected_revenue NUMERIC(10,2) NOT NULL DEFAULT 0,
  safety_margin_pct NUMERIC(5,2) DEFAULT 10,
  advertising_pct NUMERIC(5,2) DEFAULT 0,
  special_event_pct NUMERIC(5,2) DEFAULT 0,
  total_uplift_pct NUMERIC(5,2) DEFAULT 10,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE forecast_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "forecast_daily_public" ON forecast_daily FOR ALL USING (true) WITH CHECK (true);
CREATE INDEX idx_forecast_daily_date ON forecast_daily(date);

-- Tabla: shopping_list
CREATE TABLE IF NOT EXISTS shopping_list (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  date_from DATE NOT NULL,
  date_to DATE NOT NULL,
  generated_at TIMESTAMPTZ DEFAULT now(),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE shopping_list ENABLE ROW LEVEL SECURITY;
CREATE POLICY "shopping_list_public" ON shopping_list FOR ALL USING (true) WITH CHECK (true);

-- Tabla: production_plans
CREATE TABLE IF NOT EXISTS production_plans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  menu_sku TEXT NOT NULL,
  menu_name TEXT NOT NULL,
  planned_qty INTEGER NOT NULL DEFAULT 0,
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE production_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "production_plans_public" ON production_plans FOR ALL USING (true) WITH CHECK (true);

-- Columnas nuevas en tablas existentes
DO $$ BEGIN
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'pos';
  ALTER TABLE orders ADD COLUMN IF NOT EXISTS employee_name TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE reservations ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'web';
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS image_url TEXT;
  ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS size TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Storage bucket para imágenes
INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "menu_images_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'menu-images');
CREATE POLICY "menu_images_public_write" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'menu-images');
CREATE POLICY "menu_images_public_delete" ON storage.objects
  FOR DELETE USING (bucket_id = 'menu-images');


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 2 — READDY                                       │
# │  Manda este prompt a Readdy (config.ts master)          │
# │  Chars: ~2300                                           │
# └─────────────────────────────────────────────────────────┘

Reemplaza TODO el contenido del archivo lib/config.ts por esto:

```
// ─── RESTAURANT OS — MASTER CONFIG ─────────────────────────
// ÚNICO archivo que cambia por cliente.

export const RESTAURANT_CONFIG = {
  name: 'Fonda Colombiana',
  tagline: 'Thank you for Dining with us ❤',
  taglineEs: 'Gracias por visitarnos ❤',
  logoUrl: '',

  trnNumber: '105208308400003',
  vatRate: 0.05,
  currency: 'AED',
  currencySymbol: 'AED ',
  currencyLocale: 'en-AE',

  tableCount: 50,
  timezone: 'Asia/Dubai',
  defaultLanguage: 'es' as 'en' | 'es' | 'ar',
  supportedLanguages: ['en', 'es', 'ar'] as string[],

  supabaseUrl: 'https://sdoafgvzqiubtkhoaadi.supabase.co',
  supabaseKey: 'sb_publishable_Pr-IHSIu04ykJr1MPYjBmA_lS_CBaMv',

  printerKitchenBT: '18:29:10:66:49:F0',
  printerBarBT: '18:0D:3B:E7:AF:F4',

  whatsappNumber: '971503427157',
  googleMapsUrl: '',
  instagramUrl: 'https://instagram.com',
  facebookUrl: 'https://facebook.com',

  address: 'White and Blue - Villa 6, Al Mihtham St, Al Manhal - W15 02, Abu Dhabi',
  addressAr: 'وايت آند بلو - فيلا 6، شارع المحثم، المنهل - W15 02، أبوظبي',
  phone: '+971 50 342 7157',

  hoursEn: 'Mon-Thu: 12PM-11PM | Fri-Sat: 12PM-12AM | Sun: 12PM-10PM',
  hoursEs: 'Lun-Jue: 12PM-11PM | Vie-Sáb: 12PM-12AM | Dom: 12PM-10PM',
  hoursAr: 'الاثنين-الخميس: 12م-11م | الجمعة-السبت: 12م-12ص | الأحد: 12م-10م',

  foundedYear: '2024',
  city: 'Abu Dhabi',

  barCategories: ['drinks', 'Bebidas', 'childrenDrinks', 'Children Drinks', 'المشروبات', 'مشروبات الأطفال'],
};
```


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 3 — READDY                                       │
# │  Manda este prompt a Readdy (calculations.ts NUEVO)     │
# │  Chars: ~2400                                           │
# └─────────────────────────────────────────────────────────┘

Crea un archivo NUEVO llamado lib/calculations.ts con este contenido:

```
import { RESTAURANT_CONFIG } from './config';

export function formatPrice(amount: number | null | undefined): string {
  const safe = amount ?? 0;
  return `${RESTAURANT_CONFIG.currencySymbol}${safe.toFixed(2)}`;
}

export interface OrderTotals {
  subtotal: number;
  vat: number;
  total: number;
}

export function calcOrderTotals(
  items: Array<{ qty: number; price_aed: number }>,
  deliveryFee: number = 0
): OrderTotals {
  const subtotal = items.reduce((sum, i) => sum + i.qty * i.price_aed, 0);
  const vat = Math.round(subtotal * RESTAURANT_CONFIG.vatRate * 100) / 100;
  const total = Math.round((subtotal + vat + deliveryFee) * 100) / 100;
  return { subtotal, vat, total };
}

export function formatLocal(ts: string | null | undefined, locale?: string): string {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString(locale || RESTAURANT_CONFIG.currencyLocale, {
      timeZone: RESTAURANT_CONFIG.timezone,
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    });
  } catch { return ts; }
}

export function todayLocal(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: RESTAURANT_CONFIG.timezone,
  });
}

export function relativeTime(ts: string | null | undefined): string {
  if (!ts) return '—';
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 0) return formatLocal(ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'ahora';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days <= 7) return `${days}d`;
  return formatLocal(ts);
}

export function getLocalTimeISO(): string {
  const now = new Date();
  const local = now.toLocaleString('en-US', {
    timeZone: RESTAURANT_CONFIG.timezone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  });
  const [datePart, timePart] = local.split(', ');
  const [m, d, y] = datePart.split('/');
  const offset = '+04:00';
  return `${y}-${m}-${d}T${timePart}${offset}`;
}
```


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 4 — READDY                                       │
# │  Manda este prompt (forecastEngine.ts NUEVO)            │
# │  Chars: ~4100                                           │
# └─────────────────────────────────────────────────────────┘

Crea un archivo NUEVO llamado lib/forecastEngine.ts con este contenido:

```
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from './config';
const supabase = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);

export interface ForecastDay { date:string; baselineOrders:number; adjustedOrders:number; baselineRevenue:number; adjustedRevenue:number; }
export interface ForecastResult { days:ForecastDay[]; totalOrders:number; totalRevenue:number; avgOrdersPerDay:number; avgRevenuePerOrder:number; salesDaysAvailable:number; dateRange:string; }
export interface ForecastSettings { startDate:string; numberOfDays:number; safetyMarginPct:number; advertisingPct:number; specialEventPct:number; }

export async function generateForecast(settings: ForecastSettings): Promise<ForecastResult> {
  const { startDate, numberOfDays, safetyMarginPct, advertisingPct, specialEventPct } = settings;
  const totalUplift = 1 + (safetyMarginPct + advertisingPct + specialEventPct) / 100;
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 90);
  const { data: histOrders, error } = await supabase.from('orders').select('id, total_amount, closed_at, created_at').eq('status', 'completed').gte('closed_at', cutoff.toISOString()).order('closed_at', { ascending: true });
  if (error) throw error;
  const dailyMap = new Map<string, { count:number; revenue:number }>();
  for (const o of histOrders || []) { const d = (o.closed_at || o.created_at || '').substring(0, 10); if (!d) continue; const prev = dailyMap.get(d) || { count: 0, revenue: 0 }; dailyMap.set(d, { count: prev.count + 1, revenue: prev.revenue + (o.total_amount || 0) }); }
  const salesDays = dailyMap.size;
  let avgOrders = 0, avgRevenue = 0;
  if (salesDays > 0) { let tO=0, tR=0; for (const v of dailyMap.values()) { tO+=v.count; tR+=v.revenue; } avgOrders = tO / salesDays; avgRevenue = tR / salesDays; }
  const days: ForecastDay[] = [];
  const start = new Date(startDate);
  for (let i = 0; i < numberOfDays; i++) { const d = new Date(start); d.setDate(start.getDate() + i); const dateStr = d.toISOString().split('T')[0]; const bl = Math.round(avgOrders * 10) / 10; const adj = Math.round(bl * totalUplift * 10) / 10; const bR = Math.round(avgRevenue * 100) / 100; const aR = Math.round(bR * totalUplift * 100) / 100; days.push({ date: dateStr, baselineOrders: bl, adjustedOrders: adj, baselineRevenue: bR, adjustedRevenue: aR }); }
  const rows = days.map(d => ({ date: d.date, baseline_orders: d.baselineOrders, adjusted_expected_orders: d.adjustedOrders, baseline_revenue: d.baselineRevenue, adjusted_expected_revenue: d.adjustedRevenue, safety_margin_pct: safetyMarginPct, advertising_pct: advertisingPct, special_event_pct: specialEventPct, total_uplift_pct: (totalUplift - 1) * 100 }));
  const dateFrom = days[0]?.date; const dateTo = days[days.length - 1]?.date;
  if (dateFrom && dateTo) { await supabase.from('forecast_daily').delete().gte('date', dateFrom).lte('date', dateTo); await supabase.from('forecast_daily').insert(rows); }
  const totalOrders = days.reduce((s, d) => s + d.adjustedOrders, 0);
  const totalRevenue = days.reduce((s, d) => s + d.adjustedRevenue, 0);
  return { days, totalOrders: Math.round(totalOrders * 10) / 10, totalRevenue: Math.round(totalRevenue * 100) / 100, avgOrdersPerDay: Math.round((totalOrders / numberOfDays) * 10) / 10, avgRevenuePerOrder: totalOrders > 0 ? Math.round((totalRevenue / totalOrders) * 100) / 100 : 0, salesDaysAvailable: salesDays, dateRange: `${dateFrom} - ${dateTo}` };
}
```


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 5 — READDY (6 archivos de componentes)           │
# │                                                         │
# │  Estos archivos son MUY grandes (6K-13K chars).         │
# │  NO caben en un prompt de Readdy de 5000 chars.         │
# │                                                         │
# │  OPCIÓN A: Si Readdy tiene "crear archivo nuevo",       │
# │  crea cada archivo y pega el contenido.                 │
# │                                                         │
# │  OPCIÓN B: Descarga los 6 archivos .tsx que te di       │
# │  y súbelos a tu repo en app/owner/components/           │
# │                                                         │
# │  Los 6 archivos son:                                    │
# │  - components/StaffTab.tsx                              │
# │  - components/InventoryTab.tsx                          │
# │  - components/CashRegisterTab.tsx                       │
# │  - components/ForecastTab.tsx                           │
# │  - components/ShoppingListTab.tsx                       │
# │  - components/ProductionTab.tsx                         │
# │                                                         │
# │  Ya los descargaste en el mensaje anterior.             │
# │  Van en la carpeta: app/owner/components/               │
# └─────────────────────────────────────────────────────────┘


# ┌─────────────────────────────────────────────────────────┐
# │  PASO 6 — READDY                                       │
# │  Manda este prompt (conectar tabs al page.tsx)          │
# │  Chars: ~3800                                           │
# └─────────────────────────────────────────────────────────┘

En el archivo app/owner/page.tsx

Busca los imports al inicio del archivo. Después de la línea que importa ReservationsManager, agrega estos imports:

```
import StaffTab from './components/StaffTab';
import InventoryTab from './components/InventoryTab';
import CashRegisterTab from './components/CashRegisterTab';
import ForecastTab from './components/ForecastTab';
import ShoppingListTab from './components/ShoppingListTab';
import ProductionTab from './components/ProductionTab';
```

Luego actualiza el type del activeTab. Tienes esto:

```
  const [activeTab, setActiveTab] = useState<'orders' | 'reports' | 'reservations' | 'menu'>('orders');
```

Reemplázalo por esto:

```
  const [activeTab, setActiveTab] = useState<'orders' | 'reports' | 'reservations' | 'menu' | 'cashRegister' | 'inventory' | 'forecast' | 'shoppingList' | 'production' | 'staff'>('orders');
```

Luego busca el botón de tab de Reservaciones en la navegación. Justo ANTES de ese botón, agrega estos:

```
          <button onClick={() => setActiveTab('cashRegister')} className={`py-3 md:py-4 px-2 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm md:text-base ${activeTab === 'cashRegister' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Cash Register</button>
          <button onClick={() => setActiveTab('inventory')} className={`py-3 md:py-4 px-2 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm md:text-base ${activeTab === 'inventory' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Inventory</button>
          <button onClick={() => setActiveTab('forecast')} className={`py-3 md:py-4 px-2 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm md:text-base ${activeTab === 'forecast' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Forecast</button>
          <button onClick={() => setActiveTab('shoppingList')} className={`py-3 md:py-4 px-2 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm md:text-base ${activeTab === 'shoppingList' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Shopping List</button>
          <button onClick={() => setActiveTab('production')} className={`py-3 md:py-4 px-2 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm md:text-base ${activeTab === 'production' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Production</button>
          <button onClick={() => setActiveTab('staff')} className={`py-3 md:py-4 px-2 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm md:text-base ${activeTab === 'staff' ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Staff</button>
```

Luego busca donde se renderizan los tabs en el main. Después del bloque de reservaciones, agrega:

```
        {activeTab === 'cashRegister' && (<div className="bg-white rounded-lg shadow-sm p-4 md:p-6"><CashRegisterTab /></div>)}
        {activeTab === 'inventory' && (<div className="bg-white rounded-lg shadow-sm p-4 md:p-6"><InventoryTab /></div>)}
        {activeTab === 'forecast' && (<div className="bg-white rounded-lg shadow-sm p-4 md:p-6"><ForecastTab /></div>)}
        {activeTab === 'shoppingList' && (<div className="bg-white rounded-lg shadow-sm p-4 md:p-6"><ShoppingListTab /></div>)}
        {activeTab === 'production' && (<div className="bg-white rounded-lg shadow-sm p-4 md:p-6"><ProductionTab /></div>)}
        {activeTab === 'staff' && (<div className="bg-white rounded-lg shadow-sm p-4 md:p-6"><StaffTab /></div>)}
```


# ══════════════════════════════════════════════════════════════
# CHECKLIST FINAL
# ══════════════════════════════════════════════════════════════
#
# ☐ PASO 1 — SUPABASE: Ejecutar SQL (crear 8 tablas + storage)
# ☐ PASO 2 — READDY: Reemplazar lib/config.ts (~2300 chars ✅)
# ☐ PASO 3 — READDY: Crear lib/calculations.ts (~2400 chars ✅)
# ☐ PASO 4 — READDY: Crear lib/forecastEngine.ts (~4100 chars ✅)
# ☐ PASO 5 — MANUAL: Subir 6 archivos .tsx a app/owner/components/
# ☐ PASO 6 — READDY: Conectar tabs al owner/page.tsx (~3800 chars ✅)
#
# TOTAL: 1 SQL + 4 prompts Readdy + 6 archivos manuales
# ══════════════════════════════════════════════════════════════
