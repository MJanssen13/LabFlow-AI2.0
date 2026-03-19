import { useState, useEffect } from 'react';
import { Save, AlertCircle, RefreshCw, Wand2, ArrowLeft, Check, X, Database, Terminal } from 'lucide-react';
import { extractData, extractDataLocal, learnTemplate, type ExtractionResult, type ExamItem } from '../services/aiLearner';

interface EditorViewProps {
    rawText: string;
    fileName: string;
    useAI: boolean;
    onReset: () => void;
}

export function EditorView({ rawText, fileName, useAI, onReset }: EditorViewProps) {
    const [result, setResult] = useState<ExtractionResult | null>(null);
    const [localResult, setLocalResult] = useState<ExtractionResult | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Run the extraction automatically when the component mounts with rawText
    useEffect(() => {
        let isMounted = true;
        const process = async () => {
            try {
                setLoading(true);
                setError(null);
                
                let data: ExtractionResult;
                
                if (useAI) {
                    data = await extractData(rawText, fileName);
                    try {
                        const lData = await extractDataLocal(rawText);
                        if (isMounted) setLocalResult(lData);
                    } catch (e) {
                         console.log("Motor local não pôde ser executado ou não há templates salvos para o comparativo.");
                    }
                } else {
                    data = await extractDataLocal(rawText);
                }

                if (isMounted) setResult(data);
            } catch (err: any) {
                if (isMounted) setError(err.message || 'Falha ao analisar texto.');
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        process();
        return () => { isMounted = false; };
    }, [rawText, useAI]);

    const handleDataChange = (field: 'registro', value: string) => {
        if (!result) return;
        setResult({ ...result, [field]: value });
    };

    const handleExamChange = (id: string, field: keyof ExamItem, value: any) => {
        if (!result) return;
        const updatedExames = result.exames.map(ex => {
            if (ex.id === id) {
                if (field === 'sensivel_a' || field === 'resistente_a') {
                    const arrayValues = value.split(',').map((s: string) => s.trim()).filter(Boolean);
                    return { ...ex, [field]: arrayValues };
                }
                return { ...ex, [field]: value };
            }
            return ex;
        });
        setResult({ ...result, exames: updatedExames });
    };

    const handleSaveAndTeach = () => {
        if (!result) return;

        const temPendentes = result.exames.some(ex => ex.status_validacao === 'pendente');

        if (temPendentes) {
            const confirmar = window.confirm("Ainda existem campos marcados como 'Pendente'. Tem certeza que deseja salvar o treinamento assim mesmo?");
            if (!confirmar) return;
        }

        learnTemplate(result, rawText);
        alert('Treinamento validado e salvo com sucesso! O sistema usará este formato como referência.');
    };

    const renderValidationControls = (status: ExamItem['status_validacao'], onStatusChange: (s: ExamItem['status_validacao']) => void) => {
        return (
            <div className="flex items-center gap-1">
                <button
                    onClick={() => onStatusChange('correto')}
                    className={`p-1.5 rounded-md transition-colors ${status === 'correto'
                        ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-500'
                        : 'bg-slate-100 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600'
                        }`}
                    title="Marcar como Correto (Acerto)"
                >
                    <Check className="w-4 h-4" />
                </button>
                <button
                    onClick={() => onStatusChange('erro')}
                    className={`p-1.5 rounded-md transition-colors ${status === 'erro'
                        ? 'bg-red-100 text-red-700 ring-1 ring-red-500'
                        : 'bg-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-600'
                        }`}
                    title="Marcar como Incorreto (Erro)"
                >
                    <X className="w-4 h-4" />
                </button>
            </div>
        );
    };

    const renderExtractionPanel = (panelResult: ExtractionResult | null, title: string, icon: React.ReactNode, isReadOnly: boolean) => {
        return (
            <div className="w-full flex flex-col border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm h-full max-h-full">
                <div className="bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="font-semibold text-slate-700 flex items-center gap-2">
                        {icon}
                        {title}
                    </h2>
                    {loading && <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />}
                </div>

                <div className="p-4 flex-1 overflow-y-auto space-y-6">
                    {error ? (
                        <div className="p-4 bg-red-50 text-red-700 rounded-lg text-sm flex gap-2 items-start border border-red-100">
                            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                            <p>{error}</p>
                        </div>
                    ) : loading ? (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-3 py-12">
                            <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
                            <p className="animate-pulse">Analisando e extraindo dados estritamente em JSON...</p>
                        </div>
                    ) : !panelResult ? (
                        <p className="text-slate-500 text-center py-8">Nenhum dado encontrado.</p>
                    ) : (
                        <>
                            {/* Paciente & Metadados Section */}
                            <div className="space-y-3">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Cabeçalho do PDF</h3>

                                <div className="flex flex-col gap-1 p-3 bg-blue-50/50 rounded-lg border border-blue-100">
                                    <span className="text-xs font-semibold text-blue-800 uppercase">Número de Registro</span>
                                    <input
                                        type="text"
                                        value={panelResult.registro}
                                        onChange={(e) => !isReadOnly && handleDataChange('registro', e.target.value)}
                                        readOnly={isReadOnly}
                                        className={`w-full bg-white border border-slate-200 rounded-md px-3 py-2 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all shadow-sm ${isReadOnly ? 'opacity-70 cursor-not-allowed' : ''}`}
                                        placeholder="Ex: 123456"
                                    />
                                </div>
                            </div>

                            {/* Detalhes dos Exames Section */}
                            <div className="space-y-3 pt-4 border-t border-slate-100">
                                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex justify-between items-center">
                                    <span>Exames Extraídos ({panelResult.exames.length})</span>
                                    {!isReadOnly && (
                                        <span className="text-[10px] font-normal normal-case text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                                            Valide marcando (✓) ou (✗)
                                        </span>
                                    )}
                                </h3>

                                {panelResult.exames.map((exame, idx) => {
                                    const isError = !isReadOnly && exame.status_validacao === 'erro';
                                    const isCorrect = !isReadOnly && exame.status_validacao === 'correto';

                                    let borderColor = 'border-slate-200';
                                    let bgColor = 'bg-slate-50';
                                    if (isError) {
                                        borderColor = 'border-red-300';
                                        bgColor = 'bg-red-50';
                                    } else if (isCorrect) {
                                        borderColor = 'border-emerald-300';
                                        bgColor = 'bg-emerald-50/30';
                                    }

                                    return (
                                        <div key={exame.id || idx} className={`flex flex-col gap-3 p-3 rounded-lg border ${bgColor} ${borderColor} transition-colors ${isReadOnly ? 'opacity-80' : ''}`}>
                                            <div className="flex items-center justify-between">
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-bold text-slate-700">{exame.nome || '(Sem Nome)'}</span>
                                                    <span className="text-[10px] text-slate-500">Grupo: {exame.grupo}</span>
                                                </div>
                                                {!isReadOnly && renderValidationControls(exame.status_validacao, (newStatus) => handleExamChange(exame.id, 'status_validacao', newStatus))}
                                            </div>

                                            {/* Fields */}
                                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                                <div className="flex flex-col">
                                                    <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>Data</label>
                                                    <input
                                                        type="text"
                                                        value={exame.data}
                                                        onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'data', e.target.value)}
                                                        readOnly={isReadOnly}
                                                        className={`w-full bg-white border rounded px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 ${isError ? 'border-red-300' : 'border-slate-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                    />
                                                </div>
                                                <div className="flex flex-col">
                                                    <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>Hora</label>
                                                    <input
                                                        type="text"
                                                        value={exame.hora_liberacao || ''}
                                                        onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'hora_liberacao', e.target.value)}
                                                        readOnly={isReadOnly}
                                                        className={`w-full bg-white border rounded px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 ${isError ? 'border-red-300' : 'border-slate-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                    />
                                                </div>
                                                <div className="flex flex-col">
                                                    <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>Sigla</label>
                                                    <input
                                                        type="text"
                                                        value={exame.sigla}
                                                        onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'sigla', e.target.value)}
                                                        readOnly={isReadOnly}
                                                        className={`w-full bg-white border rounded px-2 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 ${isError ? 'border-red-300' : 'border-slate-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                    />
                                                </div>
                                                <div className="flex flex-col">
                                                    <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>Resultado</label>
                                                    <input
                                                        type="text"
                                                        value={exame.resultado}
                                                        onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'resultado', e.target.value)}
                                                        readOnly={isReadOnly}
                                                        className={`w-full bg-white border rounded px-2 py-1.5 text-xs text-slate-800 font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 ${isError ? 'border-red-300' : 'border-slate-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                    />
                                                </div>
                                                <div className="flex flex-col">
                                                    <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>Interpretação</label>
                                                    <input
                                                        type="text"
                                                        value={exame.interpretacao || ''}
                                                        onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'interpretacao', e.target.value)}
                                                        readOnly={isReadOnly}
                                                        className={`w-full bg-slate-50 border rounded px-2 py-1.5 text-xs font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white ${isError ? 'border-red-300' : 'border-slate-200'} ${exame.interpretacao === 'REAG' ? 'text-red-700' : exame.interpretacao === 'NR' ? 'text-emerald-700' : 'text-slate-800'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                        placeholder="NR, REAG"
                                                    />
                                                </div>
                                                <div className="flex flex-col">
                                                    <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>Unidade</label>
                                                    <input
                                                        type="text"
                                                        value={exame.unidade_de_medida}
                                                        onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'unidade_de_medida', e.target.value)}
                                                        readOnly={isReadOnly}
                                                        className={`w-full bg-white border rounded px-2 py-1.5 text-xs text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500 ${isError ? 'border-red-300' : 'border-slate-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                    />
                                                </div>
                                                <div className="flex flex-col">
                                                    <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>% (Opcional)</label>
                                                    <input
                                                        type="text"
                                                        value={exame.percentual || ''}
                                                        onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'percentual', e.target.value)}
                                                        readOnly={isReadOnly}
                                                        className={`w-full bg-slate-50 border rounded px-2 py-1.5 text-xs text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white ${isError ? 'border-red-300' : 'border-slate-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                        placeholder="Ex: 54,2"
                                                    />
                                                </div>
                                            </div>

                                            {/* Linha Condicional: Microbiologia (Culturas/Antibiogramas) */}
                                            {(exame.microorganismo !== undefined || (exame.grupo && exame.grupo.toLowerCase().includes('cultura'))) && (
                                                <div className="flex flex-col gap-3 mt-2 pt-3 border-t border-slate-200/60">
                                                    <div className="flex flex-col">
                                                        <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-slate-500'}`}>Microorganismo (Bactéria/Fungo)</label>
                                                        <input
                                                            type="text"
                                                            value={exame.microorganismo || ''}
                                                            onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'microorganismo', e.target.value)}
                                                            readOnly={isReadOnly}
                                                            className={`w-full bg-white border rounded px-2 py-1.5 text-xs text-slate-800 font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 ${isError ? 'border-red-300' : 'border-slate-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                            placeholder="Ex: Escherichia coli"
                                                        />
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                        <div className="flex flex-col">
                                                            <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-emerald-700'}`}>Sensível A</label>
                                                            <textarea
                                                                value={exame.sensivel_a?.join(', ') || ''}
                                                                onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'sensivel_a', e.target.value)}
                                                                readOnly={isReadOnly}
                                                                className={`w-full bg-emerald-50/30 border rounded px-2 py-1.5 text-xs text-emerald-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 min-h-[60px] ${isError ? 'border-red-300' : 'border-emerald-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                                placeholder="Ex: Amoxicilina, Ceftriaxona..."
                                                                rows={2}
                                                            />
                                                        </div>
                                                        <div className="flex flex-col">
                                                            <label className={`text-[10px] font-semibold uppercase ${isError ? 'text-red-600' : 'text-rose-700'}`}>Resistente A</label>
                                                            <textarea
                                                                value={exame.resistente_a?.join(', ') || ''}
                                                                onChange={(e) => !isReadOnly && handleExamChange(exame.id, 'resistente_a', e.target.value)}
                                                                readOnly={isReadOnly}
                                                                className={`w-full bg-rose-50/30 border rounded px-2 py-1.5 text-xs text-rose-900 focus:outline-none focus:ring-1 focus:ring-rose-500 min-h-[60px] ${isError ? 'border-red-300' : 'border-rose-200'} ${isReadOnly ? 'cursor-not-allowed' : ''}`}
                                                                placeholder="Ex: Ampicilina, Penicilina..."
                                                                rows={2}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {isError && !isReadOnly && (
                                                <div className="text-[10px] text-red-600 bg-red-50 py-1 px-2 rounded -mt-1">
                                                    Corrija os valores acima para ensinar a IA o padrão correto deste exame.
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>

                {/* Action Bar só aparece no editor ativo (não read-only) */}
                {!isReadOnly && !loading && !error && panelResult && (
                    <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col gap-3">
                        <button
                            onClick={handleSaveAndTeach}
                            className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-medium transition-colors shadow-sm"
                        >
                            <Save className="w-5 h-5" />
                            Salvar Validação & Treinar Plataforma
                        </button>
                        <p className="text-xs text-center text-slate-500 mt-1">
                            Ao salvar, você ensina o sistema a extrair esses dados de forma determinística no futuro.
                        </p>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="flex flex-col gap-6 w-full">
            <div className={`w-full grid gap-4 h-[750px] ${useAI && localResult ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
                {/* Left: Raw Text Viewer (Context) */}
                <div className="w-full flex flex-col border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm h-full max-h-full">
                    <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <button onClick={onReset} className="p-1.5 hover:bg-slate-200 rounded-md transition-colors text-slate-500">
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                            <h2 className="font-semibold text-slate-700">Texto Bruto do PDF</h2>
                        </div>
                    </div>
                    <div className="p-4 bg-slate-50/50 flex-1 overflow-y-auto text-xs font-mono text-slate-600 whitespace-pre-wrap leading-relaxed">
                        {rawText}
                    </div>
                </div>

                {/* Middle/Right: Extracted Data Editor (AI) */}
                {renderExtractionPanel(result, useAI ? "Extração por IA (Treinar)" : "Validação Local", <Wand2 className="w-4 h-4 text-blue-600" />, false)}

                {/* Extra Right: Local Extraction (comparative) */}
                {useAI && localResult && (
                    renderExtractionPanel(localResult, "Extração Local", <Database className="w-4 h-4 text-emerald-600" />, true)
                )}
            </div>

            {/* Log / Terminal Card below */}
            {((useAI && localResult) || (!useAI && result)) && (
                <div className="w-full bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-lg flex flex-col mb-10">
                    <div className="bg-slate-800 px-4 py-3 flex items-center justify-between border-b border-slate-700">
                        <div className="flex items-center gap-2">
                            <Terminal className="w-4 h-4 text-emerald-400" />
                            <h3 className="text-sm font-semibold text-slate-200">
                                {useAI ? '🔍 Resumo de Diferenças (IA vs Motor Local)' : '🔍 Debug: Resultado Determinístico (Sem IA)'}
                            </h3>
                        </div>
                        <span className="text-xs text-slate-400">Copie isso para enviar ao desenvolvedor se precisar de ajustes.</span>
                    </div>
                    <div className="p-4 font-mono text-xs text-slate-300 max-h-60 overflow-y-auto space-y-1.5 whitespace-pre-wrap select-all focus:outline-none" tabIndex={0}>
                        {(() => {
                            const logs: React.ReactNode[] = [];
                            
                            if (useAI && localResult) {
                                result?.exames.forEach(aiEx => {
                                    const matchLocal = localResult.exames.find(l => l.nome === aiEx.nome || l.sigla === aiEx.sigla);
                                    if (!matchLocal) {
                                        logs.push(<p key={`err-${aiEx.id}`} className="text-red-400">❌ Motor local PERDEU o exame: <span className="text-white font-bold">{aiEx.nome}</span></p>);
                                    } else if (matchLocal.resultado !== aiEx.resultado) {
                                        logs.push(<p key={`warn-${aiEx.id}`} className="text-amber-400">⚠️ Diferença no valor de <span className="text-white font-bold">{aiEx.nome}</span>: IA = [{aiEx.resultado}] // Local = [{matchLocal.resultado}]</p>);
                                    } else {
                                        logs.push(<p key={`succ-${aiEx.id}`} className="text-emerald-400/80">✅ Motor local acertou o exame: {aiEx.nome}</p>);
                                    }
                                });
                                
                                localResult.exames.forEach(localEx => {
                                    const matchAi = result?.exames.find(a => a.nome === localEx.nome || a.sigla === localEx.sigla);
                                    if (!matchAi) {
                                        logs.push(<p key={`extra-${localEx.id}`} className="text-fuchsia-400">❓ Motor local pegou LIXO ou exame a mais: <span className="text-white font-bold">{localEx.nome}</span></p>);
                                    }
                                });

                                if (logs.length === 0) {
                                    logs.push(<p key="empty" className="text-slate-500">Nenhum dado comparativo disponível.</p>);
                                }

                                logs.push(
                                    <div key="raw-data" className="mt-6 pt-4 border-t border-slate-700">
                                        <h4 className="text-emerald-400 font-bold mb-2">--- DADOS PARA COPIAR E ENVIAR PARA A IA ---</h4>
                                        <p className="text-amber-400 font-bold mt-4">JSON EXTRAÍDO PELO CÓDIGO LOCAL (Heurística que falhou/deve ser ajustada):</p>
                                        <pre className="text-slate-400 text-[10px] overflow-x-auto p-2 bg-slate-950 rounded">{JSON.stringify(localResult, null, 2)}</pre>
                                        <p className="text-fuchsia-400 font-bold mt-4">JSON EXTRAÍDO PELA IA (Gabarito correto):</p>
                                        <pre className="text-slate-400 text-[10px] overflow-x-auto p-2 bg-slate-950 rounded">{JSON.stringify(result, null, 2)}</pre>
                                        <p className="text-blue-400 font-bold mt-4">TEXTO BRUTO DO PDF:</p>
                                        <pre className="text-slate-400 text-[10px] overflow-x-auto p-2 bg-slate-950 rounded">{rawText}</pre>
                                    </div>
                                );
                            } else if (!useAI && result) {
                                logs.push(<p key="local-only" className="text-emerald-400 font-bold mb-4">Modo determinístico (Sem IA) em ativação exclusiva. Abaixo o resultado JSON cru extraído localmente para debug:</p>);
                                logs.push(
                                    <div key="raw-data-local" className="mt-2 pt-4 border-t border-slate-700">
                                        <p className="text-amber-400 font-bold mt-4">JSON EXTRAÍDO PELO CÓDIGO LOCAL (Stand-alone):</p>
                                        <pre className="text-slate-400 text-[10px] overflow-x-auto p-2 bg-slate-950 rounded">{JSON.stringify(result, null, 2)}</pre>
                                        <p className="text-blue-400 font-bold mt-4">TEXTO BRUTO DO PDF:</p>
                                        <pre className="text-slate-400 text-[10px] overflow-x-auto p-2 bg-slate-950 rounded">{rawText}</pre>
                                    </div>
                                );
                            }

                            return logs;
                        })()}
                    </div>
                </div>
            )}
        </div>
    );
}
