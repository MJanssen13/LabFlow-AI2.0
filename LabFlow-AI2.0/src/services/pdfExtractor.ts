import * as pdfjsLib from 'pdfjs-dist';

// Use the worker explicitly copied to the public folder to avoid Vite bundling issues
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.js';

export interface ExtractedTextOutput {
    rawText: string;
    pageCount: number;
}

/**
 * Extracts raw text from a PDF File object.
 */
export async function extractTextFromPDF(file: File): Promise<ExtractedTextOutput> {
    try {
        const arrayBuffer = await file.arrayBuffer();

        // Load the PDF document
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;

        let fullText = '';
        const numPages = pdf.numPages;

        // Iterate through each page
        for (let i = 1; i <= numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();

            // Concatenate text items
            // We add a space between items and a newline after each page to keep some loose structure
            const pageText = textContent.items
                .map((item: any) => item.str)
                .join(' ');

            fullText += `--- Page ${i} ---\n${pageText}\n\n`;
        }

        return {
            rawText: fullText.trim(),
            pageCount: numPages
        };
    } catch (error) {
        console.error('Error extracting text from PDF:', error);
        throw new Error('Failed to extract text from the PDF file.');
    }
}
