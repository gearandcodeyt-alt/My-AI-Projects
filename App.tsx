
import React, { useState, useRef, useEffect } from 'react';
import { Role, Message, DocumentData } from './types';
import { askAgent } from './services/geminiService';
import { MarkdownRenderer } from './components/MarkdownRenderer';

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [doc, setDoc] = useState<DocumentData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Camera state
  const [isScanning, setIsScanning] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'image/png',
      'image/jpeg',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Unsupported file type. Please upload PDF, Word, Excel, or Image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      const base64 = result.split(',')[1];
      setDoc({
        name: file.name,
        base64: base64,
        size: file.size,
        mimeType: file.type,
        isPreviewable: file.type.startsWith('image/')
      });
      setError(null);
      
      setMessages([
        {
          id: 'welcome',
          role: Role.AGENT,
          content: `Document **${file.name}** ready for analysis. I've indexed the content. What specific reasoning or analytical task should I perform?`,
          timestamp: new Date(),
          image: file.type.startsWith('image/') ? result : undefined
        }
      ]);
    };
    reader.readAsDataURL(file);
  };

  const startCamera = async () => {
    try {
      setIsScanning(true);
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setError('Could not access camera. Please check permissions.');
      setIsScanning(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setIsScanning(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const dataUrl = canvas.toDataURL('image/jpeg');
      const base64 = dataUrl.split(',')[1];
      
      setDoc({
        name: `Scan_${new Date().getTime()}.jpg`,
        base64: base64,
        size: 0,
        mimeType: 'image/jpeg',
        isPreviewable: true
      });

      setMessages([
        {
          id: 'welcome-scan',
          role: Role.AGENT,
          content: `Scan captured successfully. I am analyzing the visual data now. What questions do you have about this document?`,
          timestamp: new Date(),
          image: dataUrl
        }
      ]);
      
      stopCamera();
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim() || !doc || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: Role.USER,
      content: inputValue,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);
    setError(null);

    try {
      const response = await askAgent(doc, userMessage.content, messages);
      
      const agentMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: Role.AGENT,
        content: response.text,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, agentMessage]);
    } catch (err: any) {
      setError(err.message || 'Error communicating with the agent.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen max-h-screen bg-gray-50 text-gray-900 overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between sticky top-0 z-20 shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-600 text-white p-2 rounded-lg shadow-sm">
            <i className="fa-solid fa-microchip-ai text-xl"></i>
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800 tracking-tight">Analytical Agent</h1>
            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest flex items-center">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-2 animate-pulse"></span>
              Pro Reasoner
            </p>
          </div>
        </div>
        
        {doc && (
          <div className="flex items-center space-x-3 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-100">
            {doc.isPreviewable ? (
              <div className="w-6 h-6 rounded bg-gray-200 overflow-hidden flex-shrink-0">
                <img src={`data:${doc.mimeType};base64,${doc.base64}`} alt="preview" className="w-full h-full object-cover" />
              </div>
            ) : (
              <i className="fa-solid fa-file-invoice text-indigo-600"></i>
            )}
            <span className="text-xs text-indigo-800 font-semibold truncate max-w-[120px] md:max-w-[200px]">{doc.name}</span>
            <button 
              onClick={() => { setDoc(null); setMessages([]); }}
              className="text-indigo-300 hover:text-red-500 transition-colors"
            >
              <i className="fa-solid fa-circle-xmark"></i>
            </button>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden relative flex flex-col">
        {!doc ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="max-w-md w-full">
              <div className="mb-10 relative group inline-block">
                <div className="absolute -inset-4 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full blur-xl opacity-20 group-hover:opacity-40 transition duration-1000"></div>
                <div className="relative bg-white p-10 rounded-full shadow-xl border border-gray-100">
                  <i className="fa-solid fa-file-shield text-6xl text-indigo-600"></i>
                </div>
              </div>
              <h2 className="text-3xl font-extrabold mb-4 text-gray-800">Knowledge Ingestion</h2>
              <p className="text-gray-500 mb-10 font-medium">
                Upload or scan any document to begin high-level reasoning, analytical deep-dives, and critical critiques.
              </p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-white hover:bg-gray-50 text-indigo-600 border-2 border-indigo-100 font-bold py-6 px-4 rounded-2xl transition-all shadow-sm flex flex-col items-center justify-center space-y-3 group"
                >
                  <div className="bg-indigo-50 p-3 rounded-xl group-hover:scale-110 transition-transform">
                    <i className="fa-solid fa-upload text-2xl"></i>
                  </div>
                  <span>Upload Document</span>
                </button>
                
                <button 
                  onClick={startCamera}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-6 px-4 rounded-2xl transition-all shadow-lg flex flex-col items-center justify-center space-y-3 group"
                >
                  <div className="bg-white/20 p-3 rounded-xl group-hover:scale-110 transition-transform">
                    <i className="fa-solid fa-camera text-2xl"></i>
                  </div>
                  <span>Scan Physical Page</span>
                </button>
              </div>

              <div className="mt-12 flex items-center justify-center space-x-6 grayscale opacity-60">
                <i className="fa-solid fa-file-pdf text-2xl" title="PDF"></i>
                <i className="fa-solid fa-file-word text-2xl" title="Word"></i>
                <i className="fa-solid fa-file-excel text-2xl" title="Excel"></i>
                <i className="fa-solid fa-image text-2xl" title="Images"></i>
              </div>

              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                accept=".pdf,.docx,.xlsx,.xls,.txt,.png,.jpg,.jpeg,.webp" 
                className="hidden" 
              />
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-4 py-8 space-y-8 scrollbar-hide">
            <div className="max-w-4xl mx-auto pb-20">
              {messages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex mb-8 ${msg.role === Role.USER ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`flex max-w-[85%] ${msg.role === Role.USER ? 'flex-row-reverse' : 'flex-row'} items-start`}>
                    <div className={`flex-shrink-0 h-10 w-10 rounded-2xl flex items-center justify-center shadow-md transition-all ${
                      msg.role === Role.USER 
                        ? 'bg-indigo-600 text-white ml-4' 
                        : 'bg-white text-indigo-600 border border-indigo-100 mr-4'
                    }`}>
                      <i className={`fa-solid ${msg.role === Role.USER ? 'fa-user-ninja' : 'fa-atom'}`}></i>
                    </div>
                    
                    <div className={`p-6 rounded-3xl shadow-sm border overflow-hidden ${
                      msg.role === Role.USER 
                        ? 'bg-indigo-600 text-white border-indigo-500' 
                        : 'bg-white border-gray-100'
                    }`}>
                      {msg.image && (
                        <div className="mb-4 rounded-xl overflow-hidden border border-black/5 max-w-xs shadow-inner">
                          <img src={msg.image} alt="Scan preview" className="w-full h-auto" />
                        </div>
                      )}
                      <div className="text-sm leading-relaxed">
                        {msg.role === Role.AGENT ? (
                          <MarkdownRenderer content={msg.content} />
                        ) : (
                          <p className="whitespace-pre-wrap font-medium">{msg.content}</p>
                        )}
                      </div>
                      <div className={`text-[9px] mt-3 font-bold uppercase tracking-widest opacity-40 ${msg.role === Role.USER ? 'text-right' : 'text-left'}`}>
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex justify-start mb-8 animate-in fade-in duration-500">
                  <div className="flex flex-row items-start max-w-[80%]">
                    <div className="flex-shrink-0 h-10 w-10 rounded-2xl bg-white border border-indigo-100 text-indigo-600 mr-4 flex items-center justify-center shadow-md">
                      <i className="fa-solid fa-atom animate-spin-slow"></i>
                    </div>
                    <div className="p-6 rounded-3xl bg-white border border-gray-100 shadow-sm flex items-center space-x-4">
                      <div className="flex items-center space-x-1.5">
                        <div className="h-2 w-2 bg-indigo-600 rounded-full animate-pulse"></div>
                        <div className="h-2 w-2 bg-indigo-500 rounded-full animate-pulse [animation-delay:0.2s]"></div>
                        <div className="h-2 w-2 bg-indigo-400 rounded-full animate-pulse [animation-delay:0.4s]"></div>
                      </div>
                      <span className="text-sm text-gray-500 font-bold uppercase tracking-wider">Performing deep analysis...</span>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center space-x-3 text-red-700 mx-auto max-w-lg shadow-sm animate-bounce-short">
                  <i className="fa-solid fa-triangle-exclamation text-xl"></i>
                  <span className="text-sm font-bold">{error}</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>
        )}
      </main>

      {/* Scanner Overlay */}
      {isScanning && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4">
          <div className="relative w-full max-w-2xl bg-gray-900 rounded-3xl overflow-hidden shadow-2xl ring-4 ring-white/10">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              className="w-full h-auto aspect-[3/4] object-cover"
            />
            
            {/* Camera Controls */}
            <div className="absolute bottom-0 left-0 right-0 p-8 flex items-center justify-around bg-gradient-to-t from-black/80 to-transparent">
              <button 
                onClick={stopCamera}
                className="w-14 h-14 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-red-600 transition-all"
              >
                <i className="fa-solid fa-xmark text-xl"></i>
              </button>
              
              <button 
                onClick={capturePhoto}
                className="w-20 h-20 rounded-full border-4 border-white p-1 hover:scale-110 active:scale-95 transition-all"
              >
                <div className="w-full h-full rounded-full bg-white"></div>
              </button>

              <div className="w-14"></div> {/* Spacer for symmetry */}
            </div>

            <div className="absolute top-4 left-0 right-0 text-center">
              <span className="bg-black/50 text-white text-xs font-bold uppercase tracking-[0.2em] px-4 py-2 rounded-full backdrop-blur-md">
                Align document in frame
              </span>
            </div>
          </div>
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}

      {/* Input Area */}
      <footer className={`bg-white border-t p-6 transition-all duration-500 ${doc ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'}`}>
        <div className="max-w-4xl mx-auto relative">
          <form onSubmit={handleSendMessage} className="relative group">
            <textarea
              rows={1}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder="Conduct a critical review or ask for reasoning..."
              className="w-full bg-gray-100 border-2 border-transparent rounded-2xl py-4 pl-6 pr-16 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:bg-white focus:border-indigo-500 transition-all resize-none shadow-sm font-medium"
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-3 rounded-xl transition-all ${
                isLoading || !inputValue.trim() 
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg transform hover:scale-105 active:scale-95'
              }`}
            >
              <i className="fa-solid fa-arrow-up-long"></i>
            </button>
          </form>
          <div className="mt-4 flex items-center justify-between">
             <div className="flex items-center space-x-6 text-[10px] text-gray-400 uppercase tracking-widest font-black">
                <span className="flex items-center">
                  <i className="fa-solid fa-bolt-lightning text-yellow-500 mr-2"></i>
                  PRO Engine
                </span>
                <span className="flex items-center">
                  <i className="fa-solid fa-fingerprint text-indigo-400 mr-2"></i>
                  Secure Context
                </span>
             </div>
             <div className="text-[10px] text-gray-400 font-bold uppercase">Enter to send</div>
          </div>
        </div>
      </footer>

      <style>{`
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 8s linear infinite;
        }
        .animate-bounce-short {
          animation: bounce 1s ease-in-out;
        }
      `}</style>
    </div>
  );
};

export default App;
