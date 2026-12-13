import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './ui/Layout'
import { Loading } from './ui/Splash'
import { StoreProvider } from './data/store'
import Overview from './pages/Overview'

const Detail = lazy(() => import('./pages/Detail'))
const Archive = lazy(() => import('./pages/Archive'))
const Add = lazy(() => import('./pages/Add'))
const Review = lazy(() => import('./pages/Review'))
const Settings = lazy(() => import('./pages/Settings'))

export default function App() {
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
