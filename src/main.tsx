import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { injectVercelToolbar } from './mountVercelToolbar'
import './index.css'

injectVercelToolbar()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
