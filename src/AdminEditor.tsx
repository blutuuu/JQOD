import React, { useEffect, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Crop,
  Plus,
  RotateCcw,
  Save,
  ShoppingBag,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type { BandContent, EventItem, MerchItem, VideoItem } from './types';
import { getYouTubeEmbedUrl, normalizeYouTubeUrl } from './youtube';

const EXPECTED_PASS_HASH = '60a6c7cce6efbab877eb7ef50940fa362d3e808ae5864f804c5fdc3a0d577d93';

async function hashPasscode(passcode: string): Promise<string> {
  const input = new TextEncoder().encode(`jqod-admin-v1:${passcode.trim()}`);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function checkExistingAdminRecord(uid: string): Promise<{ exists: boolean; passHash?: string }> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return { exists: false };
    const data = snap.data() as { passHash?: string };
    return { exists: true, passHash: data.passHash };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

interface AdminAuthGateProps {
  onAuthenticated: (user: User) => void;
  onCancel: () => void;
}

export function AdminAuthGate({ onAuthenticated, onCancel }: AdminAuthGateProps) {
  const [checkingSession, setCheckingSession] = useState<boolean>(Boolean(auth.currentUser));
  const [step, setStep] = useState<'password' | 'google'>('password');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onAuthenticatedRef = useRef(onAuthenticated);
  onAuthenticatedRef.current = onAuthenticated;

  useEffect(() => {
    let active = true;
    const current = auth.currentUser;
    if (!current || !current.emailVerified) {
      setCheckingSession(false);
      return;
    }

    checkExistingAdminRecord(current.uid)
      .then((res) => {
        if (!active) return;
        if (res.exists) {
          onAuthenticatedRef.current(current);
        } else {
          setCheckingSession(false);
        }
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handlePasswordContinue = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || !passcode.trim()) return;
    setSubmitting(true);
    setError('');

    try {
      const passHash = await hashPasscode(passcode);
      if (passHash !== EXPECTED_PASS_HASH) {
        setError('Contraseña incorrecta.');
        return;
      }
      setStep('google');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (submitting || !passcode.trim()) return;
    setSubmitting(true);
    setError('');

    try {
      const passHash = await hashPasscode(passcode);
      if (passHash !== EXPECTED_PASS_HASH) {
        setStep('password');
        setPasscode('');
        setError('Contraseña incorrecta.');
        return;
      }

      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;

      if (!user.emailVerified) {
        await signOut(auth);
        setError('Tu cuenta de Google debe tener el correo verificado.');
        return;
      }

      const existing = await checkExistingAdminRecord(user.uid);
      if (existing.exists) {
        onAuthenticated(user);
        return;
      }

      try {
        await setDoc(doc(db, 'admins', user.uid), {
          role: 'admin',
          passHash,
          createdAt: serverTimestamp(),
        });
        onAuthenticated(user);
        return;
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        await signOut(auth);
        if (code === 'permission-denied') {
          setStep('password');
          setPasscode('');
          setError('Contraseña incorrecta.');
          return;
        }
        handleFirestoreError(err, OperationType.CREATE, `admins/${user.uid}`);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setError('No se pudo completar el acceso con Google.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingSession) {
    return (
      <div className="mb-6 bg-[#0A0809] border border-[#DD2B2B]/50 p-4 text-center">
        <p className="font-editorial italic text-xs text-zinc-400">Verificando sesión...</p>
      </div>
    );
  }

  return (
    <div className="mb-6 bg-[#0A0809] border border-[#DD2B2B]/50 p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="font-editorial italic text-xs tracking-wider uppercase text-[#DD2B2B]">
          Acceso administrador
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

      {step === 'password' ? (
        <form onSubmit={handlePasswordContinue} className="flex flex-col gap-2.5">
          <input
            type="password"
            value={passcode}
            onChange={(e) => {
              setPasscode(e.target.value);
              if (error) setError('');
            }}
            placeholder="Contraseña"
            autoFocus
            autoComplete="current-password"
            className="w-full min-h-[44px] px-3.5 py-2 bg-[#050505] border border-[#DD2B2B]/30 focus:border-[#DD2B2B] text-sm text-[#F4EFEA] placeholder:text-zinc-600 outline-none font-editorial"
          />

          {error && <p className="font-editorial italic text-xs text-[#FF4D4D]">{error}</p>}

          <button
            type="submit"
            disabled={submitting || !passcode.trim()}
            className="w-full min-h-[44px] px-4 py-2 bg-[#DD2B2B] hover:bg-[#EF3A3A] disabled:opacity-50 text-white font-editorial font-semibold text-sm tracking-wide transition-colors cursor-pointer"
          >
            Continuar
          </button>
        </form>
      ) : (
        <div className="flex flex-col gap-2.5">
          <p className="font-editorial italic text-xs text-zinc-400">
            Ahora inicia sesión con tu cuenta de Google para autorizar este acceso.
          </p>

          {error && <p className="font-editorial italic text-xs text-[#FF4D4D]">{error}</p>}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={submitting}
            className="w-full min-h-[44px] px-4 py-2 bg-[#DD2B2B] hover:bg-[#EF3A3A] disabled:opacity-50 text-white font-editorial font-semibold text-sm tracking-wide transition-colors cursor-pointer"
          >
            {submitting ? 'Verificando...' : 'Entrar con Google'}
          </button>

          <button
            type="button"
            onClick={() => {
              setStep('password');
              setError('');
            }}
            disabled={submitting}
            className="text-left font-editorial italic text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer"
          >
            Cambiar contraseña
          </button>
        </div>
      )}
    </div>
  );
}

export function InlineAdminToolbar({
  saving,
  statusMsg,
  errorMsg,
  onSave,
  onExit,
  onSignOut,
}: {
  saving: boolean;
  statusMsg: string;
  errorMsg: string;
  onSave: () => void;
  onExit: () => void;
  onSignOut: () => void;
}) {
  return (
    <div className="w-full bg-[#0A0809] border border-[#DD2B2B]/50 p-3.5 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-editorial italic text-xs tracking-wider uppercase text-[#DD2B2B]">
            Modo edición
          </p>
          {statusMsg && (
            <p className="font-editorial italic text-xs text-zinc-300 mt-0.5">{statusMsg}</p>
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

      <div className="flex items-center justify-between gap-2">
        {errorMsg ? (
          <p className="text-xs font-editorial italic text-[#FF4D4D]">{errorMsg}</p>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onSignOut}
          className="font-editorial italic text-[11px] text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer shrink-0"
        >
          Cerrar sesión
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
    if (events.length >= 50) return;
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
              maxLength={120}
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
            maxLength={500}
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

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function getItemFraming(item: MerchItem) {
  return {
    cropX: clampNumber(item.cropX ?? 50, 0, 100),
    cropY: clampNumber(item.cropY ?? 50, 0, 100),
    cropZoom: clampNumber(item.cropZoom ?? 1, 1, 3),
  };
}

export function InlineMerchEditor({
  merch,
  onChange,
}: {
  merch: MerchItem[];
  onChange: (merch: MerchItem[]) => void;
}) {
  const [framingId, setFramingId] = useState<string | null>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    originCropX: number;
    originCropY: number;
    width: number;
    height: number;
    zoom: number;
  } | null>(null);

  const addProduct = () => {
    if (merch.length >= 50) return;
    onChange([
      ...merch,
      {
        id: `producto-${Date.now()}`,
        title: '',
        imageUrl: '',
        cropX: 50,
        cropY: 50,
        cropZoom: 1,
      },
    ]);
  };

  const updateProduct = (id: string, patch: Partial<MerchItem>) => {
    onChange(merch.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeProduct = (id: string) => {
    if (framingId === id) setFramingId(null);
    onChange(merch.filter((item) => item.id !== id));
  };

  const handlePreviewPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
    item: MerchItem
  ) => {
    if (framingId !== item.id || !item.imageUrl) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = event.currentTarget.getBoundingClientRect();
    const { cropX, cropY, cropZoom } = getItemFraming(item);
    dragRef.current = {
      id: item.id,
      startX: event.clientX,
      startY: event.clientY,
      originCropX: cropX,
      originCropY: cropY,
      width: Math.max(1, rect.width),
      height: Math.max(1, rect.height),
      zoom: cropZoom,
    };
  };

  const handlePreviewPointerMove = (
    event: React.PointerEvent<HTMLDivElement>,
    itemId: string
  ) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== itemId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const sensitivity = 100 / Math.max(1, drag.zoom);
    const nextX = Math.round(
      clampNumber(drag.originCropX - (dx / drag.width) * sensitivity, 0, 100) * 10
    ) / 10;
    const nextY = Math.round(
      clampNumber(drag.originCropY - (dy / drag.height) * sensitivity, 0, 100) * 10
    ) / 10;
    updateProduct(itemId, { cropX: nextX, cropY: nextY });
  };

  const handlePreviewPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
  };

  return (
    <div className="flex flex-col gap-5">
      {merch.map((item) => {
        const isFraming = framingId === item.id;
        const { cropX, cropY, cropZoom } = getItemFraming(item);

        return (
          <div
            key={item.id}
            className="bg-[#0A0809] border border-[#DD2B2B]/30 p-3.5 flex flex-col gap-3"
          >
            <div
              onPointerDown={(e) => handlePreviewPointerDown(e, item)}
              onPointerMove={(e) => handlePreviewPointerMove(e, item.id)}
              onPointerUp={handlePreviewPointerUp}
              onPointerCancel={handlePreviewPointerUp}
              className={`relative w-full aspect-square overflow-hidden bg-[#050505] border ${
                isFraming
                  ? 'border-[#DD2B2B] touch-none select-none cursor-grab active:cursor-grabbing'
                  : 'border-[#DD2B2B]/25'
              }`}
            >
              {item.imageUrl ? (
                <>
                  <img
                    src={item.imageUrl}
                    alt={item.title || 'Producto'}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    style={{
                      objectPosition: `${cropX}% ${cropY}%`,
                      transform: cropZoom > 1 ? `scale(${cropZoom})` : undefined,
                      transformOrigin: `${cropX}% ${cropY}%`,
                    }}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  {isFraming && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3"
                    >
                      <span className="border-r border-b border-[#DD2B2B]/30" />
                      <span className="border-r border-b border-[#DD2B2B]/30" />
                      <span className="border-b border-[#DD2B2B]/30" />
                      <span className="border-r border-b border-[#DD2B2B]/30" />
                      <span className="border-r border-b border-[#DD2B2B]/30" />
                      <span className="border-b border-[#DD2B2B]/30" />
                      <span className="border-r border-[#DD2B2B]/30" />
                      <span className="border-r border-[#DD2B2B]/30" />
                      <span />
                    </div>
                  )}
                </>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#DD2B2B]/60 p-4 text-center">
                  <ShoppingBag className="w-9 h-9" />
                  <span className="font-editorial text-xs text-zinc-500">
                    Sin imagen (agrega la URL abajo)
                  </span>
                </div>
              )}
            </div>

            {item.imageUrl && (
              isFraming ? (
                <div className="bg-[#050505] border border-[#DD2B2B]/35 p-3 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial italic text-xs text-zinc-400">
                      Arrastra la foto o ajusta:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateProduct(item.id, { cropX: 50, cropY: 50, cropZoom: 1 })
                        }
                        aria-label="Restablecer encuadre"
                        className="inline-flex items-center gap-1 min-h-[32px] px-2.5 border border-[#DD2B2B]/30 hover:border-[#DD2B2B] text-zinc-300 hover:text-white font-editorial text-xs transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Centrar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setFramingId(null)}
                        className="min-h-[32px] px-2.5 bg-[#DD2B2B] hover:bg-[#EF3A3A] text-white font-editorial font-semibold text-xs transition-colors cursor-pointer"
                      >
                        Listo
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs font-editorial text-zinc-300">
                    <span className="w-14 shrink-0 text-zinc-400">Zoom</span>
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={cropZoom}
                      onChange={(e) =>
                        updateProduct(item.id, { cropZoom: Number(e.target.value) })
                      }
                      className="flex-1 accent-[#DD2B2B] cursor-pointer"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex items-center gap-2 text-xs font-editorial text-zinc-300">
                      <span className="text-zinc-400 shrink-0">X</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(cropX)}
                        onChange={(e) =>
                          updateProduct(item.id, { cropX: Number(e.target.value) })
                        }
                        className="w-full accent-[#DD2B2B] cursor-pointer"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-xs font-editorial text-zinc-300">
                      <span className="text-zinc-400 shrink-0">Y</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(cropY)}
                        onChange={(e) =>
                          updateProduct(item.id, { cropY: Number(e.target.value) })
                        }
                        className="w-full accent-[#DD2B2B] cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setFramingId(item.id)}
                  className="inline-flex items-center justify-center gap-2 w-full min-h-[38px] px-3 py-1.5 bg-[#050505] border border-[#DD2B2B]/25 hover:border-[#DD2B2B] text-zinc-300 hover:text-white font-editorial text-xs tracking-wide transition-colors cursor-pointer"
                >
                  <Crop className="w-3.5 h-3.5 text-[#DD2B2B]" />
                  <span>Ajustar encuadre</span>
                </button>
              )
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={item.title}
                maxLength={120}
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

            <input
              type="url"
              value={item.imageUrl}
              maxLength={1000}
              onChange={(e) => updateProduct(item.id, { imageUrl: e.target.value })}
              placeholder="https://enlace-de-la-imagen.jpg"
              aria-label="URL de imagen del producto"
              className="w-full min-h-[40px] px-3 py-2 bg-[#050505] border border-[#DD2B2B]/25 focus:border-[#DD2B2B] text-xs text-zinc-300 placeholder:text-zinc-600 outline-none font-editorial"
            />
          </div>
        );
      })}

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

export function InlineVideosEditor({
  videos,
  onChange,
}: {
  videos: VideoItem[];
  onChange: (videos: VideoItem[]) => void;
}) {
  const addVideo = () => {
    if (videos.length >= 20) return;
    onChange([
      ...videos,
      {
        id: `video-${Date.now()}`,
        url: '',
      },
    ]);
  };

  const updateVideo = (id: string, url: string) => {
    onChange(videos.map((v) => (v.id === id ? { ...v, url } : v)));
  };

  const removeVideo = (id: string) => {
    onChange(videos.filter((v) => v.id !== id));
  };

  const moveVideo = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= videos.length) return;
    const next = [...videos];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      {videos.length === 0 && (
        <p className="font-editorial italic text-xs text-zinc-500 text-center py-2">
          Sin videos — esta sección estará oculta para los visitantes.
        </p>
      )}

      {videos.map((video, index) => {
        const embedUrl = getYouTubeEmbedUrl(video.url);
        const hasInput = video.url.trim().length > 0;
        const isFirst = index === 0;
        const isLast = index === videos.length - 1;

        return (
          <div
            key={video.id}
            className="bg-[#0A0809] border border-[#DD2B2B]/30 p-3.5 flex flex-col gap-3"
          >
            {videos.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-editorial italic text-xs text-zinc-400">
                  Video {index + 1}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveVideo(index, -1)}
                    disabled={isFirst}
                    aria-label={`Subir video ${index + 1}`}
                    title="Subir"
                    className="w-8 h-8 flex items-center justify-center text-zinc-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none border border-[#DD2B2B]/25 hover:border-[#DD2B2B] transition-colors cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveVideo(index, 1)}
                    disabled={isLast}
                    aria-label={`Bajar video ${index + 1}`}
                    title="Bajar"
                    className="w-8 h-8 flex items-center justify-center text-zinc-300 hover:text-white disabled:opacity-30 disabled:pointer-events-none border border-[#DD2B2B]/25 hover:border-[#DD2B2B] transition-colors cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {embedUrl ? (
              <div className="w-full aspect-video bg-[#050505] border border-[#DD2B2B]/25 overflow-hidden">
                <iframe
                  src={embedUrl}
                  title="Vista previa del video de YouTube"
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="w-full aspect-video bg-[#050505] border border-[#DD2B2B]/20 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
                <Video className="w-8 h-8 text-[#DD2B2B]/60" />
                <span className="font-editorial italic text-xs text-zinc-500">
                  {hasInput
                    ? 'Enlace no reconocido como video de YouTube válido'
                    : 'Pega abajo un enlace de YouTube'}
                </span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="url"
                value={video.url}
                maxLength={500}
                onChange={(e) => updateVideo(video.id, e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                aria-label="Enlace de YouTube"
                className="flex-1 min-w-0 min-h-[42px] px-3 py-2 bg-[#050505] border border-[#DD2B2B]/25 focus:border-[#DD2B2B] text-xs text-zinc-300 placeholder:text-zinc-600 outline-none font-editorial"
              />
              <button
                type="button"
                onClick={() => removeVideo(video.id)}
                aria-label="Eliminar video"
                className="w-10 h-10 flex items-center justify-center text-zinc-400 hover:text-[#FF4D4D] border border-[#DD2B2B]/25 hover:border-[#DD2B2B] transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={addVideo}
        className="flex items-center justify-center gap-2 w-full min-h-[52px] px-5 py-3 bg-[#0A0809] border border-dashed border-[#DD2B2B]/45 hover:border-[#DD2B2B] hover:bg-[#DD2B2B]/[0.07] text-[#DD2B2B] font-editorial font-semibold text-sm tracking-wide transition-colors cursor-pointer"
      >
        <Plus className="w-4 h-4" />
        <span>Agregar video</span>
      </button>
    </div>
  );
}

export async function signOutAdmin(): Promise<void> {
  await signOut(auth);
}

export async function saveAdminContent(
  content: BandContent
): Promise<{ ok: boolean; content?: BandContent; error?: string }> {
  const sanitizedEvents: EventItem[] = [];
  for (const item of content.events.slice(0, 50)) {
    const id = (item.id || '').trim().slice(0, 64);
    const label = (item.label || '').trim().slice(0, 120);
    const url = (item.url || '').trim();
    if (!id || !label || url.length < 8 || url.length > 500 || !/^https?:\/\/.+/i.test(url)) {
      return {
        ok: false,
        error: 'Cada evento debe tener un nombre y una URL válida (http:// o https://).',
      };
    }
    sanitizedEvents.push({ id, label, url });
  }

  const sanitizedMerch: MerchItem[] = [];
  for (const item of content.merch.slice(0, 50)) {
    const id = (item.id || '').trim().slice(0, 64);
    const title = (item.title || '').trim().slice(0, 120);
    const imageUrl = (item.imageUrl || '').trim();
    if (
      !id ||
      !title ||
      !imageUrl ||
      imageUrl.length > 1000 ||
      /^data:/i.test(imageUrl) ||
      !/^(https?:\/\/|\/).+/i.test(imageUrl)
    ) {
      return {
        ok: false,
        error: 'Cada producto debe tener un nombre y una URL de imagen válida.',
      };
    }
    const { cropX, cropY, cropZoom } = getItemFraming(item);
    sanitizedMerch.push({
      id,
      title,
      imageUrl,
      cropX: Math.round(cropX * 10) / 10,
      cropY: Math.round(cropY * 10) / 10,
      cropZoom: Math.round(cropZoom * 100) / 100,
    });
  }

  const sanitizedVideos: VideoItem[] = [];
  for (const item of (content.videos ?? []).slice(0, 20)) {
    const id = (item.id || '').trim().slice(0, 64);
    const normalizedUrl = normalizeYouTubeUrl(item.url || '');
    if (!id || !normalizedUrl) {
      return {
        ok: false,
        error: 'Cada video debe tener un enlace válido de YouTube.',
      };
    }
    sanitizedVideos.push({ id, url: normalizedUrl });
  }

  const email = (content.email || '').trim().slice(0, 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      ok: false,
      error: 'El correo electrónico de contacto no es válido.',
    };
  }

  const contact = (content.contact || '').trim().slice(0, 2000);

  const path = 'site/public';
  try {
    await setDoc(doc(db, 'site', 'public'), {
      events: sanitizedEvents,
      merch: sanitizedMerch,
      videos: sanitizedVideos,
      email,
      contact,
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      content: {
        events: sanitizedEvents,
        merch: sanitizedMerch,
        videos: sanitizedVideos,
        email,
        contact,
      },
    };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied') {
      return {
        ok: false,
        error: 'Esta cuenta no tiene permiso de edición.',
      };
    }
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      return { ok: false, error: 'No se pudieron guardar los cambios en Firestore.' };
    }
  }
}

export function InlineContactEditor({
  email,
  contact,
  onEmailChange,
  onChange,
}: {
  email: string;
  contact: string;
  onEmailChange: (val: string) => void;
  onChange: (val: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="admin-contact-email"
          className="font-editorial italic text-xs text-zinc-400"
        >
          Correo del botón principal (a la izquierda de Instagram)
        </label>
        <input
          id="admin-contact-email"
          type="email"
          value={email}
          maxLength={254}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="correo@ejemplo.com"
          className="w-full min-h-[42px] px-3 py-2 bg-[#0A0809] border border-[#DD2B2B]/30 focus:border-[#DD2B2B] text-sm text-[#F4EFEA] placeholder:text-zinc-600 outline-none font-editorial"
        />
      </div>

      <div className="flex flex-col gap-2">
        <textarea
          value={contact}
          maxLength={2000}
          rows={4}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Información de contacto, booking o management..."
          aria-label="Texto de contacto"
          className="w-full p-3 bg-[#0A0809] border border-[#DD2B2B]/30 focus:border-[#DD2B2B] text-sm text-[#F4EFEA] placeholder:text-zinc-600 outline-none font-editorial resize-y"
        />
        <p className="font-editorial italic text-[11px] text-zinc-500 text-right">
          {contact.length}/2000 caracteres
        </p>
      </div>
    </div>
  );
}
