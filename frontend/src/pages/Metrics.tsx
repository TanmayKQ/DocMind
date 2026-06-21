/* eslint-disable @typescript-eslint/no-explicit-any */
import { useQuery } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { Link } from 'react-router-dom';
import { ChevronLeft, BarChart2, Clock, Zap, MessageSquare } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function Metrics() {
  const { data, isLoading } = useQuery({
    queryKey: ['metrics'],
    queryFn: () => fetchApi('/metrics'),
  });

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <nav className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center">
          <Link to="/workspaces" className="text-zinc-400 hover:text-white flex items-center gap-2">
            <ChevronLeft className="w-5 h-5" />
            <span>Back to Workspaces</span>
          </Link>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-center gap-3 mb-8">
          <BarChart2 className="w-8 h-8 text-purple-500" />
          <h1 className="text-3xl font-bold">System Metrics</h1>
        </div>

        {isLoading ? (
          <div className="animate-pulse space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1,2,3,4].map(i => <div key={i} className="h-32 bg-zinc-900 rounded-xl"></div>)}
            </div>
            <div className="h-96 bg-zinc-900 rounded-xl"></div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <div className="flex items-center gap-3 text-zinc-400 mb-4">
                  <MessageSquare className="w-5 h-5" />
                  <h3 className="font-medium">Total Queries</h3>
                </div>
                <p className="text-3xl font-bold text-white">{data?.aggregates?.total_queries || 0}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <div className="flex items-center gap-3 text-blue-400 mb-4">
                  <Clock className="w-5 h-5" />
                  <h3 className="font-medium text-zinc-400">Avg Retrieval Latency</h3>
                </div>
                <p className="text-3xl font-bold text-white">{data?.aggregates?.avg_retrieval_latency_ms || 0} <span className="text-lg text-zinc-500">ms</span></p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <div className="flex items-center gap-3 text-emerald-400 mb-4">
                  <Zap className="w-5 h-5" />
                  <h3 className="font-medium text-zinc-400">Avg Generation Latency</h3>
                </div>
                <p className="text-3xl font-bold text-white">{data?.aggregates?.avg_generation_latency_ms || 0} <span className="text-lg text-zinc-500">ms</span></p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
                <div className="flex items-center gap-3 text-purple-400 mb-4">
                  <BarChart2 className="w-5 h-5" />
                  <h3 className="font-medium text-zinc-400">Avg Tokens/Query</h3>
                </div>
                <p className="text-3xl font-bold text-white">{data?.aggregates?.avg_tokens || 0}</p>
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6 mb-12">
              <h3 className="text-xl font-semibold mb-6">Recent Query Latency</h3>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.recent_queries?.slice().reverse() || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis 
                      dataKey="id" 
                      tick={false} 
                      axisLine={{ stroke: '#3f3f46' }}
                    />
                    <YAxis 
                      axisLine={{ stroke: '#3f3f46' }}
                      tick={{ fill: '#a1a1aa', fontSize: 12 }}
                      tickFormatter={(val) => `${val}ms`}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '8px' }}
                      itemStyle={{ color: '#e4e4e7' }}
                      labelStyle={{ display: 'none' }}
                      formatter={(value: any, name: any) => [`${value}ms`, name === 'retrieval_latency_ms' ? 'Retrieval' : 'Generation']}
                    />
                    <Bar dataKey="retrieval_latency_ms" stackId="a" fill="#3b82f6" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="generation_latency_ms" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden">
              <div className="p-6 border-b border-zinc-800">
                <h3 className="text-xl font-semibold">Recent Queries Log</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-zinc-400 uppercase bg-zinc-950/50">
                    <tr>
                      <th className="px-6 py-4 font-medium">Question</th>
                      <th className="px-6 py-4 font-medium">Retrieval (ms)</th>
                      <th className="px-6 py-4 font-medium">Generation (ms)</th>
                      <th className="px-6 py-4 font-medium">Tokens</th>
                      <th className="px-6 py-4 font-medium">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.recent_queries?.map((q: any) => (
                      <tr key={q.id} className="border-b border-zinc-800 hover:bg-zinc-800/30 transition-colors">
                        <td className="px-6 py-4 font-medium text-zinc-200 truncate max-w-xs" title={q.question}>{q.question}</td>
                        <td className="px-6 py-4 text-blue-400">{q.retrieval_latency_ms}</td>
                        <td className="px-6 py-4 text-emerald-400">{q.generation_latency_ms}</td>
                        <td className="px-6 py-4 text-purple-400">{q.total_tokens}</td>
                        <td className="px-6 py-4 text-zinc-500">{new Date(q.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                    {data?.recent_queries?.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-8 text-center text-zinc-500">No queries recorded yet.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
