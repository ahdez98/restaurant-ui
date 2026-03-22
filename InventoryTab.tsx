'use client';
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from '@/lib/config';
import { formatPrice } from '@/lib/calculations';
const sb = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);

interface Inv { id:string; name:string; category:string; unit:string; current_stock:number; min_stock:number; unit_cost:number; supplier:string|null; notes:string|null; last_restocked:string|null; }
const UNITS=['kg','g','L','ml','unidades','cajas','botellas','latas','porciones'];
const empty={name:'',category:'General',unit:'kg',current_stock:0,min_stock:0,unit_cost:0,supplier:'',notes:'',last_restocked:''};

export default function InventoryTab() {
  const [items,setItems]=useState<Inv[]>([]);
  const [loading,setLoading]=useState(true);
  const [search,setSearch]=useState('');
  const [catF,setCatF]=useState('');
  const [modal,setModal]=useState(false);
  const [edit,setEdit]=useState<Inv|null>(null);
  const [f,setF]=useState(empty);
  const [dateFrom,setDateFrom]=useState('');
  const [dateTo,setDateTo]=useState('');

  useEffect(()=>{load();},[]);

  const load=async()=>{
    setLoading(true);
    const{data}=await sb.from('inventory_items').select('*').order('name');
    setItems(data||[]);
    setLoading(false);
  };

  const cats=[...new Set(items.map(i=>i.category))].sort();
  const filtered=items.filter(i=>{
    if(catF&&i.category!==catF)return false;
    if(search&&!i.name.toLowerCase().includes(search.toLowerCase())&&!(i.supplier||'').toLowerCase().includes(search.toLowerCase()))return false;
    if(dateFrom&&i.last_restocked&&i.last_restocked<dateFrom)return false;
    if(dateTo&&i.last_restocked&&i.last_restocked>dateTo)return false;
    return true;
  });

  const totalVal=items.reduce((s,i)=>s+i.current_stock*i.unit_cost,0);
  const filteredVal=filtered.reduce((s,i)=>s+i.current_stock*i.unit_cost,0);
  const lowCt=items.filter(i=>i.current_stock<=i.min_stock&&i.min_stock>0).length;
  const openAdd=()=>{setEdit(null);setF(empty);setModal(true);};
  const openEdit=(i:Inv)=>{setEdit(i);setF({name:i.name,category:i.category,unit:i.unit,current_stock:i.current_stock,min_stock:i.min_stock,unit_cost:i.unit_cost,supplier:i.supplier||'',notes:i.notes||'',last_restocked:i.last_restocked||''});setModal(true);};

  const save=async()=>{
    if(!f.name.trim())return;
    const p={name:f.name,category:f.category,unit:f.unit,current_stock:+f.current_stock,min_stock:+f.min_stock,unit_cost:+f.unit_cost,supplier:f.supplier||null,notes:f.notes||null,last_restocked:f.last_restocked||null,updated_at:new Date().toISOString()};
    if(edit)await sb.from('inventory_items').update(p).eq('id',edit.id);
    else await sb.from('inventory_items').insert(p);
    setModal(false);load();
  };

  const del=async(id:string)=>{if(!confirm('¿Eliminar este item?'))return;await sb.from('inventory_items').delete().eq('id',id);load();};

  return(<div>
    {/* Header */}
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div><h2 className="text-xl font-bold">inventoryTitle</h2><p className="text-sm text-gray-500">{items.length} items total</p></div>
      <button onClick={openAdd} className="px-4 py-2 bg-teal-600 text-white rounded-lg cursor-pointer whitespace-nowrap"><i className="ri-add-line mr-2"></i>+ addInventoryItem</button>
    </div>

    {/* KPI Cards */}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div className="bg-white border rounded-lg p-4"><p className="text-sm text-gray-500">Total Items</p><p className="text-2xl font-bold">{items.length}</p></div>
      <div className="bg-white border rounded-lg p-4"><p className="text-sm text-gray-500">Inventory value</p><p className="text-2xl font-bold text-teal-600">{formatPrice(totalVal)}</p></div>
      <div className="bg-white border rounded-lg p-4"><p className="text-sm text-gray-500">Categories</p><p className="text-2xl font-bold">{cats.length}</p></div>
      <div className="bg-white border rounded-lg p-4"><p className="text-sm text-gray-500">lowStock</p><p className={`text-2xl font-bold ${lowCt>0?'text-amber-600':'text-green-600'}`}>{lowCt}{lowCt>0&&' ⚠'}</p></div>
    </div>

    {/* Filters */}
    <div className="flex flex-wrap gap-3 mb-2">
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name, category or supplier..." className="flex-1 min-w-[250px] px-3 py-2 border rounded-lg text-sm"/>
      <select value={catF} onChange={e=>setCatF(e.target.value)} className="px-3 py-2 border rounded-lg text-sm">
        <option value="">All categories</option>
        {cats.map(c=><option key={c} value={c}>{c}</option>)}
      </select>
    </div>
    <div className="flex flex-wrap gap-3 mb-4 items-center">
      <span className="text-xs text-gray-500">Date added:</span>
      <span className="text-xs text-gray-400">From</span>
      <input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)} className="px-2 py-1 border rounded text-xs"/>
      <span className="text-xs text-gray-400">To</span>
      <input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)} className="px-2 py-1 border rounded text-xs"/>
      {(dateFrom||dateTo)&&<button onClick={()=>{setDateFrom('');setDateTo('');}} className="text-xs text-blue-600 cursor-pointer hover:underline">View all</button>}
      {(dateFrom||dateTo)&&<button onClick={()=>{const n=new Date(),m=n.getMonth(),y=n.getFullYear();setDateFrom(`${y}-${String(m+1).padStart(2,'0')}-01`);setDateTo(n.toISOString().split('T')[0]);}} className="text-xs text-blue-600 cursor-pointer hover:underline">This month</button>}
    </div>

    <div className="flex justify-between items-center mb-3">
      <p className="text-sm text-gray-500">{filtered.length} items found</p>
      {filtered.length!==items.length&&<p className="text-sm text-teal-600 font-medium">Filtered value: {formatPrice(filteredVal)}</p>}
    </div>

    {/* Table */}
    {loading?<p className="text-center py-10 text-gray-400">Loading...</p>:(
      <div className="border rounded-lg overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-3 py-2 text-left text-xs text-gray-500 uppercase">Name ↕</th>
              <th className="px-3 py-2 text-left text-xs text-gray-500 uppercase">Category ↕</th>
              <th className="px-3 py-2 text-center text-xs text-gray-500 uppercase">currentStock ↕</th>
              <th className="px-3 py-2 text-center text-xs text-gray-500 uppercase">Unit</th>
              <th className="px-3 py-2 text-right text-xs text-gray-500 uppercase">price/U ↕</th>
              <th className="px-3 py-2 text-right text-xs text-gray-500 uppercase">total value ↕</th>
              <th className="px-3 py-2 text-center text-xs text-gray-500 uppercase">Date ↕</th>
              <th className="px-3 py-2 text-left text-xs text-gray-500 uppercase">Notes</th>
              <th className="px-3 py-2 text-center text-xs text-gray-500 uppercase">Status</th>
              <th className="px-3 py-2 text-center text-xs text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map(i=>{
              const low=i.current_stock<=i.min_stock&&i.min_stock>0;
              return(<tr key={i.id} className="hover:bg-gray-50">
                <td className="px-3 py-2"><span className="font-medium">{i.name}</span>{i.supplier&&<span className="block text-xs text-gray-400">{i.supplier}</span>}</td>
                <td className="px-3 py-2 text-sm">{i.category}</td>
                <td className="px-3 py-2 text-center text-sm">{i.current_stock}{i.min_stock>0&&<span className="text-xs text-gray-400"> / {i.min_stock} min</span>}</td>
                <td className="px-3 py-2 text-center text-sm">{i.unit}</td>
                <td className="px-3 py-2 text-right text-sm">{formatPrice(i.unit_cost)}</td>
                <td className="px-3 py-2 text-right text-sm font-medium">{formatPrice(i.current_stock*i.unit_cost)}</td>
                <td className="px-3 py-2 text-center text-xs text-gray-500">{i.last_restocked||'—'}</td>
                <td className="px-3 py-2 text-xs text-gray-500 max-w-[150px] truncate">{i.notes||''}</td>
                <td className="px-3 py-2 text-center"><span className={`px-2 py-1 rounded-full text-xs ${low?'bg-amber-100 text-amber-800':'bg-green-100 text-green-800'}`}>{low?'Low':'OK'}</span></td>
                <td className="px-3 py-2 text-center">
                  <button onClick={()=>openEdit(i)} className="p-1 text-blue-600 cursor-pointer mr-1"><i className="ri-edit-line"></i></button>
                  <button onClick={()=>del(i.id)} className="p-1 text-red-600 cursor-pointer"><i className="ri-delete-bin-line"></i></button>
                </td>
              </tr>);
            })}
          </tbody>
        </table>
      </div>
    )}

    {/* Add/Edit Modal */}
    {modal&&(<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between mb-4">
          <h3 className="text-lg font-bold">{edit?'Edit inventory item':'Add inventory item'}</h3>
          <button onClick={()=>setModal(false)} className="cursor-pointer"><i className="ri-close-line text-xl"></i></button>
        </div>
        <div className="space-y-3">
          <div><label className="text-sm font-medium">Name *</label><input value={f.name} onChange={e=>setF({...f,name:e.target.value})} className="w-full px-3 py-2 border rounded-lg mt-1"/></div>
          <div><label className="text-sm font-medium">Category *</label><input value={f.category} onChange={e=>setF({...f,category:e.target.value})} className="w-full px-3 py-2 border rounded-lg mt-1" list="ic"/><datalist id="ic">{cats.map(c=><option key={c} value={c}/>)}</datalist><button onClick={()=>{const nc=prompt('New category name:');if(nc)setF({...f,category:nc});}} className="text-xs text-teal-600 mt-1 cursor-pointer">+ New</button></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-sm font-medium">Current stock *</label><input type="number" value={f.current_stock} onChange={e=>setF({...f,current_stock:+e.target.value})} className="w-full px-3 py-2 border rounded-lg mt-1" min="0"/></div>
            <div><label className="text-sm font-medium">Unit *</label><select value={f.unit} onChange={e=>setF({...f,unit:e.target.value})} className="w-full px-3 py-2 border rounded-lg mt-1">{UNITS.map(u=><option key={u}>{u}</option>)}</select></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-sm font-medium">Minimum stock</label><input type="number" value={f.min_stock} onChange={e=>setF({...f,min_stock:+e.target.value})} className="w-full px-3 py-2 border rounded-lg mt-1" min="0"/></div>
            <div><label className="text-sm font-medium">Unit price ({RESTAURANT_CONFIG.currencySymbol}) *</label><input type="number" value={f.unit_cost} onChange={e=>setF({...f,unit_cost:+e.target.value})} className="w-full px-3 py-2 border rounded-lg mt-1" step="0.01" min="0"/></div>
          </div>
          <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 flex justify-between">
            <span className="text-sm">Calculated total value</span>
            <span className="font-bold text-teal-600">{formatPrice(f.current_stock*f.unit_cost)}</span>
          </div>
          <div><label className="text-sm font-medium">Supplier</label><input value={f.supplier} onChange={e=>setF({...f,supplier:e.target.value})} placeholder="Supplier name" className="w-full px-3 py-2 border rounded-lg mt-1"/></div>
          <div><label className="text-sm font-medium">Date added</label><input type="date" value={f.last_restocked} onChange={e=>setF({...f,last_restocked:e.target.value})} className="w-full px-3 py-2 border rounded-lg mt-1"/></div>
          <div><label className="text-sm font-medium">Notes</label><textarea value={f.notes} onChange={e=>setF({...f,notes:e.target.value})} placeholder="Observations, storage conditions..." className="w-full px-3 py-2 border rounded-lg mt-1" rows={2} maxLength={500}/><p className="text-xs text-gray-400 text-right">{(f.notes||'').length}/500</p></div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={()=>setModal(false)} className="flex-1 px-4 py-2 border rounded-lg cursor-pointer">Cancel</button>
          <button onClick={save} className="flex-1 px-4 py-2 bg-teal-600 text-white rounded-lg cursor-pointer">{edit?'Save changes':'+ Add Item'}</button>
        </div>
      </div>
    </div>)}
  </div>);
}
