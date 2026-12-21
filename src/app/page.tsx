'use client';

import { useState } from 'react';
import { Send, Bot, CheckCircle2 } from 'lucide-react';

interface Mensaje {
  rol: 'user' | 'model';
  texto: string;
  acciones?: string[];
}

export default function Home() {
  const [input, setInput] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([
    {
      rol: 'model',
      texto: '¡Hola Francisco! Soy el Copiloto de La Herradura Maderera. Pasame gastos, tareas o reglas de cálculo y los guardo en Supabase.',
    },
  ]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || cargando) return;

    const textoUsuario = input.trim();
    setInput('');
    setMensajes((prev) => [...prev, { rol: 'user', texto: textoUsuario }]);
    setCargando(true);

    try {
      const res = await fetch('/api/copiloto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensaje: textoUsuario,
          historial: mensajes.slice(-6).map((m) => ({
            role: m.rol,
            parts: [{ text: m.texto }],
          })),
        }),
      });
      const data = await res.json();
      setMensajes((prev) => [
        ...prev,
        {
          rol: 'model',
          texto: data.respuesta || data.error || 'Sin respuesta.',
          acciones: data.acciones,
        },
      ]);
    } catch {
      setMensajes((prev) => [
        ...prev,
        { rol: 'model', texto: 'Hubo un error conectando con el servidor.' },
      ]);
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="rounded-2xl bg-slate-900 p-6 text-white shadow">
          <div className="flex items-center gap-3">
            <Bot className="h-8 w-8 text-amber-400" />
            <div>
              <h1 className="text-2xl font-bold">La Herradura OS</h1>
              <p className="text-sm text-slate-300">Copiloto Operativo · San José 150, Bariloche</p>
            </div>
          </div>
        </header>

        <section className="flex h-[520px] flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {mensajes.map((m, i) => (
              <div
                key={i}
                className={`flex flex-col ${m.rol === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                    m.rol === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-900'
                  }`}
                >
                  {m.texto}
                </div>
                {m.acciones && m.acciones.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {m.acciones.map((acc, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {acc}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={enviar} className="flex gap-2 border-t border-slate-200 p-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej: Cargué $120.000 de gasoil para el camión..."
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={cargando}
              className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {cargando ? 'Enviando...' : 'Enviar'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
