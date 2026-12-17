import React, { useState, useEffect, useRef } from 'react';
import { Plus, Search, MessageSquareCode, Check, Inbox, Chrome, Download, Upload } from 'lucide-react';
import { QuickMessage } from './types';
import { getStoredMessages, saveStoredMessages, exportMessagesToJson, mergeMessages } from './utils/storage';
import { MessageCard } from './components/MessageCard';
import { MessageFormModal } from './components/MessageFormModal';
import { ShortcutTester } from './components/ShortcutTester';
import { InstallExtensionModal } from './components/InstallExtensionModal';

/** Mantiene la lista completa del gestor. La búsqueda solo filtra las tarjetas visibles. */
export default function App() {
  const [messages, setMessages] = useState<QuickMessage[]>(() => getStoredMessages());
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<QuickMessage | null>(null);
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync to localStorage
  useEffect(() => {
    saveStoredMessages(messages);
  }, [messages]);

  const handleExportJson = () => {
    if (messages.length === 0) {
      setCopiedNotification('No hay atajos guardados para exportar.');
      setTimeout(() => setCopiedNotification(null), 2500);
      return;
    }
    exportMessagesToJson(messages);
    setCopiedNotification(`¡${messages.length} atajos exportados a archivo JSON!`);
    setTimeout(() => setCopiedNotification(null), 2600);
  };

  const handleImportClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        const { merged, addedCount, updatedCount } = mergeMessages(messages, parsed);
        setMessages(merged);
        setCopiedNotification(`¡Listo! Se añadieron ${addedCount} y se actualizaron ${updatedCount} atajos.`);
        setTimeout(() => setCopiedNotification(null), 3200);
      } catch (err: any) {
        setCopiedNotification(`Error al importar: ${err?.message || 'Archivo no válido'}`);
        setTimeout(() => setCopiedNotification(null), 3500);
      }
    };
    reader.readAsText(file);
  };

  const handleOpenAddModal = () => {
    setEditingMessage(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (message: QuickMessage) => {
    setEditingMessage(message);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingMessage(null);
  };

  const handleSaveMessage = ({ shortcut, content }: { shortcut: string; content: string }) => {
    if (editingMessage) {
      // Update existing
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === editingMessage.id
            ? {
                ...msg,
                shortcut,
                content,
                updatedAt: Date.now(),
              }
            : msg
        )
      );
    } else {
      // Create new
      const newMsg: QuickMessage = {
        id: 'qm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
        shortcut,
        content,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      setMessages((prev) => [newMsg, ...prev]);
    }
    setIsModalOpen(false);
    setEditingMessage(null);
  };

  const handleDeleteMessage = (id: string) => {
    setMessages((prev) => prev.filter((msg) => msg.id !== id));
  };

  const handleMessageCopied = () => {
    setCopiedNotification('¡Mensaje copiado! Listo para pegar en WhatsApp o Facebook');
    setTimeout(() => {
      setCopiedNotification(null);
    }, 2400);
  };

  const filteredMessages = messages.filter(
    (m) =>
      m.shortcut.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-zinc-100/70 text-zinc-900 py-6 px-4 sm:py-10 flex flex-col items-center justify-start font-sans antialiased">
      {/* Extension style container */}
      <div
        id="quick-messages-app-container"
        className="w-full max-w-xl bg-white border border-zinc-200/80 rounded-2xl shadow-sm overflow-hidden flex flex-col"
      >
        {/* Header */}
        <header
          id="app-header"
          className="border-b border-zinc-100 px-5 py-4 flex items-center justify-between bg-white flex-wrap gap-3"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center font-mono text-sm font-bold shadow-xs">
              //
            </div>
            <div>
              <h1 className="text-sm font-bold text-zinc-900 leading-tight flex items-center gap-1.5">
                <span>Mensajes Rápidos</span>
              </h1>
              <p className="text-[11px] text-zinc-500 font-mono">
                {messages.length === 1
                  ? '1 atajo guardado'
                  : `${messages.length} atajos guardados`}
                {' • '}
                <span className="text-zinc-600">WhatsApp & Facebook</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />

            <button
              id="btn-import-json"
              onClick={handleImportClick}
              type="button"
              title="Subir atajos desde archivo JSON (se combinan sin duplicar)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-zinc-600" />
              <span>Subir JSON</span>
            </button>

            <button
              id="btn-export-json"
              onClick={handleExportJson}
              type="button"
              title="Descargar atajos en archivo JSON"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 rounded-lg transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-600" />
              <span>Exportar</span>
            </button>

            <button
              id="btn-open-install-modal"
              onClick={() => setIsInstallModalOpen(true)}
              type="button"
              title="Descargar extensión para Chrome"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 rounded-lg transition-colors cursor-pointer"
            >
              <Chrome className="w-3.5 h-3.5 text-zinc-700" />
              <span className="hidden sm:inline">Extensión</span>
            </button>

            <button
              id="btn-add-new-message"
              onClick={handleOpenAddModal}
              type="button"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nuevo</span>
            </button>
          </div>
        </header>

        {/* Quick extension banner */}
        <div className="px-5 py-2.5 bg-zinc-50 border-b border-zinc-100 flex items-center justify-between text-xs text-zinc-600 flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-zinc-900 font-bold bg-zinc-200/70 px-1.5 py-0.5 rounded text-[11px]">//atajo</span>
            <span>Escribe // en WhatsApp Web o Facebook y selecciona tu respuesta rápida</span>
          </div>
          <button
            type="button"
            onClick={() => setIsInstallModalOpen(true)}
            className="text-[11px] font-semibold text-zinc-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            Descargar extensión ZIP
          </button>
        </div>

        {/* Content area */}
        <div className="p-5 space-y-4">
          {/* Search bar (only visible when there are messages or search is active) */}
          {messages.length > 0 && (
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
              <input
                id="input-search-messages"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por atajo o contenido..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-900 focus:bg-white transition-all placeholder:text-zinc-400"
              />
              {searchQuery && (
                <button
                  id="btn-clear-search"
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2 text-xs text-zinc-400 hover:text-zinc-600 cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>
          )}

          {/* Empty State */}
          {messages.length === 0 ? (
            <div
              id="empty-state"
              className="py-10 px-6 text-center border border-dashed border-zinc-200 rounded-xl bg-zinc-50/50 flex flex-col items-center justify-center"
            >
              <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400 mb-3">
                <Inbox className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-semibold text-zinc-800 mb-1">
                Todo listo para tus respuestas rápidas
              </h3>
              <p className="text-xs text-zinc-500 max-w-xs leading-relaxed mb-4">
                No hay ningún mensaje añadido aún. Puedes crear uno nuevo o subir un archivo JSON con atajos ya existentes.
              </p>
              <div className="flex items-center gap-2 flex-wrap justify-center">
                <button
                  id="btn-empty-add-first"
                  onClick={handleOpenAddModal}
                  type="button"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-zinc-700" />
                  Añadir mensaje
                </button>
                <button
                  id="btn-empty-import"
                  onClick={handleImportClick}
                  type="button"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200/70 border border-zinc-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-zinc-600" />
                  Subir archivo JSON
                </button>
              </div>
            </div>
          ) : filteredMessages.length === 0 ? (
            <div
              id="no-search-results"
              className="py-8 text-center text-xs text-zinc-500"
            >
              No se encontraron atajos que coincidan con "{searchQuery}".
            </div>
          ) : (
            <div id="messages-list" className="space-y-2.5">
              {filteredMessages.map((msg) => (
                <MessageCard
                  key={msg.id}
                  message={msg}
                  onEdit={handleOpenEditModal}
                  onDelete={handleDeleteMessage}
                  onCopied={handleMessageCopied}
                />
              ))}
            </div>
          )}

          {/* Interactive scratchpad / tester simulating WhatsApp and Facebook */}
          <div className="pt-2 border-t border-zinc-100">
            <ShortcutTester messages={messages} />
          </div>
        </div>

        {/* Footer info */}
        <footer
          id="app-footer"
          className="border-t border-zinc-100 px-5 py-3 bg-zinc-50/60 flex items-center justify-between text-[11px] text-zinc-500"
        >
          <div className="flex items-center gap-1.5">
            <MessageSquareCode className="w-3.5 h-3.5 text-zinc-400" />
            <span>Respuestas rápidas para WhatsApp y Facebook con <code className="font-mono text-zinc-700 font-semibold">//</code></span>
          </div>
          <button
            type="button"
            onClick={() => setIsInstallModalOpen(true)}
            className="hover:text-zinc-900 transition-colors cursor-pointer font-medium"
          >
            Instalar extensión Chrome ↗
          </button>
        </footer>
      </div>

      {/* Floating Copied Toast */}
      {copiedNotification && (
        <div
          id="toast-copied-notification"
          className="fixed bottom-5 z-50 bg-zinc-900 text-white text-xs font-medium px-3.5 py-2 rounded-lg shadow-lg flex items-center gap-2 border border-zinc-700 animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{copiedNotification}</span>
        </div>
      )}

      {/* Add / Edit Modal */}
      <MessageFormModal
        isOpen={isModalOpen}
        editingMessage={editingMessage}
        onClose={handleCloseModal}
        onSave={handleSaveMessage}
      />

      {/* Chrome Extension Install Modal */}
      <InstallExtensionModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        messages={messages}
      />
    </div>
  );
}
