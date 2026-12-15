import { useEffect } from 'preact/hooks'
import { loaded, reload, requestPersistence, sheet, stack, tab, toast, viewer } from './state'
import { TabBar } from './ui/TabBar'
import { Overview } from './screens/Overview'
import { Inventory } from './screens/Inventory'
import { ItemDetail } from './screens/ItemDetail'
import { Sales } from './screens/Sales'
import { More, Categories } from './screens/More'
import { Capture } from './screens/Capture'
import { PurchaseDetail, PurchaseList } from './screens/Purchases'
import { PurchaseForm } from './screens/PurchaseForm'

function Current() {
  const top = stack.value[stack.value.length - 1]
  if (top) {
    switch (top.name) {
      case 'item': return <ItemDetail key={top.id} id={top.id} />
      case 'purchase': return <PurchaseDetail key={top.id} id={top.id} />
      case 'purchases': return <PurchaseList />
      case 'categories': return <Categories />
      case 'capture': return <Capture mode={top.mode} />
      case 'edit-purchase': return <PurchaseForm key={top.id} editId={top.id} />
    }
  }
  switch (tab.value) {
    case 'overview': return <Overview />
    case 'inventory': return <Inventory />
    case 'sales': return <Sales />
    case 'more': return <More />
  }
}

export function App() {
  useEffect(() => {
    reload()
    requestPersistence()
  }, [])
  if (!loaded.value) return null
  return (
    <>
      <Current />
      <TabBar />
      {sheet.value}
      {viewer.value && (
        <div class="viewer" role="dialog" aria-label="Beleg">
          <img src={viewer.value} alt="Beleg" />
          <button class="navbtn bold" onClick={() => (viewer.value = null)}>Fertig</button>
        </div>
      )}
      {toast.value && <div class="toast" role="status">{toast.value}</div>}
    </>
  )
}
