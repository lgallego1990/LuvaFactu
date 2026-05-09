import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'sonner'
import useAuthStore from './store/auth'
import useThemeStore from './store/theme'
import Layout from './components/layout/Layout'
import LoginPage from './pages/LoginPage'
import RegistroPage from './pages/RegistroPage'
import FacturasPage from './pages/FacturasPage'
import NuevaFacturaPage from './pages/NuevaFacturaPage'
import ClientesPage from './pages/ClientesPage'
import ProductosPage from './pages/ProductosPage'
import EmpresasPage from './pages/EmpresasPage'
import UsuariosPage from './pages/UsuariosPage'
import DashboardPage from './pages/DashboardPage'
import PoliticasPage from './pages/PoliticasPage'
import PresupuestosList from './pages/presupuestos/PresupuestosList'
import PresupuestosForm from './pages/presupuestos/PresupuestosForm'
import PresupuestosPreview from './pages/presupuestos/PresupuestosPreview'
import PresupuestoPublico from './pages/presupuestos/PresupuestoPublico'

function ProtectedRoute({ children }) {
  const { token, loading } = useAuthStore()
  if (loading) return <div className="flex items-center justify-center h-screen text-gray-400 font-manrope">Cargando...</div>
  if (!token) return <Navigate to="/login" replace />
  return children
}

function AdminRoute({ children }) {
  const { token, role, loading } = useAuthStore()
  if (loading) return null
  if (!token) return <Navigate to="/login" replace />
  if (!['admin', 'super_admin'].includes(role)) return <Navigate to="/facturas" replace />
  return children
}

function SuperAdminRoute({ children }) {
  const { token, role, loading } = useAuthStore()
  if (loading) return null
  if (!token) return <Navigate to="/login" replace />
  if (role !== 'super_admin') return <Navigate to="/facturas" replace />
  return children
}

export default function App() {
  const init    = useAuthStore(s => s.init)
  const dayMode = useThemeStore(s => s.dayMode)

  useEffect(() => { init() }, [init])

  useEffect(() => {
    document.documentElement.classList.toggle('day', dayMode)
  }, [dayMode])

  return (
    <BrowserRouter>
      <Toaster richColors position="top-right" />
      <Routes>
        <Route path="/login"    element={<LoginPage />} />
        <Route path="/registro" element={<RegistroPage />} />
        <Route path="/p/:token" element={<PresupuestoPublico />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard"                   element={<DashboardPage />} />
          <Route path="facturas"                    element={<FacturasPage />} />
          <Route path="facturas/nueva"              element={<NuevaFacturaPage />} />
          <Route path="clientes"                    element={<ClientesPage />} />
          <Route path="productos"                   element={<ProductosPage />} />
          <Route path="empresas"                    element={<EmpresasPage />} />
          <Route path="presupuestos"                element={<PresupuestosList />} />
          <Route path="presupuestos/nuevo"          element={<PresupuestosForm />} />
          <Route path="presupuestos/:id/editar"     element={<PresupuestosForm />} />
          <Route path="presupuestos/:id/preview"    element={<PresupuestosPreview />} />
          <Route path="usuarios"   element={<AdminRoute><UsuariosPage /></AdminRoute>} />
          <Route path="politicas"  element={<SuperAdminRoute><PoliticasPage /></SuperAdminRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
