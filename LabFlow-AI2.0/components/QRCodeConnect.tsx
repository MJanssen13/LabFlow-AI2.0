
import React from 'react';
import QRCode from 'react-qr-code';
import { X, Smartphone, Wifi, CheckCircle2 } from 'lucide-react';
import { SyncStatus } from '../types';

interface QRCodeConnectProps {
  isOpen: boolean;
  onClose: () => void;
  connectionId: string;
  status: SyncStatus;
}

export const QRCodeConnect: React.FC<QRCodeConnectProps> = ({ isOpen, onClose, connectionId, status }) => {
  if (!isOpen) return null;

  // Generate the URL that the mobile device should open
  // Using window.location.origin ensures protocol (http/https) is included
  const connectUrl = `${window.location.origin}${window.location.pathname}?connect=${connectionId}`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-opacity">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm border border-gray-200 overflow-hidden relative">
        
        <button 
            onClick={onClose} 
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 bg-gray-100 hover:bg-gray-200 p-2 rounded-full transition-all z-10"
        >
            <X size={20} />
        </button>

        <div className="p-8 flex flex-col items-center text-center">
            <div className={`h-16 w-16 rounded-full flex items-center justify-center mb-4 transition-colors ${status === SyncStatus.CONNECTED ? 'bg-green-100 text-green-600' : 'bg-teal-100 text-teal-600'}`}>
                {status === SyncStatus.CONNECTED ? <CheckCircle2 size={32} /> : <Smartphone size={32} />}
            </div>

            <h3 className="text-xl font-bold text-gray-900 mb-2">
                {status === SyncStatus.CONNECTED ? 'Dispositivo Conectado!' : 'Conectar Celular'}
            </h3>
            
            <p className="text-sm text-gray-500 mb-6 max-w-[250px]">
                {status === SyncStatus.CONNECTED 
                    ? 'Agora você pode tirar fotos pelo celular e elas aparecerão aqui automaticamente.' 
                    : 'Aponte a câmera do seu celular para o QR Code abaixo para abrir o app.'}
            </p>

            {status === SyncStatus.CONNECTED ? (
                <div className="py-10 w-full flex flex-col items-center gap-3 animate-in fade-in zoom-in duration-300">
                    <div className="flex items-center gap-2 text-green-600 bg-green-50 px-4 py-2 rounded-full text-sm font-medium">
                        <Wifi size={16} />
                        <span>Sincronização Ativa</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-2">Mantenha esta janela aberta no PC.</p>
                </div>
            ) : (
                <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-inner mb-4">
                    <div className="h-48 w-48">
                         <QRCode
                            size={256}
                            style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                            value={connectUrl}
                            viewBox={`0 0 256 256`}
                        />
                    </div>
                </div>
            )}

            {status !== SyncStatus.CONNECTED && (
                 <p className="text-[10px] text-gray-400">
                    ID da Sessão: <span className="font-mono bg-gray-100 px-1 rounded">{connectionId.substring(0, 8)}...</span>
                 </p>
            )}
        </div>

        <div className="bg-gray-50 p-4 text-center border-t border-gray-100">
            <p className="text-xs text-gray-500 flex items-center justify-center gap-1">
                <Wifi size={12} />
                {status === SyncStatus.DISCONNECTED ? 'Aguardando conexão...' : status === SyncStatus.CONNECTING ? 'Conectando...' : 'Pronto para receber imagens'}
            </p>
        </div>
      </div>
    </div>
  );
};
