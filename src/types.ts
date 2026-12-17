/** Respuesta persistida. Las dos fechas usan milisegundos desde la época Unix. */
export interface QuickMessage {
  /** Identifica la fila al editar o eliminar, incluso si cambia el atajo. */
  id: string;
  /** Nombre sin las barras iniciales. La importación combina por este campo. */
  shortcut: string;
  /** Texto plano, con los saltos de línea que se insertan en el chat. */
  content: string;
  createdAt: number;
  updatedAt: number;
}
