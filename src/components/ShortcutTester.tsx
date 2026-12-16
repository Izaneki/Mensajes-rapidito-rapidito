import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, CornerDownLeft, RotateCcw, MessageSquare, Facebook, Send } from 'lucide-react';
import { QuickMessage } from '../types';

interface ShortcutTesterProps {
  messages: QuickMessage[];
}

type SimulatorPlatform = 'whatsapp' | 'facebook';

export const ShortcutTester: React.FC<ShortcutTesterProps> = ({ messages }) => {
  const [platform, setPlatform] = useState<SimulatorPlatform>('whatsapp');
  const [testText, setTestText] = useState('');
  const [currentQuery, setCurrentQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [chatLog, setChatLog] = useState<{ sender: 'client' | 'you'; text: string; time: string }[]>([
    {
      sender: 'client',
      text: '¡Hola! Me gustaría pedir información sobre precios y disponibilidad.',
      time: '10:42',
    },
  ]);
  const [suggestions, setSuggestions] = useState<QuickMessage[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const suggestionsListRef = useRef<HTMLDivElement>(null);
  const isInsertingRef = useRef(false);
  const lastInsertTimeRef = useRef(0);
  const triggerDebounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Limpiar temporizadores al desmontar
  useEffect(() => {
    return () => {
      if (triggerDebounceTimerRef.current) {
        clearTimeout(triggerDebounceTimerRef.current);
      }
    };
  }, []);

  // Función unificada para evaluar triggers ('//' o '/') y desplegar sugerencias
  const evaluateTriggers = (currentVal: string, cursorPos: number) => {
    if (isInsertingRef.current || Date.now() - lastInsertTimeRef.current < 450) {
      setShowSuggestions(false);
      setCurrentQuery('');
      setSuggestions([]);
      return;
    }

    const textBeforeCursor = currentVal.substring(0, cursorPos);
    // Buscar trigger '//' o '/' precedido por inicio de texto, espacio o salto de línea
    const triggerMatch = textBeforeCursor.match(/(?:^|[\s\n])(\/{1,2})([^\s\n]*)$/);

    if (triggerMatch) {
      const slashes = triggerMatch[1]; // "//" o "/"
      const query = triggerMatch[2].toLowerCase();

      // Para "//" se activa incluso si el query está vacío; para "/" si tiene al menos 1 letra
      const shouldTrigger = slashes === '//' || query.length > 0;

      if (shouldTrigger) {
        setCurrentQuery(query);

        const startsWith = messages.filter((m) =>
          m.shortcut.toLowerCase().startsWith(query)
        );
        const includes = messages.filter(
          (m) =>
            !m.shortcut.toLowerCase().startsWith(query) &&
            m.shortcut.toLowerCase().includes(query)
        );
        const matches = [...startsWith, ...includes];

        setSuggestions(matches);
        setShowSuggestions(matches.length > 0);
        setSelectedIndex(0);
        return;
      }
    }

    setShowSuggestions(false);
    setCurrentQuery('');
    setSuggestions([]);
  };

  // Debounce robusto para la detección de '//' y escritura
  const scheduleTriggerDetection = (val: string, cursor: number, delay = 60) => {
    if (triggerDebounceTimerRef.current) {
      clearTimeout(triggerDebounceTimerRef.current);
    }
    triggerDebounceTimerRef.current = setTimeout(() => {
      evaluateTriggers(val, cursor);
    }, delay);
  };

  // Sincronización ante cambios de atajos o texto
  useEffect(() => {
    if (isInsertingRef.current || Date.now() - lastInsertTimeRef.current < 450) {
      return;
    }
    const ta = textareaRef.current;
    const curVal = ta ? ta.value : testText;
    const curPos = ta && ta.selectionEnd !== null ? ta.selectionEnd : curVal.length;
    scheduleTriggerDetection(curVal, curPos, 60);
  }, [testText, messages]);

  const insertMessage = (message: QuickMessage) => {
    const now = Date.now();
    // Prevenir dobles inserciones simultáneas o en rápida sucesión
    if (isInsertingRef.current || now - lastInsertTimeRef.current < 450) {
      return;
    }
    isInsertingRef.current = true;
    lastInsertTimeRef.current = now;

    // 1. Cancelar cualquier debounce de sugerencias pendiente
    if (triggerDebounceTimerRef.current) {
      clearTimeout(triggerDebounceTimerRef.current);
      triggerDebounceTimerRef.current = null;
    }

    // 2. Ocultar y vaciar de inmediato el menú de sugerencias para que no permanezca visible
    setShowSuggestions(false);
    setCurrentQuery('');
    setSuggestions([]);
    setSelectedIndex(0);

    const textarea = textareaRef.current;
    const currentVal = textarea ? textarea.value : testText;
    const cursorPos = textarea && textarea.selectionEnd !== null ? textarea.selectionEnd : currentVal.length;

    const textBeforeCursor = currentVal.substring(0, cursorPos);
    const textAfterCursor = currentVal.substring(cursorPos);

    // 3. Localizar el buffer que contiene '//' o '/' y el texto del atajo
    const triggerMatch = textBeforeCursor.match(/(^|[\s\n])(\/{1,}\s*[^\s\n]*)$/);

    let before = textBeforeCursor;
    let after = textAfterCursor;

    if (triggerMatch) {
      const leadingSpace = triggerMatch[1]; // '' o ' ' o '\n'
      const matchedLength = triggerMatch[0].length;
      const replaceStart = textBeforeCursor.length - matchedLength + leadingSpace.length;
      before = textBeforeCursor.substring(0, replaceStart);
    } else {
      // Respaldo exhaustivo: buscar la última barra
      const lastSlashIdx = Math.max(textBeforeCursor.lastIndexOf('//'), textBeforeCursor.lastIndexOf('/'));
      if (lastSlashIdx !== -1) {
        before = textBeforeCursor.substring(0, lastSlashIdx);
        after = textAfterCursor.replace(/^[a-zA-Z0-9_\-áéíóúñÁÉÍÓÚÑ]*/, '');
      }
    }

    // 4. ELIMINAR COMPLETAMENTE CUALQUIER '//', '/' O SÍMBOLOS RESIDUALES DEL BUFFER
    // Limpiar final de before (remover barras o espacios de acceso rápido)
    before = before.replace(/[\s\t]*\/+[\s\t]*$/, '');
    if (before.length > 0 && !/[\s\n]$/.test(before)) {
      before = before + ' ';
    }

    // Limpiar inicio de after (remover barras residuales)
    after = after.replace(/^[\s\t]*\/+[\s\t]*/, '');

    const cleanContent = message.content;
    let remainder = after;
    // Espacio de separación automático y limpio tras el contenido insertado
    if (!cleanContent.endsWith(' ') && !cleanContent.endsWith('\n')) {
      if (!remainder || (!remainder.startsWith(' ') && !remainder.startsWith('\n'))) {
        remainder = remainder ? ' ' + remainder : ' ';
      }
    }

    const newText = before + cleanContent + remainder;

    // 5. Actualizar estado de React Y valor directo en el DOM del textarea
    setTestText(newText);
    if (textareaRef.current) {
      textareaRef.current.value = newText;
    }

    // 6. Posicionar el cursor justo al final del texto insertado
    const targetCursor = before.length + cleanContent.length + (remainder.startsWith(' ') ? 1 : 0);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.value = newText;
        textareaRef.current.setSelectionRange(targetCursor, targetCursor);
      }
    }, 20);

    // 7. Liberar el candado de inserción
    setTimeout(() => {
      isInsertingRef.current = false;
    }, 450);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Evitar eventos durante composición de teclado (IME / acentos)
    if (e.nativeEvent.isComposing) {
      return;
    }

    // Si se está ejecutando una inserción o estamos en cooldown, bloquear teclas de acción
    if (isInsertingRef.current || Date.now() - lastInsertTimeRef.current < 450) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    // Evitar que la repetición automática de tecla dispare múltiples inserciones
    if (e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    // 1. Navegar y seleccionar cuando el menú de sugerencias está abierto
    if (showSuggestions && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowSuggestions(false);
        setCurrentQuery('');
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        const target = suggestions[selectedIndex] || suggestions[0];
        if (target) {
          insertMessage(target);
          return;
        }
      }
    }

    // 2. Tecla Espacio: expandir coincidencia exacta si se escribió '//atajo' o '/atajo'
    if (e.key === ' ') {
      const textarea = textareaRef.current;
      const currentVal = textarea ? textarea.value : testText;
      const cursorPos = textarea && textarea.selectionEnd !== null ? textarea.selectionEnd : currentVal.length;
      const textBeforeCursor = currentVal.substring(0, cursorPos);

      const match = textBeforeCursor.match(/(?:^|[\s\n])\/{1,2}([a-zA-Z0-9_\-áéíóúñÁÉÍÓÚÑ]+)$/);
      if (match) {
        const query = match[1].toLowerCase();
        const matched = messages.find((m) => m.shortcut.toLowerCase() === query);
        if (matched) {
          e.preventDefault();
          e.stopPropagation();
          insertMessage(matched);
          return;
        }
      }
    }

    // 3. Enviar con Enter (sin Shift, cuando el menú está cerrado y sin inserción reciente)
    if (
      e.key === 'Enter' &&
      !e.shiftKey &&
      !showSuggestions &&
      !isInsertingRef.current &&
      Date.now() - lastInsertTimeRef.current >= 450 &&
      testText.trim()
    ) {
      e.preventDefault();
      handleSendMessage();
      return;
    }

    // 4. Lógica de debounce en keydown para la detección de '//'
    // Al presionar '/' o modificar texto, programamos la detección con debounce para evitar
    // conflictos o aperturas duplicadas mientras el usuario escribe el doble '//'
    if (e.key === '/' || e.key === 'Backspace' || e.key === 'Delete') {
      const ta = textareaRef.current;
      if (ta) {
        scheduleTriggerDetection(ta.value, ta.selectionEnd ?? ta.value.length, 70);
      }
    }
  };

  const handleSendMessage = () => {
    if (!testText.trim()) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setChatLog((prev) => [
      ...prev,
      {
        sender: 'you',
        text: testText.trim(),
        time: timeStr,
      },
    ]);
    setTestText('');
    setShowSuggestions(false);
  };

  const handleResetChat = () => {
    setChatLog([
      {
        sender: 'client',
        text: '¡Hola! Me gustaría pedir información sobre precios y disponibilidad.',
        time: '10:42',
      },
    ]);
    setTestText('');
  };

  return (
    <div
      id="shortcut-tester-card"
      className="bg-zinc-50 border border-zinc-200 rounded-xl overflow-hidden transition-all shadow-xs"
    >
      {/* Platform Header Selector */}
      <div className="bg-zinc-100/80 px-4 py-2.5 border-b border-zinc-200 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-zinc-700" />
          <span className="text-xs font-bold text-zinc-900">
            Simulador de chat para clientes
          </span>
        </div>

        {/* Platform tabs */}
        <div className="flex items-center bg-white p-0.5 rounded-lg border border-zinc-200 text-xs">
          <button
            type="button"
            onClick={() => setPlatform('whatsapp')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              platform === 'whatsapp'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
            <span>WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => setPlatform('facebook')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              platform === 'facebook'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <Facebook className="w-3 h-3" />
            <span>Facebook</span>
          </button>
        </div>
      </div>

      {/* Simulated conversation window */}
      <div
        className={`p-4 min-h-[120px] max-h-[170px] overflow-y-auto space-y-2.5 text-xs ${
          platform === 'whatsapp'
            ? 'bg-[#efeae2]/50'
            : 'bg-[#f0f2f5]/60'
        }`}
      >
        {chatLog.map((msg, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${
              msg.sender === 'you' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed shadow-xs whitespace-pre-wrap break-words ${
                msg.sender === 'you'
                  ? platform === 'whatsapp'
                    ? 'bg-[#d9fdd3] text-zinc-900 rounded-tr-none'
                    : 'bg-[#0084ff] text-white rounded-br-none'
                  : 'bg-white text-zinc-800 rounded-tl-none border border-zinc-200/60'
              }`}
            >
              <div>{msg.text}</div>
              <div
                className={`text-[9px] mt-0.5 text-right font-sans ${
                  msg.sender === 'you'
                    ? platform === 'whatsapp'
                      ? 'text-zinc-500'
                      : 'text-white/80'
                    : 'text-zinc-400'
                }`}
              >
                {msg.time} {msg.sender === 'you' && '✓✓'}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Input area */}
      <div className="p-3 bg-white border-t border-zinc-200 relative">
        {/* Floating suggestion box - CLEARLY POSITIONED ABOVE THE INPUT */}
        {showSuggestions && (
          <div
            id="suggestions-popup"
            className="absolute left-3 bottom-full mb-3 z-30 w-[calc(100%-24px)] max-w-sm bg-white rounded-xl shadow-2xl border border-zinc-200 overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-150"
          >
            <div className="px-3.5 py-2 text-[11px] font-bold text-zinc-600 uppercase tracking-wider border-b border-zinc-100 flex items-center justify-between bg-zinc-50">
              <span className="flex items-center gap-1.5">
                <span>Respuestas rápidas</span>
                <span className="font-semibold text-zinc-400">({suggestions.length})</span>
              </span>
              <span className="font-mono text-xs font-bold text-zinc-900 bg-zinc-200/80 px-2 py-0.5 rounded">
                //{currentQuery}
              </span>
            </div>

            <div
              ref={suggestionsListRef}
              className="max-h-52 overflow-y-auto p-1.5 space-y-1"
            >
              {suggestions.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                const isMatchStart =
                  currentQuery && item.shortcut.toLowerCase().startsWith(currentQuery.toLowerCase());

                return (
                  <button
                    key={item.id}
                    id={`suggestion-${item.id}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      insertMessage(item);
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    type="button"
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-all flex items-center justify-between group cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-700'
                        : 'bg-white hover:bg-zinc-50 border border-zinc-100 text-zinc-900'
                    }`}
                  >
                    <div className="pr-2 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${
                              isSelected
                                ? 'bg-white text-blue-900 shadow-2xs font-extrabold'
                                : 'bg-zinc-100 text-zinc-900'
                            }`}
                          >
                            {isMatchStart ? (
                              <>
                                <span className={isSelected ? 'underline font-black' : 'underline text-zinc-950 font-extrabold'}>
                                  //{item.shortcut.slice(0, currentQuery.length)}
                                </span>
                                <span className={isSelected ? 'text-blue-950/70 font-semibold' : 'text-zinc-500 font-normal'}>
                                  {item.shortcut.slice(currentQuery.length)}
                                </span>
                              </>
                            ) : (
                              <span>//{item.shortcut}</span>
                            )}
                          </span>

                          {item.category && (
                            <span
                              className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-zinc-100 text-zinc-600'
                              }`}
                            >
                              {item.category}
                            </span>
                          )}
                        </div>

                        <span className={`text-[10px] font-semibold flex-shrink-0 ${
                          isSelected ? 'text-blue-100' : 'text-zinc-400'
                        }`}>
                          ↵ Enter
                        </span>
                      </div>
                      <p
                        className={`text-xs line-clamp-2 mt-1.5 leading-snug font-sans break-words ${
                          isSelected ? 'text-blue-50 font-medium' : 'text-zinc-600'
                        }`}
                      >
                        {item.content}
                      </p>
                    </div>
                    <CornerDownLeft
                      className={`w-3.5 h-3.5 flex-shrink-0 transition-colors ${
                        isSelected ? 'text-white' : 'text-zinc-300 group-hover:text-zinc-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="px-3 py-1.5 bg-zinc-50 border-t border-zinc-100 flex items-center justify-between text-[10px] text-zinc-400">
              <span>↑↓ para navegar</span>
              <span><b>Click</b> o <b>Enter</b> para insertar</span>
            </div>
          </div>
        )}

        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              id="textarea-simulator"
              ref={textareaRef}
              rows={2}
              value={testText}
              onChange={(e) => {
                const val = e.target.value;
                setTestText(val);
                scheduleTriggerDetection(val, e.target.selectionEnd ?? val.length, 60);
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                messages.length > 0
                  ? `Escribe // seguido de un atajo (ej: //${messages[0].shortcut}) y pulsa Espacio o Enter...`
                  : 'Añade un mensaje arriba, luego escribe //atajo aquí para probar...'
              }
              className="w-full px-3 py-2 text-xs text-zinc-900 bg-zinc-50 rounded-lg border border-zinc-200 focus:border-zinc-900 focus:bg-white focus:outline-none transition-all placeholder:text-zinc-400 resize-none font-sans"
            />
          </div>

          <button
            id="btn-send-message"
            onClick={handleSendMessage}
            disabled={!testText.trim()}
            type="button"
            title="Enviar mensaje en el simulador"
            className={`p-2.5 rounded-lg transition-colors cursor-pointer flex-shrink-0 ${
              testText.trim()
                ? platform === 'whatsapp'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-2">
          <span>
            Escribe <code className="font-mono font-semibold text-zinc-800">//nombre</code> (ej: <code className="font-mono text-zinc-700">//buenas</code>) y pulsa <kbd className="bg-zinc-200 px-1 rounded text-[10px]">Enter</kbd> o haz <kbd className="bg-zinc-200 px-1 rounded text-[10px]">Click</kbd>.
          </span>
          <button
            type="button"
            onClick={handleResetChat}
            className="inline-flex items-center gap-1 text-[10px] text-zinc-400 hover:text-zinc-700 cursor-pointer"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Reiniciar chat
          </button>
        </div>
      </div>
    </div>
  );
};
