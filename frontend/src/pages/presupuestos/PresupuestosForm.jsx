import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../lib/api";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../../components/ui/select";
import { Plus, Trash2, Eye, Save, Lock, Copy, Search, Package } from "lucide-react";
import { toast } from "sonner";

const formatARS = n => '$ ' + Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2 });
const emptyItem = () => ({ descripcion: "", cantidad: 1, precio_unitario: 0 });

export default function PresupuestosForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [clienteId, setClienteId] = useState("");
  const [items, setItems] = useState([emptyItem()]);
  const [descuentoPct, setDescuentoPct] = useState(0);
  const [descuentoMotivo, setDescuentoMotivo] = useState("");
  const [notas, setNotas] = useState("");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!isEdit);
  const [locked, setLocked] = useState(false);

  // Picker de catálogo por fila
  const [productoSearch, setProductoSearch] = useState("");
  const [activePickerIdx, setActivePickerIdx] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      if (!e.target.closest("[data-picker-container]")) setActivePickerIdx(null);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const productosFiltrados = productos.filter(p =>
    p.activo !== false &&
    p.descripcion.toLowerCase().includes(productoSearch.toLowerCase())
  ).slice(0, 8);

  const llenarDesdeProducto = (idx, p) => {
    setItems(prev => prev.map((it, i) => i === idx
      ? { ...it, descripcion: p.descripcion, precio_unitario: Number(p.precio_unitario) }
      : it
    ));
    setActivePickerIdx(null);
    setProductoSearch("");
  };
  const [lockedQuote, setLockedQuote] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [dataClientes, dataProductos] = await Promise.all([
          api.get("/api/clientes"),
          api.get("/api/productos"),
        ]);
        setClientes(dataClientes);
        setProductos(dataProductos);
      } catch (_) {}
      if (isEdit) {
        try {
          const data = await api.get(`/api/presupuestos/${id}`);
          if (data.respuesta_publica) {
            setLocked(true);
            setLockedQuote(data);
            setLoaded(true);
            return;
          }
          setClienteId(data.cliente_id || "");
          setItems(data.items.length ? data.items : [emptyItem()]);
          setDescuentoPct(data.descuento_pct || 0);
          setDescuentoMotivo(data.descuento_motivo || "");
          setNotas(data.notas || "");
        } catch (e) {
          toast.error("No se pudo cargar el presupuesto");
        } finally { setLoaded(true); }
      }
    })();
  }, [id, isEdit]);

  const subtotal = useMemo(
    () => items.reduce((s, i) => s + Number(i.cantidad || 0) * Number(i.precio_unitario || 0), 0),
    [items]
  );
  const descuentoImporte = useMemo(
    () => (subtotal * Number(descuentoPct || 0)) / 100,
    [subtotal, descuentoPct]
  );
  const total = useMemo(() => subtotal - descuentoImporte, [subtotal, descuentoImporte]);

  const updateItem = (idx, field, value) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  const addItem = () => setItems((p) => [...p, emptyItem()]);
  const removeItem = (idx) => setItems((p) => (p.length === 1 ? p : p.filter((_, i) => i !== idx)));

  const payload = () => ({
    cliente_id: clienteId || null,
    items: items.map((i) => ({
      descripcion: i.descripcion,
      cantidad: Number(i.cantidad) || 0,
      precio_unitario: Number(i.precio_unitario) || 0,
    })),
    descuento_pct: Number(descuentoPct) || 0,
    descuento_motivo: descuentoMotivo || "",
    notas,
  });

  const validate = () => {
    if (items.some((i) => !i.descripcion.trim())) { toast.error("Todos los items deben tener descripción"); return false; }
    if (items.some((i) => Number(i.cantidad) <= 0)) { toast.error("La cantidad debe ser mayor a 0"); return false; }
    return true;
  };

  const save = async (thenPreview = false) => {
    if (!validate()) return;
    setSaving(true);
    try {
      const body = payload();
      const res = isEdit
        ? await api.put(`/api/presupuestos/${id}`, body)
        : await api.post("/api/presupuestos", body);
      toast.success(isEdit ? "Presupuesto actualizado" : "Presupuesto creado");
      if (thenPreview) navigate(`/presupuestos/${res.id}/preview`);
      else navigate("/presupuestos");
    } catch (e) {
      toast.error(e.message);
    } finally { setSaving(false); }
  };

  const duplicate = async () => {
    if (!id) return;
    setSaving(true);
    try {
      const data = await api.post(`/api/presupuestos/${id}/duplicar`);
      toast.success(`Presupuesto duplicado como ${data.numero}`);
      navigate(`/presupuestos/${data.id}/editar`);
    } catch (e) {
      toast.error(e.message);
    } finally { setSaving(false); }
  };

  if (!loaded) return <div className="p-12 text-slate-400">Cargando…</div>;

  if (locked && lockedQuote) {
    const resp = lockedQuote.respuesta_publica;
    const isAccepted = resp?.accion === "aceptado";
    return (
      <div className="p-8 md:p-12 max-w-2xl">
        <div className="mb-8">
          <p className="text-xs tracking-[0.25em] uppercase text-slate-500">Editar presupuesto</p>
          <h1 className="font-display text-3xl md:text-4xl tracking-tight mt-1">{lockedQuote.numero}</h1>
        </div>

        <div className={`rounded-xl border p-6 mb-6 ${isAccepted ? "bg-emerald-500/5 border-emerald-500/20" : "bg-red-500/5 border-red-500/20"}`}>
          <div className="flex items-center gap-3 mb-4">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isAccepted ? "bg-emerald-500/15" : "bg-red-500/15"}`}>
              <Lock size={22} className={isAccepted ? "text-emerald-400" : "text-red-400"} />
            </div>
            <div>
              <div className={`font-semibold text-lg ${isAccepted ? "text-emerald-300" : "text-red-300"}`}>
                Presupuesto {isAccepted ? "aceptado" : "rechazado"} — edición bloqueada
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Este presupuesto fue respondido por el cliente y no puede modificarse.
              </div>
            </div>
          </div>

          <div className="bg-[#0B1120] rounded-lg p-4 text-sm space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Respondido por</span>
              <span className="text-slate-200 font-medium">{resp?.nombre} {resp?.apellido}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">DNI</span>
              <span className="text-slate-300">{resp?.dni}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Fecha</span>
              <span className="text-slate-300">
                {resp?.fecha ? new Date(resp.fecha).toLocaleString("es-AR", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Cliente</span>
              <span className="text-slate-300">{lockedQuote.cliente?.razon_social || "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total</span>
              <span className="text-slate-200 font-medium">{formatARS(lockedQuote.total)}</span>
            </div>
          </div>
        </div>

        <div className="bg-[#131B2F] rounded-xl border border-slate-800 p-5 mb-6">
          <div className="text-sm font-medium text-slate-200 mb-2">¿Necesitás hacer cambios?</div>
          <div className="text-xs text-slate-400 mb-4">
            Si el cliente rechazó el presupuesto o necesitás enviar una versión modificada, podés duplicarlo y editarlo como uno nuevo.
          </div>
          <Button onClick={duplicate} disabled={saving} variant="outline" className="border-slate-700 text-slate-200 hover:bg-slate-800">
            <Copy size={14} className="mr-2" /> Duplicar y editar como nuevo
          </Button>
        </div>

        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate(-1)} className="border-slate-700 text-slate-300">
            Volver
          </Button>
          <Button onClick={() => navigate(`/presupuestos/${id}/preview`)} className="bg-blue-600 hover:bg-blue-500">
            <Eye size={14} className="mr-2" /> Ver presupuesto
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 md:p-12 max-w-5xl">
      <div className="mb-8">
        <p className="text-xs tracking-[0.25em] uppercase text-slate-500">
          {isEdit ? "Editar" : "Nuevo"} presupuesto
        </p>
        <h1 className="font-display text-3xl md:text-4xl tracking-tight mt-1">
          {isEdit ? "Modificar presupuesto" : "Crear nuevo presupuesto"}
        </h1>
      </div>

      {/* Cliente */}
      <section className="rounded-lg border border-slate-800 bg-[#131B2F] p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Cliente</h2>
        <Label className="text-xs uppercase tracking-widest text-slate-400">Seleccionar cliente (opcional)</Label>
        <Select value={clienteId} onValueChange={setClienteId}>
          <SelectTrigger className="mt-1.5 bg-[#0B1120] border-slate-700">
            <SelectValue placeholder="Elegí un cliente cargado" />
          </SelectTrigger>
          <SelectContent className="bg-[#131B2F] border-slate-700 text-slate-100">
            {clientes.length === 0 && (
              <div className="p-3 text-sm text-slate-500">Sin clientes. Cargá uno primero.</div>
            )}
            {clientes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.razon_social} · {c.cuit}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </section>

      {/* Items */}
      <section className="rounded-lg border border-slate-800 bg-[#131B2F] p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Items</h2>
          <Button onClick={addItem} variant="outline" size="sm" className="border-slate-700 text-slate-200 hover:bg-slate-800">
            <Plus size={14} className="mr-1" /> Agregar item
          </Button>
        </div>
        <div className="space-y-3">
          <div className="hidden md:grid grid-cols-12 gap-3 text-[10px] uppercase tracking-[0.2em] text-slate-500 px-1">
            <div className="col-span-6">Descripción</div>
            <div className="col-span-2">Cantidad</div>
            <div className="col-span-2">P. unit.</div>
            <div className="col-span-2">Total</div>
          </div>
          {items.map((it, idx) => {
            const line = Number(it.cantidad || 0) * Number(it.precio_unitario || 0);
            return (
              <div key={idx} className="grid grid-cols-12 gap-3 items-center">
                <Input
                  className="col-span-12 md:col-span-6 bg-[#0B1120] border-slate-700"
                  placeholder="Descripción del item"
                  value={it.descripcion}
                  onChange={(e) => updateItem(idx, "descripcion", e.target.value)}
                />
                <Input
                  type="number" min="0" step="0.01"
                  className="col-span-4 md:col-span-2 bg-[#0B1120] border-slate-700"
                  value={it.cantidad}
                  onChange={(e) => updateItem(idx, "cantidad", e.target.value)}
                />
                <Input
                  type="number" min="0" step="0.01"
                  className="col-span-4 md:col-span-2 bg-[#0B1120] border-slate-700"
                  value={it.precio_unitario}
                  onChange={(e) => updateItem(idx, "precio_unitario", e.target.value)}
                />
                <div className="col-span-4 md:col-span-2 flex items-center gap-1">
                  <span className="flex-1 font-medium text-slate-200 text-sm">{formatARS(line)}</span>
                  {productos.length > 0 && (
                    <div data-picker-container className="relative">
                      <button
                        type="button"
                        title="Agregar desde catálogo"
                        onClick={() => { setActivePickerIdx(activePickerIdx === idx ? null : idx); setProductoSearch(""); }}
                        className="p-1 text-blue-400/60 hover:text-blue-400 rounded transition-colors"
                      >
                        <Package size={13} />
                      </button>
                      {activePickerIdx === idx && (
                        <div className="absolute right-0 top-8 z-30 w-72 bg-[#0B1120] border border-slate-700 rounded-lg shadow-2xl overflow-hidden">
                          <div className="p-2 border-b border-slate-800">
                            <div className="relative">
                              <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                              <input
                                autoFocus
                                value={productoSearch}
                                onChange={e => setProductoSearch(e.target.value)}
                                placeholder="Buscar producto…"
                                className="w-full bg-[#131B2F] border border-slate-700 rounded-md pl-8 pr-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-blue-500"
                              />
                            </div>
                          </div>
                          <div className="max-h-56 overflow-y-auto">
                            {productosFiltrados.length === 0 ? (
                              <div className="py-6 text-center text-xs text-slate-500">Sin resultados</div>
                            ) : productosFiltrados.map(p => (
                              <button
                                key={p.id}
                                onClick={() => llenarDesdeProducto(idx, p)}
                                className="w-full text-left px-4 py-2.5 hover:bg-slate-800 transition-colors border-b border-slate-800/50 last:border-0"
                              >
                                <div className="text-sm text-slate-200 font-medium truncate">{p.descripcion}</div>
                                <div className="flex items-center gap-3 mt-0.5">
                                  <span className="text-xs text-blue-400 font-mono">{formatARS(p.precio_unitario)}</span>
                                  {p.unidad && <span className="text-xs text-slate-500">{p.unidad}</span>}
                                  {Number(p.alicuota_iva) > 0 && (
                                    <span className="text-xs text-slate-600">IVA {p.alicuota_iva}%</span>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    className="p-1 text-red-400/60 hover:text-red-400 rounded transition-colors"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Descuento y totales */}
      <section className="rounded-lg border border-slate-800 bg-[#131B2F] p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Descuento y totales</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="md:col-span-2">
            <Label className="text-xs uppercase tracking-widest text-slate-400">Motivo del descuento</Label>
            <Input
              value={descuentoMotivo}
              onChange={(e) => setDescuentoMotivo(e.target.value)}
              placeholder="Ej: Cliente fidelizado, pronto pago…"
              className="mt-1.5 bg-[#0B1120] border-slate-700"
            />
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest text-slate-400">Descuento %</Label>
            <Input
              type="number" min="0" max="100" step="0.01"
              value={descuentoPct}
              onChange={(e) => setDescuentoPct(e.target.value)}
              className="mt-1.5 bg-[#0B1120] border-slate-700"
            />
          </div>
        </div>
        <div className="flex flex-col items-end gap-1 border-t border-slate-800 pt-4">
          <div className="text-sm text-slate-400">Subtotal: <span className="text-slate-200 font-medium ml-2">{formatARS(subtotal)}</span></div>
          <div className="text-sm text-slate-400">Descuento: <span className="text-slate-200 ml-2">- {formatARS(descuentoImporte)}</span></div>
          <div className="font-display text-3xl mt-2">{formatARS(total)}</div>
          <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Total del presupuesto</div>
        </div>
      </section>

      {/* Notas */}
      <section className="rounded-lg border border-slate-800 bg-[#131B2F] p-6 mb-6">
        <Label className="text-xs uppercase tracking-widest text-slate-400">Notas (opcional)</Label>
        <Textarea
          value={notas} onChange={(e) => setNotas(e.target.value)}
          className="mt-1.5 bg-[#0B1120] border-slate-700"
          placeholder="Condiciones, validez, forma de pago…"
        />
      </section>

      <div className="flex flex-wrap gap-3 justify-end">
        <Button variant="outline" onClick={() => navigate(-1)} className="border-slate-700 text-slate-300">Cancelar</Button>
        <Button disabled={saving} onClick={() => save(false)} className="bg-slate-700 hover:bg-slate-600 text-white">
          <Save size={15} className="mr-2" /> Guardar
        </Button>
        <Button disabled={saving} onClick={() => save(true)} className="bg-blue-600 hover:bg-blue-500">
          <Eye size={15} className="mr-2" /> Guardar y ver vista previa
        </Button>
      </div>
    </div>
  );
}
