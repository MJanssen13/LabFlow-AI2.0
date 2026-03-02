import { LabReportData } from "../types";

/**
 * Formats the data into a concise text block for AGHUx (Prontuário Eletrônico)
 */
export const formatForAGHUx = (data: LabReportData): string => {
  let output = `LABFLOW-AI EXTRAÇÃO - Data Coleta: ${data.collectionDate}\n`;
  output += `--------------------------------------------------\n`;
  
  data.exams.forEach((exam) => {
    // Format: EXAME: RESULTADO UNIDADE (Ref: REFERENCIA)
    output += `${exam.name.toUpperCase()}: ${exam.result} ${exam.unit} (Ref: ${exam.reference})\n`;
  });
  
  output += `--------------------------------------------------\n`;
  output += `Extraído automaticamente. Validar clinicamente.`;
  
  return output;
};

export const downloadJSON = (data: LabReportData) => {
  const jsonString = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonString], { type: "application/json" });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = `labflow_export_${data.patientId || "anon"}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};