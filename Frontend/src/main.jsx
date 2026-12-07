import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './index.css'
import App from './App.jsx'
import './App.css'
import './components/ui/ui.css'
import './styles/erp-premium.css'
import { installSessionGuard } from './services/sessionGuard.js'
import { initTheme } from './utils/theme.js'

initTheme()
installSessionGuard()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
