'use client';
import { useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from '@/lib/config';
import { formatPrice } from '@/lib/calculations';
const sb = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);

interface SLItem { ingredient_name:string; unit:string; current_stock_qty:number; expected_consumption:number; recommended_purchase:number; gap:number; has_recipe:boolean; supplier:string|null; }
interface SLResult { date_from:string; date_to:string; total_adjusted_orders:number; items:SLItem[]; warnings:string[]; }

export default function ShoppingListTab() {
  const tomorrow=()=>{const d=new Date();d.setDate(d.getDate()+1);return d.toISOString().split('T')[0];};
  const addDays=(s:string,n:number)=>{const d=new Date(s);d.setDate(d.getDate()+n);return d.toISOString().split('T')[0];};

  const [startDate,setStartDate]=useState(tomorrow());
  const [days,setDays]=useState(7);
  const [buffer,setBuffer]=useState(10);
  const [loading,setLoading]=useState(false);
  const [result,setResult]=useState<SLResult|null>(null);
  const [error,setError]=useState('');
  const [showHistory,setShowHistory]=useState(false);

  const endDate=addDays(startDate,days-1);

  const generate=async()=>{
    setLoading(true);setError('');setResult(null);
    try {
      // 1. Get forecast data
      const{data:forecast}=await sb.from('forecast_daily').select('date,adjusted_expected_orders').gte('date',startDate).lte('date',endDate);
      if(!forecast||forecast.length===0){setError('No forecast data for this period. Generate a forecast first.');setLoading(false);return;}
      const totalOrders=forecast.reduce((s:number,f:any)=>s+Number(f.adjusted_expected_orders),0);

      // 2. Get recipes + inventory
      const{data:recipes}=await sb.from('recipes').select('menu_sku,ingredient_id,quantity_required,unit');
      const{data:invItems}=await sb.from('inventory_items').select('id,name,unit,current_stock,min_stock,supplier');
      const invMap=new Map((invItems||[]).map((i:any)=>[i.id,i]));

      // 3. Get historical order items for product mix (last 60 days)
      const cut=new Date();cut.setDate(cut.getDate()-60);
      const{data:oi}=await sb.from('order_items').select('sku,qty').gte('created_at',cut.toISOString());
      const skuTotals=new Map<string,number>();let grand=0;
      for(const o of oi||[]){const k=o.sku||'';skuTotals.set(k,(skuTotals.get(k)||0)+o.qty);grand+=o.qty;}

      // 4. Calculate avg items per order
      const{count}=await sb.from('orders').select('id',{count:'exact',head:true}).gte('created_at',cut.toISOString()).eq('status','completed');
      const completedOrders=Number(count)||1;
      const avgItems=grand>0?grand/completedOrders:2.5;
      const totalUnits=totalOrders*avgItems;

      // 5. Calculate consumption per ingredient
      const consumption=new Map<string,number>();
      for(const r of recipes||[]){
        const frac=grand>0?(skuTotals.get(r.menu_sku)||0)/grand:0;
        if(frac===0)continue;
        const usage=totalUnits*frac*r.quantity_required;
        consumption.set(r.ingredient_id,(consumption.get(r.ingredient_id)||0)+usage);
      }

      // 6. Build shopping list items
      const items:SLItem[]=[];const warnings:string[]=[];
      if(!recipes||recipes.length===0)warnings.push('No recipes (BOM) configured. Add recipes to calculate ingredient needs.');
      if(grand===0)warnings.push('No sales history found. Product mix cannot be calculated.');

      for(const[id,exp]of consumption){
        const inv=invMap.get(id);
        const stock=inv?.current_stock||0;
        const withBuf=exp*(1+buffer/100);
        const gap=Math.max(0,withBuf-stock);
        items.push({ingredient_name:inv?.name||id.slice(0,8),unit:inv?.unit||'',current_stock_qty:stock,expected_consumption:Math.round(exp*100)/100,recommended_purchase:Math.round(gap*100)/100,gap:Math.round(gap*100)/100,has_recipe:true,supplier:inv?.supplier||null});
      }

      // 7. Items with low stock but no recipe
      for(const[id,inv]of invMap){
        if(consumption.has(id))continue;
        if(inv.current_stock<inv.min_stock){
          const gap=Math.max(0,inv.min_stock*2-inv.current_stock);
          items.push({ingredient_name:inv.name,unit:inv.unit||'',current_stock_qty:inv.current_stock,expected_consumption:0,recommended_purchase:Math.round(gap*100)/100,gap:Math.round(gap*100)/100,has_recipe:false,supplier:inv.supplier||null});
        }
      }

      items.sort((a,b)=>b.gap-a.gap);
      setResult({date_from:startDate,date_to:endDate,total_adjusted_orders:Math.round(totalOrders*10)/10,items,warnings});
    }catch(e:any){setError(e.message||'Error generating shopping list');}
    setLoading(false);
  };

  return(<div>
    <div className="flex items-center justify-between mb-2">
      <h2 className="text-xl font-bold">Shopping List</h2>
      <button onClick={()=>setShowHistory(!showHistory)} className="text-sm text-gray-500 hover:text-gray-700 cursor-pointer"><i className="ri-history-line mr-1"></i>Show History</button>
    </div>
    <p className="text-sm text-gray-500 mb-6">Based on Forecast and Recipes (BOM)</p>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Config */}
      <div className="space-y-6">
        <div className="bg-white border rounded-xl p-6">
          <h3 className="font-bold mb-4"><i className="ri-calendar-line mr-1"></i>Period</h3>
          <div className="space-y-3">
            <div><label className="text-sm font-medium">Start Date</label><input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg mt-1"/></div>
            <div><label className="text-sm font-medium">Number of Days</label><div className="flex gap-2 mt-2">{[7,14,30].map(d=>(<button key={d} onClick={()=>setDays(d)} className={`px-4 py-2 rounded-lg text-sm cursor-pointer ${days===d?'bg-teal-600 text-white':'bg-gray-100 hover:bg-gray-200'}`}>{d}d</button>))}</div></div>
            <p className="text-xs text-gray-500">End date: {endDate}</p>
          </div>
        </div>

        <div className="bg-white border rounded-xl p-6">
          <h3 className="font-bold mb-4"><i className="ri-shield-check-line mr-1"></i>Safety Buffer</h3>
          <div className="flex justify-between text-sm mb-1"><span>Additional Buffer</span><span className="font-medium text-teal-600">{buffer}%</span></div>
          <input type="range" min={0} max={30} value={buffer} onChange={e=>setBuffer(+e.target.value)} className="w-full accent-teal-600"/>
          <p className="text-xs text-gray-400 mt-1">Recommended: 10–15% for unexpected demand or delivery delays</p>
        </div>

        <button onClick={generate} disabled={loading} className="w-full px-6 py-4 bg-teal-600 text-white rounded-xl font-bold text-lg hover:bg-teal-700 disabled:opacity-50 cursor-pointer transition-colors">
          <i className="ri-shopping-cart-line mr-2"></i>{loading?'Generating...':'Generate List'}
        </button>
      </div>

      {/* Right: Results */}
      <div>
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 mb-4"><i className="ri-error-warning-line mr-1"></i>{error}</div>}
        {result && result.warnings.map((w,i)=><div key={i} className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800 text-sm mb-2"><i className="ri-alert-line mr-1"></i>{w}</div>)}

        {!result ? (
          <div className="text-center py-20 text-gray-400 border rounded-xl bg-white">
            <i className="ri-shopping-cart-line text-6xl block mb-3 text-teal-200"></i>
            <p className="font-medium text-lg">No shopping list generated yet</p>
            <p className="text-sm mt-1">Choose a period and click "Generate List"</p>
          </div>
        ) : result.items.length === 0 ? (
          <div className="text-center py-16 text-gray-400 border rounded-xl bg-white">
            <i className="ri-checkbox-circle-line text-5xl block mb-3 text-green-300"></i>
            <p className="font-medium">No items needed for this period</p>
            <p className="text-sm mt-1">Stock levels are sufficient</p>
          </div>
        ) : (
          <div className="border rounded-xl overflow-hidden bg-white">
            <div className="px-4 py-3 border-b bg-gray-50 flex justify-between items-center">
              <span className="font-bold text-sm"><i className="ri-shopping-cart-2-line mr-1"></i>Shopping List ({result.items.length} items)</span>
              <span className="text-sm text-gray-500">{result.total_adjusted_orders} expected orders</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="px-3 py-2 text-left">Ingredient</th>
                    <th className="px-3 py-2 text-center">In Stock</th>
                    <th className="px-3 py-2 text-center">Expected Use</th>
                    <th className="px-3 py-2 text-center font-bold">Buy</th>
                  </tr>
                </thead>
                <tbody>
                  {result.items.map((it,i)=>(
                    <tr key={i} className="border-b hover:bg-gray-50">
                      <td className="px-3 py-2">
                        <span className="font-medium">{it.ingredient_name}</span>
                        {it.supplier && <span className="block text-xs text-gray-400">{it.supplier}</span>}
                        {!it.has_recipe && <span className="text-xs text-amber-600 ml-1">(low stock)</span>}
                      </td>
                      <td className="px-3 py-2 text-center">{it.current_stock_qty} {it.unit}</td>
                      <td className="px-3 py-2 text-center">{it.expected_consumption} {it.unit}</td>
                      <td className="px-3 py-2 text-center font-bold">
                        {it.recommended_purchase > 0
                          ? <span className="text-red-600">{it.recommended_purchase} {it.unit}</span>
                          : <span className="text-green-600">✓</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  </div>);
}
