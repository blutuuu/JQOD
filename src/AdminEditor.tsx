import React, { useEffect, useState } from 'react';
import { Plus, Save, ShoppingBag, Trash2, Upload, X } from 'lucide-react';
import type { BandContent, EventItem, MerchItem } from './types';

interface AdminAuthGateProps {
  onAuthenticated: (token: string) => void;
  onCancel: () => void;
}

export function AdminAuthGate({ onAuthenticated, onCancel }: AdminAuthGateProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (active) setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setConfigured(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!passcode.trim() || submitting) return;

    setSubmitting(true);
    setError('');
    const endpoint = configured === false ? '/api/admin/setup' : '/api/admin/login';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = (await response.json()) as { token?: string; error?: string };
      if (!response.ok || !data.token) {
        setError(data.error || 'No se pudo verificar la contraseña.');
        setSubmitting(false);
        return;
      }
      onAuthenticated(data.token);
    } catch {
      setError('Error de conexión con el servidor.');
      setSubmitting(false);
    }
  };

  return (
    <div className="mb-6 bg-[#0A0809] border border-[#DD2B2B]/50 p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-editorial italic text-xs tracking-wider uppercase text-[#DD2B2B]">
          {configured === false ? 'Configurar contraseña' : 'Acceso administrador'}
        </p>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Cerrar acceso administrador"
          className="w-8 h-8 flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {configured === false && (
        <p className="font-editorial italic text-xs text-zinc-400 mb-3">
          Establece la contraseña del panel para proteger la edición en el servidor.
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
        <input
          type="password"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="Contraseña"
          autoFocus
          autoComplete="current-password"
          className="w-full min-h-[44px] px-3.5 py-2 bg-[#050505] border border-[#DD2B2B]/30 focus:border-[#DD2B2B] text-sm text-[#F4EFEA] placeholder:text-zinc-600 outline-none font-editorial"
        />

        {error && (
          <p className="font-editorial italic text-xs text-[#FF4D4D]">{error}</p>
        )}

        <button
          type="submit"
          disabled={submitting || configured === null || !passcode.trim()}
          className="w-full min-h-[44px] px-4 py-2 bg-[#DD2B2B] hover:bg-[#EF3A3A] disabled:opacity-50 text-white font-editorial font-semibold text-sm tracking-wide transition-colors cursor-pointer"
        >
          {submitting
            ? 'Verificando...'
            : configured === false
            ? 'Guardar y entrar'
            : 'Entrar'}
        </button>
      </form>
    </div>
  );
}

interface InlineAdminSectionProps {
  token: string;
  initialContent: BandContent;
  onSaved: (content: BandContent) => void;
  onExit: () => void;
}

export function InlineAdminToolbar({
  saving,
  statusMsg,
  errorMsg,
  onSave,
  onExit,
}: {
  saving: boolean;
  statusMsg: string;
  errorMsg: string;
  onSave: () => void;
  onExit: () => void;
}) {
  return (
    <div className="w-full bg-[#0A0809] border border-[#DD2B2B]/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-editorial italic text-xs tracking-wider uppercase text-[#DD2B2B]">
          Modo edición
        </p>
        {statusMsg && (
          <p className="font-editorial italic text-xs text-zinc-300 mt-0.5">{statusMsg}</p>
        )}
        {errorMsg && (
          <p className="font-editorial italic text-xs text-[#FF4D4D] mt-0.5">{errorMsg}</p>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 bg-[#DD2B2B] hover:bg-[#EF3A3A] disabled:opacity-50 text-white font-editorial font-semibold text-xs tracking-wide transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Guardando...' : 'Guardar'}</span>
        </button>
        <button
          type="button"
          onClick={onExit}
          className="min-h-[40px] px-3 py-2 border border-[#DD2B2B]/35 hover:border-[#DD2B2B] text-zinc-300 hover:text-white font-editorial text-xs transition-colors cursor-pointer"
        >
          Salir
        </button>
      </div>
    </div>
  );
}

export function InlineEnVivoEditor({
  events,
  onChange,
}: {
  events: EventItem[];
  onChange: (events: EventItem[]) => void;
}) {
  const addEvent = () => {
    onChange([
      ...events,
      {
        id: `evento-${Date.now()}`,
        label: '',
        url: 'https://',
      },
    ]);
  };

  const updateEvent = (id: string, patch: Partial<EventItem>) => {
    onChange(events.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)));
  };

  const removeEvent = (id: string) => {
    onChange(events.filter((ev) => ev.id !== id));
  };

  return (
    <div className="flex flex-col gap-3">
      {events.length === 0 && (
        <p className="font-editorial italic text-xs text-zinc-500 text-center py-2">
          Sin eventos — esta sección estará oculta para los visitantes.
        </p>
      )}

      {events.map((ev) => (
        <div
          key={ev.id}
          className="bg-[#0A0809] border border-[#DD2B2B]/30 p-3.5 flex flex-col gap-2.5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={ev.label}
              onChange={(e) => updateEvent(ev.id, { label: e.target.value })}
              placeholder="Nombre del evento"
              aria-label="Nombre del evento"
              className="flex-1 min-w-0 min-h-[40px] px-3 py-2 bg-[#050505] border border-[#DD2B2B]/25 focus:border-[#DD2B2B] text-sm text-[#F4EFEA] placeholder:text-zinc-600 outline-none font-editorial"
            />
            <button
              type="button"
              onClick={() => removeEvent(ev.id)}
              aria-label="Eliminar evento"
              className="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-[#FF4D4D] border border-[#DD2B2B]/25 hover:border-[#DD2B2B] transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
          <input
            type="url"
            value={ev.url}
            onChange={(e) => updateEvent(ev.id, { url: e.target.value })}
            placeholder="https://enlace-del-evento.com"
            aria-label="Link del evento"
            className="w-full min-h-[40px] px-3 py-2 bg-[#050505] border border-[#DD2B2B]/25 focus:border-[#DD2B2B] text-xs text-zinc-300 placeholder:text-zinc-600 outline-none font-editorial"
          />
        </div>
      ))}

      <button
        type="button"
        onClick={addEvent}
        className="flex items-center justify-center gap-2 w-full min-h-[52px] px-5 py-3 bg-[#0A0809] border border-dashed border-[#DD2B2B]/45 hover:border-[#DD2B2B] hover:bg-[#DD2B2B]/[0.07] text-[#DD2B2B] font-editorial font-semibold text-sm tracking-wide transition-colors cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Agregar evento</span>
      </button>
    </div>
  );
}

export function InlineMerchEditor({
  token,
  merch,
  onChange,
  onUploadError,
}: {
  token: string;
  merch: MerchItem[];
  onChange: (merch: MerchItem[]) => void;
  onUploadError: (msg: string) => void;
}) {
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const addProduct = () => {
    onChange([
      ...merch,
      {
        id: `producto-${Date.now()}`,
        title: '',
        imageUrl: '/src/assets/images/merch_tshirt_band_1796892484415.jpg',
      },
    ]);
  };

  const updateProduct = (id: string, patch: Partial<MerchItem>) => {
    onChange(merch.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeProduct = (id: string) => {
    onChange(merch.filter((item) => item.id !== id));
  };

  const handleImageFileChange = async (
    id: string,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onUploadError('Selecciona una imagen JPG, PNG o WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onUploadError('La imagen debe pesar menos de 5 MB.');
      return;
    }

    onUploadError('');
    setUploadingId(id);

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('No se pudo leer el archivo'));
        };
        reader.onerror = () => reject(new Error('Error leyendo archivo'));
        reader.readAsDataURL(file);
      });

      const response = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dataUrl }),
      });

      const data = (await response.json()) as { imageUrl?: string; error?: string };
      if (!response.ok || !data.imageUrl) {
        onUploadError(data.error || 'No se pudo subir la imagen.');
        setUploadingId(null);
        return;
      }

      updateProduct(id, { imageUrl: data.imageUrl });
    } catch {
      onUploadError('Error al subir la imagen.');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {merch.map((item) => (
        <div
          key={item.id}
          className="bg-[#0A0809] border border-[#DD2B2B]/30 p-3.5 flex flex-col gap-3"
        >
          <div className="relative w-full aspect-square overflow-hidden bg-[#050505] border border-[#DD2B2B]/25">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.title || 'Producto'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#DD2B2B]/60">
                <ShoppingBag className="w-10 h-10" />
              </div>
            )}

            <label className="absolute bottom-3 right-3 inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 bg-[#050505]/90 border border-[#DD2B2B] text-[#F4EFEA] hover:bg-[#DD2B2B] hover:text-white font-editorial text-xs transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingId === item.id ? 'Subiendo...' : 'Cambiar imagen'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleImageFileChange(item.id, e)}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={item.title}
              onChange={(e) => updateProduct(item.id, { title: e.target.value })}
              placeholder="Nombre del producto"
              aria-label="Nombre del producto"
              className="flex-1 min-w-0 min-h-[44px] px-3 py-2 bg-[#050505] border border-[#DD2B2B]/25 focus:border-[#DD2B2B] text-sm text-[#F4EFEA] placeholder:text-zinc-600 outline-none font-editorial"
            />
            <button
              type="button"
              onClick={() => removeProduct(item.id)}
              aria-label="Eliminar producto"
              className="w-11 h-11 flex items-center justify-center text-zinc-400 hover:text-[#FF4D4D] border border-[#DD2B2B]/25 hover:border-[#DD2B2B] transition-colors shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={addProduct}
        className="flex items-center justify-center gap-2 w-full min-h-[52px] px-5 py-3 bg-[#0A0809] border border-dashed border-[#DD2B2B]/45 hover:border-[#DD2B2B] hover:bg-[#DD2B2B]/[0.07] text-[#DD2B2B] font-editorial font-semibold text-sm tracking-wide transition-colors cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Agregar producto</span>
      </button>
    </div>
  );
}

export async function saveAdminContent(
  token: string,
  content: BandContent
): Promise<{ ok: boolean; content?: BandContent; error?: string }> {
  try {
    const response = await fetch('/api/admin/content', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(content),
    });
    const data = (await response.json()) as Partial<BandContent> & { error?: string };
    if (!response.ok || !data.events || !data.merch) {
      return { ok: false, error: data.error || 'No se pudieron guardar los cambios.' };
    }
    return { ok: true, content: { events: data.events, merch: data.merch } };
  } catch {
    return { ok: false, error: 'Error de conexión al guardar.' };
  }
}

export type { InlineAdminSectionProps };
