'use client';
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from '@/lib/config';
import { formatPrice, todayLocal } from '@/lib/calculations';
const sb = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);

interface W { id:string; withdrawal_date:string; amount:number; description:string; recipient:string|null; payment_method:string; created_at:string; }

export default function CashRegisterTab() {
  const [date, setDate] = useState(todayLocal());
  const [openingCash, setOpeningCash] = useState(0);
  const [withdrawals, setWithdrawals] = useState<W[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBaseModal, setShowBaseModal] = useState(false);
  const [showWModal, setShowWModal] = useState(false);
  const [baseAmt, setBaseAmt] = useState('');
  const [wAmt, setWAmt] = useState('');
  const [wDesc, setWDesc] = useState('');
  const [wRecip, setWRecip] = useState('');
  const [wMethod, setWMethod] = useState('cash');

  useEffect(() => { load(); }, [date]);

  const load = async () => {
    setLoading(true);
    const { data: dc } = await sb.from('daily_closings').select('opening_cash').eq('closing_date', date).maybeSingle();
    setOpeningCash(dc ? Number(dc.opening_cash) : 0);
    const { data: ws } = await sb.from('cash_withdrawals').select('*').eq('withdrawal_date', date).order('created_at', { ascending: false });
    setWithdrawals(ws || []);
    setLoading(false);
  };

  const totalW = withdrawals.reduce((s, w) => s + w.amount, 0);
  const net = openingCash - totalW;

  const prevDay = () => { const d=new Date(date); d.setDate(d.getDate()-1); setDate(d.toISOString().split('T')[0]); };
  const nextDay = () => { const d=new Date(date); d.setDate(d.getDate()+1); setDate(d.toISOString().split('T')[0]); };

  const saveBase = async () => {
    const amt = parseFloat(baseAmt); if (isNaN(amt) || amt < 0) return;
    await sb.from('daily_closings').upsert({ closing_date: date, opening_cash: amt, updated_at: new Date().toISOString() }, { onConflict: 'closing_date' });
    setShowBaseModal(false); setBaseAmt(''); load();
  };

  const addW = async () => {
    const amt = parseFloat(wAmt); if (isNaN(amt) || amt <= 0 || !wDesc.trim()) return;
    await sb.from('cash_withdrawals').insert({ withdrawal_date: date, amount: amt, description: wDesc, recipient: wRecip || null, payment_method: wMethod });
    setShowWModal(false); setWAmt(''); setWDesc(''); setWRecip(''); setWMethod('cash'); load();
  };

  const delW = async (id: string) => { if (!confirm('¿Eliminar este retiro?')) return; await sb.from('cash_withdrawals').delete().eq('id', id); load(); };

  return (<div>
    {/* Header with date nav */}
    <div className="flex items-center justify-between mb-4">
      <h2 className="text-xl font-bold">Cash Register</h2>
      <div className="flex items-center gap-2">
        <button onClick={prevDay} className="p-2 hover:bg-gray-100 rounded cursor-pointer"><i className="ri-arrow-left-s-line text-lg"></i></button>
        <input type="date" value={date} onChange={e=>setDate(e.target.value)} className="px-3 py-2 border rounded-lg text-sm"/>
        <button onClick={nextDay} className="p-2 hover:bg-gray-100 rounded cursor-pointer"><i className="ri-arrow-right-s-line text-lg"></i></button>
      </div>
    </div>
    <p className="text-sm text-gray-500 mb-6">{new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'})}</p>

    {loading ? <p className="text-center py-10 text-gray-400">Loading...</p> : (<>
      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-green-50 border border-green-200 rounded-xl p-5">
          <p className="text-sm text-green-700 font-medium mb-1"><i className="ri-safe-2-line mr-1"></i>Opening Cash</p>
          <p className="text-xs text-gray-500 mb-2">Money the day started with (leftover from previous day)</p>
          <p className="text-3xl font-bold text-green-600">{formatPrice(openingCash)}</p>
          <button onClick={()=>{setBaseAmt(String(openingCash));setShowBaseModal(true);}} className="mt-3 w-full px-4 py-2 bg-green-600 text-white rounded-lg cursor-pointer font-medium"><i className="ri-edit-line mr-1"></i>Modify Base</button>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-5">
          <p className="text-sm text-red-700 font-medium mb-1"><i className="ri-arrow-down-circle-line mr-1"></i>Withdrawals</p>
          <p className="text-xs text-gray-500 mb-2">Money withdrawn from the register during the day</p>
          <p className="text-3xl font-bold text-red-600">{formatPrice(totalW)}</p>
          <button onClick={()=>setShowWModal(true)} className="mt-3 w-full px-4 py-2 bg-red-600 text-white rounded-lg cursor-pointer font-medium"><i className="ri-add-line mr-1"></i>+ Add Withdrawal</button>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">
          <p className="text-sm text-blue-700 font-medium mb-1"><i className="ri-wallet-3-line mr-1"></i>Net Cash in Register</p>
          <p className="text-xs text-gray-500 mb-2">Opening cash minus withdrawals made</p>
          <p className="text-3xl font-bold text-blue-600">{formatPrice(net)}</p>
          <p className="mt-3 text-xs text-gray-500 bg-white rounded-lg px-3 py-2 border">Opening Cash: {formatPrice(openingCash)} − Withdrawals: {formatPrice(totalW)}</p>
        </div>
      </div>

      {/* Withdrawal History */}
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-bold"><i className="ri-list-unordered mr-1"></i>Withdrawal History</h3>
        <span className="text-sm text-gray-500">{withdrawals.length} records</span>
      </div>
      {withdrawals.length===0 ? (
        <div className="text-center py-12 text-gray-400 border rounded-lg bg-white">
          <i className="ri-inbox-line text-4xl block mb-2"></i>
          <p>No withdrawals recorded today</p>
        </div>
      ) : (
        <div className="space-y-2">{withdrawals.map(w=>(
          <div key={w.id} className="bg-white border rounded-lg p-4 flex items-center justify-between">
            <div className="flex-1">
              <p className="font-medium">{w.description}</p>
              {w.recipient && <p className="text-sm text-gray-500">To: {w.recipient}</p>}
              <p className="text-xs text-gray-400 mt-1">{w.payment_method==='cash'?'💵 Cash':w.payment_method==='card'?'💳 Card':'🏦 Transfer'}</p>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-lg font-bold text-red-600">-{formatPrice(w.amount)}</p>
              <button onClick={()=>delW(w.id)} className="p-2 text-red-500 hover:bg-red-50 rounded cursor-pointer"><i className="ri-delete-bin-line"></i></button>
            </div>
          </div>
        ))}</div>
      )}
    </>)}

    {/* Modify Base Modal */}
    {showBaseModal && (<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-sm w-full p-6">
        <h3 className="text-lg font-bold mb-4">Modify Opening Cash</h3>
        <p className="text-sm text-gray-500 mb-3">Date: <strong>{date}</strong></p>
        <input type="number" value={baseAmt} onChange={e=>setBaseAmt(e.target.value)} className="w-full px-3 py-2 border rounded-lg mb-4" step="0.01" min="0" placeholder="0.00"/>
        <div className="flex gap-3">
          <button onClick={()=>setShowBaseModal(false)} className="flex-1 px-4 py-2 border rounded-lg cursor-pointer">Cancel</button>
          <button onClick={saveBase} className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg cursor-pointer">Save</button>
        </div>
      </div>
    </div>)}

    {/* Add Withdrawal Modal */}
    {showWModal && (<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-sm w-full p-6">
        <h3 className="text-lg font-bold mb-4">Add Withdrawal</h3>
        <div className="space-y-3">
          <div><label className="text-sm font-medium">Amount ({RESTAURANT_CONFIG.currencySymbol}) *</label><input type="number" value={wAmt} onChange={e=>setWAmt(e.target.value)} className="w-full px-3 py-2 border rounded-lg mt-1" step="0.01" min="0"/></div>
          <div><label className="text-sm font-medium">Description *</label><input value={wDesc} onChange={e=>setWDesc(e.target.value)} placeholder="e.g., Supplier payment, cleaning service..." className="w-full px-3 py-2 border rounded-lg mt-1"/></div>
          <div><label className="text-sm font-medium">Recipient</label><input value={wRecip} onChange={e=>setWRecip(e.target.value)} placeholder="Recipient name" className="w-full px-3 py-2 border rounded-lg mt-1"/></div>
          <div><label className="text-sm font-medium">Method</label><select value={wMethod} onChange={e=>setWMethod(e.target.value)} className="w-full px-3 py-2 border rounded-lg mt-1"><option value="cash">💵 Cash</option><option value="card">💳 Card</option><option value="transfer">🏦 Transfer</option></select></div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={()=>setShowWModal(false)} className="flex-1 px-4 py-2 border rounded-lg cursor-pointer">Cancel</button>
          <button onClick={addW} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg cursor-pointer">Add Withdrawal</button>
        </div>
      </div>
    </div>)}
  </div>);
}
