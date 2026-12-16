import React, { useState } from 'react';
import { X, Download, Chrome, CheckCircle2, MessageSquare, Facebook, RefreshCw } from 'lucide-react';
import { QuickMessage } from '../types';
import { generateChromeExtensionZip } from '../utils/extensionGenerator';

interface InstallExtensionModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: QuickMessage[];
}

export const InstallExtensionModal: React.FC<InstallExtensionModalProps> = ({
  isOpen,
  onClose,
  messages,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  if (!isOpen) return null;

  const handleDownload = async () => {
    try {
      setDownloading(true);
      const blob = await generateChromeExtensionZip(messages);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mensajes-rapidos-chrome-extension.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setDownloaded(true);
    } catch (err) {
      console.error('Error generating extension zip:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      id="install-extension-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        id="install-extension-dialog"
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-zinc-200 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 bg-zinc-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center shadow-xs">
              <Chrome className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 leading-tight">
                Extensión para Google Chrome
              </h2>
              <p className="text-[11px] text-zinc-500">
                WhatsApp Web y Facebook • Cuadro arriba y búsqueda incremental
              </p>
            </div>
          </div>
          <button
            id="btn-close-install-modal"
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-700 p-1 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs text-zinc-700 max-h-[75vh] overflow-y-auto">
          {/* Main Action Banner */}
          <div className="bg-zinc-900 text-white rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
            <div>
              <div className="font-semibold text-sm text-zinc-100 mb-0.5">
                Descargar Extensión Actualizada (.ZIP)
              </div>
              <p className="text-[11px] text-zinc-400">
                {messages.length > 0
                  ? `Incluye tus ${messages.length} atajos guardados`
                  : 'Listo para instalar sin configuraciones complejas'}
              </p>
            </div>
            <button
              id="btn-download-zip"
              onClick={handleDownload}
              disabled={downloading}
              type="button"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-white text-zinc-900 hover:bg-zinc-100 active:scale-95 rounded-lg transition-all cursor-pointer shadow-xs whitespace-nowrap"
            >
              {downloading ? (
                <span>Generando...</span>
              ) : downloaded ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Descargado (descargar de nuevo)</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-zinc-900" />
                  <span>Descargar extensión ZIP</span>
                </>
              )}
            </button>
          </div>

          {/* New changes badge */}
          <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl p-3 text-emerald-900 space-y-1">
            <div className="font-bold text-xs flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Novedades en la versión 1.3.9 (Detección instantánea de // y precarga automática):</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-emerald-800 ml-1">
              <li><strong>Detección instantánea de <code className="font-mono bg-emerald-100/70 px-1 rounded font-bold">//</code>:</strong> Los atajos se precargan directamente en segundo plano (Service Worker) desde el primer segundo. Al escribir <code className="font-mono bg-emerald-100/70 px-1 rounded font-bold">//</code> o <code className="font-mono bg-emerald-100/70 px-1 rounded font-bold">//atajo</code> en Facebook Messenger o WhatsApp, el menú se despliega de inmediato.</li>
              <li><strong>Cero repeticiones (mensaje exacto 1 sola vez):</strong> Inserción nativa de una sola pasada en el motor Lexical de Facebook, sin duplicar ni triplicar el texto.</li>
              <li><strong>Eliminación garantizada de '//' al final:</strong> Borrado atómico por backspace antes de insertar, sin dejar símbolos residuales como <code className="font-mono bg-emerald-100/70 px-1 rounded font-bold">//</code> o <code className="font-mono bg-emerald-100/70 px-1 rounded font-bold">/</code>.</li>
              <li><strong>Posicionamiento adaptativo de alta visibilidad:</strong> El menú flotante calcula el espacio vertical para abrirse cómodamente arriba o abajo sin salirse de la pantalla ni tapar el chat.</li>
            </ul>
          </div>

          {/* Quick Steps */}
          <div className="space-y-2.5">
            <h3 className="font-bold text-zinc-900 text-xs uppercase tracking-wider flex items-center justify-between">
              <span>¿Cómo actualizar o instalar en Chrome?</span>
              <span className="text-[10px] font-normal text-zinc-500 lowercase">Toma 20 segundos</span>
            </h3>

            <ol className="space-y-2.5 text-zinc-600">
              <li className="flex items-start gap-2.5 bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-zinc-900 text-white font-bold text-[10px] flex items-center justify-center mt-0.5">
                  1
                </span>
                <div>
                  <strong className="text-zinc-900">Descomprime el archivo ZIP descargado</strong> en tu carpeta de extensiones (reemplazando los archivos anteriores si ya la tenías).
                </div>
              </li>

              <li className="flex items-start gap-2.5 bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-zinc-900 text-white font-bold text-[10px] flex items-center justify-center mt-0.5">
                  2
                </span>
                <div>
                  En Google Chrome ve a{' '}
                  <code className="bg-zinc-200/70 px-1.5 py-0.5 rounded text-zinc-900 font-mono font-semibold">
                    chrome://extensions
                  </code>
                </div>
              </li>

              <li className="flex items-start gap-2.5 bg-zinc-50 p-2.5 rounded-lg border border-zinc-200/70">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-zinc-900 text-white font-bold text-[10px] flex items-center justify-center mt-0.5">
                  3
                </span>
                <div>
                  Si ya la tenías instalada, haz clic en el icono de <strong>recargar (<RefreshCw className="w-3 h-3 inline text-zinc-700" />)</strong> en la tarjeta de la extensión.
                  <br />
                  Si es tu primera vez, activa <strong>"Modo de desarrollador"</strong> (arriba a la derecha) y pulsa <strong>"Cargar descomprimida"</strong>.
                </div>
              </li>
            </ol>
          </div>

          {/* How to use in WhatsApp & Facebook */}
          <div className="border border-zinc-200 rounded-xl p-3.5 bg-zinc-50/50 space-y-2">
            <h4 className="font-semibold text-zinc-900 flex items-center gap-2">
              <span className="flex items-center gap-1">
                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp Web</span>
              </span>
              <span>y</span>
              <span className="flex items-center gap-1">
                <Facebook className="w-3.5 h-3.5 text-blue-600" />
                <span>Facebook / Messenger</span>
              </span>
            </h4>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              Escribe <code className="bg-zinc-200 text-zinc-900 px-1.5 py-0.5 rounded font-mono font-bold">//</code> y continúa escribiendo las letras de tu atajo (ejemplo: <code className="font-mono font-bold text-zinc-900">//buenas</code>). El menú aparecerá arriba con las sugerencias filtradas al instante.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-zinc-100 bg-zinc-50/50 flex items-center justify-between">
          <span className="text-[11px] text-zinc-500">
            Compatible con Chrome, Edge y Brave
          </span>
          <button
            id="btn-close-install-footer"
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-200/60 rounded-lg transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
