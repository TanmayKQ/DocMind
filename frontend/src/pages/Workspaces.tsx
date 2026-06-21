/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { Plus, Folder, LogOut, BarChart2 } from 'lucide-react';
import { useAuth } from '../lib/AuthContext';

export default function Workspaces() {
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const queryClient = useQueryClient();
  const { logout, user } = useAuth();

  const { data: workspaces, isLoading } = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => fetchApi('/workspaces'),
  });

  const createMutation = useMutation({
    mutationFn: (name: string) =>
      fetchApi('/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      setNewWorkspaceName('');
      setIsCreating(false);
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    createMutation.mutate(newWorkspaceName);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <nav className="border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center font-bold text-white shadow-lg shadow-purple-500/20">
              D
            </div>
            <span className="font-bold text-xl tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-zinc-100 to-zinc-400">DocMind</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/metrics" className="text-zinc-400 hover:text-white flex items-center gap-2 transition-colors">
              <BarChart2 className="w-5 h-5" />
              <span className="hidden sm:inline">Metrics</span>
            </Link>
            <div className="h-6 w-px bg-zinc-800"></div>
            <span className="text-sm text-zinc-400 hidden sm:inline">{user?.email}</span>
            <button onClick={logout} className="text-zinc-400 hover:text-white transition-colors" title="Logout">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2">Your Workspaces</h1>
            <p className="text-zinc-400">Manage your document collections and chats.</p>
          </div>
          <button
            onClick={() => setIsCreating(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white text-black font-medium rounded-lg hover:bg-zinc-200 transition-colors"
          >
            <Plus className="w-5 h-5" />
            New Workspace
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreate} className="mb-8 p-6 bg-zinc-900 border border-zinc-800 rounded-xl">
            <h3 className="text-lg font-medium mb-4">Create New Workspace</h3>
            <div className="flex gap-4">
              <input
                autoFocus
                type="text"
                placeholder="Workspace Name (e.g. History Project)"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                className="flex-1 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
              />
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
              >
                {createMutation.isPending ? 'Creating...' : 'Create'}
              </button>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 text-zinc-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-40 bg-zinc-900 border border-zinc-800 rounded-xl animate-pulse"></div>
            ))}
          </div>
        ) : workspaces?.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-zinc-800 rounded-2xl">
            <Folder className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
            <h3 className="text-xl font-medium text-zinc-300 mb-2">No workspaces yet</h3>
            <p className="text-zinc-500 mb-6">Create a workspace to upload documents and start chatting.</p>
            <button
              onClick={() => setIsCreating(true)}
              className="px-6 py-2 bg-purple-600 hover:bg-purple-500 text-white font-medium rounded-lg transition-colors"
            >
              Create your first workspace
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {workspaces?.map((ws: any) => (
              <Link
                key={ws.id}
                to={`/workspaces/${ws.id}`}
                className="group p-6 bg-zinc-900 border border-zinc-800 rounded-xl hover:border-purple-500/50 hover:bg-zinc-800/50 transition-all cursor-pointer relative overflow-hidden flex flex-col justify-between min-h-[160px]"
              >
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <Folder className="w-6 h-6 text-purple-400" />
                    <h2 className="text-xl font-semibold text-zinc-100 group-hover:text-purple-300 transition-colors">{ws.name}</h2>
                  </div>
                  <p className="text-sm text-zinc-500">
                    Created {new Date(ws.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="mt-4 flex items-center text-sm font-medium text-zinc-400 group-hover:text-purple-400 transition-colors">
                  Open Workspace &rarr;
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
