import React, { useState, useRef } from 'react';
import { Camera, ImagePlus, Send, Trash2, FileText, Plus, Layers } from 'lucide-react';
import { SyncStatus, PeerMessage } from '../types';

interface MobileClientProps {
  status: SyncStatus;
  onSendImage: (file: File) => void; // Kept for compatibility but we handle internal logic
}

interface QueuedFile {
    id: string;
    file: File;
    preview: string;
    type: 'image' | 'pdf';
}

export const MobileClient: React.FC<MobileClientProps> = ({ status, onSendImage }) => {
  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [isSending, setIsSending] = useState(false);
  
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      // Explicitly type 'file' as File to avoid 'unknown' inference
      const newFiles = Array.from(e.target.files).map((file: File) => {
        return {
            id: Math.random().toString(36).substring(7),
            file,
            preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
            type: file.type.startsWith('image/') ? 'image' : 'pdf'
        } as QueuedFile;
      });

      setQueue(prev => [...prev, ...newFiles]);
      
      // Reset inputs
      e.target.value = '';
    }
  };

  const removeFile = (id: string) => {
      setQueue(prev => prev.filter(f => f.id !== id));
  };

  const handleSendAll = async () => {
    if (queue.length === 0) return;
    setIsSending(true);

    // Process sequentially
    for (const item of queue) {
        await new Promise<void>(resolve => {
            // Call parent send function (which does the actual P2P send)
            onSendImage(item.file);
            // Small delay to ensure ordering and prevent clogging
            setTimeout(resolve, 500);
        });
    }

    setIsSending(false);
    setQueue([]);
  };

  if (status === SyncStatus.DISCONNECTED || status === SyncStatus.CONNECTING) {
      return (
        <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-6 text-center">
             <div className="animate-pulse mb-6 p-4 bg-gray-800 rounded-full">
                <Layers size={48} className="text-teal-500" />
             </div>
             <h2 className="text-2xl font-bold mb-2">Conectando ao PC...</h2>
             <p className="text-gray-400 text-sm">Aguarde enquanto estabelecemos a conexão segura.</p>
             {status === SyncStatus.DISCONNECTED && (
                 <p className="mt-4 text-red-400 text-xs">Falha na conexão. Tente escanear o QR Code novamente.</p>
             )}
        </div>
      );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col font-sans">
      {/* Header */}
      <header className="h-14 flex items-center justify-between px-4 border-b border-gray-800 bg-gray-900/80 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]"></div>
            <span className="text-sm font-medium text-gray-200">Conectado ao LabFlow</span>
        </div>
        <span className="text-xs text-gray-500 font-mono">v1.2</span>
      </header>

      {/* Main Area - List of files */}
      <main className="flex-1 p-4 overflow-y-auto pb-32">
        
        {queue.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-600 space-y-4 min-h-[50vh]">
                <ImagePlus size={48} strokeWidth={1} />
                <p className="text-sm">Nenhum arquivo selecionado</p>
                <p className="text-xs text-center max-w-[200px] opacity-60">
                    Use os botões abaixo para adicionar fotos ou PDFs de exames.
                </p>
            </div>
        ) : (
            <div className="space-y-3">
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 pl-1">
                    Fila de Envio ({queue.length})
                </h3>
                {queue.map((item) => (
                    <div key={item.id} className="bg-gray-900 border border-gray-800 rounded-xl p-3 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
                        <div className="h-16 w-16 bg-gray-800 rounded-lg overflow-hidden flex-shrink-0 border border-gray-700 flex items-center justify-center">
                            {item.type === 'image' ? (
                                <img src={item.preview} alt="Preview" className="h-full w-full object-cover" />
                            ) : (
                                <FileText className="text-red-400" size={24} />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-200 truncate">{item.file.name}</p>
                            <p className="text-xs text-gray-500 mt-1">
                                {item.type === 'pdf' ? 'Documento PDF' : 'Imagem'} • {(item.file.size / 1024 / 1024).toFixed(2)} MB
                            </p>
                        </div>
                        <button 
                            onClick={() => removeFile(item.id)}
                            className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                        >
                            <Trash2 size={18} />
                        </button>
                    </div>
                ))}
            </div>
        )}

      </main>

      {/* Bottom Controls */}
      <div className="fixed bottom-0 left-0 right-0 bg-gray-900/90 border-t border-gray-800 backdrop-blur-lg p-4 pb-6 z-30">
        
        <input 
            type="file" 
            accept="image/*" 
            capture="environment"
            className="hidden" 
            ref={cameraInputRef}
            onChange={handleFileChange}
        />
        
        <input 
            type="file" 
            accept="image/*, application/pdf" 
            multiple
            className="hidden" 
            ref={galleryInputRef}
            onChange={handleFileChange}
        />

        <div className="grid grid-cols-2 gap-3 mb-3">
             <button 
                onClick={() => cameraInputRef.current?.click()}
                disabled={isSending}
                className="flex flex-col items-center justify-center gap-1 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-xl p-3 transition-colors"
             >
                <Camera className="text-teal-400" size={24} />
                <span className="text-xs font-medium">Câmera</span>
             </button>

             <button 
                onClick={() => galleryInputRef.current?.click()}
                disabled={isSending}
                className="flex flex-col items-center justify-center gap-1 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-xl p-3 transition-colors"
             >
                <Plus className="text-blue-400" size={24} />
                <span className="text-xs font-medium">Galeria / PDF</span>
             </button>
        </div>

        <button 
            onClick={handleSendAll}
            disabled={isSending || queue.length === 0}
            className={`
                w-full py-4 rounded-xl font-bold text-lg shadow-lg flex items-center justify-center gap-3 transition-all
                ${isSending || queue.length === 0
                    ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                    : 'bg-teal-600 hover:bg-teal-500 text-white shadow-teal-500/20 active:scale-95'
                }
            `}
        >
            {isSending ? (
                <>
                    <div className="animate-spin h-5 w-5 border-2 border-gray-400 border-t-transparent rounded-full"></div>
                    Enviando {queue.length} arquivo(s)...
                </>
            ) : (
                <>
                    <Send size={20} />
                    Enviar {queue.length > 0 ? `${queue.length} arquivos` : ''} para o PC
                </>
            )}
        </button>
      </div>
    </div>
  );
};