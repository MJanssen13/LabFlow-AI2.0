import { GoogleGenAI, Type, Schema } from "@google/genai";
import { LabReportData } from "../types";

// Initialize the client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Schema definition for the structured output
const labReportSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    patientId: {
      type: Type.STRING,
      description: "Anonymized patient ID if found, or a placeholder.",
    },
    collectionDate: {
      type: Type.STRING,
      description: "Date of sample collection in DD/MM/YYYY format.",
    },
    exams: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: "Full name of the exam/analyte (e.g. Hemoglobin)." },
          acronym: { type: Type.STRING, description: "Standard medical acronym (max 4-5 chars). E.g., 'Hb' for Hemoglobin, 'GLI' for Glucose." },
          result: { type: Type.STRING, description: "The result exactly as shown on the paper (numeric or text)." },
          unit: { type: Type.STRING, description: "Unit of measurement (e.g. mg/dL)." },
          reference: { type: Type.STRING, description: "Reference range or interval." },
          category: { type: Type.STRING, description: "Sample type or Category. E.g., 'Hematologia', 'Bioquímica', 'Uroanálise', 'Sorologia', 'Hormônios'." },
          interpretation: { type: Type.STRING, description: "For Serology/Immunology: if result is numeric, interpret as 'Reagente' or 'Não Reagente' based on reference range. Otherwise leave empty." },
          loincCode: { type: Type.STRING, description: "Best guess LOINC code for this exam." },
          confidence: { type: Type.NUMBER, description: "Confidence score between 0 and 1." },
        },
        required: ["name", "acronym", "result", "unit", "reference", "category"],
      },
    },
  },
  required: ["patientId", "collectionDate", "exams"],
};

export const processLabReport = async (fileDataUrl: string): Promise<LabReportData> => {
  try {
    // Extract MIME type and base64 data from the Data URL
    // Format: data:[<mediatype>][;base64],<data>
    const matches = fileDataUrl.match(/^data:(.+);base64,(.+)$/);
    
    if (!matches || matches.length !== 3) {
        throw new Error("Invalid file format");
    }

    const mimeType = matches[1];
    const base64Data = matches[2];

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType, 
              data: base64Data,
            },
          },
          {
            text: `
              You are an expert medical data extraction assistant named LabFlow-AI. 
              Your task is to extract laboratory exam results from the provided document (PDF or Image).
              
              CRITICAL INSTRUCTION: 
              If the provided file is a PDF with selectable text layers, prioritize reading the text directly over performing OCR on the visual layer.
              
              Perform the following steps:
              1. Identify the collection date and any patient identifier.
              2. Extract each exam row.
              3. **Generate a standard medical Acronym** for each exam (e.g. 'Leucócitos' -> 'LEUC', 'Plaquetas' -> 'PLQ').
              4. **Categorize** the exam accurately (e.g., 'Hemograma', 'Bioquímica', 'Sorologia').
              5. **SPECIAL LOGIC FOR SEROLOGY/IMMUNOLOGY**: 
                 - If an exam is a serology (e.g., HIV, Syphilis, Hepatitis, Rubella) AND returns a numeric result (e.g., 0.05, 150.0), CHECK the reference range/cut-off.
                 - If the number indicates 'Non-Reactive'/'Negative', fill the 'interpretation' field with 'Não Reagente'.
                 - If the number indicates 'Reactive'/'Positive', fill the 'interpretation' field with 'Reagente'.
                 - If uncertain or explicitly qualitative, leave 'interpretation' empty or copy the result.
              6. Return ONLY the JSON object adhering to the schema.
            `,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: labReportSchema,
        temperature: 0.1,
      },
    });

    const text = response.text;
    if (!text) {
        throw new Error("No data returned from Gemini.");
    }

    const data = JSON.parse(text) as LabReportData;
    
    // Add IDs for React keys if missing
    data.exams = data.exams.map((exam, index) => ({
        ...exam,
        id: `exam-${index}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    }));

    return data;

  } catch (error) {
    console.error("Error processing lab report:", error);
    throw error;
  }
};