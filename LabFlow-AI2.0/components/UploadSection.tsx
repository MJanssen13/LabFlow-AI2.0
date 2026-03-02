import React, { useCallback } from 'react';
import { Upload, FileText, Files, Smartphone } from 'lucide-react';

interface UploadSectionProps {
  onFilesSelect: (files: File[]) => void;
  isProcessing: boolean;
  onConnectMobile?: () => void;
}

export const UploadSection: React.FC<UploadSectionProps> = ({ onFilesSelect, isProcessing, onConnectMobile }) => {
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onFilesSelect(Array.from(event.target.files));
    }
  };

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (isProcessing) return;
      
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        onFilesSelect(Array.from(e.dataTransfer.files));
      }
    },
    [onFilesSelect, isProcessing]
  );

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div 
      className={`
        w-full h-72 border-2 border-dashed rounded-xl flex flex-col items-center justify-center text-center p-6 transition-all duration-200 relative
        ${isProcessing ? 'bg-gray-50 border-gray-300 opacity-50 cursor-not-allowed' : 'bg-white border-teal-300 hover:border-teal-500 hover:bg-teal-50 cursor-pointer'}
      `}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      <input
        type="file"
        id="file-upload"
        className="hidden"
        accept="image/png, image/jpeg, image/jpg, application/pdf"
        multiple
        onChange={handleFileChange}
        disabled={isProcessing}
      />
      
      <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center w-full h-full justify-center">
        <div className="h-16 w-16 bg-teal-100 text-teal-600 rounded-full flex items-center justify-center mb-4 relative">
            {isProcessing ? (
                 <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
            ) : (
                <>
                  <Upload className="h-8 w-8" />
                  <div className="absolute -right-1 -bottom-1 bg-white rounded-full p-1 shadow-sm border border-gray-100">
                    <Files size={14} className="text-teal-600" />
                  </div>
                </>
            )}
        </div>
        
        <h3 className="text-lg font-semibold text-gray-900">
          {isProcessing ? 'Processando Arquivos...' : 'Arraste PDFs ou Imagens aqui'}
        </h3>
        <p className="text-sm text-gray-500 mt-2 max-w-md">
          Suporta múltiplos arquivos simultaneamente (PDF, PNG, JPG). Prioriza texto selecionável para maior precisão.
        </p>
        
        <div className="mt-4 flex items-center gap-2 text-xs text-gray-400 mb-6">
            <FileText className="h-3 w-3" />
            <span>Tamanho máx: 10MB por arquivo</span>
        </div>

        {/* Button inside the label must stop propagation to not trigger file input twice or when not desired */}
        {onConnectMobile && !isProcessing && (
            <button
                type="button"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onConnectMobile();
                }}
                className="flex items-center gap-2 bg-white border border-gray-200 hover:border-teal-500 hover:text-teal-600 text-gray-600 px-4 py-2 rounded-full shadow-sm transition-all text-sm font-medium z-10"
            >
                <Smartphone size={16} />
                <span>Conectar Celular</span>
            </button>
        )}
      </label>
    </div>
  );
};