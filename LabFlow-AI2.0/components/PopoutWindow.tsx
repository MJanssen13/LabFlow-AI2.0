import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface PopoutWindowProps {
  children: React.ReactNode;
  title: string;
  onClose: () => void;
}

export const PopoutWindow: React.FC<PopoutWindowProps> = ({ children, title, onClose }) => {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let pipWindow: Window | null = null;
    let popupWindow: Window | null = null;

    // Helper function to copy styles from the main window to the new window
    const copyStyles = (sourceDoc: Document, targetDoc: Document) => {
      // 1. Copy Meta Tags (Crucial for Tailwind/Viewport scaling)
      Array.from(sourceDoc.querySelectorAll('meta[charset], meta[name="viewport"]')).forEach(meta => {
        targetDoc.head.appendChild(meta.cloneNode(true));
      });

      // 2. Copy all <style> tags (custom CSS)
      Array.from(sourceDoc.querySelectorAll('style')).forEach((styleNode) => {
        targetDoc.head.appendChild(styleNode.cloneNode(true));
      });

      // 3. Copy all <link rel="stylesheet"> (Fonts, external CSS)
      Array.from(sourceDoc.querySelectorAll('link[rel="stylesheet"]')).forEach((linkNode) => {
        targetDoc.head.appendChild(linkNode.cloneNode(true));
      });

      // 4. Re-inject Tailwind CDN
      // We need to recreate the script to ensure it executes and parses the new DOM
      const originalTailwind = sourceDoc.querySelector('script[src*="tailwindcss"]');
      if (originalTailwind) {
        const newScript = targetDoc.createElement('script');
        newScript.src = (originalTailwind as HTMLScriptElement).src;
        targetDoc.head.appendChild(newScript);
      }
    };

    const init = async () => {
      // Attempt to use the Document Picture-in-Picture API (Always on Top)
      // Note: This API requires the app to be in a top-level window (not an iframe/preview pane)
      // @ts-ignore
      if (window.documentPictureInPicture) {
        try {
          // @ts-ignore
          pipWindow = await window.documentPictureInPicture.requestWindow({
            width: 450,
            height: 750,
          });

          if (pipWindow) {
            // Copy styles to the PiP window
            copyStyles(document, pipWindow.document);
            
            // Set up the root container
            const rootDiv = pipWindow.document.createElement('div');
            rootDiv.id = 'pip-root';
            rootDiv.className = "h-screen w-full bg-gray-50 font-sans antialiased overflow-hidden flex flex-col";
            
            pipWindow.document.body.appendChild(rootDiv);
            pipWindow.document.body.style.margin = '0';

            setContainer(rootDiv);

            pipWindow.addEventListener('pagehide', () => {
              onClose();
            });
            return; // Successfully created PiP window
          }
        } catch (e) {
          console.warn("PiP unavailable (likely running in iframe). Falling back to standard popup.", e);
          // Fall through to standard window.open
        }
      }

      // Fallback: Standard window.open
      const width = 450;
      const height = 750;
      const left = window.screen.availWidth - width - 20;
      const top = 100;
      
      // 'popup=yes' helps some browsers treat it as a utility window
      popupWindow = window.open(
        '', 
        '_blank', 
        `popup=yes,width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes`
      );
      
      if (!popupWindow) {
        alert("Pop-up bloqueado. Por favor, permita pop-ups para usar o modo desacoplado.");
        onClose();
        return;
      }

      popupWindow.document.title = title;
      
      // Copy styles to the popup (Fixes 'desconfigurado' issue)
      copyStyles(document, popupWindow.document);

      const rootDiv = popupWindow.document.createElement('div');
      rootDiv.id = 'popup-root';
      rootDiv.className = "h-screen w-full bg-gray-50 font-sans antialiased overflow-hidden flex flex-col";
      
      popupWindow.document.body.appendChild(rootDiv);
      popupWindow.document.body.style.margin = '0';

      setContainer(rootDiv);

      // Handle window closing
      popupWindow.addEventListener('beforeunload', () => {
        onClose();
      });
    };

    init();

    return () => {
      if (pipWindow) pipWindow.close();
      if (popupWindow) popupWindow.close();
    };
  }, []); // Run once on mount

  if (!container) return null;

  return createPortal(children, container);
};