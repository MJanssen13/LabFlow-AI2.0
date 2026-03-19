import { useState } from 'react';
import { FileText, RefreshCcw, Database, X } from 'lucide-react';
import { UploadSection } from './components/UploadSection';
import { EditorView } from './components/EditorView';
import { type LearnTemplate } from './services/aiLearner';

function App() {
  const [extractedRawText, setExtractedRawText] = useState<string | null>(null);
  const [extractedFileName, setExtractedFileName] = useState<string | null>(null);
  const [showSaved, setShowSaved] = useState(false);
  const [savedTemplates, setSavedTemplates] = useState<LearnTemplate[]>([]);
  const [useAI, setUseAI] = useState(true);

  const handleExtraction = (text: string, file: File) => {
    setExtractedRawText(text);
    setExtractedFileName(file.name);
  };

  const handleReset = () => {
    setExtractedRawText(null);
    setExtractedFileName(null);
  };

  const loadTemplates = () => {
    const data = localStorage.getItem('labflow_templates');
    if (data) {
      try {
        setSavedTemplates(JSON.parse(data));
      } catch (e) { }
    }
    setShowSaved(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col py-10 px-4">
      <header className="mb-10 text-center w-full max-w-5xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <FileText className="w-10 h-10 text-blue-600" />
          <div className="text-left">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">
              LabFlow-AI
            </h1>
            <p className="text-slate-500 text-sm font-medium mt-1">Plataforma de Treinamento e Digitalização</p>
          </div>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
            <span className="text-xs font-semibold text-slate-600">Extração via IA</span>
            <button
              onClick={() => setUseAI(!useAI)}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${useAI ? 'bg-blue-600' : 'bg-slate-300'}`}
            >
              <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${useAI ? 'translate-x-4' : 'translate-x-1'}`} />
            </button>
          </div>
          {!extractedRawText && (
            <button
              onClick={loadTemplates}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"
            >
              <Database className="w-4 h-4 text-indigo-500" />
              Ver Treinamentos Salvos
            </button>
          )}

          {extractedRawText && (
            <button
              onClick={handleReset}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"
            >
              <RefreshCcw className="w-4 h-4" />
              Nova Extração
            </button>
          )}
        </div>
      </header>

      <main className="w-full max-w-5xl mx-auto flex-1 flex flex-col relative">
        {!extractedRawText ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
            <UploadSection onExtractionComplete={handleExtraction} />
          </div>
        ) : (
          <EditorView
            rawText={extractedRawText}
            fileName={extractedFileName || ''}
            useAI={useAI}
            onReset={handleReset}
          />
        )}

        {/* Modal de Templates Salvos */}
        {showSaved && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50">
                <h2 className="font-bold text-slate-700 flex items-center gap-2">
                  <Database className="w-5 h-5 text-indigo-500" />
                  Treinamentos Validados Salvos ({savedTemplates.length})
                </h2>
                <button onClick={() => setShowSaved(false)} className="p-1 text-slate-400 hover:text-slate-600 rounded-md hover:bg-slate-200 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto flex-1 bg-slate-50">
                {savedTemplates.length === 0 ? (
                  <p className="text-center text-slate-500 py-10">Nenhum treinamento salvo ainda no seu navegador.</p>
                ) : (
                  <div className="space-y-6">
                    {savedTemplates.map((template, i) => (
                      <div key={i} className="bg-white border text-sm border-slate-200 rounded-lg p-4 shadow-sm flex flex-col gap-3">
                        <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                          <span className="font-bold text-slate-700">{template.formatName}</span>
                          <span className="text-xs text-slate-400">{new Date(template.timestamp).toLocaleString('pt-BR')}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-semibold text-slate-500 uppercase">Texto Bruto Original</span>
                            <pre className="bg-slate-100 text-slate-600 p-2 rounded text-[10px] overflow-auto max-h-40">{template.rawText}</pre>
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-xs font-semibold text-indigo-600 uppercase">JSON Validado de Treinamento</span>
                            <pre className="bg-slate-800 text-emerald-400 p-2 rounded text-[10px] overflow-auto max-h-40">{JSON.stringify(template.validatedData, null, 2)}</pre>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
