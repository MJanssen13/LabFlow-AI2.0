
import React, { useState, useEffect, useRef } from 'react';
import Peer from 'peerjs';
import { Header } from './components/Header';
import { UploadSection } from './components/UploadSection';
import { ExtractionForm } from './components/ExtractionForm';
import { ExportModal } from './components/ExportModal';
import { PopoutWindow } from './components/PopoutWindow';
import { QRCodeConnect } from './components/QRCodeConnect';
import { MobileClient } from './components/MobileClient';
import { AppState, ProcessingStatus, LabReportData, SyncStatus, PeerMessage } from './types';
import { processLabReport } from './services/geminiService';
import { Copy, RefreshCw, Layers, MonitorUp, Smartphone, AlertTriangle } from 'lucide-react';

const App: React.FC = () => {
  // URL Params Check for Mobile Mode
  const queryParams = new URLSearchParams(window.location.search);
  const connectToId = queryParams.get('connect');
  const isMobileMode = !!connectToId;

  const [state, setState] = useState<AppState>({
    status: ProcessingStatus.IDLE,
    imageUrls: [],
    data: null,
    isExportModalOpen: false,
    currentFileIndex: 0,
    totalFiles: 0
  });

  const [isEditorPoppedOut, setIsEditorPoppedOut] = useState(false);
  
  // P2P State
  const [peerId, setPeerId] = useState<string>('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(SyncStatus.DISCONNECTED);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<any>(null);

  // --- P2P Logic ---
  useEffect(() => {
    // Initialize Peer
    const initPeer = async () => {
        // Dynamic import to ensure client-side only if used in SSR frameworks (safe here but good practice)
        const { default: Peer } = await import('peerjs');
        
        if (isMobileMode) {
            // Mobile Client Logic
            const peer = new Peer();
            peerRef.current = peer;

            peer.on('open', (id) => {
                console.log('Mobile Peer ID:', id);
                setSyncStatus(SyncStatus.CONNECTING);
                // Connect to Host
                const conn = peer.connect(connectToId);
                connRef.current = conn;

                conn.on('open', () => {
                    console.log('Connected to Host');
                    setSyncStatus(SyncStatus.CONNECTED);
                });

                conn.on('close', () => setSyncStatus(SyncStatus.DISCONNECTED));
                conn.on('error', () => setSyncStatus(SyncStatus.DISCONNECTED));
            });
        } else {
            // Host (Desktop) Logic
            // Generate a clean UUID for the session
            const sessionId = crypto.randomUUID();
            const peer = new Peer(sessionId); 
            peerRef.current = peer;

            peer.on('open', (id) => {
                console.log('Host Peer ID:', id);
                setPeerId(id);
            });

            peer.on('connection', (conn) => {
                console.log('Incoming connection from Mobile');
                connRef.current = conn;
                setSyncStatus(SyncStatus.CONNECTED);
                setIsQRModalOpen(true); // Keep modal open but update status

                conn.on('data', (data: any) => {
                    const message = data as PeerMessage;
                    if (message.type === 'IMAGE_UPLOAD') {
                        handleRemoteFileReceived(message.payload);
                    }
                });

                conn.on('close', () => setSyncStatus(SyncStatus.DISCONNECTED));
            });
        }
    };

    initPeer();

    return () => {
        peerRef.current?.destroy();
    };
  }, [isMobileMode, connectToId]);

  // Handle receiving a file from mobile (Append Mode support)
  const handleRemoteFileReceived = async (payload: { fileData: string, mimeType: string, fileName?: string }) => {
      setIsQRModalOpen(false); 
      
      const newUrl = payload.fileData;
      
      setState(prev => {
          const updatedImageUrls = [...prev.imageUrls, newUrl];
          // Update total files count to reflect new addition
          return {
              ...prev,
              imageUrls: updatedImageUrls,
              status: ProcessingStatus.PROCESSING, // Switch to processing to show feedback
              totalFiles: (prev.totalFiles || 0) + 1,
              currentFileIndex: (prev.totalFiles || 0) + 1,
          };
      });

      try {
          // Process the single new file
          const result = await processLabReport(newUrl);
          
          // Add IDs and dates
          const examsWithDate = result.exams.map(e => ({
             ...e,
             collectionDate: result.collectionDate
          }));

          setState(prev => {
              // If we already have data, merge it
              if (prev.data) {
                  return {
                      ...prev,
                      status: ProcessingStatus.COMPLETE,
                      data: {
                          ...prev.data,
                          exams: [...prev.data.exams, ...examsWithDate],
                          // Keep original patientId if present, otherwise try new one
                          patientId: prev.data.patientId || result.patientId
                      }
                  };
              } else {
                  // First file processed
                  return {
                      ...prev,
                      status: ProcessingStatus.COMPLETE,
                      data: {
                          ...result,
                          exams: examsWithDate
                      }
                  };
              }
          });

      } catch (error) {
          console.error("Error processing remote file:", error);
          // In case of error, we might want to revert status or just show error
          // For now, we keep existing data if any, but show error state? 
          // Better to just go back to COMPLETE with a toast, but for simplicity:
          setState(prev => ({ 
              ...prev, 
              status: prev.data ? ProcessingStatus.COMPLETE : ProcessingStatus.ERROR, 
              errorMessage: prev.data ? undefined : "Erro ao processar arquivo recebido via celular."
          }));
      }
  };

  const handleMobileSendImage = (file: File) => {
     if (!connRef.current) return;
     
     // Convert to Base64 to send over WebRTC
     const reader = new FileReader();
     reader.onload = () => {
         const base64 = reader.result as string;
         const message: PeerMessage = {
             type: 'IMAGE_UPLOAD',
             payload: {
                 fileData: base64,
                 mimeType: file.type,
                 fileName: file.name
             }
         };
         connRef.current.send(message);
     };
     reader.readAsDataURL(file);
  };

  // --- Existing Logic ---

  const readFileAsDataURL = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFilesSelect = async (files: File[]) => {
    setState(prev => ({ 
        ...prev, 
        status: ProcessingStatus.UPLOADING,
        totalFiles: files.length,
        currentFileIndex: 0,
        errorMessage: undefined
    }));

    const imageUrls: string[] = [];
    try {
        for (const file of files) {
            const url = await readFileAsDataURL(file);
            imageUrls.push(url);
        }
        setState(prev => ({ ...prev, imageUrls }));
        processImagePipeline(imageUrls);
    } catch (e) {
        console.error(e);
        setState(prev => ({ ...prev, status: ProcessingStatus.ERROR, errorMessage: "Erro ao ler arquivos locais." }));
    }
  };

  const processImagePipeline = async (urls: string[]) => {
    setState(prev => ({ ...prev, status: ProcessingStatus.PROCESSING }));
    
    let combinedData: LabReportData | null = null;
    let errors: string[] = [];

    try {
        for (let i = 0; i < urls.length; i++) {
            setState(prev => ({ ...prev, currentFileIndex: i + 1 }));
            
            try {
                const result = await processLabReport(urls[i]);
                
                const examsWithDate = result.exams.map(e => ({
                    ...e,
                    collectionDate: result.collectionDate
                }));

                if (!combinedData) {
                    combinedData = {
                        ...result,
                        exams: examsWithDate
                    };
                } else {
                    combinedData.exams = [...combinedData.exams, ...examsWithDate];
                    if (!combinedData.patientId && result.patientId) {
                        combinedData.patientId = result.patientId;
                    }
                }
            } catch (e) {
                console.error(`Error processing file ${i + 1}`, e);
                errors.push(`Arquivo ${i + 1}: Falha ao processar`);
            }
        }

        if (combinedData) {
            setState(prev => ({
                ...prev,
                status: ProcessingStatus.COMPLETE,
                data: combinedData
            }));
        } else {
            throw new Error("Não foi possível extrair dados de nenhum dos arquivos.");
        }

    } catch (error) {
        console.error(error);
        setState(prev => ({
            ...prev,
            status: ProcessingStatus.ERROR,
            errorMessage: errors.length > 0 ? errors.join(", ") : "Falha crítica no processamento."
        }));
    }
  };

  const handleDataUpdate = (newData: LabReportData) => {
    setState(prev => ({ ...prev, data: newData }));
  };

  const handleReset = () => {
    setState({
      status: ProcessingStatus.IDLE,
      imageUrls: [],
      data: null,
      isExportModalOpen: false,
      currentFileIndex: 0,
      totalFiles: 0
    });
    setIsEditorPoppedOut(false);
  };

  // --- RENDER ---

  // 1. Mobile View Render
  if (isMobileMode) {
      return <MobileClient status={syncStatus} onSendImage={handleMobileSendImage} />;
  }

  // 2. Desktop View Render
  return (
    <div className="h-screen bg-gray-50 flex flex-col font-sans text-gray-900 overflow-hidden">
      <Header />

      {/* Modals */}
      <QRCodeConnect 
        isOpen={isQRModalOpen} 
        onClose={() => setIsQRModalOpen(false)} 
        connectionId={peerId} 
        status={syncStatus}
      />

      {/* Status: Error */}
      {state.status === ProcessingStatus.ERROR && (
        <div className="max-w-7xl w-full mx-auto px-4 mt-6">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700 flex items-center justify-between">
                <span>{state.errorMessage}</span>
                <button onClick={handleReset} className="text-sm font-semibold underline">Tentar Novamente</button>
            </div>
        </div>
      )}

      <main className="flex-1 flex flex-col min-h-0 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        
        {/* Status: Idle / Upload */}
        {state.status === ProcessingStatus.IDLE || state.status === ProcessingStatus.UPLOADING ? (
          <div className="flex-1 overflow-y-auto">
             <div className="max-w-3xl mx-auto mt-10 pb-10">
                <div className="text-center mb-10">
                    <h2 className="text-3xl font-bold text-gray-900">Digitalização de Laudos Laboratoriais</h2>
                    <p className="mt-2 text-lg text-gray-600">Extraia dados automaticamente de múltiplos arquivos para o Prontuário Eletrônico.</p>
                </div>

                <UploadSection 
                    onFilesSelect={handleFilesSelect} 
                    isProcessing={state.status === ProcessingStatus.UPLOADING}
                    onConnectMobile={() => setIsQRModalOpen(true)}
                />
                
                <div className="mt-10 max-w-2xl mx-auto bg-blue-50 border border-blue-100 rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-start">
                    <div className="p-2 bg-blue-100 rounded-full shrink-0 text-blue-600">
                        <AlertTriangle size={20} />
                    </div>
                    <div>
                        <h4 className="font-semibold text-blue-900 text-sm mb-1">Aviso Importante: Uso de IA</h4>
                        <p className="text-sm text-blue-800/80 leading-relaxed">
                            Esta ferramenta utiliza Inteligência Artificial para leitura dos exames e pode cometer erros.
                            <strong> Os dados devem ser conferidos integralmente</strong> com o documento original pelo profissional de saúde antes da utilização.
                        </p>
                    </div>
                </div>
             </div>
          </div>
        ) : (
          /* Status: Processing / Complete */
          <div className="flex flex-col h-full">
            {/* Toolbar */}
            <div className="flex justify-between items-center mb-4 shrink-0">
                <div className="flex items-center gap-4">
                    <button onClick={handleReset} className="flex items-center gap-2 text-gray-500 hover:text-gray-700 text-sm font-medium bg-white px-3 py-2 rounded-lg border border-gray-200 shadow-sm transition-colors">
                        <RefreshCw size={16} />
                        Novo Processo
                    </button>

                    <button 
                        onClick={() => setIsQRModalOpen(true)}
                        className="flex items-center gap-2 text-teal-600 hover:text-teal-700 text-sm font-medium bg-teal-50 px-3 py-2 rounded-lg border border-teal-100 shadow-sm transition-colors"
                        title="Conectar dispositivo móvel para adicionar mais fotos"
                    >
                        <Smartphone size={16} />
                        <span className="hidden sm:inline">Conectar Celular</span>
                    </button>

                    {state.status === ProcessingStatus.PROCESSING && (
                        <span className="text-teal-600 text-sm font-medium animate-pulse flex items-center gap-2">
                           <div className="h-4 w-4 border-2 border-teal-600 border-t-transparent rounded-full animate-spin"></div>
                           Processando arquivo {state.currentFileIndex} de {state.totalFiles}...
                        </span>
                    )}
                    {/* Indicator if popped out */}
                    {isEditorPoppedOut && (
                        <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-amber-700 text-sm">
                            <MonitorUp size={16} />
                            <span>Editor em janela externa</span>
                        </div>
                    )}
                </div>
                
                {state.data && (
                    <div className="flex gap-3">
                        <button 
                            onClick={() => setState(prev => ({ ...prev, isExportModalOpen: true }))}
                            className="flex items-center gap-2 text-white bg-teal-600 hover:bg-teal-700 px-4 py-2 rounded-lg text-sm font-medium shadow-md shadow-teal-200 transition-all active:transform active:scale-95"
                        >
                            <Copy size={16} />
                            Exportar
                        </button>
                    </div>
                )}
            </div>

            {/* Main Content Area - Full Width */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                
                {/* Editor (Conditionally Rendered inline or in Portal) */}
                {state.status === ProcessingStatus.PROCESSING ? (
                     <div className="h-full bg-white rounded-xl border border-gray-200 flex flex-col items-center justify-center p-8 space-y-6">
                        <div className="w-full max-w-xs">
                            <div className="flex justify-between text-xs text-gray-500 mb-1">
                                <span>Processando Arquivo Recebido...</span>
                                <span>{Math.round(((state.currentFileIndex || 0) / (state.totalFiles || 1)) * 100)}%</span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div 
                                    className="h-full bg-teal-500 transition-all duration-500"
                                    style={{ width: `${((state.currentFileIndex || 0) / (state.totalFiles || 1)) * 100}%` }}
                                ></div>
                            </div>
                        </div>
                        <div className="flex flex-col items-center">
                            <Layers className="text-teal-500 mb-2 animate-bounce" size={24} />
                            <p className="text-gray-600 text-sm font-medium">
                                Unificando dados dos laudos...
                            </p>
                        </div>
                    </div>
                ) : (
                    // Editor Logic
                    state.data && (
                        isEditorPoppedOut ? (
                            <>
                                <PopoutWindow 
                                    title={`LabFlow Editor - ${state.data.patientId || 'Laudo'}`} 
                                    onClose={() => setIsEditorPoppedOut(false)}
                                >
                                    <ExtractionForm 
                                        data={state.data} 
                                        onUpdate={handleDataUpdate} 
                                        onTogglePopout={() => setIsEditorPoppedOut(false)}
                                        isPoppedOut={true}
                                    />
                                </PopoutWindow>
                                <div className="h-full flex flex-col items-center justify-center text-gray-500 bg-gray-50 rounded-xl border border-dashed border-gray-300 p-8 text-center">
                                    <MonitorUp size={48} className="mb-4 text-teal-500 opacity-50" />
                                    <h3 className="text-lg font-semibold text-gray-700">Editor em Janela Externa</h3>
                                    <p className="max-w-md mt-2">
                                        O formulário de edição foi desacoplado. Utilize o visualizador de PDF do seu sistema operacional para conferência.
                                    </p>
                                    <button 
                                        onClick={() => setIsEditorPoppedOut(false)}
                                        className="mt-6 px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium hover:text-teal-600 hover:border-teal-500 transition-colors"
                                    >
                                        Trazer de volta para esta janela
                                    </button>
                                </div>
                            </>
                        ) : (
                            <div className="h-full min-h-0 flex flex-col">
                                <ExtractionForm 
                                    data={state.data} 
                                    onUpdate={handleDataUpdate}
                                    onTogglePopout={() => setIsEditorPoppedOut(true)}
                                    isPoppedOut={false}
                                />
                            </div>
                        )
                    )
                )}
            </div>
          </div>
        )}
      </main>
      
      {state.data && (
          <ExportModal 
            isOpen={state.isExportModalOpen} 
            onClose={() => setState(prev => ({ ...prev, isExportModalOpen: false }))}
            data={state.data}
          />
      )}
    </div>
  );
};

export default App;
