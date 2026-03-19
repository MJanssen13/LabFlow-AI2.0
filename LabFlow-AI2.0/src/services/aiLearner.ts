import { GoogleGenerativeAI } from '@google/generative-ai';

// In a real production app, this key should NEVER be exposed in the frontend. 
// It should be passed through a backend like Cloudflare Workers.
// For the purpose of this initial prototype/MVP to run locally sem backend,
// configure a chave no arquivo .env na raiz do projeto (como VITE_GEMINI_API_KEY=sua_chave_aqui)
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

export interface ExamItem {
    id: string; // Gerado no frontend para controle de estado
    data: string; // A data específica deste exame
    hora_liberacao?: string; // Hora em que o exame foi liberado
    nome: string;
    grupo: string;
    sigla: string;
    resultado: string;
    unidade_de_medida: string;
    percentual?: string;
    interpretacao?: string; // Para exames qualitativos (Sorologia): NR, REAG, INDET

    // Particularidades de Culturas / Microbiologia:
    microorganismo?: string;
    sensivel_a?: string[]; // Array de antibióticos com sensibilidade
    resistente_a?: string[]; // Array de antibióticos com resistência

    // Estado de validação para a UI:
    status_validacao: 'pendente' | 'correto' | 'erro';
}

export interface ExtractionResult {
    registro: string; // Número de registro do paciente
    exames: ExamItem[];
}

export interface LearnTemplate {
    formatName: string;
    rawText: string;
    validatedData: ExtractionResult;
    timestamp: string;
}

/**
 * Helper para carregar os templates de aprendizado do sistema local.
 */
function getLearnedTemplates(): LearnTemplate[] {
    const currentStr = localStorage.getItem('labflow_templates');
    if (currentStr) {
        try {
            return JSON.parse(currentStr);
        } catch (e) {
            console.error("Erro ao ler templates locais:", e);
            return [];
        }
    }
    return [];
}

/**
 * Main extraction function.
 */
export async function extractData(rawText: string, fileName: string = ''): Promise<ExtractionResult> {
    // Fallback to AI (Gemini) se não houver chave, mostrar erro útil
    if (!GEMINI_API_KEY) {
        throw new Error("Chave da API do Gemini não definida. Para desenvolvimento local, adicione VITE_GEMINI_API_KEY ao seu arquivo .env.");
    }

    // Carregar templates históricos (usar os últimos 3 para não estourar tokens e contexto)
    const allTemplates = getLearnedTemplates();
    const recentTemplates = allTemplates.slice(-3);

    let fewShotContext = '';
    if (recentTemplates.length > 0) {
        fewShotContext = `\n\n--- INÍCIO DOS EXEMPLOS DE APRENDIZADO (ESTE É O PADRÃO OURO QUE O USUÁRIO DESEJA): ---\n`;
        recentTemplates.forEach((t, i) => {
            // Removendo ids estáticos/dinâmicos do template para não confundir a IA
            const templateDataSemId = {
                registro: t.validatedData.registro,
                exames: t.validatedData.exames.map(ex => {
                    const { id, status_validacao, ...resto } = ex;
                    return resto;
                })
            };
            fewShotContext += `\n>> EXEMPLO ${i + 1}:\n[TEXTO BRUTO DE ENTRADA]:\n${t.rawText.substring(0, 500)}... (truncado)\n\n[JSON DE SAÍDA CORRETA E ESPERADA PARA ESTE CASO]:\n${JSON.stringify(templateDataSemId, null, 2)}\n`;
        });
        fewShotContext += `\n--- FIM DOS EXEMPLOS DE APRENDIZADO ---\n\nAja exatamente como o padrão dos exemplos acima.\n`;
    }

    console.log(`Pedindo ao Gemini para extrair os dados... (Usando ${recentTemplates.length} templates de histórico)`);

    const prompt = `
Você é um assistente especializado na extração de dados de laudos de exames laboratoriais.
Sua tarefa é extrair os dados estruturados do texto bruto fornecido, retornando ESTRITAMENTE um objeto JSON.
Tudo deve estar em Português do Brasil.

O título ou nome do arquivo original (caso ajude) é: "${fileName}". 
IMPORTANTE: Para diferenciar "Hemograma" de "Hematimetria", você DEVE ler os grandes títulos/cabeçalhos dentro do próprio texto do exame (ex: se o laudo traz escrito "HEMATIMETRIA" no topo da seção de resultados, o grupo é "Hematimetria").
${fewShotContext}
ESTRUTURA DO JSON ESPERADO:
{
  "registro": "Apenas o número de registro do paciente ou atendimento associado ao exame. Se não encontrar, string vazia.",
  "exames": [
    {
      "data": "A data associada a este exame em específico (Data da coleta/liberação). Se não encontrar associada ao lado do exame, use a data geral do PDF.",
      "hora_liberacao": "A hora de liberação ou coleta associada ao exame, se houver (ex: 14:30). Se não encontrar, deixe como string vazia.",
      "nome": "O nome completo do exame (ex: Creatinina, Eritrócitos, Linfócitos, Urocultura, Hemocultura, pH, pCO2)",
      "grupo": "NOME DO GRUPO. REGRAS CLARAS: Se for hematologia, referencie-se PELO TÍTULO/CABEÇALHO ESCRITO DENTRO DO PRÓPRIO TEXTO do laudo (ex: procure pelas palavras 'HEMATIMETRIA' ou 'HEMOGRAMA' no topo dos resultados) para decidir o grupo. Não faça essa distinção baseada apenas nos neutrófilos, a fonte primária é o título impresso no laudo. Para gasometrias, use ESTRITAMENTE 'Gasometria Venosa' ou 'Gasometria Arterial' conforme dito no laudo. Outros grupos comuns: 'Bioquímica', 'Urina', 'Cultura', etc.",
      "sigla": "Uma sigla curta que represente este exame. IMPORTANTE: Para o grupo Hemograma/Hematimetria, use SIGLAS PADRONIZADAS: HC, HB, HT, VCM, HCM, CHCM, RDW, LEUCO, NEUTR, BAST, SEG, EOS, BASO, LINF, MON, PQT, VPM. Para gasometrias: PH, PCO2, PO2, SATO2, HCO3, BE. Para Fosfatase Alcalina, use DE FORMA ESTILIZADA 'FAL'.",
      "resultado": "O valor numérico do resultado ou qualitativo da contagem. Sempre extraia o valor mesmo que haja % (e coloque % em unidade ou no campo percentual se for diferencial). IMPORTANTE: NÃO use pontos para separar milhares (ex: escreva 9900 em vez de 9.900, e 123000 em vez de 123.000). Apenas mantenha a vírgula para casas decimais se houver.",
      "unidade_de_medida": "A unidade correspondente (ex: mg/dL, /mm3, UFC/mL, %). Se não houver, deixe string vazia.",
      "percentual": "(Campo Opcional) SOMENTE PARA O DIFERENCIAL DO HEMOGRAMA/HEMATIMETRIA. Ex: '54,2'.",
      "interpretacao": "(Condicional) PARA TESTES QUALITATIVOS (Sorologias, Imuno). Retorne: 'REAG', 'NR' ou 'INDET'.",
      "microorganismo": "(Condicional) SOMENTE EM EXAMES DE CULTURA (Urocultura, Hemocultura). Retorne o nome do microorganismo detectado.",
      "sensivel_a": ["(Condicional) SOMENTE CULTURAS (Antibiograma). Antibióticos com Sensibilidade/S."],
      "resistente_a": ["(Condicional) SOMENTE CULTURAS (Antibiograma). Antibióticos com Resistência/R."]
    }
  ]
}

REGRAS RÍGIDAS (NÃO QUEBRE):
1. Retorne APENAS o JSON. Não adicione markdown \`\`\`json. Não adicione explicações no começo ou no final. O texto gerado deve ser "parseável" diretamente por JSON.parse().
2. Ignore qualquer campo de referência (ex. Valores de Referência: 13,0 a 17,0). Extrairemos as referências num projeto futuro, ignore-as hoje.
3. Ignore o nome do paciente e cabeçalho, a menos para buscar exclusivamente o 'registro'.
4. DATAS E HISTÓRICOS (REGRAS IMPORTANTES): 
      - PDFs podem conter exames variados colhidos em datas diferentes. Para esses casos, cada exame deve ter ESTRITAMENTE a SUA data de coleta/liberação. Se você tiver múltiplos exames listados (ex: Glicemia em 10/05 e Colesterol em 12/05) crie objetos separados com essas datas.
      - **Atenção:** Ignore COMPLETAMENTE seções nomeadas como "Resultados Anteriores:", "Histórico:", onde são listados exames passados de forma referencial. Não extraia NENHUM dado que estiver listado sob essas tabelas/seções de comparativo histórico (mesmo que tenham datas, eles não são o exame atual sendo laudado).
5. CULTURAS E ANTIBIOGRAMAS: Se o exame detectou colônias/bactérias, extraia o nome para 'microorganismo' e distribua EXCLUSIVAMENTE os nomes dos antibióticos sensíveis e resistentes nos arrays correspondentes. Ignore dosagens MIC/CIM, liste apenas o NOME do antibiótico.
6. Para testes qualitativos (ex: Sorologia não reagente/reagente), o campo "resultado" deve conter as palavras da avaliação, deixando a unidade vazia se não existir.

EXTRAIA AGORA DO SEGUINTE TEXTO BRUTO DO PDF:
${rawText}
    `;

    try {
        const model = genAI.getGenerativeModel({
            model: 'gemini-2.5-flash',
            generationConfig: {
                responseMimeType: "application/json",
            }
        });

        const response = await model.generateContent(prompt);

        const outputText = response.response.text();
        if (!outputText) throw new Error("Resposta vazia da IA.");

        const parsed = JSON.parse(outputText) as any;

        // Garantir formato esperado mapeando os itens
        const result: ExtractionResult = {
            registro: parsed.registro || '',
            exames: Array.isArray(parsed.exames) ? parsed.exames.map((ex: any) => {

                // Mapeia e sanitiza as condionais de cultura
                let examItem: ExamItem = {
                    id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(7),
                    data: ex.data || '',
                    hora_liberacao: ex.hora_liberacao || '',
                    nome: ex.nome || '',
                    grupo: ex.grupo || 'Outros',
                    sigla: ex.sigla || '',
                    resultado: String(ex.resultado || ''),
                    unidade_de_medida: String(ex.unidade_de_medida || ''),
                    percentual: ex.percentual ? String(ex.percentual) : undefined,
                    interpretacao: ex.interpretacao ? String(ex.interpretacao) : undefined,
                    status_validacao: 'pendente'
                };

                if (ex.microorganismo && String(ex.microorganismo).trim() !== '') {
                    examItem.microorganismo = String(ex.microorganismo);
                }

                if (Array.isArray(ex.sensivel_a) && ex.sensivel_a.length > 0) {
                    examItem.sensivel_a = ex.sensivel_a.map(String).filter(Boolean);
                }

                if (Array.isArray(ex.resistente_a) && ex.resistente_a.length > 0) {
                    examItem.resistente_a = ex.resistente_a.map(String).filter(Boolean);
                }

                return examItem;
            }) : []
        };

        return result;
    } catch (err: any) {
        console.error("Falha na extração por IA:", err);
        throw new Error(err.message || "Falha ao processar dados via IA. O formato de resposta não foi um JSON válido.");
    }
}

/**
 * Extraction via Local Heuristics (Without AI)
 * Uses the saved templates to try to find matching lab tests in the raw text.
 */
export async function extractDataLocal(rawText: string): Promise<ExtractionResult> {
    const allTemplates = getLearnedTemplates();
    const result: ExtractionResult = { registro: '', exames: [] };
    
    if (allTemplates.length === 0) {
        throw new Error("Nenhum treinamento local encontrado. O modelo determinístico precisa de exemplos salvos para funcionar sem acesso à IA.");
    }
    
    console.log("Iniciando extração local baseada em heurística e regras treinadas...");

    // Tentar achar algum 'registro' básico caso seja comum no cabeçalho
    const regMatch = rawText.match(/registro[^\d]{0,30}?(\d+)/i) || 
                     rawText.match(/atendimento[^\d]{0,30}?(\d+)/i) || 
                     rawText.match(/prontu[áa]rio[^\d]{0,30}?(\d+)/i) ||
                     rawText.match(/pedido[^\d]{0,30}?(\d+)/i) ||
                     rawText.match(/os:?[^\d]{0,30}?(\d+)/i);
    if (regMatch) {
         result.registro = regMatch[1];
    }
    
    // Buscar uma Data geral (coleta, liberação ou emissão) no formado dd/mm/aaaa
    let dataGeral = '';
    let horaGeral = '';
    
    // Procura prioritária por data relacionada à coleta/emissão/liberação
    const coletaMatch = rawText.match(/(?:coletad[oa]|coleta|liberad[oa]|libera[çc][ãa]o|cadastro|solicitado)[^\d]*(\d{2}[\/\-]\d{2}[\/\-]\d{2,4})/i);
    if (coletaMatch) {
        dataGeral = coletaMatch[1];
    } else {
        // Fallback: qualquer data
        const dateMatch = rawText.match(/(\d{2}[\/\-]\d{2}[\/\-]\d{2,4})/);
        if (dateMatch) dataGeral = dateMatch[1];
    }
    
    const horaMatch = rawText.match(/(?:às|hora|horário)[^\d]*(\d{2}:\d{2}(?::\d{2})?)/i) || rawText.match(/(\d{2}:\d{2}(?::\d{2})?)/);
    if (horaMatch) {
        horaGeral = horaMatch[1];
    }

    // Map learned templates:
    const examKeys: { key: string, templateEx: ExamItem }[] = []; 
    allTemplates.forEach(t => {
        t.validatedData.exames.forEach(ex => {
            if (ex.nome && ex.nome.trim() !== '') {
                examKeys.push({ key: ex.nome.trim().toLowerCase(), templateEx: ex });
                
                // Fallbacks: palavras fortes
                const words = ex.nome.replace(/[^\w\sáéíóúãõâêç]/gi, '').toLowerCase().split(/\s+/).filter(w => w.length > 4);
                const blockList = ['totais', 'total', 'soro', 'sangue', 'resultado', 'teste', 'exame', 'índice', 'absoluto', 'absolutos', 'relativo', 'relativos', 'médio', 'sérico', 'séricos', 'frações', 'estimativa'];
                words.forEach(w => {
                    if (!blockList.includes(w)) {
                        examKeys.push({ key: w, templateEx: ex });
                    }
                });
            }
            if (ex.sigla && ex.sigla.trim() !== '') {
                examKeys.push({ key: ex.sigla.trim().toLowerCase(), templateEx: ex });
            }
        });
    });

    const lines = rawText.split('\n');
    const allMatches: { globalIndex: number, key: string, templateEx: ExamItem }[] = [];
    
    let currentGlobalIndex = 0;
    lines.forEach(line => {
        const lowerLine = line.toLowerCase();
        
        for (const { key, templateEx } of examKeys) {
            if (key.length <= 2) continue; 

            // Flexibilidade extrema para hífens soltos no OCR (P - LCR, Pró - Mielócitos) e bypass no bug do \b com parênteses
            const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/-/g, '\\s*-\\s*').replace(/ /g, '\\s+');
            // 'gi' para varrer a linha inteira em busca de múltiplas ocorrências em linhas colapsadas pelo OCR
            const regexExactMatch = new RegExp(`(^|\\W)(${escapedKey})(?=\\W|$)`, 'gi');
            
            let match;
            while ((match = regexExactMatch.exec(lowerLine)) !== null) {
                const matchIndex = match.index + match[1].length;
                allMatches.push({
                    globalIndex: currentGlobalIndex + matchIndex,
                    key: key,
                    templateEx
                });
                
                // Prevenção de loop em match sem consumo
                if (regexExactMatch.lastIndex === match.index) {
                    regexExactMatch.lastIndex++;
                }
            }
        }
        currentGlobalIndex += line.length + 1; // +1 do \n que foi splitado
    });

    // Ordenar matches: priorizamos ordem de aparição. Se empate, a chave mais LONGA tem prioridade
    allMatches.sort((a, b) => {
        if (a.globalIndex !== b.globalIndex) return a.globalIndex - b.globalIndex;
        return b.key.length - a.key.length;
    });

    const usedNumberIndexes = new Set<number>();
    const rawTextLowerForGatekeeper = rawText.toLowerCase();
    const hasGasometriaHeader = rawTextLowerForGatekeeper.includes('gasometria');

    allMatches.forEach(match => {
        const { key, templateEx } = match;
        
        // Regra de segurança rígida: apenas captamos Gasometria se houver o cabeçalho explícito
        if (templateEx.grupo.toLowerCase().includes('gasometria') && !hasGasometriaHeader) {
             return;
        }

        const startIndex = match.globalIndex + key.length;
        const textAfterKey = rawText.substring(startIndex, startIndex + 250);
        const textAfterKeyLower = textAfterKey.toLowerCase();
        
        // O regex garante que o número contém DE FATO dígitos, e não apenas pontos: (\d+(?:[.,]\d+)*)
        const matchNumber = textAfterKey.match(/^[^\d]{0,180}?(\d+(?:[.,]\d+)*)/);
        const hasReag = textAfterKeyLower.match(/\breag/i) || textAfterKeyLower.match(/\bpositivo\b/i) || textAfterKeyLower.match(/\bnr\b/i) || textAfterKeyLower.match(/\bnegativo\b/i) || textAfterKeyLower.match(/\bindet/i);
        
        if (matchNumber || hasReag) {
            
            // Garantia contra colisão: se esse número exato já foi apropriado por uma Key maior, abortamos
            if (matchNumber) {
                const numIndexRelative = textAfterKey.indexOf(matchNumber[1]);
                const absOffset = startIndex + (numIndexRelative > -1 ? numIndexRelative : 0);
                if (usedNumberIndexes.has(absOffset)) return;
                usedNumberIndexes.add(absOffset);
            }

            const alreadyExists = result.exames.some(e => e.nome === templateEx.nome);
            if (!alreadyExists) {
                
                let interpret = '';
                if (hasReag) {
                    if (textAfterKeyLower.match(/não\s*reag/i) || textAfterKeyLower.match(/\bnr\b/i) || textAfterKeyLower.match(/\bnegativo\b/i) || textAfterKeyLower.match(/nao\s*reag/i)) {
                        interpret = 'NR';
                    } else if (textAfterKeyLower.match(/\breag/i) || textAfterKeyLower.match(/\bpositivo\b/i)) {
                        interpret = 'REAG';
                    } else if (textAfterKeyLower.match(/\bindet/i)) {
                        interpret = 'INDET';
                    }
                }

                let finalValor = '';
                let percentualValor: string | undefined = undefined;
                let isPercent = false;
                
                if (matchNumber) {
                    let valStr = matchNumber[1];
                    valStr = valStr.replace(/\./g, '');
                    if (valStr.endsWith(',')) valStr = valStr.slice(0, -1);
                    if (parseFloat(valStr.replace(',', '.')) === 0) valStr = matchNumber[1];

                    finalValor = valStr;
                    
                    const strDepoisNumero = textAfterKey.substring(textAfterKey.indexOf(matchNumber[1]) + matchNumber[1].length).substring(0, 10);
                    isPercent = strDepoisNumero.includes('%') || templateEx.unidade_de_medida.includes('%');
                    if (isPercent) percentualValor = finalValor;
                }

                let isDifferential = false;
                const lowerName = templateEx.nome.toLowerCase();
                const lowerSigla = templateEx.sigla.toLowerCase();
                if (['neutr', 'linf', 'mon', 'eos', 'bas', 'seg', 'bast', 'mielo', 'blast'].some(p => lowerName.includes(p) || lowerSigla.includes(p))) {
                    isDifferential = true;
                }

                if (isDifferential) {
                   const percentMatch = textAfterKey.match(/([\d\.,]+)\s*%/);
                   const absMatch = textAfterKey.match(/%\s*([\d\.,]+)/) || textAfterKey.match(/([\d\.,]+)[^\d]*%/);
                   
                   if (percentMatch) {
                       percentualValor = percentMatch[1].replace(/\./g, '');
                       let absCand = '';
                       if (absMatch && absMatch[1] && absMatch[1] !== percentMatch[1]) {
                           absCand = absMatch[1].replace(/\./g, '');
                       } else if (absMatch && absMatch[2] && absMatch[2] !== percentMatch[1]) {
                           absCand = absMatch[2].replace(/\./g, '');
                       } else {
                           const allNums = [...textAfterKey.matchAll(/(\d+(?:[.,]\d+)*)/g)].map(x => x[1].replace(/\./g, ''));
                           const otherNum = allNums.find(n => n !== percentualValor && n !== '00' && n !== '0' && n.length > 0 && n !== '1');
                           if (otherNum) absCand = otherNum;
                       }
                       
                       if (absCand) {
                           finalValor = absCand;
                           isPercent = false; 
                       } else {
                           finalValor = ''; 
                       }
                   }
                }

                result.exames.push({
                    ...templateEx,
                    id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(7),
                    resultado: hasReag ? interpret : finalValor,
                    percentual: percentualValor,
                    interpretacao: interpret ? interpret : undefined,
                    data: dataGeral,
                    hora_liberacao: horaGeral, 
                    status_validacao: 'pendente'
                });
            }
        }
    });

    // Simulamos um delay de extração (para UX parecer que está processando)
    await new Promise(resolve => setTimeout(resolve, 800));

    // Heurística Específica de Ordem estrutural: Mielócitos (Preenche a lacuna espacial entre Pró e Meta)
    const proMielo = result.exames.find(e => e.nome.toLowerCase().replace(/ /g, '').includes('prómiel'));
    const metaMielo = result.exames.find(e => e.nome.toLowerCase().replace(/ /g, '').includes('metamiel'));
    
    if (proMielo && metaMielo && !result.exames.some(e => e.nome.toLowerCase().replace(/ /g, '').includes('mielócitos') && !e.nome.toLowerCase().includes('pró') && !e.nome.toLowerCase().includes('meta'))) {
        
        const rawLower = rawText.toLowerCase();
        let idxPro = rawLower.indexOf('pró');
        if (idxPro === -1) idxPro = rawLower.indexOf('pro');
        const idxMeta = rawLower.indexOf('metamiel');

        if (idxPro > -1 && idxMeta > idxPro) {
            // Recorta a string do PDF exatamente entre os dois exames ancorados
            const gapText = rawText.substring(idxPro, idxMeta);
            
            // Como o OCR pode ter fundido a quebra de linha num string direto, buscamos a SEGUNDA 
            // menção da palavra "miel" (a primeira necessariamente é do próprio "Pró-Mielócitos")
            const firstMiel = gapText.toLowerCase().indexOf('miel');
            let mieloTextChunk = '';
            
            if (firstMiel > -1) {
                const secondMiel = gapText.toLowerCase().indexOf('miel', firstMiel + 5);
                if (secondMiel > -1) {
                    mieloTextChunk = gapText.substring(secondMiel);
                }
            }
            
            if (mieloTextChunk) {
                // Lemos os números colados nessa segunda ocorrência isolada
                const matchNumbers = mieloTextChunk.match(/(\d+(?:[.,]\d+)*)/g);
                if (matchNumbers && matchNumbers.length >= 1) {
                    let perc = '';
                    let res = '';
                    // Tentativa de distinguir absoluto/percentual com limite de recorte (apenas no contexto imediato)
                    const immediateContext = mieloTextChunk.substring(0, 30);
                    if (immediateContext.includes('%') && matchNumbers.length >= 2) {
                        perc = matchNumbers[0];
                        res = matchNumbers[1];
                    } else if (matchNumbers.length === 1) {
                        res = matchNumbers[0];
                    } else if (matchNumbers.length >= 2) {
                        res = matchNumbers[0]; 
                    }
                    
                    result.exames.push({
                        id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(7),
                        data: proMielo.data,
                        hora_liberacao: proMielo.hora_liberacao || '',
                        nome: "Mielócitos",
                        grupo: "Hemograma",
                        sigla: "MIELO",
                        resultado: res,
                        percentual: perc,
                        unidade_de_medida: "/mm3",
                        status_validacao: "pendente"
                    });
                }
            }
        }
    }

    // Retorna os dados com o log em console para depuração
    console.log("Resultado determinístico final:", result);
    return result;
}

/**
 * Saves a user validation as a "learned" template in local storage.
 * Isso simula o envio dos dados corrigidos e validados pela UI de volta ao sistema de treinamento.
 */
export function learnTemplate(validatedData: ExtractionResult, rawText: string) {
    let templates = getLearnedTemplates();

    // Salvar este formato estruturado aprovado ou corrigido
    templates.push({
        formatName: `Treinamento Validado ${templates.length + 1}`,
        rawText,
        validatedData: JSON.parse(JSON.stringify(validatedData)), // Deep copy 
        timestamp: new Date().toISOString()
    });

    localStorage.setItem('labflow_templates', JSON.stringify(templates));
    console.log("Modelo de treinamento validado e salvo!");
}
