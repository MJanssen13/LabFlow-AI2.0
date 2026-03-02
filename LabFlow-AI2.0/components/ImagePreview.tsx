import React, { useState, useMemo, useEffect } from 'react';
import { ZoomIn, ZoomOut, RotateCw, FileText } from 'lucide-react';

interface ImagePreviewProps {
  imageUrl: string;
}

export const ImagePreview: React.FC<ImagePreviewProps> = ({ imageUrl }) => {
  const [scale, setScale] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);

  const isPdf = useMemo(() => {
    return imageUrl.startsWith('data:application/pdf');
  }, [imageUrl]);

  // Convert Base64 Data URI to Blob URL for better PDF compatibility
  useEffect(() => {
    if (isPdf) {
      try {
        const byteCharacters = atob(imageUrl.split(',')[1]);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        setPdfBlobUrl(url);
        
        return () => {
            URL.revokeObjectURL(url);
        };
      } catch (e) {
        console.error("Error converting PDF to blob", e);
        setPdfBlobUrl(imageUrl); // Fallback to data URI
      }
    } else {
        setPdfBlobUrl(null);
    }
  }, [imageUrl, isPdf]);

  return (
    <div className="h-full flex flex-col bg-gray-900 rounded-xl overflow-hidden shadow-lg border border-gray-700">
      {/* Toolbar */}
      <div className="h-12 bg-gray-800 flex items-center justify-between px-4 border-b border-gray-700 shrink-0">
        <span className="text-xs font-medium text-gray-300 flex items-center gap-2">
          {isPdf ? <FileText size={14} className="text-teal-400" /> : null}
          {isPdf ? 'Visualização de PDF' : 'Visualização de Imagem (OCR)'}
        </span>
        
        {!isPdf ? (
          <div className="flex items-center space-x-2">
              <button onClick={() => setScale(s => Math.max(0.5, s - 0.1))} className="p-1.5 text-gray-300 hover:bg-gray-700 rounded transition-colors"><ZoomOut size={16} /></button>
              <span className="text-xs text-gray-400 w-8 text-center">{Math.round(scale * 100)}%</span>
              <button onClick={() => setScale(s => Math.min(3, s + 0.1))} className="p-1.5 text-gray-300 hover:bg-gray-700 rounded transition-colors"><ZoomIn size={16} /></button>
              <div className="h-4 w-px bg-gray-600 mx-2"></div>
              <button onClick={() => setRotation(r => r + 90)} className="p-1.5 text-gray-300 hover:bg-gray-700 rounded transition-colors"><RotateCw size={16} /></button>
          </div>
        ) : null}
      </div>

      {/* Viewer Area */}
      <div className="flex-1 overflow-hidden relative bg-gray-200 h-full">
        {isPdf ? (
           <div className="w-full h-full flex items-center justify-center bg-gray-100 relative">
             {pdfBlobUrl ? (
                 /* Embed tag is more reliable for PDF plugins in Chrome than iframe/object for blobs */
                 <embed
                   src={`${pdfBlobUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                   type="application/pdf"
                   className="w-full h-full"
                   width="100%"
                   height="100%"
                 />
             ) : (
                 <div className="text-gray-500 flex items-center gap-2">
                    <div className="animate-spin h-4 w-4 border-2 border-gray-500 border-t-transparent rounded-full"></div>
                    Preparando PDF...
                 </div>
             )}
           </div>
        ) : (
          <div className="w-full h-full overflow-auto flex items-center justify-center custom-scrollbar p-4 bg-gray-900">
             <div 
                className="transition-transform duration-200 origin-center"
                style={{ transform: `scale(${scale}) rotate(${rotation}deg)` }}
            >
                <img 
                    src={imageUrl} 
                    alt="Laudo Laboratorial" 
                    className="max-w-full shadow-2xl border border-gray-700"
                    style={{ maxHeight: 'none' }} 
                />
            </div>
          </div>
        )}
      </div>
      
      {/* Overlay Info */}
      <div className="bg-gray-800 px-4 py-2 text-[10px] text-gray-400 flex justify-between border-t border-gray-700 shrink-0">
        <span>
            {isPdf ? 'Modo: Leitura de Texto (Nativo) ou OCR' : 'Modo: OCR Visual'}
        </span>
        <span>Engine: Google Gemini 2.5 Flash</span>
      </div>
    </div>
  );
};