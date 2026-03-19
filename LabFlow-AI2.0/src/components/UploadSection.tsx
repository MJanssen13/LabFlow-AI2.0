import { useState, useCallback } from 'react';
import { Upload, Loader2, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { extractTextFromPDF } from '../services/pdfExtractor';

interface UploadSectionProps {
    onExtractionComplete: (rawText: string, file: File) => void;
}

export function UploadSection({ onExtractionComplete }: UploadSectionProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [isExtracting, setIsExtracting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const processFile = async (file: File) => {
        if (file.type !== 'application/pdf') {
            setError('Please upload a valid PDF file.');
            return;
        }

        setError(null);
        setIsExtracting(true);

        try {
            const result = await extractTextFromPDF(file);
            if (!result.rawText) {
                setError('No text found in this PDF. It might be an image/scanned document without OCR.');
            } else {
                onExtractionComplete(result.rawText, file);
            }
        } catch (err: any) {
            setError(err.message || 'Failed to extract text from PDF.');
        } finally {
            setIsExtracting(false);
            setIsDragging(false);
        }
    };

    const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            processFile(e.dataTransfer.files[0]);
        }
    }, []);

    const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            processFile(e.target.files[0]);
        }
    };

    return (
        <div className="w-full">
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={cn(
                    "relative border-2 border-dashed rounded-xl p-12 transition-all flex flex-col items-center justify-center text-center",
                    isDragging
                        ? "border-blue-500 bg-blue-50/50"
                        : "border-slate-200 bg-slate-50/50 hover:bg-slate-50",
                    isExtracting && "opacity-70 pointer-events-none"
                )}
            >
                <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileInput}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isExtracting}
                />

                {isExtracting ? (
                    <div className="flex flex-col items-center text-blue-600">
                        <Loader2 className="w-12 h-12 mb-4 animate-spin" />
                        <p className="text-lg font-medium">Extracting Text...</p>
                        <p className="text-sm text-blue-600/70 mt-1">Reading PDF locally in your browser</p>
                    </div>
                ) : (
                    <>
                        <div className={cn(
                            "p-4 rounded-full mb-4 transition-colors",
                            isDragging ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-400"
                        )}>
                            <Upload className="w-8 h-8" />
                        </div>
                        <p className="text-xl font-semibold text-slate-700 mb-2">
                            Drop your laboratory exam here
                        </p>
                        <p className="text-slate-500 max-w-sm mb-6">
                            Supports PDF files with selectable text. Extraction is done entirely securely on your device.
                        </p>
                        <button type="button" className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 font-medium rounded-lg shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-colors pointer-events-none">
                            Browse Files
                        </button>
                    </>
                )}
            </div>

            {error && (
                <div className="mt-4 p-4 border border-red-200 bg-red-50 text-red-700 rounded-lg flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <p className="text-sm font-medium">{error}</p>
                </div>
            )}
        </div>
    );
}
