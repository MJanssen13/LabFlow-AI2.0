import React from 'react';
import { X, Calendar, User, Save } from 'lucide-react';
import { LabReportData } from '../types';

interface MetadataModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: LabReportData;
  onUpdate: (data: LabReportData) => void;
}

export const MetadataModal: React.FC<MetadataModalProps> = ({ isOpen, onClose, data, onUpdate }) => {
  if (!isOpen) return null;

  const handleChange = (field: keyof LabReportData, value: string) => {
    onUpdate({ ...data, [field]: value });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/20 backdrop-blur-[1px]">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md border border-gray-200 transform transition-all scale-100">
        
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-gray-100">
          <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
            Editar Metadados
          </h3>
          <button 
            onClick={onClose} 
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          <p className="text-xs text-gray-500 mb-4">
            Ajuste as informações principais do laudo comparando com o documento original ao fundo.
          </p>

          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <Calendar size={16} className="text-teal-600" />
              Data da Coleta
            </label>
            <input
              type="text"
              value={data.collectionDate}
              onChange={(e) => handleChange('collectionDate', e.target.value)}
              placeholder="DD/MM/AAAA"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all"
            />
            <p className="text-[10px] text-gray-400 pl-1">Formato sugerido: DD/MM/AAAA</p>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <User size={16} className="text-teal-600" />
              ID do Paciente / Prontuário
            </label>
            <input
              type="text"
              value={data.patientId}
              onChange={(e) => handleChange('patientId', e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none transition-all bg-gray-50 focus:bg-white"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-100 bg-gray-50 rounded-b-xl flex justify-end">
          <button
            onClick={onClose}
            className="flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white px-5 py-2 rounded-lg text-sm font-medium shadow-sm transition-colors"
          >
            <Save size={16} />
            Concluir Edição
          </button>
        </div>
      </div>
    </div>
  );
};