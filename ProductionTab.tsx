'use client';
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from '@/lib/config';
const sb = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);

interface MenuOpt { sku:string; name:string; }
interface Ingredient { ingredient_id:string; name:string; quantity_required:number; unit:string; current_stock:number; needed:number; gap:number; }

export default function ProductionTab() {
  const [menuOptions, setMenuOptions] = useState<MenuOpt[]>([]);
  const [selectedSku, setSelectedSku] = useState('');
  const [qty, setQty] = useState(0);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadMenu(); }, []);

  const loadMenu = async () => {
    const { data } = await sb.from('menu_items').select('sku, name').eq('available', true).order('name');
    setMenuOptions(data?.map((d:any)=>({sku:d.sku,name:d.name}))||[]);
  };

  const calculate = async () => {
    if (!selectedSku || qty <= 0) return;
    setLoading(true); setIngredients([]);

    const { data: recipes } = await sb.from('recipes').select('ingredient_id, quantity_required, unit').eq('menu_sku', selectedSku);
    if (!recipes || recipes.length === 0) {
      setIngredients([]);
      setLoading(false);
      return;
    }

    const ids = recipes.map((r:any)=>r.ingredient_id);
    const { data: invItems } = await sb.from('inventory_items').select('id, name, current_stock, unit').in('id', ids);
    const invMap = new Map((invItems||[]).map((i:any)=>[i.id,i]));

    const result: Ingredient[] = recipes.map((r:any)=>{
      const inv = invMap.get(r.ingredient_id);
      const needed = r.quantity_required * qty;
      const stock = inv?.current_stock || 0;
      return {
        ingredient_id: r.ingredient_id,
        name: inv?.name || 'Unknown',
        quantity_required: r.quantity_required,
        unit: r.unit || inv?.unit || '',
        current_stock: stock,
        needed: Math.round(needed*100)/100,
        gap: Math.round(Math.max(0, needed - stock)*100)/100
      };
    });

    setIngredients(result);
    setLoading(false);
  };

  const savePlan = async () => {
    if (ingredients.length === 0) return;
    setSaving(true);
    const menuName = menuOptions.find(m=>m.sku===selectedSku)?.name || selectedSku;
    await sb.from('production_plans').insert({ menu_sku: selectedSku, menu_name: menuName, planned_qty: qty, ingredients: ingredients });
    setSaving(false);
    alert('Production plan saved!');
  };

  const selectedName = menuOptions.find(m=>m.sku===selectedSku)?.name || '';

  return (<div>
    <h2 className="text-xl font-bold mb-6">Production Planner</h2>

    {/* Controls */}
    <div className="bg-white border rounded-xl p-6 mb-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div className="md:col-span-2">
          <label className="text-sm font-medium">Product</label>
          <select value={selectedSku} onChange={e=>setSelectedSku(e.target.value)} className="w-full px-3 py-2 border rounded-lg mt-1">
            <option value="">Select a product...</option>
            {menuOptions.map(m=><option key={m.sku} value={m.sku}>{m.name}</option>)}
          </select>
        </div>
        <div>
          <label className="text-sm font-medium">Planned Quantity</label>
          <input type="number" value={qty} onChange={e=>setQty(+e.target.value)} min={0} className="w-full px-3 py-2 border rounded-lg mt-1"/>
        </div>
        <button onClick={calculate} disabled={!selectedSku||qty<=0||loading} className="px-4 py-2 bg-teal-600 text-white rounded-lg disabled:opacity-50 cursor-pointer whitespace-nowrap font-medium">
          <i className="ri-calculator-line mr-1"></i>Calculate Ingredients
        </button>
      </div>
      {ingredients.length > 0 && (
        <div className="flex gap-2 mt-3">
          <button onClick={savePlan} disabled={saving} className="px-4 py-2 border rounded-lg text-sm cursor-pointer hover:bg-gray-50">
            <i className="ri-save-line mr-1"></i>{saving?'Saving...':'Save Plan'}
          </button>
        </div>
      )}
    </div>

    {/* Results */}
    <h3 className="font-bold mb-3">Required Ingredients</h3>
    {loading ? <p className="text-center py-10 text-gray-400">Calculating...</p> : ingredients.length === 0 ? (
      <div className="text-center py-16 text-gray-400 border rounded-xl bg-white">
        <i className="ri-tools-line text-5xl block mb-3 text-gray-300"></i>
        <p className="font-medium">Select a product, set the quantity and click "Calculate Ingredients"</p>
        {selectedSku && qty > 0 && !loading && (
          <p className="text-sm text-amber-600 mt-2"><i className="ri-alert-line mr-1"></i>No recipes (BOM) found for this product. Add recipes in the database first.</p>
        )}
      </div>
    ) : (
      <div className="border rounded-xl overflow-hidden bg-white">
        <div className="px-4 py-3 border-b bg-gray-50 flex justify-between items-center">
          <span className="font-bold text-sm">{selectedName} × {qty}</span>
          <span className="text-sm text-gray-500">{ingredients.length} ingredients</span>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 text-left">Ingredient</th>
              <th className="px-4 py-3 text-center">Per Unit</th>
              <th className="px-4 py-3 text-center">Needed (×{qty})</th>
              <th className="px-4 py-3 text-center">In Stock</th>
              <th className="px-4 py-3 text-center">Gap</th>
              <th className="px-4 py-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {ingredients.map(ig=>(
              <tr key={ig.ingredient_id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{ig.name}</td>
                <td className="px-4 py-3 text-center">{ig.quantity_required} {ig.unit}</td>
                <td className="px-4 py-3 text-center font-medium">{ig.needed} {ig.unit}</td>
                <td className="px-4 py-3 text-center">{ig.current_stock} {ig.unit}</td>
                <td className="px-4 py-3 text-center font-bold text-red-600">{ig.gap > 0 ? `${ig.gap} ${ig.unit}` : '—'}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`px-2 py-1 rounded-full text-xs ${ig.gap > 0 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                    {ig.gap > 0 ? 'Need to buy' : 'OK'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>);
}
