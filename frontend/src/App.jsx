import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import useAuthStore from './store/auth'
import useThemeStore from './store/theme'
import Layout from './components/layout/Layout'
import LoginPage from './pages/LoginPage'
import FacturasPage from './pages/FacturasPage'
import NuevaFacturaPage from './pages/NuevaFacturaPage'
import ClientesPage from './pages/ClientesPage'
import ProductosPage from './pages/ProductosPage'
import EmpresasPage from './pages/EmpresasPage'
import UsuariosPage from './pages/UsuariosPage'
import DashboardPage from './pages/DashboardPage'

function ProtectedRoute({ children }) {
  const { session, loading } = useAuthStore()
  if (loading) return <div className="flex items-center justify-center h-screen text-gray-400 font-manrope">Cargando...</div>
  if (!session) return <Navigate to="/login" replace />
  return children
}

function AdminRoute({ children }) {
  const { session, role, loading } = useAuthStore()
  if (loading) return null
  if (!session) return <Navigate to="/login" replace />
  if (role !== 'admin') return <Navigate to="/facturas" replace />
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
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard"       element={<DashboardPage />} />
          <Route path="facturas"        element={<FacturasPage />} />
          <Route path="facturas/nueva"  element={<NuevaFacturaPage />} />
          <Route path="clientes"        element={<ClientesPage />} />
          <Route path="productos"       element={<ProductosPage />} />
          <Route path="empresas"        element={<EmpresasPage />} />
          <Route path="usuarios"        element={<AdminRoute><UsuariosPage /></AdminRoute>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
