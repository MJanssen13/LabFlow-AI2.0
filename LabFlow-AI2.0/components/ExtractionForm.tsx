import React from 'react';
import { LabExam, LabReportData } from '../types';
import { Trash2, Plus, AlertTriangle, CheckCircle2, Beaker, MoveUpRight, MoveDownLeft } from 'lucide-react';

interface ExtractionFormProps {
  data: LabReportData;
  onUpdate: (data: LabReportData) => void;
  onTogglePopout?: () => void;
  isPoppedOut?: boolean;
}

export const ExtractionForm: React.FC<ExtractionFormProps> = ({ 
  data, 
  onUpdate, 
  onTogglePopout, 
  isPoppedOut = false 
}) => {

  const handleExamChange = (id: string, field: keyof LabExam, value: string) => {
    const updatedExams = data.exams.map(exam => 
      exam.id === id ? { ...exam, [field]: value } : exam
    );
    onUpdate({ ...data, exams: updatedExams });
  };

  const removeExam = (id: string) => {
    const updatedExams = data.exams.filter(exam => exam.id !== id);
    onUpdate({ ...data, exams: updatedExams });
  };

  const addExam = () => {
    const newExam: LabExam = {
      id: `new-${Date.now()}`,
      name: '',
      acronym: '',
      result: '',
      unit: '',
      reference: '',
      category: 'Geral',
      interpretation: '',
      confidence: 1.0
    };
    onUpdate({ ...data, exams: [...data.exams, newExam] });
  };

  return (
    <div className={`h-full flex flex-col bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden ${isPoppedOut ? 'h-screen' : ''}`}>
        {/* Header Section (Reduced - Only Popout Button) */}
        <div className="p-4 bg-gray-50 border-b border-gray-200 flex justify-end items-center shrink-0 h-16">
          <div className="flex items-center gap-2">
            {onTogglePopout && (
                <button 
                    onClick={onTogglePopout}
                    title={isPoppedOut ? "Reacoplar Janela" : "Desacoplar Janela"}
                    className={`px-4 py-2 flex gap-2 items-center border border-gray-200 rounded-lg transition-all font-medium text-sm ${isPoppedOut ? 'bg-teal-100 text-teal-700 border-teal-300' : 'bg-white text-gray-600 hover:text-teal-600 hover:bg-teal-50'}`}
                >
                    {isPoppedOut ? (
                        <>
                          <MoveDownLeft size={16} />
                          <span>Reacoplar</span>
                        </>
                    ) : (
                        <>
                          <span>Conferir Exames</span>
                          <MoveUpRight size={16} />
                        </>
                    )}
                </button>
            )}
          </div>
        </div>

        {/* Exams List */}
        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar space-y-4 bg-gray-50/50">
          {data.exams.map((exam) => (
            <div key={exam.id} className="bg-white border border-gray-200 rounded-lg p-3 shadow-sm hover:shadow-md transition-shadow relative group">
              {/* Confidence Indicator */}
              <div className="absolute top-2 right-2 flex items-center gap-1">
                {exam.confidence < 0.8 ? (
                    <span title="Baixa confiança OCR" className="text-amber-500"><AlertTriangle size={12} /></span>
                ) : (
                    <span title="Alta confiança OCR" className="text-teal-500"><CheckCircle2 size={12} /></span>
                )}
                <button onClick={() => removeExam(exam.id)} className="text-gray-400 hover:text-red-500 p-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Trash2 size={14} />
                </button>
              </div>

              <div className="grid grid-cols-12 gap-2 items-end">
                {/* Responsive Layout: 
                    - Normal: Name (4/12), Sigla (2/4), Result (2/4), Unit (2/4), Ref (2/12)
                    - Popout: Name (12), Sigla (12), Result (12), Ref (Hidden), Unit (Hidden)
                */}
                
                {/* Name */}
                <div className={isPoppedOut ? "col-span-12" : "col-span-12 sm:col-span-4"}>
                  <label className="block text-[10px] text-gray-400 font-medium uppercase mb-1">Exame</label>
                  <input
                    type="text"
                    value={exam.name}
                    onChange={(e) => handleExamChange(exam.id, 'name', e.target.value)}
                    className="w-full border border-gray-200 rounded px-2 py-1 text-sm font-semibold text-gray-800 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="Nome"
                  />
                </div>

                {/* Sigla */}
                <div className={isPoppedOut ? "col-span-12" : "col-span-4 sm:col-span-2"}>
                  <label className="block text-[10px] text-gray-400 font-medium uppercase mb-1">Sigla</label>
                  <input
                    type="text"
                    value={exam.acronym}
                    onChange={(e) => handleExamChange(exam.id, 'acronym', e.target.value)}
                    className="w-full border border-gray-200 rounded px-2 py-1 text-sm font-medium text-teal-700 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="SIGLA"
                  />
                </div>

                {/* Result */}
                <div className={isPoppedOut ? "col-span-12" : "col-span-4 sm:col-span-2"}>
                  <label className="block text-[10px] text-gray-400 font-medium uppercase mb-1">Resultado</label>
                  <input
                    type="text"
                    value={exam.result}
                    onChange={(e) => handleExamChange(exam.id, 'result', e.target.value)}
                    className="w-full border border-gray-200 rounded px-2 py-1 text-sm font-bold text-gray-900 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="0.00"
                  />
                </div>

                {/* Unit - Hidden in Popout */}
                {!isPoppedOut && (
                  <div className="col-span-4 sm:col-span-2">
                    <label className="block text-[10px] text-gray-400 font-medium uppercase mb-1">Unidade</label>
                    <input
                      type="text"
                      value={exam.unit}
                      onChange={(e) => handleExamChange(exam.id, 'unit', e.target.value)}
                      className="w-full border border-gray-200 rounded px-2 py-1 text-xs text-gray-600 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      placeholder="Unid."
                    />
                  </div>
                )}

                {/* Ref - Hidden in Popout */}
                {!isPoppedOut && (
                  <div className="col-span-12 sm:col-span-2">
                    <label className="block text-[10px] text-gray-400 font-medium uppercase mb-1">Ref.</label>
                    <input
                      type="text"
                      value={exam.reference}
                      onChange={(e) => handleExamChange(exam.id, 'reference', e.target.value)}
                      className="w-full border border-gray-200 rounded px-2 py-1 text-xs text-gray-500 placeholder-gray-300 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      placeholder="Range"
                    />
                  </div>
                )}
              </div>
              
              {/* Secondary Row: Category + Interpretation + LOINC */}
              <div className="mt-2 pt-2 border-t border-gray-100 flex flex-wrap gap-y-2 justify-between items-center gap-4">
                  <div className="flex items-center gap-2 flex-1 min-w-[140px]">
                      <label className="text-[10px] text-gray-400 font-medium uppercase">Categ:</label>
                      <input
                          type="text"
                          value={exam.category}
                          onChange={(e) => handleExamChange(exam.id, 'category', e.target.value)}
                          className="border-0 border-b border-transparent hover:border-gray-300 focus:border-teal-500 text-xs text-gray-600 bg-transparent w-full focus:outline-none"
                          placeholder="Ex: Hematologia"
                      />
                  </div>

                  {/* Interpretation Field (Shows only if present or user adds it) */}
                  <div className="flex items-center gap-2 flex-1 border-l border-gray-200 pl-2 min-w-[140px]">
                      <label className="text-[10px] text-teal-500 font-medium uppercase flex items-center gap-1">
                          <Beaker size={10} /> Interp:
                      </label>
                      <input
                          type="text"
                          value={exam.interpretation || ''}
                          onChange={(e) => handleExamChange(exam.id, 'interpretation', e.target.value)}
                          className="border-0 border-b border-transparent hover:border-gray-300 focus:border-teal-500 text-xs text-gray-600 bg-transparent w-full focus:outline-none placeholder-gray-300"
                          placeholder="Reag/NR (Opcional)"
                      />
                  </div>

                  {exam.loincCode && (
                      <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded shrink-0">LOINC: {exam.loincCode}</span>
                  )}
              </div>
            </div>
          ))}
          
          <button 
              onClick={addExam}
              className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-teal-500 hover:text-teal-600 flex items-center justify-center gap-2 transition-colors bg-white"
          >
              <Plus size={16} />
              <span className="text-sm font-medium">Adicionar Campo Manualmente</span>
          </button>
        </div>
      </div>
  );
};
