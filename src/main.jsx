import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { SrsProvider } from './context/SrsContext.jsx'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <SrsProvider>
        <App />
      </SrsProvider>
    </BrowserRouter>
  </StrictMode>,
)
