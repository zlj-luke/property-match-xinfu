import { StoreProvider, useStore } from './lib/store'
import { Layout } from './components/Layout'
import { GlobalOverlays } from './components/Modals'
import { Dashboard } from './pages/Dashboard'
import { Properties } from './pages/Properties'
import { Clients } from './pages/Clients'
import { Matching } from './pages/Matching'
import { Tags } from './pages/Tags'
import { ImportExport } from './pages/ImportExport'
import { Settings } from './pages/Settings'

function AppShell() {
  const { page } = useStore()
  return (
    <Layout>
      {page === 'dashboard' && <Dashboard />}
      {page === 'properties' && <Properties />}
      {page === 'clients' && <Clients />}
      {page === 'matching' && <Matching />}
      {page === 'tags' && <Tags />}
      {page === 'import' && <ImportExport />}
      {page === 'settings' && <Settings />}
      <GlobalOverlays />
    </Layout>
  )
}

export default function App() {
  return <StoreProvider><AppShell /></StoreProvider>
}
