import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Settings2, ArrowDown01, ArrowUp01 } from 'lucide-react';
import { LabReportData, LabExam } from '../types';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: LabReportData;
}

type SortOrder = 'asc' | 'desc';

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, data }) => {
  const [useAcronym, setUseAcronym] = useState(false);
  const [showUnit, setShowUnit] = useState(false);
  const [showReference, setShowReference] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc'); // Default to newest first
  const [generatedText, setGeneratedText] = useState('');
  const [copied, setCopied] = useState(false);

  // Helper to format qualitative results (Serology)
  const formatResultValue = (value: string) => {
    if (!value) return '';
    const v = value.trim().toLowerCase();
    
    // Standardize Negative/Non-Reactive
    if (v === 'não reagente' || v === 'nao reagente' || v === 'não-reagente' || v === 'negativo' || v.includes('não reagente')) {
        return 'NR';
    }
    // Standardize Positive/Reactive
    if (v === 'reagente' || v === 'positivo' || v.includes('reagente')) {
        return 'Reag';
    }
    return value;
  };

  // Helper to parse date string (DD/MM/YYYY) to timestamp
  const parseDate = (dateStr: string): number => {
      if (!dateStr) return 0;
      const parts = dateStr.split(/[-/]/);
      if (parts.length !== 3) return 0;
      // Assuming DD/MM/YYYY
      return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`).getTime();
  };

  // Function to generate text based on options
  useEffect(() => {
    if (!data) return;

    // 1. Group exams by Date
    const examsByDate: { [date: string]: LabExam[] } = {};
    
    data.exams.forEach(exam => {
        // Use exam specific date if available (from multi-file processing), fallback to report date
        const dateKey = exam.collectionDate || data.collectionDate || 'Data Desconhecida';
        if (!examsByDate[dateKey]) {
            examsByDate[dateKey] = [];
        }
        examsByDate[dateKey].push(exam);
    });

    // 2. Sort Dates
    const sortedDates = Object.keys(examsByDate).sort((a, b) => {
        const timeA = parseDate(a);
        const timeB = parseDate(b);
        return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
    });

    // 3. Generate text blocks
    const textBlocks = sortedDates.map(date => {
        const examsInDate = examsByDate[date];

        // Sort exams inside the date: Hematology first, then alphabetical by category
        const sortedExams = [...examsInDate].sort((a, b) => {
            const catA = (a.category || '').toLowerCase();
            const catB = (b.category || '').toLowerCase();

            // Check if category is related to Hematology
            const isHemaA = catA.includes('hematologia') || catA.includes('hemograma');
            const isHemaB = catB.includes('hematologia') || catB.includes('hemograma');

            // If both are hematology or neither are, sort alphabetically
            if (isHemaA === isHemaB) {
                return catA.localeCompare(catB);
            }

            // If A is hematology, it comes first (-1)
            return isHemaA ? -1 : 1;
        });

        const examsText = sortedExams.map(exam => {
            const name = useAcronym && exam.acronym ? exam.acronym : exam.name;
            
            // Smart Serology Logic
            const isSerology = (exam.category || '').toLowerCase().includes('sorologia') || (exam.category || '').toLowerCase().includes('imunologia');
            
            let finalResult = exam.result;
            if (isSerology && exam.interpretation) {
                finalResult = exam.interpretation; 
            }

            const result = formatResultValue(finalResult);
            
            let item = `${name}: ${result}`;
            
            if (showUnit && exam.unit) {
                item += ` ${exam.unit}`;
            }
            
            if (showReference && exam.reference) {
                item += ` (Ref: ${exam.reference})`;
            }
            
            return item;
        }).join(' / ');

        // Format Line: (dd/mm/YYY) : [exams]
        return `(${date}) : ${examsText}`;
    });

    setGeneratedText(textBlocks.join('\n'));

  }, [data, useAcronym, showUnit, showReference, sortOrder]);

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm transition-opacity">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col h-[80vh] md:h-auto md:min-h-[500px]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-white">
          <div className="flex items-center gap-2 text-gray-900">
             <div className="p-1.5 bg-teal-50 rounded-lg text-teal-600">
                <Settings2 size={20} />
             </div>
             <h2 className="text-lg font-bold">Configuração de Exportação</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-full transition-all">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            
            {/* Sidebar Options */}
            <div className="w-full md:w-80 bg-gray-50 border-r border-gray-100 p-6 overflow-y-auto flex-shrink-0">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">Opções de Formatação</h4>
                
                <div className="space-y-6">
                    {/* Format Switch */}
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                        <span className="text-sm font-medium text-gray-700 block mb-3">Identificação do Exame</span>
                        <div className="flex bg-gray-100 p-1 rounded-lg">
                            <button 
                                onClick={() => setUseAcronym(false)}
                                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${!useAcronym ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Nome Completo
                            </button>
                            <button 
                                onClick={() => setUseAcronym(true)}
                                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${useAcronym ? 'bg-white text-teal-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                Sigla
                            </button>
                        </div>
                    </div>

                    {/* Date Sorting */}
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                        <span className="text-sm font-medium text-gray-700 block mb-3">Ordenação de Datas</span>
                        <div className="flex bg-gray-100 p-1 rounded-lg">
                            <button 
                                onClick={() => setSortOrder('asc')}
                                className={`flex-1 py-1.5 text-xs font-medium rounded-md flex items-center justify-center gap-1 transition-all ${sortOrder === 'asc' ? 'bg-white text-teal-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                <ArrowUp01 size={14} /> Crescente
                            </button>
                            <button 
                                onClick={() => setSortOrder('desc')}
                                className={`flex-1 py-1.5 text-xs font-medium rounded-md flex items-center justify-center gap-1 transition-all ${sortOrder === 'desc' ? 'bg-white text-teal-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            >
                                <ArrowDown01 size={14} /> Decrescente
                            </button>
                        </div>
                    </div>

                    {/* Toggles */}
                    <div className="space-y-3">
                        <label className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-100 cursor-pointer hover:border-teal-200 transition-colors">
                            <span className="text-sm font-medium text-gray-700">Incluir Unidades</span>
                            <div className={`relative w-11 h-6 transition-colors rounded-full ${showUnit ? 'bg-teal-500' : 'bg-gray-200'}`}>
                                <input type="checkbox" className="sr-only" checked={showUnit} onChange={(e) => setShowUnit(e.target.checked)} />
                                <span className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${showUnit ? 'translate-x-5' : 'translate-x-0'}`} />
                            </div>
                        </label>

                        <label className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-100 cursor-pointer hover:border-teal-200 transition-colors">
                            <span className="text-sm font-medium text-gray-700">Incluir Referência</span>
                            <div className={`relative w-11 h-6 transition-colors rounded-full ${showReference ? 'bg-teal-500' : 'bg-gray-200'}`}>
                                <input type="checkbox" className="sr-only" checked={showReference} onChange={(e) => setShowReference(e.target.checked)} />
                                <span className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform ${showReference ? 'translate-x-5' : 'translate-x-0'}`} />
                            </div>
                        </label>
                    </div>
                </div>
            </div>

            {/* Preview Area */}
            <div className="flex-1 flex flex-col bg-white p-6 overflow-hidden">
                <div className="flex justify-between items-end mb-3">
                    <h4 className="text-sm font-bold text-gray-700">Pré-visualização (AGHUx)</h4>
                    <span className="text-xs text-gray-400">{generatedText.length} caracteres</span>
                </div>
                
                <div className="flex-1 relative group">
                    <textarea 
                        readOnly
                        value={generatedText}
                        className="w-full h-full bg-gray-50 border border-gray-200 rounded-xl p-4 text-sm font-mono text-gray-700 leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-teal-500/20 transition-all"
                    />
                    <div className="absolute bottom-4 right-4">
                        <button 
                            onClick={handleCopy}
                            className={`
                                flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white shadow-lg transition-all transform hover:-translate-y-0.5 active:translate-y-0
                                ${copied ? 'bg-green-500 hover:bg-green-600' : 'bg-gray-900 hover:bg-black'}
                            `}
                        >
                            {copied ? <Check size={16} /> : <Copy size={16} />}
                            {copied ? 'Copiado' : 'Copiar'}
                        </button>
                    </div>
                </div>
                
                <p className="text-xs text-gray-400 mt-3 text-center">
                    Copie e cole este texto na área de evolução ou exames do prontuário.
                </p>
            </div>
        </div>

      </div>
    </div>
  );
};