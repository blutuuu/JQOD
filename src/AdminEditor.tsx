import React, { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { Plus, Save, ShoppingBag, Trash2, Upload, X } from 'lucide-react';
import tshirtImg from './assets/images/merch_tshirt_band_1796892484415.jpg';
import { auth, db, firebaseApp, handleFirestoreError, OperationType } from './firebase';
import type { BandContent, EventItem, MerchItem } from './types';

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
          onAuthenticated(current);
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
  }, [onAuthenticated]);

  const handlePasswordContinue = (event: React.FormEvent) => {
    event.preventDefault();
    if (!passcode.trim()) return;
    setError('');
    setStep('google');
  };

  const handleGoogleSignIn = async () => {
    if (submitting || !passcode.trim()) return;
    setSubmitting(true);
    setError('');

    try {
      const passHash = await hashPasscode(passcode);
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const user = cred.user;

      const existing = await checkExistingAdminRecord(user.uid);
      if (existing.exists) {
        if (existing.passHash && existing.passHash !== passHash) {
          await signOut(auth);
          setStep('password');
          setPasscode('');
          setError('Contraseña incorrecta.');
          setSubmitting(false);
          return;
        }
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
        if (code !== 'permission-denied') {
          handleFirestoreError(err, OperationType.CREATE, `admins/${user.uid}`);
        }
      }

      // First-time initialization by owner if /private/adminSecret does not exist yet
      try {
        await setDoc(doc(db, 'private', 'adminSecret'), {
          passHash,
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'admins', user.uid), {
          role: 'admin',
          passHash,
          createdAt: serverTimestamp(),
        });
        onAuthenticated(user);
        return;
      } catch {
        await signOut(auth);
        setStep('password');
        setPasscode('');
        setError('Contraseña incorrecta.');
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
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Contraseña"
            autoFocus
            autoComplete="current-password"
            className="w-full min-h-[44px] px-3.5 py-2 bg-[#050505] border border-[#DD2B2B]/30 focus:border-[#DD2B2B] text-sm text-[#F4EFEA] placeholder:text-zinc-600 outline-none font-editorial"
          />

          {error && <p className="font-editorial italic text-xs text-[#FF4D4D]">{error}</p>}

          <button
            type="submit"
            disabled={!passcode.trim()}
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

const MIME_TO_EXT: Record<string, 'jpg' | 'png' | 'webp'> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export function InlineMerchEditor({
  merch,
  onChange,
  onUploadError,
}: {
  merch: MerchItem[];
  onChange: (merch: MerchItem[]) => void;
  onUploadError: (msg: string) => void;
}) {
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const addProduct = () => {
    if (merch.length >= 50) return;
    onChange([
      ...merch,
      {
        id: `producto-${Date.now()}`,
        title: '',
        imageUrl: tshirtImg,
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

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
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
      const storage = getStorage(firebaseApp);
      const uniqueName =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const storageRef = ref(storage, `merch/${uniqueName}.${ext}`);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const downloadUrl = await getDownloadURL(storageRef);
      updateProduct(id, { imageUrl: downloadUrl });
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'storage/unauthorized') {
        onUploadError(
          'Firebase Storage rechazó la subida: activa Storage en Firebase Console y aplica storage.rules (o pega una URL abajo).'
        );
      } else {
        onUploadError(
          'No se pudo subir a Firebase Storage. Verifica que Storage esté habilitado en Firebase Console o pega una URL.'
        );
      }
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
            placeholder="URL de imagen (se llena sola al subir)"
            aria-label="URL de imagen del producto"
            className="w-full min-h-[38px] px-3 py-1.5 bg-[#050505] border border-[#DD2B2B]/20 focus:border-[#DD2B2B] text-xs text-zinc-400 placeholder:text-zinc-600 outline-none font-editorial"
          />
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
    if (!id || !title || !imageUrl || imageUrl.length > 1000 || imageUrl.startsWith('data:')) {
      return {
        ok: false,
        error: 'Cada producto debe tener un nombre y una imagen válida.',
      };
    }
    sanitizedMerch.push({ id, title, imageUrl });
  }

  const path = 'site/public';
  try {
    await setDoc(doc(db, 'site', 'public'), {
      events: sanitizedEvents,
      merch: sanitizedMerch,
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      content: { events: sanitizedEvents, merch: sanitizedMerch },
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
