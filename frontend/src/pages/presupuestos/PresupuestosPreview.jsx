import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { ArrowLeft, Download, Printer, Link2, Mail, Plus, X } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "../../components/ui/dialog";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { toast } from "sonner";

const formatARS = n => '$ ' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2 });

const NAVY = "#0d1b3e";
const BLUE = "#1a5eb8";
const LIGHT_BLUE = "#8aa8d4";

export default function PresupuestosPreview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [quote, setQuote] = useState(null);
  const [company, setCompany] = useState({});
  const [downloading, setDownloading] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [emailCC, setEmailCC] = useState([""]);
  const [sending, setSending] = useState(false);
  const paperRef = useRef(null);

  const downloadPDF = async () => {
    if (!paperRef.current || !quote) return;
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

      const clientName = (quote.cliente?.razon_social || "cliente").replace(/[^\w\-]+/g, "_");
      pdf.save(`${quote.numero}_${clientName}.pdf`);
    } catch (e) {
      el.style.minHeight = prevMinHeight;
      toast.error("No se pudo generar el PDF");
    } finally {
      setDownloading(false);
    }
  };

  const openEmailModal = () => {
    setEmailTo(quote.cliente?.email || "");
    setEmailCC([""]);
    setEmailOpen(true);
  };

  const sendEmail = async () => {
    if (!emailTo.trim()) { toast.error("Ingresá un email destinatario"); return; }
    const ccList = emailCC.map(e => e.trim()).filter(Boolean);
    setSending(true);
    try {
      await api.post(`/api/presupuestos/${id}/email`, { to: emailTo.trim(), cc: ccList });
      toast.success("Presupuesto enviado por email ✓");
      setEmailOpen(false);
    } catch (e) {
      toast.error(e.message);
    } finally { setSending(false); }
  };

  const addCC = () => setEmailCC([...emailCC, ""]);
  const updateCC = (i, val) => { const cc = [...emailCC]; cc[i] = val; setEmailCC(cc); };
  const removeCC = (i) => setEmailCC(emailCC.filter((_, idx) => idx !== i));

  useEffect(() => {
    (async () => {
      try {
        const [q, c] = await Promise.all([
          api.get(`/api/presupuestos/${id}`),
          api.get("/api/presupuestos/empresa"),
        ]);
        setQuote(q);
        setCompany(c);
      } catch (_) {}
    })();
  }, [id]);

  if (!quote) return <div className="p-12 text-slate-400">Cargando presupuesto…</div>;

  const fecha = new Date(quote.created_at).toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" });
  const validUntil = new Date(quote.created_at);
  validUntil.setDate(validUntil.getDate() + 15);
  const fechaVence = validUntil.toLocaleDateString("es-AR", { day: "2-digit", month: "long", year: "numeric" });

  const statusColors = {
    pendiente:    { bg: "rgba(26,94,184,0.10)",  color: BLUE },
    aceptado:     { bg: "rgba(13,100,60,0.10)",  color: "#0d643c" },
    rechazado:    { bg: "rgba(192,57,43,0.10)",  color: "#c0392b" },
    no_realizado: { bg: "rgba(100,100,100,0.10)", color: "#6a6a6a" },
  };
  const sc = statusColors[quote.estado] || statusColors.pendiente;
  const estadoLabel = { pendiente: "Pendiente", aceptado: "Aceptado", rechazado: "Rechazado", no_realizado: "No realizado" };

  return (
    <div className="min-h-screen bg-[#0B1120]">
      {/* Barra de acciones */}
      <div className="no-print sticky top-0 z-10 bg-[#0B1120]/95 backdrop-blur border-b border-slate-800 p-4 flex justify-between items-center">
        <Button variant="ghost" onClick={() => navigate(-1)} className="text-slate-300">
          <ArrowLeft size={15} className="mr-2" /> Volver
        </Button>
        <div className="flex gap-3 flex-wrap justify-end">
          <Button onClick={() => navigate(`/presupuestos/${id}/editar`)} variant="outline" className="border-slate-700 text-slate-200 hover:bg-slate-800">
            Editar
          </Button>
          <Button onClick={() => { const url = `${window.location.origin}/p/${quote.public_token}`; navigator.clipboard.writeText(url); toast.success("Link copiado"); }} variant="outline" className="border-slate-700 text-slate-200 hover:bg-slate-800">
            <Link2 size={15} className="mr-2" /> Copiar link
          </Button>
          <Button onClick={openEmailModal} variant="outline" className="border-emerald-700 text-emerald-300 hover:bg-emerald-900/30">
            <Mail size={15} className="mr-2" /> Enviar por email
          </Button>
          <Button onClick={() => window.print()} variant="outline" className="border-slate-700 text-slate-200 hover:bg-slate-800">
            <Printer size={15} className="mr-2" /> Imprimir
          </Button>
          <Button onClick={downloadPDF} disabled={downloading} className="bg-blue-600 hover:bg-blue-500">
            <Download size={15} className="mr-2" /> {downloading ? "Generando…" : "Descargar PDF"}
          </Button>
        </div>
      </div>

      {/* Modal de email */}
      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent className="bg-[#131B2F] border-slate-800 text-slate-100 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Enviar presupuesto por email</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs">Se enviará el link para que el cliente pueda ver y responder el presupuesto.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs uppercase tracking-widest text-slate-400">Para <span className="text-red-400">*</span></Label>
              <Input value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="cliente@empresa.com" type="email" className="mt-1.5 bg-[#0B1120] border-slate-700" />
              {quote.cliente?.email && emailTo !== quote.cliente.email && (
                <button onClick={() => setEmailTo(quote.cliente.email)} className="text-xs text-blue-400 hover:text-blue-300 mt-1">
                  Usar email del cliente: {quote.cliente.email}
                </button>
              )}
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="text-xs uppercase tracking-widest text-slate-400">CC</Label>
                <button onClick={addCC} className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1">
                  <Plus size={12} /> Agregar
                </button>
              </div>
              <div className="space-y-2">
                {emailCC.map((cc, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <Input value={cc} onChange={(e) => updateCC(i, e.target.value)} placeholder="otro@empresa.com" type="email" className="bg-[#0B1120] border-slate-700" />
                    {emailCC.length > 1 && <button onClick={() => removeCC(i)} className="text-slate-500 hover:text-red-400"><X size={14} /></button>}
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-[#0B1120] rounded-lg p-3 text-xs text-slate-400 border border-slate-800">
              <div className="font-medium text-slate-300 mb-1">Resumen</div>
              <div>{quote.numero} · {quote.cliente?.razon_social}</div>
              <div className="mt-0.5">Total: <span className="text-slate-200 font-medium">{formatARS(quote.total)}</span></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailOpen(false)} className="border-slate-700 text-slate-300">Cancelar</Button>
            <Button onClick={sendEmail} disabled={sending} className="bg-emerald-600 hover:bg-emerald-500">
              <Mail size={14} className="mr-2" /> {sending ? "Enviando…" : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Papel A4 */}
      <div style={{ width: "100%", overflowX: "auto", padding: "0 16px" }}>
        <div
          ref={paperRef}
          className="my-8 quote-paper rounded-lg"
          style={{ background: "#fff", overflow: "hidden", position: "relative", width: "794px", minHeight: "1123px", display: "flex", flexDirection: "column", margin: "2rem auto" }}
        >
          <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 0 }} viewBox="0 0 850 1100" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="cg1" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor={BLUE} stopOpacity="0.07"/><stop offset="100%" stopColor={LIGHT_BLUE} stopOpacity="0.03"/></linearGradient>
              <linearGradient id="cg2" x1="100%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stopColor={NAVY} stopOpacity="0.05"/><stop offset="100%" stopColor={BLUE} stopOpacity="0.025"/></linearGradient>
              <linearGradient id="cg3" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor={LIGHT_BLUE} stopOpacity="0.06"/><stop offset="100%" stopColor={BLUE} stopOpacity="0.02"/></linearGradient>
            </defs>
            <path d="M-100,250 C80,220 130,400 30,520 C-50,610 -70,720 100,775 C200,805 250,875 225,1000" stroke="url(#cg1)" strokeWidth="110" fill="none" strokeLinecap="round"/>
            <path d="M350,60 C425,200 450,330 375,450 C300,575 325,675 425,725 C500,762 525,850 475,980" stroke="url(#cg2)" strokeWidth="95" fill="none" strokeLinecap="round"/>
            <path d="M675,120 C775,250 825,400 725,525 C650,615 625,725 750,812 C825,862 875,950 850,1080" stroke="url(#cg3)" strokeWidth="85" fill="none" strokeLinecap="round"/>
            <ellipse cx="780" cy="100" rx="150" ry="70" fill={BLUE} fillOpacity="0.035" transform="rotate(-20 780 100)"/>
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
                <div style={{ width: 100, height: 100, background: NAVY, borderRadius: 18, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, overflow: "hidden", padding: 14 }}>
                  <img src="/Logo LUVA final sin margenes.png" alt="Logo" crossOrigin="anonymous" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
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
                  Válido por 15 días
                </div>
              </div>
            </div>

            <div style={{ margin: "0 40px" }}>
              <div style={{ height: 1.5, background: `linear-gradient(90deg, ${NAVY}, ${BLUE}, ${LIGHT_BLUE})`, borderRadius: 1 }} />
            </div>

            <div style={{ padding: "18px 40px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div style={{ background: "rgba(255,255,255,0.82)", borderRadius: 8, padding: 16, border: "0.5px solid rgba(180,195,220,0.5)" }}>
                <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: "0.2em", color: "#aab", marginBottom: 6 }}>Cliente</div>
                <div style={{ fontSize: 15, fontWeight: 500, color: NAVY }}>{quote.cliente?.razon_social || "—"}</div>
                <div style={{ fontSize: 11, color: "#6a7a90", marginTop: 4 }}>CUIT: {quote.cliente?.cuit}</div>
                {quote.cliente?.domicilio && <div style={{ fontSize: 11, color: "#6a7a90" }}>{quote.cliente.domicilio}</div>}
                {quote.cliente?.telefono && <div style={{ fontSize: 11, color: "#6a7a90" }}>Tel: {quote.cliente.telefono}</div>}
                {quote.cliente?.email && <div style={{ fontSize: 11, color: "#6a7a90" }}>{quote.cliente.email}</div>}
              </div>
              <div style={{ background: "rgba(255,255,255,0.82)", borderRadius: 8, padding: 16, border: "0.5px solid rgba(180,195,220,0.5)" }}>
                <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: "0.2em", color: "#aab", marginBottom: 6 }}>Detalles</div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 7 }}>
                  <span style={{ fontSize: 11, color: "#9aa" }}>Válido hasta</span>
                  <span style={{ fontSize: 11, color: NAVY }}>{fechaVence}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 11, color: "#9aa" }}>Estado</span>
                  <span style={{ fontSize: 11, background: sc.bg, color: sc.color, padding: "2px 10px", borderRadius: 4, fontWeight: 500 }}>
                    {estadoLabel[quote.estado] || quote.estado}
                  </span>
                </div>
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
              <div style={{ fontSize: 10, color: "#7a8aa0", letterSpacing: "0.05em" }}>
                {company.name || "LUVA"} · {company.email} · {company.address}
              </div>
              <div style={{ fontSize: 9, color: "#5a6a80", letterSpacing: "0.14em", textTransform: "uppercase", border: "1px solid #2a3a5e", padding: "3px 10px", borderRadius: 2 }}>
                X · Doc. no válido como factura
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
