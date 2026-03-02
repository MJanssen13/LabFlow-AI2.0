
export interface LabExam {
  id: string;
  name: string; // NOME_EXAME
  acronym: string; // SIGLA (Ex: HEM, GLI)
  result: string; // RESULTADO
  unit: string; // UNIDADE_MEDIDA
  reference: string; // VALOR_REFERENCIA
  category: string; // CATEGORIA (Ex: Hematologia, Bioquímica) - Used for grouping
  interpretation?: string; // Interpretação qualitativa (Reagente/Não Reagente) para sorologias numéricas
  loincCode?: string; // Predicted LOINC
  confidence: number;
  collectionDate?: string; // Data específica da coleta deste exame (para laudos multi-data)
}

export interface LabReportData {
  patientId: string; // Anonimizado
  collectionDate: string; // DATA_COLETA (Padrão/Principal)
  exams: LabExam[];
}

export enum ProcessingStatus {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  PROCESSING = 'PROCESSING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR',
}

export interface AppState {
  status: ProcessingStatus;
  errorMessage?: string;
  imageUrls: string[]; // Changed from single imageUrl to array
  data: LabReportData | null;
  isExportModalOpen: boolean;
  currentFileIndex?: number;
  totalFiles?: number;
}

// P2P Types
export enum SyncStatus {
    DISCONNECTED = 'DISCONNECTED',
    CONNECTING = 'CONNECTING',
    CONNECTED = 'CONNECTED',
    TRANSFERRING = 'TRANSFERRING'
}

export interface PeerMessage {
    type: 'IMAGE_UPLOAD' | 'SYNC_RESULT';
    payload: {
        fileData: string; // Base64
        mimeType: string;
        fileName?: string;
    };
}
