import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
    const supabaseKey = (
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      ''
    ).trim();

    if (!geminiKey) {
      return NextResponse.json({ error: 'Falta configurar GEMINI_API_KEY en Vercel.' }, { status: 500 });
    }
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: 'Faltan las claves de Supabase en Vercel.' }, { status: 500 });
    }

    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

    const { mensaje, historial } = await req.json();
    const { data: reglas } = await supabaseAdmin.from('reglas_ia').select('*');

    const systemInstruction = `
Sos el Copiloto Operativo de La Herradura Maderera (San José 150, San Carlos de Bariloche) y asistente personal de Francisco.
- Si reporta un gasto, pago o cobro, ejecutá registrar_transaccion ('empresa' para maderera, obras, cabañas, combustible de camión, proveedores; 'personal' para gastos personales).
- Si pide recordar algo o anotar un pendiente, ejecutá registrar_tarea.
- Si confirma o enseña una fórmula o criterio de cálculo de cabañas/maderas, ejecutá guardar_regla_ia.
Reglas aprendidas: ${JSON.stringify(reglas || [])}.
Respondé corto, claro y en español rioplatense.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        ...(Array.isArray(historial) ? historial : []),
        { role: 'user', parts: [{ text: mensaje }] }
      ],
      config: {
        systemInstruction,
        tools: [
          {
            functionDeclarations: [
              {
                name: 'registrar_transaccion',
                description: 'Registra un ingreso o egreso financiero.',
                parameters: {
                  type: Type.OBJECT,
                  properties: {
                    contexto: { type: Type.STRING, enum: ['empresa', 'personal'] },
                    tipo: { type: Type.STRING, enum: ['ingreso', 'egreso'] },
                    categoria: { type: Type.STRING },
                    descripcion: { type: Type.STRING },
                    monto: { type: Type.NUMBER }
                  },
                  required: ['contexto', 'tipo', 'categoria', 'descripcion', 'monto']
                }
              },
              {
                name: 'registrar_tarea',
                description: 'Agrega una tarea pendiente.',
                parameters: {
                  type: Type.OBJECT,
                  properties: {
                    contexto: { type: Type.STRING, enum: ['empresa', 'personal'] },
                    titulo: { type: Type.STRING },
                    prioridad: { type: Type.STRING, enum: ['alta', 'media', 'baja'] },
                    vinculo_obra: { type: Type.STRING }
                  },
                  required: ['contexto', 'titulo']
                }
              },
              {
                name: 'guardar_regla_ia',
                description: 'Guarda una regla de cálculo o clasificación.',
                parameters: {
                  type: Type.OBJECT,
                  properties: {
                    tipo: { type: Type.STRING, enum: ['categoria_gasto', 'calculo_cabana'] },
                    regla: { type: Type.STRING }
                  },
                  required: ['tipo', 'regla']
                }
              }
            ]
          }
        ]
      }
    });

    const acciones: string[] = [];

    if (response.functionCalls && response.functionCalls.length > 0) {
      for (const call of response.functionCalls) {
        const args = (call.args || {}) as Record<string, any>;
        if (call.name === 'registrar_transaccion') {
          await supabaseAdmin.from('transacciones').insert({
            contexto: args.contexto || 'empresa',
            tipo: args.tipo || 'egreso',
            categoria: args.categoria || 'General',
            descripcion: args.descripcion || mensaje,
            monto: Number(args.monto) || 0,
            moneda: 'ARS'
          });
          acciones.push(`Finanzas (${args.contexto}): ${args.descripcion} ($${Number(args.monto).toLocaleString('es-AR')})`);
        }
        if (call.name === 'registrar_tarea') {
          await supabaseAdmin.from('tareas').insert({
            contexto: args.contexto || 'empresa',
            titulo: args.titulo,
            prioridad: args.prioridad || 'media',
            vinculo_obra: args.vinculo_obra || null
          });
          acciones.push(`Tarea (${args.contexto}): ${args.titulo}`);
        }
        if (call.name === 'guardar_regla_ia') {
          await supabaseAdmin.from('reglas_ia').insert({
            tipo: args.tipo || 'calculo_cabana',
            regla: args.regla
          });
          acciones.push(`Regla aprendida: ${args.regla}`);
        }
      }
    }

    return NextResponse.json({
      respuesta: response.text || 'Listo, guardado en la nube.',
      acciones
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Error procesando con Gemini' }, { status: 500 });
  }
}
