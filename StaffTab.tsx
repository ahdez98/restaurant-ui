'use client';
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { RESTAURANT_CONFIG } from '@/lib/config';
const sb = createClient(RESTAURANT_CONFIG.supabaseUrl, RESTAURANT_CONFIG.supabaseKey);
interface S { id:string; name:string; role:string; active:boolean; }
const ROLES = ['waiter','chef','bartender','manager','host','cashier'];
export default function StaffTab() {
  const [list, setList] = useState<S[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(false);
  const [edit, setEdit] = useState<S|null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState('waiter');
  const [del, setDel] = useState<S|null>(null);
  useEffect(() => { load(); }, []);
  const load = async () => { setLoading(true); const {data}=await sb.from('staff').select('*').order('name'); setList(data||[]); setLoading(false); };
  const filtered = list.filter(s => { if(filter==='active'&&!s.active) return false; if(filter==='inactive'&&s.active) return false; if(search&&!s.name.toLowerCase().includes(search.toLowerCase())) return false; return true; });
  const openAdd = () => { setEdit(null); setName(''); setRole('waiter'); setModal(true); };
  const openEdit = (s:S) => { setEdit(s); setName(s.name); setRole(s.role); setModal(true); };
  const save = async () => { if(!name.trim()) return; if(edit) await sb.from('staff').update({name,role,updated_at:new Date().toISOString()}).eq('id',edit.id); else await sb.from('staff').insert({name,role}); setModal(false); load(); };
  const toggle = async (s:S) => { await sb.from('staff').update({active:!s.active}).eq('id',s.id); load(); };
  const remove = async () => { if(!del) return; await sb.from('staff').delete().eq('id',del.id); setDel(null); load(); };
  return (<div>
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <h2 className="text-xl font-bold">Staff Management</h2>
      <button onClick={openAdd} className="px-4 py-2 bg-teal-600 text-white rounded-lg cursor-pointer whitespace-nowrap">+ Add Staff</button>
    </div>
    <div className="flex flex-wrap gap-3 mb-4">
      <div className="flex gap-1">{(['all','active','inactive'] as const).map(f=>(<button key={f} onClick={()=>setFilter(f)} className={`px-3 py-1 rounded-full text-sm cursor-pointer ${filter===f?'bg-teal-600 text-white':'bg-gray-100'}`}>{f==='all'?'All':f==='active'?'Active':'Inactive'}</button>))}</div>
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name or role..." className="flex-1 min-w-[200px] px-3 py-2 border rounded-lg text-sm" />
    </div>
    <p className="text-sm text-gray-500 mb-3">{filtered.length} staff members</p>
    {loading?<p className="text-center py-10 text-gray-400">Loading...</p>:filtered.length===0?(<div className="text-center py-16 text-gray-400"><i className="ri-team-line text-5xl block mb-3"></i><p>No staff members found</p><button onClick={openAdd} className="mt-3 px-4 py-2 bg-teal-600 text-white rounded-lg cursor-pointer">Add Staff</button></div>):(
      <div className="grid gap-3">{filtered.map(s=>(<div key={s.id} className="bg-white border rounded-lg p-4 flex items-center justify-between gap-4">
        <div className="flex-1"><p className="font-semibold">{s.name}</p><p className="text-sm text-gray-500">{s.role}</p></div>
        <span className={`px-2 py-1 rounded-full text-xs ${s.active?'bg-green-100 text-green-800':'bg-gray-100 text-gray-500'}`}>{s.active?'Active':'Inactive'}</span>
        <div className="flex gap-1">
          <button onClick={()=>toggle(s)} className="p-2 hover:bg-gray-100 rounded cursor-pointer"><i className={s.active?'ri-toggle-fill text-green-600':'ri-toggle-line text-gray-400'}></i></button>
          <button onClick={()=>openEdit(s)} className="p-2 hover:bg-blue-50 rounded cursor-pointer text-blue-600"><i className="ri-edit-line"></i></button>
          <button onClick={()=>setDel(s)} className="p-2 hover:bg-red-50 rounded cursor-pointer text-red-600"><i className="ri-delete-bin-line"></i></button>
        </div>
      </div>))}</div>)}
    {modal&&(<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"><div className="bg-white rounded-lg max-w-sm w-full p-6">
      <h3 className="text-lg font-bold mb-4">{edit?'Edit Staff':'+ Add Staff'}</h3>
      <div className="space-y-3">
        <div><label className="text-sm font-medium">Name *</label><input value={name} onChange={e=>setName(e.target.value)} className="w-full px-3 py-2 border rounded-lg mt-1" /></div>
        <div><label className="text-sm font-medium">Role *</label><select value={role} onChange={e=>setRole(e.target.value)} className="w-full px-3 py-2 border rounded-lg mt-1">{ROLES.map(r=><option key={r} value={r}>{r}</option>)}</select></div>
      </div>
      <div className="flex gap-3 mt-6"><button onClick={()=>setModal(false)} className="flex-1 px-4 py-2 border rounded-lg cursor-pointer">Cancel</button><button onClick={save} className="flex-1 px-4 py-2 bg-teal-600 text-white rounded-lg cursor-pointer">{edit?'Save':'Add'}</button></div>
    </div></div>)}
    {del&&(<div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"><div className="bg-white rounded-lg max-w-sm w-full p-6">
      <h3 className="text-lg font-bold mb-2">Delete Staff</h3><p className="text-gray-600 mb-4">Delete <strong>{del.name}</strong>?</p>
      <div className="flex gap-3"><button onClick={()=>setDel(null)} className="flex-1 px-4 py-2 border rounded-lg cursor-pointer">Cancel</button><button onClick={remove} className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg cursor-pointer">Delete</button></div>
    </div></div>)}
  </div>);
}
