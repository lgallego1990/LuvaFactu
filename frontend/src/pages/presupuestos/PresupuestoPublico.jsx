import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "../../components/ui/dialog";
import { Check, X, CheckCircle2, XCircle, Download, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const formatARS = n => '$ ' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2 });

const NAVY = "#0d1b3e";
const BLUE = "#1a5eb8";
const LIGHT_BLUE = "#8aa8d4";

export default function PresupuestoPublico() {
  const { token } = useParams();
  const paperRef = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [dni, setDni] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const [successOpen, setSuccessOpen] = useState(false);
  const [successAction, setSuccessAction] = useState(null);

  const load = async () => {
    try {
      const res = await fetch(`/api/presupuestos/publico/${token}`);
      if (!res.ok) {
        setError(res.status === 404
          ? "Presupuesto no encontrado o el link es inválido."
          : "No se pudo cargar el presupuesto.");
        return;
      }
      setData(await res.json());
    } catch (e) {
      setError("No se pudo cargar el presupuesto.");
    }
  };

  useEffect(() => { load(); }, [token]);

  const validate = () => {
    if (!nombre.trim()) { toast.error("Ingresá tu nombre"); return false; }
    if (!apellido.trim()) { toast.error("Ingresá tu apellido"); return false; }
    if (!dni.trim()) { toast.error("Ingresá tu DNI"); return false; }
    if (!/^\d{7,8}$/.test(dni.replace(/\./g, ""))) { toast.error("DNI inválido — ingresá 7 u 8 dígitos"); return false; }
    return true;
  };

  const handleRespondClick = (action) => {
    if (!validate()) return;
    setConfirmAction(action);
    setConfirmOpen(true);
  };

  const confirmRespond = async () => {
    setConfirmOpen(false);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/presupuestos/publico/${token}/responder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: confirmAction,
          nombre: nombre.trim(),
          apellido: apellido.trim(),
          dni: dni.trim(),
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "No se pudo registrar la respuesta");
      setData(result);
      setSuccessAction(confirmAction);
      setSuccessOpen(true);
    } catch (e) {
      toast.error(e.message);
    } finally { setSubmitting(false); }
  };

  const downloadPDF = async () => {
    if (!paperRef.current) return;
    setDownloading(true);
    const el = paperRef.current;
    const prevMinHeight = el.style.minHeight;
    el.style.minHeight = "auto";
    await new Promise((r) => setTimeout(r, 150));

    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        allowTaint: false,
        logging: false,
        imageTimeout: 15000,
      });
      el.style.minHeight = prevMinHeight;

      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgW = pageW;
      const imgH = (canvas.height * imgW) / canvas.width;

      pdf.addImage(imgData, "PNG", 0, 0, imgW, imgH);

      let heightLeft = imgH - pageH;
      let position = -pageH;
      while (heightLeft > 2) {
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, imgW, imgH);
        heightLeft -= pageH;
        position -= pageH;
      }

      const { quote } = data;
      const clientName = (quote.cliente?.razon_social || "presupuesto").replace(/[^\w\-]+/g, "_");
      pdf.save(`${quote.numero}_${clientName}.pdf`);
    } catch (e) {
      el.style.minHeight = prevMinHeight;
      toast.error("No se pudo generar el PDF");
    } finally { setDownloading(false); }
  };

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-[#0B1120] text-slate-300 p-6">
      <div className="text-center"><div className="text-5xl mb-4">🔒</div><div className="text-xl">{error}</div></div>
    </div>
  );
  if (!data) return <div className="min-h-screen flex items-center justify-center bg-[#0B1120] text-slate-400">Cargando presupuesto…</div>;

  const { quote, company } = data;
  const fecha = new Date(quote.created_at).toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" });
  const validUntil = new Date(quote.created_at);
  validUntil.setDate(validUntil.getDate() + 15);
  const fechaVence = validUntil.toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" });
  const responded = !!quote.respuesta_publica;
  const respondedAction = quote.respuesta_publica?.accion;
  const responder = quote.respuesta_publica;

  return (
    <div className="min-h-screen bg-[#0B1120] py-8 px-4">
      <div className="max-w-[860px] mx-auto">

        {responded && (
          <div className={`mb-6 p-4 rounded-lg border ${respondedAction === "aceptado" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300" : "bg-red-500/10 border-red-500/30 text-red-300"}`}>
            <div className="flex items-center gap-3 mb-2">
              {respondedAction === "aceptado" ? <CheckCircle2 size={22} /> : <XCircle size={22} />}
              <div className="font-semibold text-base">{respondedAction === "aceptado" ? "Presupuesto aceptado" : "Presupuesto rechazado"}</div>
            </div>
            <div className="text-xs opacity-80 space-y-0.5 ml-8">
              {responder?.fecha && <div>{new Date(responder.fecha).toLocaleString("es-AR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</div>}
              {responder?.nombre && (
                <div><span className="opacity-70">Respondido por:</span> <span className="font-medium">{responder.nombre} {responder.apellido}</span>{responder.dni && <span className="opacity-70"> · DNI {responder.dni}</span>}</div>
              )}
            </div>
          </div>
        )}

        {/* Papel A4 */}
        <div style={{ width: "100%", overflowX: "auto" }}>
          <div
            ref={paperRef}
            className="quote-paper rounded-lg"
            style={{ background: "#fff", overflow: "hidden", position: "relative", width: "794px", minHeight: "1123px", display: "flex", flexDirection: "column", margin: "0 auto" }}
          >
            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 0 }} viewBox="0 0 794 1123" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="pcg1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor={BLUE} stopOpacity="0.07"/><stop offset="100%" stopColor={LIGHT_BLUE} stopOpacity="0.03"/></linearGradient>
                <linearGradient id="pcg2" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor={NAVY} stopOpacity="0.05"/><stop offset="100%" stopColor={BLUE} stopOpacity="0.025"/></linearGradient>
                <linearGradient id="pcg3" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor={LIGHT_BLUE} stopOpacity="0.06"/><stop offset="100%" stopColor={BLUE} stopOpacity="0.02"/></linearGradient>
              </defs>
              <path d="M-100,250 C80,220 130,400 30,520 C-50,610 -70,720 100,775 C200,805 250,875 225,1000" stroke="url(#pcg1)" strokeWidth="110" fill="none" strokeLinecap="round"/>
              <path d="M350,60 C425,200 450,330 375,450 C300,575 325,675 425,725 C500,762 525,850 475,980" stroke="url(#pcg2)" strokeWidth="95" fill="none" strokeLinecap="round"/>
              <path d="M675,120 C775,250 825,400 725,525 C650,615 625,725 750,812 C825,862 875,950 850,1080" stroke="url(#pcg3)" strokeWidth="85" fill="none" strokeLinecap="round"/>
              <ellipse cx="720" cy="100" rx="150" ry="70" fill={BLUE} fillOpacity="0.035" transform="rotate(-20 720 100)"/>
              <ellipse cx="100" cy="1020" rx="120" ry="60" fill={LIGHT_BLUE} fillOpacity="0.04" transform="rotate(15 100 1020)"/>
            </svg>

            <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={{ background: NAVY, padding: "7px 0", textAlign: "center" }}>
                <span style={{ display: "inline-block", border: "1px solid rgba(255,255,255,0.35)", color: "rgba(255,255,255,0.85)", fontSize: 9, letterSpacing: "0.22em", textTransform: "uppercase", padding: "3px 16px", borderRadius: 2 }}>
                  X &nbsp;·&nbsp; Documento no válido como factura
                </span>
              </div>
              <div style={{ height: 3, background: `linear-gradient(90deg, ${NAVY} 0%, ${BLUE} 45%, ${LIGHT_BLUE} 70%, ${NAVY} 100%)` }} />

              <div style={{ padding: "28px 40px 22px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                  <div style={{ width: 70, height: 70, background: NAVY, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, padding: 8 }}>
                    <span style={{ color: "#fff", fontSize: 28, fontWeight: 700, letterSpacing: "0.05em" }}>
                      {(company.name || "L").charAt(0)}
                    </span>
                  </div>
                  <div>
                    <div style={{ fontSize: 22, fontWeight: 600, color: NAVY, letterSpacing: "0.05em" }}>{company.name || "LUVA"}</div>
                    <div style={{ fontSize: 11, color: "#6a7a90", marginTop: 3 }}>CUIT: {company.cuit}</div>
                    <div style={{ fontSize: 11, color: "#6a7a90" }}>{company.address}</div>
                    <div style={{ fontSize: 11, color: "#6a7a90" }}>{company.phone} · {company.email}</div>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: "0.22em", color: "#aab", marginBottom: 4 }}>Presupuesto</div>
                  <div style={{ fontSize: 32, fontWeight: 600, color: NAVY, lineHeight: 1 }}>{quote.numero}</div>
                  <div style={{ fontSize: 11, color: "#6a7a90", marginTop: 6 }}>{fecha}</div>
                  <div style={{ marginTop: 10, display: "inline-block", background: "rgba(26,94,184,0.08)", color: BLUE, fontSize: 10, letterSpacing: "0.06em", padding: "4px 12px", borderRadius: 4, border: "0.5px solid rgba(26,94,184,0.22)" }}>
                    Válido hasta {fechaVence}
                  </div>
                </div>
              </div>

              <div style={{ margin: "0 40px" }}>
                <div style={{ height: 1.5, background: `linear-gradient(90deg, ${NAVY}, ${BLUE}, ${LIGHT_BLUE})`, borderRadius: 1 }} />
              </div>

              <div style={{ padding: "18px 40px" }}>
                <div style={{ background: "rgba(255,255,255,0.82)", borderRadius: 8, padding: 16, border: "0.5px solid rgba(180,195,220,0.5)", display: "inline-block", minWidth: 260 }}>
                  <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: "0.2em", color: "#aab", marginBottom: 6 }}>Cliente</div>
                  <div style={{ fontSize: 15, fontWeight: 500, color: NAVY }}>{quote.cliente?.razon_social || "—"}</div>
                  <div style={{ fontSize: 11, color: "#6a7a90", marginTop: 4 }}>CUIT: {quote.cliente?.cuit}</div>
                  {quote.cliente?.domicilio && <div style={{ fontSize: 11, color: "#6a7a90" }}>{quote.cliente.domicilio}</div>}
                  {quote.cliente?.telefono && <div style={{ fontSize: 11, color: "#6a7a90" }}>Tel: {quote.cliente.telefono}</div>}
                </div>
              </div>

              <div style={{ padding: "0 40px 22px", flex: 1 }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ borderTop: `1.5px solid ${NAVY}`, borderBottom: `1.5px solid ${NAVY}` }}>
                      <th style={{ textAlign: "left", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.14em", color: "#7a8aa0", fontWeight: 500, padding: "10px 0", width: "46%" }}>Descripción</th>
                      <th style={{ textAlign: "right", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.14em", color: "#7a8aa0", fontWeight: 500, padding: "10px 0", width: "12%" }}>Cant.</th>
                      <th style={{ textAlign: "right", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.14em", color: "#7a8aa0", fontWeight: 500, padding: "10px 0", width: "21%" }}>Precio unit.</th>
                      <th style={{ textAlign: "right", fontSize: 9, textTransform: "uppercase", letterSpacing: "0.14em", color: "#7a8aa0", fontWeight: 500, padding: "10px 0", width: "21%" }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quote.items.map((it, i) => (
                      <tr key={i} style={{ borderBottom: "0.5px solid rgba(200,210,230,0.5)" }}>
                        <td style={{ padding: "11px 8px 11px 0", verticalAlign: "top" }}>
                          <div style={{ fontSize: 13, color: NAVY, fontWeight: 500 }}>{it.descripcion}</div>
                        </td>
                        <td style={{ textAlign: "right", fontSize: 13, padding: "11px 0", verticalAlign: "top" }}>{it.cantidad}</td>
                        <td style={{ textAlign: "right", fontSize: 13, padding: "11px 0", verticalAlign: "top" }}>{formatARS(it.precio_unitario)}</td>
                        <td style={{ textAlign: "right", fontSize: 13, padding: "11px 0", verticalAlign: "top", fontWeight: 500 }}>{formatARS(Number(it.cantidad) * Number(it.precio_unitario))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
                  <div style={{ width: 250 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 12 }}>
                      <span style={{ color: "#9aa" }}>Subtotal</span><span>{formatARS(quote.subtotal)}</span>
                    </div>
                    {Number(quote.descuento_pct) > 0 && (
                      <>
                        <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 0", fontSize: 12 }}>
                          <span style={{ color: "#9aa" }}>Descuento ({quote.descuento_pct}%)</span>
                          <span style={{ color: "#c0392b" }}>− {formatARS(quote.descuento_importe)}</span>
                        </div>
                        {quote.descuento_motivo && <div style={{ fontSize: 11, color: "#9aa", fontStyle: "italic", marginTop: -2, marginBottom: 4 }}>· {quote.descuento_motivo}</div>}
                      </>
                    )}
                    <div style={{ height: 1.5, background: `linear-gradient(90deg, ${NAVY}, ${BLUE})`, margin: "8px 0", borderRadius: 1 }} />
                    <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", alignItems: "baseline" }}>
                      <span style={{ fontSize: 13, fontWeight: 500 }}>TOTAL</span>
                      <span style={{ fontSize: 20, fontWeight: 600, color: NAVY }}>{formatARS(quote.total)}</span>
                    </div>
                    <div style={{ fontSize: 10, color: "#aab", textAlign: "right", marginTop: 2 }}>Precio final</div>
                  </div>
                </div>

                {quote.notas && (
                  <div style={{ marginTop: 20, background: "rgba(255,255,255,0.82)", borderLeft: `3px solid ${BLUE}`, padding: "12px 14px", borderRadius: "0 6px 6px 0", border: "0.5px solid rgba(180,195,220,0.5)", borderLeftColor: BLUE, borderLeftWidth: 3 }}>
                    <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: "0.2em", color: "#aab", marginBottom: 6 }}>Notas</div>
                    <div style={{ fontSize: 12, color: "#5a6a80" }}>{quote.notas}</div>
                  </div>
                )}
              </div>

              <div style={{ background: NAVY, padding: "13px 40px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: 10, color: "#7a8aa0", letterSpacing: "0.05em" }}>{company.name || "LUVA"} · {company.email} · {company.address}</div>
                <div style={{ fontSize: 9, color: "#5a6a80", letterSpacing: "0.14em", textTransform: "uppercase", border: "1px solid #2a3a5e", padding: "3px 10px", borderRadius: 2 }}>X · Doc. no válido como factura</div>
              </div>
            </div>
          </div>
        </div>

        {/* Botón descargar */}
        <div className="mt-4 flex justify-end">
          <Button onClick={downloadPDF} disabled={downloading} variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800">
            <Download size={15} className="mr-2" /> {downloading ? "Generando PDF…" : "Descargar PDF"}
          </Button>
        </div>

        {/* CTA respuesta */}
        {!responded && (
          <div className="mt-6 p-6 rounded-lg border border-slate-800 bg-[#131B2F] text-slate-200">
            <div className="text-xl font-semibold mb-1">¿Qué querés hacer con este presupuesto?</div>
            <div className="text-sm text-slate-400 mb-5">Completá tus datos para registrar tu respuesta. Todos los campos son obligatorios.</div>
            <div className="grid grid-cols-1 gap-4 max-w-lg mb-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs uppercase tracking-widest text-slate-400">Nombre <span className="text-red-400">*</span></Label>
                  <Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Juan" className="mt-1.5 bg-[#0B1120] border-slate-700" />
                </div>
                <div>
                  <Label className="text-xs uppercase tracking-widest text-slate-400">Apellido <span className="text-red-400">*</span></Label>
                  <Input value={apellido} onChange={(e) => setApellido(e.target.value)} placeholder="García" className="mt-1.5 bg-[#0B1120] border-slate-700" />
                </div>
              </div>
              <div>
                <Label className="text-xs uppercase tracking-widest text-slate-400">DNI <span className="text-red-400">*</span></Label>
                <Input value={dni} onChange={(e) => setDni(e.target.value)} placeholder="12345678" maxLength={8} className="mt-1.5 bg-[#0B1120] border-slate-700 max-w-[200px]" />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => handleRespondClick("accept")} disabled={submitting} className="bg-emerald-600 hover:bg-emerald-500 text-white">
                <Check size={16} className="mr-2" /> Aceptar presupuesto
              </Button>
              <Button onClick={() => handleRespondClick("reject")} disabled={submitting} variant="outline" className="border-red-500/40 text-red-300 hover:bg-red-500/10">
                <X size={16} className="mr-2" /> Rechazar
              </Button>
            </div>
          </div>
        )}

        <div className="mt-6 text-center text-[11px] text-slate-600">{company.name} · {company.email}</div>
      </div>

      {/* Modal de confirmación */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="bg-[#131B2F] border-slate-800 text-slate-100 sm:max-w-sm text-center">
          <div className="flex justify-center mb-3 pt-2">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center ${confirmAction === "accept" ? "bg-emerald-500/15 border border-emerald-500/30" : "bg-red-500/15 border border-red-500/30"}`}>
              {confirmAction === "accept"
                ? <Check size={32} className="text-emerald-400" />
                : <AlertTriangle size={32} className="text-red-400" />}
            </div>
          </div>
          <DialogHeader>
            <DialogTitle className="font-display text-center text-xl">
              {confirmAction === "accept" ? "¿Aceptar este presupuesto?" : "¿Rechazar este presupuesto?"}
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-sm text-center mt-1">
              {confirmAction === "accept"
                ? `Estás por aceptar el presupuesto ${quote?.numero}. Esta acción quedará registrada con tu nombre y DNI.`
                : `Estás por rechazar el presupuesto ${quote?.numero}. Esta acción quedará registrada y no podrá modificarse.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 justify-center mt-4 pb-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)} className="border-slate-700 text-slate-300">
              Cancelar
            </Button>
            <Button
              onClick={confirmRespond}
              disabled={submitting}
              className={confirmAction === "accept" ? "bg-emerald-600 hover:bg-emerald-500 text-white" : "bg-red-600 hover:bg-red-500 text-white"}
            >
              {submitting ? "Procesando…" : confirmAction === "accept" ? "Sí, aceptar" : "Sí, rechazar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal de éxito */}
      <Dialog open={successOpen} onOpenChange={setSuccessOpen}>
        <DialogContent className="bg-[#131B2F] border-slate-800 text-slate-100 sm:max-w-sm text-center">
          <div className="flex justify-center mb-4 pt-2">
            <div className={`w-20 h-20 rounded-full flex items-center justify-center ${successAction === "accept" ? "bg-emerald-500/15 border-2 border-emerald-500/40" : "bg-red-500/15 border-2 border-red-500/40"}`}>
              {successAction === "accept"
                ? <CheckCircle2 size={40} className="text-emerald-400" />
                : <XCircle size={40} className="text-red-400" />}
            </div>
          </div>
          <DialogHeader>
            <DialogTitle className="font-display text-center text-2xl text-white">
              {successAction === "accept" ? "¡Presupuesto aceptado!" : "Presupuesto rechazado"}
            </DialogTitle>
            <DialogDescription className="text-slate-400 text-sm text-center mt-2 leading-relaxed">
              {successAction === "accept"
                ? `Tu aceptación quedó registrada. El equipo de ${company?.name} fue notificado y se pondrá en contacto a la brevedad.`
                : `Tu respuesta quedó registrada. Si cambiás de opinión, comunicate directamente con ${company?.name}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 pb-2 space-y-2">
            <Button onClick={() => setSuccessOpen(false)} className={`w-full ${successAction === "accept" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-slate-600 hover:bg-slate-500"} text-white`}>
              Entendido
            </Button>
            <p className="text-xs text-slate-500">{company?.email} · {company?.phone}</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
