import React, { useState, useEffect, useRef } from 'react';
import { X, Check } from 'lucide-react';
import { QuickMessage } from '../types';
import { cleanShortcut } from '../utils/storage';

interface MessageFormModalProps {
  isOpen: boolean;
  editingMessage: QuickMessage | null;
  onClose: () => void;
  onSave: (data: { shortcut: string; content: string }) => void;
}

/** Comparte la validación entre altas y ediciones. El gestor asigna la identidad y las fechas. */
export const MessageFormModal: React.FC<MessageFormModalProps> = ({
  isOpen,
  editingMessage,
  onClose,
  onSave,
}) => {
  const [shortcut, setShortcut] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  const shortcutInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (editingMessage) {
        setShortcut(editingMessage.shortcut);
        setContent(editingMessage.content);
      } else {
        setShortcut('');
        setContent('');
      }
      setError(null);
      setTimeout(() => {
        shortcutInputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, editingMessage]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'Escape') {
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        handleSubmit();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = cleanShortcut(shortcut);

    if (!cleaned) {
      setError('Por favor indica un nombre para el atajo (ej: saludo).');
      return;
    }
    if (!content.trim()) {
      setError('Por favor escribe el contenido del mensaje.');
      return;
    }

    onSave({
      shortcut: cleaned,
      content: content.trim(),
    });
  };

  return (
    <div
      id="message-form-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        id="message-form-dialog"
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-zinc-200 overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100">
          <h2 className="text-base font-semibold text-zinc-900">
            {editingMessage ? 'Editar mensaje rápido' : 'Nuevo mensaje rápido'}
          </h2>
          <button
            id="btn-close-modal"
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-700 p-1 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label
              htmlFor="input-shortcut"
              className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5"
            >
              Atajo rápido
            </label>
            <div className="flex items-center rounded-lg border border-zinc-300 focus-within:border-zinc-900 focus-within:ring-1 focus-within:ring-zinc-900 bg-zinc-50 overflow-hidden transition-all">
              <span className="pl-3 pr-1 text-sm font-mono font-bold text-zinc-600 select-none">
                //
              </span>
              <input
                id="input-shortcut"
                ref={shortcutInputRef}
                type="text"
                value={shortcut}
                onChange={(e) => {
                  setShortcut(cleanShortcut(e.target.value));
                  if (error) setError(null);
                }}
                placeholder="atajo"
                className="w-full px-2 py-2 text-sm font-mono text-zinc-900 bg-transparent border-0 focus:outline-none"
                autoComplete="off"
              />
            </div>
            <p className="text-[11px] text-zinc-500 mt-1">
              Escribe el comando que disparará este mensaje (ejemplo: <span className="font-mono text-zinc-700 font-semibold">//hola</span>).
            </p>
          </div>

          <div>
            <label
              htmlFor="textarea-content"
              className="block text-xs font-semibold text-zinc-700 uppercase tracking-wider mb-1.5"
            >
              Mensaje
            </label>
            <textarea
              id="textarea-content"
              rows={4}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Escribe aquí el texto que se enviará o copiará..."
              className="w-full px-3 py-2 text-sm text-zinc-900 rounded-lg border border-zinc-300 focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 focus:outline-none transition-all resize-y"
            />
          </div>

          {error && (
            <div
              id="form-error-alert"
              className="text-xs text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-lg"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-zinc-400 hidden sm:inline">
              <kbd className="px-1 py-0.5 bg-zinc-100 border border-zinc-300 rounded text-[10px]">Ctrl</kbd> + <kbd className="px-1 py-0.5 bg-zinc-100 border border-zinc-300 rounded text-[10px]">Enter</kbd> para guardar
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                id="btn-modal-cancel"
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                id="btn-modal-save"
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {editingMessage ? 'Guardar cambios' : 'Añadir mensaje'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
