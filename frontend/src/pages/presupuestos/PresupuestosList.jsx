import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api";
import useAuthStore from "../../store/auth";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "../../components/ui/dialog";
import { Eye, Pencil, Plus, Search, Trash2, Copy, FileDown, User, Lock, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const formatARS = n => '$ ' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2 });

const STATUS_META = {
  pendiente:    { label: "Pendiente",    cls: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  aceptado:     { label: "Aceptado",     cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
  rechazado:    { label: "Rechazado",    cls: "bg-red-500/10 text-red-400 border-red-500/30" },
  no_realizado: { label: "No realizado", cls: "bg-slate-500/10 text-slate-400 border-slate-500/30" },
};

export default function PresupuestosList() {
  const { role } = useAuthStore();
  const isSuperAdmin = role === 'super_admin';

  const [quotes, setQuotes] = useState([]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [tooltip, setTooltip] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    try { const data = await api.get("/api/presupuestos"); setQuotes(data); } catch (_) {}
  };
  useEffect(() => { load(); }, []);

  const changeStatus = async (id, estado) => {
    try { await api.patch(`/api/presupuestos/${id}/estado`, { estado }); toast.success("Estado actualizado"); load(); }
    catch (e) { toast.error(e.message); }
  };

  const remove = async (id) => {
    if (!isSuperAdmin) { toast.error("Solo el super_admin puede eliminar presupuestos"); return; }
    if (!confirm("¿Eliminar este presupuesto?")) return;
    try { await api.delete(`/api/presupuestos/${id}`); toast.success("Presupuesto eliminado"); load(); }
    catch (e) { toast.error(e.message); }
  };

  const duplicate = async (id) => {
    try {
      const data = await api.post(`/api/presupuestos/${id}/duplicar`);
      toast.success(`Duplicado como ${data.numero}`);
      load();
    } catch (e) { toast.error(e.message); }
  };

  const bulkDelete = async () => {
    setDeleting(true);
    try {
      const data = await api.post("/api/presupuestos/bulk-delete", { ids: [...selected] });
      toast.success(`${data.deleted} presupuesto(s) eliminado(s)`);
      setSelected(new Set());
      setBulkDeleteOpen(false);
      load();
    } catch (e) {
      toast.error(e.message);
    } finally { setDeleting(false); }
  };

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelected(selected.size === filtered.length ? new Set() : new Set(filtered.map((q) => q.id)));
  };

  const exportCSV = () => {
    if (filtered.length === 0) { toast.error("No hay datos para exportar"); return; }
    const headers = ["Número","Fecha","Cliente","CUIT","Subtotal","Descuento %","Descuento $","Total","Estado","Creado por","Respondido por","DNI","Fecha respuesta"];
    const rows = filtered.map((q) => [
      q.numero, new Date(q.created_at).toLocaleDateString("es-AR"),
      q.cliente?.razon_social || "", q.cliente?.cuit || "",
      q.subtotal, q.descuento_pct || 0, q.descuento_importe || 0, q.total,
      STATUS_META[q.estado]?.label || q.estado, q.creador_email || "",
      q.respuesta_publica ? `${q.respuesta_publica.nombre||""} ${q.respuesta_publica.apellido||""}`.trim() : "",
      q.respuesta_publica?.dni || "",
      q.respuesta_publica ? new Date(q.respuesta_publica.fecha).toLocaleDateString("es-AR") : "",
    ]);
    const esc = (v) => { const s = String(v ?? ""); return /[",\n;]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s; };
    const csv = "﻿" + [headers, ...rows].map((r) => r.map(esc).join(";")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `presupuestos_luva_${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    toast.success("CSV exportado");
  };

  const filtered = quotes.filter((qt) => {
    if (filter !== "all" && qt.estado !== filter) return false;
    if (!q.trim()) return true;
    return `${qt.numero} ${qt.cliente?.razon_social||""} ${qt.cliente?.cuit||""}`.toLowerCase().includes(q.toLowerCase());
  });

  const colSpan = isSuperAdmin ? 8 : 7;

  return (
    <div className="p-8 md:p-12 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <p className="text-xs tracking-[0.25em] uppercase text-slate-500">Presupuestos</p>
          <h1 className="font-display text-3xl md:text-4xl tracking-tight mt-1">Historial de presupuestos</h1>
        </div>
        <div className="flex gap-3 flex-wrap">
          <Link to="/presupuestos/nuevo">
            <Button className="bg-blue-600 hover:bg-blue-500"><Plus size={16} className="mr-2" /> Nuevo presupuesto</Button>
          </Link>
          <Button onClick={exportCSV} variant="outline" className="border-slate-700 text-slate-200 hover:bg-slate-800">
            <FileDown size={16} className="mr-2" /> Exportar CSV
          </Button>
          {isSuperAdmin && selected.size > 0 && (
            <Button onClick={() => setBulkDeleteOpen(true)} variant="outline" className="border-red-500/40 text-red-400 hover:bg-red-500/10">
              <Trash2 size={16} className="mr-2" /> Eliminar seleccionados ({selected.size})
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[260px]">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por N°, cliente o CUIT…" className="pl-9 bg-[#131B2F] border-slate-800" />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-[200px] bg-[#131B2F] border-slate-800"><SelectValue /></SelectTrigger>
          <SelectContent className="bg-[#131B2F] border-slate-700 text-slate-100">
            <SelectItem value="all">Todos los estados</SelectItem>
            <SelectItem value="pendiente">Pendiente</SelectItem>
            <SelectItem value="aceptado">Aceptado</SelectItem>
            <SelectItem value="rechazado">Rechazado</SelectItem>
            <SelectItem value="no_realizado">No realizado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isSuperAdmin && selected.size > 0 && (
        <div className="mb-3 flex items-center gap-3 px-4 py-2.5 rounded-lg bg-blue-600/10 border border-blue-600/20 text-sm text-blue-300">
          <span>{selected.size} presupuesto(s) seleccionado(s)</span>
          <button onClick={() => setSelected(new Set())} className="text-xs text-slate-400 hover:text-white ml-auto">Limpiar selección</button>
        </div>
      )}

      <div className="rounded-lg border border-slate-800 bg-[#131B2F] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[10px] uppercase tracking-[0.2em] text-slate-500 bg-[#0B1120]">
              {isSuperAdmin && (
                <th className="py-3 px-3 w-10">
                  <input type="checkbox"
                    checked={filtered.length > 0 && selected.size === filtered.length}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-600 bg-[#0B1120] accent-blue-500 cursor-pointer w-4 h-4"
                  />
                </th>
              )}
              <th className="text-left py-3 px-4">Número</th>
              <th className="text-left py-3 px-4">Fecha</th>
              <th className="text-left py-3 px-4">Cliente</th>
              <th className="text-right py-3 px-4">Total</th>
              <th className="text-left py-3 px-4">Estado</th>
              <th className="text-left py-3 px-4">Respondido por</th>
              <th className="text-right py-3 px-4">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr><td colSpan={colSpan} className="text-center py-10 text-slate-500">Sin presupuestos</td></tr>
            )}
            {filtered.map((qt) => {
              const meta = STATUS_META[qt.estado] || STATUS_META.pendiente;
              const resp = qt.respuesta_publica;
              const locked = !!resp;
              const isSelected = selected.has(qt.id);
              return (
                <tr key={qt.id} className={`border-t border-slate-800 hover:bg-[#1E293B]/50 transition-colors ${isSelected ? "bg-blue-900/10" : ""}`}>
                  {isSuperAdmin && (
                    <td className="py-3 px-3">
                      <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(qt.id)}
                        className="rounded border-slate-600 bg-[#0B1120] accent-blue-500 cursor-pointer w-4 h-4" />
                    </td>
                  )}
                  <td className="py-3 px-4 font-medium text-slate-100">{qt.numero}</td>
                  <td className="py-3 px-4 text-slate-400">{new Date(qt.created_at).toLocaleDateString("es-AR")}</td>
                  <td className="py-3 px-4 text-slate-300">{qt.cliente?.razon_social || "—"}</td>
                  <td className="py-3 px-4 text-right text-slate-100 font-medium">{formatARS(qt.total)}</td>
                  <td className="py-3 px-4">
                    {locked ? (
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[11px] uppercase tracking-wider px-2 py-1 rounded border ${meta.cls}`}>{meta.label}</span>
                        <Lock size={11} className="text-slate-600" />
                      </div>
                    ) : (
                      <Select value={qt.estado} onValueChange={(v) => changeStatus(qt.id, v)}>
                        <SelectTrigger className={`h-7 w-[140px] text-xs border ${meta.cls}`}><SelectValue /></SelectTrigger>
                        <SelectContent className="bg-[#131B2F] border-slate-700 text-slate-100">
                          <SelectItem value="pendiente">Pendiente</SelectItem>
                          <SelectItem value="aceptado">Aceptado</SelectItem>
                          <SelectItem value="rechazado">Rechazado</SelectItem>
                          <SelectItem value="no_realizado">No realizado</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {resp ? (
                      <div className="relative">
                        <button onMouseEnter={() => setTooltip(qt.id)} onMouseLeave={() => setTooltip(null)}
                          className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white">
                          <User size={12} className={resp.accion === "aceptado" ? "text-emerald-400" : "text-red-400"} />
                          <span>{resp.nombre} {resp.apellido}</span>
                        </button>
                        {tooltip === qt.id && (
                          <div className="absolute left-0 top-7 z-20 bg-[#0B1120] border border-slate-700 rounded-lg p-3 text-xs text-slate-300 w-60 shadow-xl">
                            <div className="font-medium text-slate-100 mb-2">{resp.accion === "aceptado" ? "✓ Aceptado" : "✗ Rechazado"}</div>
                            <div className="space-y-1">
                              <div><span className="text-slate-500">Nombre:</span> {resp.nombre} {resp.apellido}</div>
                              <div><span className="text-slate-500">DNI:</span> {resp.dni}</div>
                              <div><span className="text-slate-500">Fecha:</span> {new Date(resp.fecha).toLocaleString("es-AR", {day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"})}</div>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : <span className="text-xs text-slate-600">—</span>}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link to={`/presupuestos/${qt.id}/preview`}>
                      <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white"><Eye size={14} /></Button>
                    </Link>
                    <Link to={`/presupuestos/${qt.id}/editar`}>
                      <Button variant="ghost" size="sm" className="text-slate-300 hover:text-white"><Pencil size={14} /></Button>
                    </Link>
                    <Button variant="ghost" size="sm" onClick={() => duplicate(qt.id)} className="text-slate-300 hover:text-white"><Copy size={14} /></Button>
                    {isSuperAdmin && (
                      <Button variant="ghost" size="sm" onClick={() => remove(qt.id)} className="text-red-400 hover:text-red-300"><Trash2 size={14} /></Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent className="bg-[#131B2F] border-slate-800 text-slate-100 sm:max-w-md">
          <div className="flex justify-center mb-3 pt-2">
            <div className="w-14 h-14 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center">
              <AlertTriangle size={28} className="text-red-400" />
            </div>
          </div>
          <DialogHeader>
            <DialogTitle className="font-display text-center">Eliminar {selected.size} presupuesto(s)</DialogTitle>
            <DialogDescription className="text-slate-400 text-sm text-center mt-1">
              Esta acción es <strong className="text-red-400">irreversible</strong>. Se eliminarán permanentemente junto con toda su información.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex gap-3 justify-center">
            <Button variant="outline" onClick={() => setBulkDeleteOpen(false)} className="border-slate-700 text-slate-300">Cancelar</Button>
            <Button onClick={bulkDelete} disabled={deleting} className="bg-red-600 hover:bg-red-500 text-white">
              <Trash2 size={14} className="mr-2" /> {deleting ? "Eliminando…" : `Eliminar ${selected.size}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
