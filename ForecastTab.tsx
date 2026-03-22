'use client';
import { useState } from 'react';
import { RESTAURANT_CONFIG } from '@/lib/config';
import { formatPrice } from '@/lib/calculations';
import { generateForecast, ForecastResult } from '@/lib/forecastEngine';

export default function ForecastTab() {
  const tomorrow = () => { const d=new Date(); d.setDate(d.getDate()+1); return d.toISOString().split('T')[0]; };
  const [startDate, setStartDate] = useState(tomorrow());
  const [days, setDays] = useState(7);
  const [safety, setSafety] = useState(10);
  const [advertising, setAdvertising] = useState(0);
  const [specialEvent, setSpecialEvent] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ForecastResult|null>(null);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);

  const totalUplift = safety + advertising + specialEvent;

  const generate = async () => {
    setLoading(true); setError('');
    try {
      const r = await generateForecast({ startDate, numberOfDays: days, safetyMarginPct: safety, advertisingPct: advertising, specialEventPct: specialEvent });
      setResult(r);
    } catch (e: any) { setError(e.message || 'Error generating forecast'); }
    setLoading(false);
  };

  return (<div>
    <div className="flex items-center justify-between mb-2">
      <h2 className="text-xl font-bold">Forecast</h2>
      <button onClick={()=>setShowHistory(!showHistory)} className="text-sm text-gray-500 hover:text-gray-700 cursor-pointer"><i className="ri-history-line mr-1"></i>Show History</button>
    </div>
    <p className="text-sm text-gray-500 mb-6">Revenue forecast based on historical sales data</p>

    {/* Sales data available banner */}
    {result && result.salesDaysAvailable > 0 && (
      <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 mb-6 flex items-center gap-3">
        <i className="ri-database-2-line text-teal-600 text-xl"></i>
        <span className="text-sm text-teal-800">{result.salesDaysAvailable} sales days available</span>
        <span className="text-sm text-teal-600">{result.dateRange}</span>
        <span className="ml-auto text-sm font-medium">Avg. Orders/Day: {result.avgOrdersPerDay}</span>
      </div>
    )}

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Settings */}
      <div className="space-y-6">
        <div className="bg-white border rounded-xl p-6">
          <h3 className="font-bold mb-4"><i className="ri-calendar-line mr-1"></i>Forecast Period</h3>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Start Date</label>
              <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} className="w-full px-3 py-2 border rounded-lg mt-1"/>
            </div>
            <div>
              <label className="text-sm font-medium">Number of Days</label>
              <div className="flex gap-2 mt-2">
                {[7,14,30].map(d=>(<button key={d} onClick={()=>setDays(d)} className={`px-4 py-2 rounded-lg text-sm cursor-pointer ${days===d?'bg-teal-600 text-white':'bg-gray-100 hover:bg-gray-200'}`}>{d}d</button>))}
                <input type="number" value={days} onChange={e=>setDays(+e.target.value)} min={1} max={90} className="w-16 px-2 py-2 border rounded-lg text-sm text-center"/>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white border rounded-xl p-6">
          <h3 className="font-bold mb-4"><i className="ri-settings-3-line mr-1"></i>Adjustment Factors</h3>
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-sm mb-1"><span>Safety Margin</span><span className="font-medium text-teal-600">{safety}%</span></div>
              <input type="range" min={0} max={30} value={safety} onChange={e=>setSafety(+e.target.value)} className="w-full accent-teal-600"/>
              <p className="text-xs text-gray-400 mt-1">Recommended: 10–15% buffer for demand fluctuations</p>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1"><span>Advertising / Marketing</span><span className="font-medium text-amber-600">{advertising}%</span></div>
              <input type="range" min={0} max={50} value={advertising} onChange={e=>setAdvertising(+e.target.value)} className="w-full accent-amber-500"/>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1"><span>Special Event</span><span className="font-medium text-blue-600">{specialEvent}%</span></div>
              <input type="range" min={0} max={100} value={specialEvent} onChange={e=>setSpecialEvent(+e.target.value)} className="w-full accent-blue-500"/>
              <p className="text-xs text-gray-400 mt-1">Concert, holiday, trade fair nearby...</p>
            </div>
            <div className="flex justify-between border-t pt-3">
              <span className="font-medium">Total Uplift</span>
              <span className="font-bold text-teal-600">+{totalUplift}%</span>
            </div>
            <button className="w-full px-4 py-2 bg-teal-700 text-white rounded-lg cursor-pointer text-sm"><i className="ri-save-line mr-1"></i>Save Settings</button>
          </div>
        </div>

        <button onClick={generate} disabled={loading} className="w-full px-6 py-4 bg-amber-500 text-white rounded-xl font-bold text-lg hover:bg-amber-600 disabled:opacity-50 cursor-pointer transition-colors">
          <i className="ri-line-chart-line mr-2"></i>{loading?'Generating...':'Generate Forecast'}
        </button>
      </div>

      {/* Right: Results */}
      <div>
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-700 mb-4"><i className="ri-error-warning-line mr-1"></i>{error}</div>}

        {!result ? (
          <div className="text-center py-20 text-gray-400 border rounded-xl bg-white">
            <i className="ri-line-chart-line text-6xl block mb-3 text-teal-200"></i>
            <p className="font-medium text-lg">No forecast generated yet</p>
            <p className="text-sm mt-1">Configure the factors on the left and click "Generate Forecast"</p>
          </div>
        ) : (<>
          {/* KPI Cards */}
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-white border rounded-lg p-4 text-center">
              <p className="text-xs text-gray-500">Expected Orders</p>
              <p className="text-2xl font-bold text-teal-600">{result.totalOrders}</p>
              <p className="text-xs text-gray-400">in {days} days</p>
            </div>
            <div className="bg-white border rounded-lg p-4 text-center">
              <p className="text-xs text-gray-500">Expected Revenue</p>
              <p className="text-2xl font-bold text-green-600">{formatPrice(result.totalRevenue)}</p>
              <p className="text-xs text-gray-400">adjusted</p>
            </div>
            <div className="bg-white border rounded-lg p-4 text-center">
              <p className="text-xs text-gray-500">Avg. Orders/Day</p>
              <p className="text-2xl font-bold">{result.avgOrdersPerDay}</p>
              <p className="text-xs text-gray-400">adjusted</p>
            </div>
          </div>

          {/* Daily Forecast Table */}
          <div className="bg-white border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b bg-gray-50 flex justify-between items-center">
              <span className="font-bold text-sm"><i className="ri-calendar-2-line mr-1"></i>Daily Forecast</span>
              <span className="text-sm text-gray-500">{days} days</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="px-3 py-2 text-left">Date</th>
                    <th className="px-3 py-2 text-center">Baseline Orders</th>
                    <th className="px-3 py-2 text-center">Adjusted</th>
                    <th className="px-3 py-2 text-right">Baseline Revenue</th>
                    <th className="px-3 py-2 text-right">Adj. Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {result.days.map(d=>(
                    <tr key={d.date} className="border-b hover:bg-gray-50">
                      <td className="px-3 py-2">
                        <span className="font-medium">{new Date(d.date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}</span>
                        <span className="block text-xs text-gray-400">{d.date}</span>
                      </td>
                      <td className="px-3 py-2 text-center">{d.baselineOrders}</td>
                      <td className="px-3 py-2 text-center font-medium text-teal-600">
                        {d.adjustedOrders}
                        <span className="text-xs text-green-500 ml-1">+{totalUplift}%</span>
                      </td>
                      <td className="px-3 py-2 text-right">{formatPrice(d.baselineRevenue)}</td>
                      <td className="px-3 py-2 text-right font-bold text-green-600">{formatPrice(d.adjustedRevenue)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 bg-gray-50 font-bold">
                    <td className="px-3 py-2">Total</td>
                    <td className="px-3 py-2 text-center">{result.days.reduce((s,d)=>s+d.baselineOrders,0).toFixed(1)}</td>
                    <td className="px-3 py-2 text-center text-teal-600">{result.totalOrders}</td>
                    <td className="px-3 py-2 text-right">{formatPrice(result.days.reduce((s,d)=>s+d.baselineRevenue,0))}</td>
                    <td className="px-3 py-2 text-right text-green-600">{formatPrice(result.totalRevenue)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>)}
      </div>
    </div>
  </div>);
}
