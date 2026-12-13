import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './ui/Layout'
import { Loading, Splash } from './ui/Splash'
import { AuthProvider, useAuth } from './data/auth'
import { StoreProvider } from './data/store'
import Overview from './pages/Overview'
import Login from './pages/Login'

const Detail = lazy(() => import('./pages/Detail'))
const Archive = lazy(() => import('./pages/Archive'))
const Add = lazy(() => import('./pages/Add'))
const Review = lazy(() => import('./pages/Review'))
const Settings = lazy(() => import('./pages/Settings'))

function Gate() {
  const { status } = useAuth()
  if (status === 'loading') return <Loading />
  if (status !== 'ready') return <Login />
  return (
    <StoreProvider>
      <HashRouter>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Overview />} />
              <Route path="zasilka/:id" element={<Detail />} />
              <Route path="archiv" element={<Archive />} />
              <Route path="pridat" element={<Add />} />
              <Route path="kontrola" element={<Review />} />
              <Route path="nastaveni" element={<Settings />} />
              <Route path="*" element={<Overview />} />
            </Route>
          </Routes>
        </Suspense>
      </HashRouter>
    </StoreProvider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <Splash />
      <Gate />
    </AuthProvider>
  )
}
