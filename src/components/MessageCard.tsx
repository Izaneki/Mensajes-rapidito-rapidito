import React, { useState } from 'react';
import { Copy, Check, Pencil, Trash2 } from 'lucide-react';
import { QuickMessage } from '../types';

interface MessageCardProps {
  message: QuickMessage;
  onEdit: (message: QuickMessage) => void;
  onDelete: (id: string) => void;
  onCopied: (text: string) => void;
}

/** Presenta una respuesta y delega la edición y el borrado confirmado en el gestor. */
export const MessageCard: React.FC<MessageCardProps> = ({
  message,
  onEdit,
  onDelete,
  onCopied,
}) => {
  const [copied, setCopied] = useState(false);
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      onCopied(message.content);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API is restricted
      const textarea = document.createElement('textarea');
      textarea.value = message.content;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      onCopied(message.content);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      id={`message-card-${message.id}`}
      className="group relative bg-white border border-zinc-200 hover:border-zinc-300 rounded-xl p-4 transition-all shadow-xs hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-mono font-bold bg-zinc-900 text-zinc-50 tracking-tight select-all">
            //{message.shortcut}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            id={`btn-copy-${message.id}`}
            onClick={handleCopy}
            type="button"
            title="Copiar mensaje"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              copied
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-700'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-zinc-500" />
                <span>Copiar</span>
              </>
            )}
          </button>

          <button
            id={`btn-edit-${message.id}`}
            onClick={() => onEdit(message)}
            type="button"
            title="Editar mensaje"
            className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>

          {showConfirmDelete ? (
            <div className="flex items-center gap-1 bg-red-50 p-0.5 rounded-lg border border-red-200">
              <button
                id={`btn-confirm-delete-${message.id}`}
                onClick={() => onDelete(message.id)}
                type="button"
                className="px-2 py-0.5 text-xs font-semibold text-red-700 hover:bg-red-100 rounded cursor-pointer"
              >
                ¿Borrar?
              </button>
              <button
                id={`btn-cancel-delete-${message.id}`}
                onClick={() => setShowConfirmDelete(false)}
                type="button"
                className="px-1.5 py-0.5 text-xs text-zinc-500 hover:text-zinc-700 cursor-pointer"
              >
                ✕
              </button>
            </div>
          ) : (
            <button
              id={`btn-delete-${message.id}`}
              onClick={() => setShowConfirmDelete(true)}
              type="button"
              title="Eliminar mensaje"
              className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <p className="text-zinc-800 text-sm leading-relaxed whitespace-pre-wrap font-sans break-words select-text">
        {message.content}
      </p>
    </div>
  );
};
