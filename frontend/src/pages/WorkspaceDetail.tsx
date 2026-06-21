/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useRef, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchApi } from '../lib/api';
import { Upload, FileText, CheckCircle2, AlertCircle, Loader2, Send, ChevronLeft, ChevronRight, X, Info } from 'lucide-react';
import { cn } from '../lib/utils';

export default function WorkspaceDetail() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant', content: string, sources?: any[] }>>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [selectedMessageIndex, setSelectedMessageIndex] = useState<number | null>(null);
  
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: workspace } = useQuery({
    queryKey: ['workspace', id],
    queryFn: () => fetchApi(`/workspaces/${id}`),
  });

  const { data: documents } = useQuery({
    queryKey: ['documents', id],
    queryFn: () => fetchApi(`/workspaces/${id}/documents`),
    refetchInterval: (query) => {
      const docs = query.state.data;
      if (docs && docs.some((d: any) => d.status === 'pending' || d.status === 'processing')) {
        return 2000;
      }
      return false;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const token = localStorage.getItem('docmind_token');
      const res = await fetch(`http://127.0.0.1:8000/workspaces/${id}/documents`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData,
      });
      if (!res.ok) throw new Error('Upload failed');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', id] });
    }
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || isStreaming) return;

    const currentQ = question;
    setQuestion('');
    setMessages(prev => [...prev, { role: 'user', content: currentQ }]);
    setIsStreaming(true);

    const token = localStorage.getItem('docmind_token');
    
    // SSE setup
    const response = await fetch(`http://127.0.0.1:8000/workspaces/${id}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ question: currentQ }),
    });

    if (!response.body) return;

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let currentContent = '';
    let currentSources: any[] = [];
    
    setMessages(prev => [...prev, { role: 'assistant', content: '', sources: [] }]);
    const assistantIndex = messages.length + 1;

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        
        const chunkStr = decoder.decode(value, { stream: true });
        const lines = chunkStr.split('\n');
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.startsWith('event: ')) {
            const eventType = line.substring(7).trim();
            let dataLine = '';
            // Data is usually on the next line
            if (i + 1 < lines.length && lines[i+1].startsWith('data: ')) {
               dataLine = lines[i+1].substring(6).trim();
               i++; // skip next line
            }
            
            if (dataLine) {
              const data = JSON.parse(dataLine);
              if (eventType === 'sources') {
                currentSources = data.chunks;
                setMessages(prev => {
                  const newMsgs = [...prev];
                  newMsgs[assistantIndex] = { ...newMsgs[assistantIndex], sources: currentSources };
                  return newMsgs;
                });
              } else if (eventType === 'token') {
                currentContent += data.text;
                setMessages(prev => {
                  const newMsgs = [...prev];
                  newMsgs[assistantIndex] = { ...newMsgs[assistantIndex], content: currentContent };
                  return newMsgs;
                });
              } else if (eventType === 'done') {
                setIsStreaming(false);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error("Streaming error", err);
    } finally {
      setIsStreaming(false);
      setSelectedMessageIndex(assistantIndex);
    }
  };

  const renderMessageContent = (content: string) => {
    // Basic regex to highlight citations like [1]
    const parts = content.split(/(\[\d+\])/g);
    return parts.map((part, i) => {
      if (part.match(/^\[\d+\]$/)) {
        return <span key={i} className="text-purple-400 bg-purple-400/10 px-1 rounded cursor-pointer hover:bg-purple-400/20" onClick={() => setInspectorOpen(true)}>{part}</span>;
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Sidebar: Document List */}
      <div className="w-80 bg-zinc-900 border-r border-zinc-800 flex flex-col shrink-0">
        <div className="h-16 flex items-center px-4 border-b border-zinc-800">
          <Link to="/workspaces" className="text-zinc-400 hover:text-white mr-3">
            <ChevronLeft className="w-5 h-5" />
          </Link>
          <h2 className="font-semibold truncate">{workspace?.name || 'Workspace'}</h2>
        </div>
        
        <div className="p-4 border-b border-zinc-800">
          <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-zinc-700 border-dashed rounded-lg cursor-pointer bg-zinc-800/50 hover:bg-zinc-800 transition-colors">
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <Upload className="w-6 h-6 mb-2 text-zinc-400" />
              <p className="text-xs text-zinc-400">Upload PDF/TXT</p>
            </div>
            <input 
              type="file" 
              className="hidden" 
              accept=".pdf,.txt"
              onChange={(e) => {
                if (e.target.files?.[0]) {
                  uploadMutation.mutate(e.target.files[0]);
                }
              }}
            />
          </label>
          {uploadMutation.isPending && <div className="mt-2 text-xs text-purple-400 flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin"/> Uploading...</div>}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {documents?.length === 0 && (
            <div className="text-sm text-zinc-500 text-center mt-4">No documents uploaded yet.</div>
          )}
          {documents?.map((doc: any) => (
            <div key={doc.id} className="p-3 bg-zinc-800/50 rounded-lg flex items-start gap-3 border border-zinc-700/50">
              <FileText className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium truncate text-zinc-200" title={doc.filename}>{doc.filename}</p>
                <div className="flex items-center gap-1 mt-1 text-xs">
                  {doc.status === 'ready' && <><CheckCircle2 className="w-3 h-3 text-emerald-500"/> <span className="text-emerald-500">Ready</span></>}
                  {(doc.status === 'pending' || doc.status === 'processing') && <><Loader2 className="w-3 h-3 text-blue-400 animate-spin"/> <span className="text-blue-400">Processing</span></>}
                  {doc.status === 'failed' && <><AlertCircle className="w-3 h-3 text-red-500"/> <span className="text-red-500" title={doc.error_message}>Failed</span></>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-zinc-950 relative">
        <div className="h-16 flex items-center justify-between px-6 border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-sm z-10">
          <h3 className="font-medium text-zinc-300">Chat</h3>
          <button 
            onClick={() => setInspectorOpen(!inspectorOpen)}
            className={cn("px-3 py-1.5 text-sm rounded-md transition-colors flex items-center gap-2", inspectorOpen ? "bg-purple-600 text-white" : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700")}
          >
            <Info className="w-4 h-4" />
            Inspector
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mb-4 shadow-xl">
                <span className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-br from-purple-400 to-blue-400">D</span>
              </div>
              <p className="text-lg">Ask a question about your documents</p>
            </div>
          )}
          
          {messages.map((msg, i) => (
            <div key={i} className={cn("flex max-w-3xl", msg.role === 'user' ? "ml-auto" : "mr-auto")} onClick={() => { if(msg.role === 'assistant') setSelectedMessageIndex(i); }}>
              <div className={cn(
                "p-4 rounded-2xl leading-relaxed max-w-[90%]",
                msg.role === 'user' ? "bg-purple-600 text-white rounded-br-sm" : "bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-sm cursor-pointer hover:border-purple-500/30 transition-colors"
              )}>
                {msg.role === 'assistant' ? renderMessageContent(msg.content) : msg.content}
                {msg.role === 'assistant' && selectedMessageIndex === i && (
                  <div className="text-[10px] text-purple-400 mt-2 flex items-center gap-1 uppercase tracking-wider font-semibold">
                    Viewing Inspector <ChevronRight className="w-3 h-3" />
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <div className="p-4 bg-zinc-950 border-t border-zinc-800">
          <form onSubmit={handleChat} className="max-w-3xl mx-auto relative flex items-end gap-2 bg-zinc-900 border border-zinc-700 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-purple-500/50 transition-all p-2">
            <textarea
              value={question}
              onChange={e => setQuestion(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChat(e); }}}
              placeholder="Ask anything..."
              className="w-full max-h-32 min-h-[44px] bg-transparent resize-none focus:outline-none text-zinc-100 placeholder-zinc-500 py-3 px-2"
              rows={1}
            />
            <button 
              type="submit" 
              disabled={isStreaming || !question.trim() || documents?.length === 0}
              className="p-3 bg-purple-600 text-white rounded-lg hover:bg-purple-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
          {documents?.length === 0 && <p className="text-center text-xs text-zinc-500 mt-2">Upload a document to start chatting.</p>}
        </div>
      </div>

      {/* Right Panel: Retrieval Inspector */}
      <div className={cn("bg-zinc-900 border-l border-zinc-800 flex flex-col transition-all duration-300 ease-in-out shrink-0", inspectorOpen ? "w-80 opacity-100" : "w-0 border-none opacity-0 overflow-hidden")}>
        <div className="h-16 flex items-center justify-between px-4 border-b border-zinc-800 shrink-0">
          <h3 className="font-medium text-zinc-300 flex items-center gap-2">
            <Info className="w-4 h-4 text-purple-400" /> Retrieval Inspector
          </h3>
          <button onClick={() => setInspectorOpen(false)} className="text-zinc-500 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4">
          {selectedMessageIndex === null || messages[selectedMessageIndex]?.role !== 'assistant' ? (
            <div className="text-sm text-zinc-500 text-center mt-10">
              Select an assistant response to view retrieval details.
            </div>
          ) : messages[selectedMessageIndex]?.sources?.length === 0 ? (
            <div className="text-sm text-zinc-500 text-center mt-10">
              No sources retrieved.
            </div>
          ) : (
            <div className="space-y-6">
              {messages[selectedMessageIndex]?.sources?.map((src, idx) => (
                <div key={idx} className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2 pb-2 border-b border-zinc-800">
                    <span className="bg-purple-500/20 text-purple-400 text-xs font-bold px-2 py-0.5 rounded">[{idx + 1}]</span>
                    <span className="text-xs font-medium truncate flex-1 text-zinc-300" title={src.document_name}>{src.document_name}</span>
                    <span className="text-[10px] text-zinc-500 bg-zinc-800 px-1.5 py-0.5 rounded">Pg {src.page_number}</span>
                  </div>
                  
                  <div className="space-y-2 mb-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>Vector Score</span>
                        <span>{src.vector_score.toFixed(3)}</span>
                      </div>
                      <div className="w-full bg-zinc-800 rounded-full h-1">
                        <div className="bg-blue-500 h-1 rounded-full" style={{ width: `${Math.max(0, src.vector_score * 100)}%` }}></div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px] text-zinc-400">
                        <span>Keyword Score</span>
                        <span>{src.keyword_score.toFixed(3)}</span>
                      </div>
                      <div className="w-full bg-zinc-800 rounded-full h-1">
                        <div className="bg-emerald-500 h-1 rounded-full" style={{ width: `${Math.min(100, Math.max(0, src.keyword_score * 10))}%` }}></div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px] text-purple-400 font-semibold">
                        <span>Final Score</span>
                        <span>{src.final_score.toFixed(3)}</span>
                      </div>
                      <div className="w-full bg-zinc-800 rounded-full h-1.5">
                        <div className="bg-purple-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, Math.max(0, src.final_score * 100))}%` }}></div>
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-zinc-400 leading-relaxed bg-zinc-900 p-2 rounded border border-zinc-800 max-h-32 overflow-y-auto relative custom-scrollbar">
                    {src.snippet}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #3f3f46;
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
}
