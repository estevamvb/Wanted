import { useEffect, useRef, type ReactNode } from 'react';

/** Janela modal nativa (<dialog>): foco preso e fundo inerte sem código extra. */
export function Janela({ titulo, children, fechar }: { titulo: string; children: ReactNode; fechar?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    // O foco vai para o primeiro botão, que pode estar no fim: volta a mostrar o começo do texto.
    d.scrollTop = 0;
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={titulo} onCancel={(e) => { e.preventDefault(); fechar?.(); }}>
      <h2>{titulo}</h2>
      {children}
    </dialog>
  );
}
