// Notificações no celular (Web Push). No iPhone só funciona com o portal instalado na tela de início.
import { VAPID_PUBLICA } from "./config.js";

const b64 = (s) => {
  const p = "=".repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

export const suportaNotificacao = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!VAPID_PUBLICA;

export async function estadoNotificacao() {
  if (!suportaNotificacao()) return "sem-suporte";
  if (Notification.permission === "denied") return "bloqueada";
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "ativa" : "desligada";
}

export async function ativarNotificacoes(ctx, silencioso = false) {
  if (!suportaNotificacao()) throw new Error("Este aparelho não aceita notificações. No iPhone, instale o portal na tela de início primeiro.");
  const perm = silencioso ? Notification.permission : await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notificações não autorizadas. Libere nas configurações do navegador.");
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLICA) });
  const j = sub.toJSON();
  await ctx.dados.upsert("push_inscricoes", { endpoint: j.endpoint, user_id: ctx.d.uid, assinatura: j });
}

export async function desativarNotificacoes(ctx) {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await ctx.dados.apagar("push_inscricoes", { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe();
  }
}
